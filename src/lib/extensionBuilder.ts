import JSZip from 'jszip';
import {FIREBASE_CONFIG, FIRESTORE_DATABASE_ID} from './firebase';

export async function downloadChromeExtensionZip(
  hostUid: string,
  hostName: string,
  hostEmail = '',
  initialIdToken = '',
) {
  const zip = new JSZip();

  const manifest = {
    manifest_version: 3,
    name: 'DAY5 Portal Host (logistics.amazon.eg)',
    version: '1.2.0',
    description:
      'Connects logistics.amazon.eg in Chrome as a live Portal Host for DAY5 Follow-Up, Android & Web Portal.',
    permissions: ['tabs', 'storage', 'scripting', 'alarms', 'activeTab'],
    host_permissions: [
      'https://logistics.amazon.eg/*',
      'https://*.amazon.eg/*',
      'https://firestore.googleapis.com/*',
    ],
    background: {
      service_worker: 'background.js',
    },
    action: {
      default_popup: 'popup.html',
    },
    content_scripts: [
      {
        matches: ['https://logistics.amazon.eg/*', 'https://*.amazon.eg/*'],
        js: ['content.js'],
        run_at: 'document_idle',
      },
    ],
  };

  const configJson = {
    projectId: FIREBASE_CONFIG.projectId,
    databaseId: FIRESTORE_DATABASE_ID,
    apiKey: FIREBASE_CONFIG.apiKey,
    defaultHostUid: hostUid,
    defaultHostName: hostName,
    defaultHostEmail: hostEmail,
    initialIdToken,
  };

  const backgroundJs = `const CONFIG = ${JSON.stringify(configJson, null, 2)};
const FS_BASE =
  'https://firestore.googleapis.com/v1/projects/' +
  CONFIG.projectId +
  '/databases/' +
  CONFIG.databaseId +
  '/documents';
const PORTAL_HOME = 'https://logistics.amazon.eg/';

async function getState() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      ['enabled', 'hostUid', 'hostName', 'hostEmail', 'idToken', 'frameSeq'],
      (res) => {
        resolve({
          enabled: Boolean(res.enabled),
          hostUid: res.hostUid || CONFIG.defaultHostUid,
          hostName: res.hostName || CONFIG.defaultHostName,
          hostEmail: res.hostEmail || CONFIG.defaultHostEmail || '',
          idToken: res.idToken || CONFIG.initialIdToken || '',
          frameSeq: Number(res.frameSeq || 0),
        });
      },
    );
  });
}

function setStatus(lastStatus, extra = {}) {
  chrome.storage.local.set({
    lastStatus,
    lastSyncAt: new Date().toISOString(),
    ...extra,
  });
}

function authHeaders(token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = 'Bearer ' + token;
  return h;
}

function isLoginUrl(url) {
  return /\\/ap\\/signin|signin|login|auth\\.amazon/i.test(url || '');
}

async function getAmazonTab() {
  const tabs = await chrome.tabs.query({ url: 'https://logistics.amazon.eg/*' });
  if (tabs.length > 0) {
    const active = tabs.find((t) => t.active);
    return active || tabs[0];
  }
  const authTabs = await chrome.tabs.query({ url: 'https://*.amazon.eg/*' });
  return authTabs.find((t) => isLoginUrl(t.url)) || null;
}

async function captureFrameBase64(tab) {
  if (!tab || typeof tab.windowId !== 'number') return '';
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'jpeg',
      quality: 42,
    });
    if (!dataUrl || typeof dataUrl !== 'string') return '';
    // Strip data URL prefix to keep Firestore doc smaller & match Android Base64 format
    const raw = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    // Safety guard: skip frames larger than ~650KB base64 to avoid 1MB Firestore doc limit
    return raw.length <= 650000 ? raw : '';
  } catch {
    return '';
  }
}

async function sendHeartbeat(captureFrame = false) {
  const st = await getState();
  if (!st.enabled || !st.hostUid) {
    setStatus('Paused');
    return;
  }

  const tab = await getAmazonTab();
  const activeUrl = tab?.url || PORTAL_HOME;
  const portalLoggedIn = Boolean(tab && !isLoginUrl(activeUrl));

  let frameBase64 = '';
  if (captureFrame && tab) {
    frameBase64 = await captureFrameBase64(tab);
  }
  const nextSeq = frameBase64 ? st.frameSeq + 1 : st.frameSeq;

  const mask = [
    'hostUid',
    'displayName',
    'email',
    'isHosting',
    'portalLoggedIn',
    'activeUrl',
    'updatedAt',
  ];
  const fields = {
    hostUid: { stringValue: st.hostUid },
    displayName: { stringValue: st.hostName },
    email: { stringValue: st.hostEmail },
    isHosting: { booleanValue: true },
    portalLoggedIn: { booleanValue: portalLoggedIn },
    activeUrl: { stringValue: activeUrl },
    updatedAt: { timestampValue: new Date().toISOString() },
  };
  if (frameBase64) {
    mask.push('frameBase64', 'frameSeq');
    fields.frameBase64 = { stringValue: frameBase64 };
    fields.frameSeq = { integerValue: String(nextSeq) };
  }

  const query = mask.map((m) => 'updateMask.fieldPaths=' + encodeURIComponent(m)).join('&');
  try {
    const res = await fetch(
      FS_BASE + '/portalHosts/' + encodeURIComponent(st.hostUid) + '?' + query,
      {
        method: 'PATCH',
        headers: authHeaders(st.idToken),
        body: JSON.stringify({ fields }),
      },
    );
    if (res.ok) {
      setStatus(
        portalLoggedIn
          ? 'Connected (HTTP ' + res.status + ')' + (frameBase64 ? ' · Frame #' + nextSeq : '')
          : tab
            ? 'Connected · Login required on Amazon tab'
            : 'Connected · Open logistics.amazon.eg tab',
        frameBase64 ? { frameSeq: nextSeq } : {},
      );
    } else if (res.status === 401) {
      setStatus('HTTP 401: ID Token expired — copy a fresh token from DAY5');
    } else if (res.status === 403) {
      setStatus('HTTP 403: Permission denied — paste your DAY5 ID Token');
    } else {
      setStatus('HTTP ' + res.status + ' updating portalHosts');
    }
  } catch (err) {
    setStatus('Network error: ' + (err?.message || 'failed'));
  }
}

async function markCommandHandled(docName, token) {
  await fetch('https://firestore.googleapis.com/v1/' + docName + '?updateMask.fieldPaths=handled', {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ fields: { handled: { booleanValue: true } } }),
  }).catch(() => {});
}

async function pollRemoteCommands() {
  const st = await getState();
  if (!st.enabled || !st.hostUid) return;

  const res = await fetch(
    FS_BASE + '/portalHosts/' + encodeURIComponent(st.hostUid) + '/remoteCommands?pageSize=10',
    { headers: authHeaders(st.idToken) },
  ).catch(() => null);
  if (!res || !res.ok) return;

  const data = await res.json();
  const docs = data.documents || [];
  let tab = await getAmazonTab();

  for (const d of docs) {
    const f = d.fields || {};
    const alreadyHandled = Boolean(f.handled?.booleanValue);
    if (alreadyHandled) continue;

    // Matches exact Android/Web schema: type, text, xPct, yPct, deltaY, handled
    const type = String(f.type?.stringValue || f.command?.stringValue || '').toUpperCase();
    const text = String(f.text?.stringValue || f.url?.stringValue || '').trim();
    const xPct = Number(f.xPct?.doubleValue ?? f.xPct?.integerValue ?? 0);
    const yPct = Number(f.yPct?.doubleValue ?? f.yPct?.integerValue ?? 0);
    const deltaY = Number(f.deltaY?.doubleValue ?? f.deltaY?.integerValue ?? 0);

    try {
      if (type === 'HOME') {
        if (tab) await chrome.tabs.update(tab.id, { url: PORTAL_HOME });
        else tab = await chrome.tabs.create({ url: PORTAL_HOME });
      } else if (type === 'RELOAD' || type === 'REFRESH') {
        if (tab) await chrome.tabs.reload(tab.id);
      } else if (type === 'BACK') {
        if (tab) await chrome.tabs.goBack(tab.id).catch(() => {});
      } else if (type === 'SEARCH' || type === 'NAVIGATE') {
        if (text) {
          const targetUrl = /^https?:\\/\\//i.test(text)
            ? text
            : 'https://logistics.amazon.eg/station/dashboard/shipments?search=' +
              encodeURIComponent(text);
          if (tab) await chrome.tabs.update(tab.id, { url: targetUrl });
          else tab = await chrome.tabs.create({ url: targetUrl });
        }
      } else if ((type === 'TAP' || type === 'SCROLL' || type === 'INPUT') && tab) {
        await chrome.tabs
          .sendMessage(tab.id, { type, xPct, yPct, deltaY, text })
          .catch(() => {});
      } else if (type === 'HEARTBEAT' || type === 'FETCH_FRAME') {
        await sendHeartbeat(true);
      }
    } catch {
      // Ignore individual tab action failures
    }

    await markCommandHandled(d.name, st.idToken);
    if (type !== 'HEARTBEAT' && type !== 'FETCH_FRAME') {
      setTimeout(() => sendHeartbeat(true), 800);
    }
  }
}

async function patchRelay(docName, token, fieldsObj, mask) {
  const q = mask.map((m) => 'updateMask.fieldPaths=' + encodeURIComponent(m)).join('&');
  await fetch('https://firestore.googleapis.com/v1/' + docName + '?' + q, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ fields: fieldsObj }),
  }).catch(() => {});
}

async function pollRelayRequests() {
  const st = await getState();
  if (!st.enabled) return;
  const tab = await getAmazonTab();
  if (!tab) return;

  const res = await fetch(FS_BASE + ':runQuery', {
    method: 'POST',
    headers: authHeaders(st.idToken),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'portalRelayRequests' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'EQUAL',
            value: { stringValue: 'pending' },
          },
        },
        limit: 5,
      },
    }),
  }).catch(() => null);
  if (!res || !res.ok) return;

  const rows = await res.json();
  for (const row of rows) {
    if (!row.document) continue;
    const docName = row.document.name;
    const f = row.document.fields || {};
    const targetHostUid = String(f.targetHostUid?.stringValue || '').trim();
    if (targetHostUid && targetHostUid !== st.hostUid) continue;

    if (isLoginUrl(tab.url)) {
      await patchRelay(
        docName,
        st.idToken,
        {
          status: { stringValue: 'session_expired' },
          errorMessage: { stringValue: 'Amazon Portal session expired. Please sign in on the host browser.' },
          updatedAt: { timestampValue: new Date().toISOString() },
        },
        ['status', 'errorMessage', 'updatedAt'],
      );
      continue;
    }

    const trackingVals = f.trackingIds?.arrayValue?.values || [];
    const trackingIds = trackingVals.map((v) => v.stringValue).filter(Boolean);
    const returnMode = Boolean(f.returnMode?.booleanValue);
    if (!trackingIds.length) continue;

    await patchRelay(
      docName,
      st.idToken,
      {
        status: { stringValue: 'processing' },
        updatedAt: { timestampValue: new Date().toISOString() },
      },
      ['status', 'updatedAt'],
    );

    try {
      const reply = await chrome.tabs.sendMessage(tab.id, {
        type: 'LOOKUP_BATCH',
        trackingIds,
        returnMode,
      });
      const results = Array.isArray(reply?.results) ? reply.results : [];
      await patchRelay(
        docName,
        st.idToken,
        {
          status: { stringValue: 'completed' },
          doneCount: { integerValue: String(results.length) },
          totalCount: { integerValue: String(trackingIds.length) },
          resultsJson: { stringValue: JSON.stringify(results) },
          errorMessage: { stringValue: '' },
          updatedAt: { timestampValue: new Date().toISOString() },
        },
        ['status', 'doneCount', 'totalCount', 'resultsJson', 'errorMessage', 'updatedAt'],
      );
    } catch (err) {
      await patchRelay(
        docName,
        st.idToken,
        {
          status: { stringValue: 'error' },
          errorMessage: { stringValue: err?.message || 'Content script unreachable. Reload Amazon tab.' },
          updatedAt: { timestampValue: new Date().toISOString() },
        },
        ['status', 'errorMessage', 'updatedAt'],
      );
    }
  }
}

async function runTick(captureFrame = false) {
  await sendHeartbeat(captureFrame);
  await pollRemoteCommands();
  await pollRelayRequests();
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'SYNC_NOW') {
    runTick(Boolean(msg.captureFrame)).then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

chrome.alarms.create('day5_portal_tick', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'day5_portal_tick') {
    runTick(true);
  }
});
`;

  const contentJs = `function extractShipmentContext(tid) {
  const bodyText = document.body ? document.body.innerText : '';
  const idx = bodyText.indexOf(tid);
  if (idx === -1) {
    return null;
  }
  const snippet = bodyText.slice(Math.max(0, idx - 120), Math.min(bodyText.length, idx + 320));
  const routeMatch = snippet.match(/\\b(AS\\d+|EG\\d{1,2}|R\\d{1,3})\\b/i);
  const phoneMatch = snippet.match(/\\b(01[0125]\\d{8})\\b/);
  const statusMatch = snippet.match(
    /(Delivered|Out for delivery|At station|Cancelled|Canceled|Failed|Pending|Rejected|In transit|Not assigned|Pickup failed|Return(?:ed)?)/i,
  );
  return {
    routeCode: routeMatch ? routeMatch[1].toUpperCase() : '',
    mobilePhone: phoneMatch ? phoneMatch[1] : '',
    status: statusMatch ? statusMatch[1] : 'VISIBLE_IN_PORTAL',
    statusReason: '',
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === 'LOOKUP_BATCH' && Array.isArray(msg.trackingIds)) {
    const results = msg.trackingIds.map((tid) => {
      const found = extractShipmentContext(tid);
      return {
        trackingId: tid,
        itemType: msg.returnMode ? 'RETURN' : 'SHIPMENT',
        status: found ? found.status : 'NOT_ON_CURRENT_PAGE',
        statusReason: found ? found.statusReason : 'Open Shipments Search on this tab',
        routeCode: found ? found.routeCode : '',
        driverName: '',
        customerName: '',
        mobilePhone: found ? found.mobilePhone : '',
        receivableAmount: '',
        itemDescription: '',
        lookupFailed: !found,
        failReason: found ? '' : 'Not visible on current page',
      };
    });
    sendResponse({ results });
    return true;
  }

  if (msg.type === 'TAP') {
    const x = Math.round(window.innerWidth * Number(msg.xPct || 0));
    const y = Math.round(window.innerHeight * Number(msg.yPct || 0));
    const el = document.elementFromPoint(x, y);
    if (el && typeof el.click === 'function') {
      el.focus?.();
      el.click();
    }
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'SCROLL') {
    const dy = Number(msg.deltaY || 420);
    window.scrollBy({ top: dy, behavior: 'smooth' });
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'INPUT' && msg.text) {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
      el.value = msg.text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    sendResponse({ ok: true });
    return true;
  }

  return false;
});
`;

  const popupHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: system-ui, sans-serif; width: 320px; padding: 14px; background: #0f172a; color: #f8fafc; margin: 0; }
    h3 { margin: 0 0 8px; font-size: 14px; display: flex; align-items: center; justify-content: space-between; }
    label { display: block; font-size: 11px; color: #94a3b8; margin-top: 8px; }
    input { width: 100%; box-sizing: border-box; padding: 6px 8px; border-radius: 6px; border: 1px solid #334155; background: #1e293b; color: #fff; margin-top: 4px; font-size: 12px; }
    .row { display: flex; gap: 8px; margin-top: 12px; }
    button { flex: 1; padding: 8px; border: 0; border-radius: 6px; background: #10b981; color: #fff; font-weight: 600; cursor: pointer; font-size: 12px; }
    button.sec { background: #334155; }
    button.off { background: #e11d48; }
    .status { margin-top: 10px; font-size: 11px; color: #a7f3d0; background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 8px; word-break: break-word; }
    .hint { margin-top: 6px; font-size: 10px; color: #94a3b8; }
  </style>
</head>
<body>
  <h3>DAY5 Portal Host <span>v1.2</span></h3>
  <label>Host Name</label>
  <input id="hostName" type="text" />
  <label>Host UID</label>
  <input id="hostUid" type="text" />
  <label>Firebase ID Token (from DAY5 → Copy Token)</label>
  <input id="idToken" type="password" placeholder="Paste ID token here" />
  <div class="row">
    <button id="toggleBtn">Enable Host</button>
    <button id="syncBtn" class="sec">Sync & Capture</button>
  </div>
  <div id="status" class="status">Paused</div>
  <div class="hint">Keep https://logistics.amazon.eg signed in on a Chrome tab.</div>
  <script src="popup.js"></script>
</body>
</html>`;

  const popupJs = `const defaults = ${JSON.stringify(configJson)};
const hostNameEl = document.getElementById('hostName');
const hostUidEl = document.getElementById('hostUid');
const tokenEl = document.getElementById('idToken');
const btn = document.getElementById('toggleBtn');
const syncBtn = document.getElementById('syncBtn');
const statusEl = document.getElementById('status');

function render(enabled, statusText) {
  btn.textContent = enabled ? 'Disable Host' : 'Enable Host';
  btn.className = enabled ? 'off' : '';
  statusEl.textContent = statusText || (enabled ? 'Active — syncing...' : 'Paused');
}

chrome.storage.local.get(['enabled', 'hostUid', 'hostName', 'idToken', 'lastStatus'], (res) => {
  hostNameEl.value = res.hostName || defaults.defaultHostName;
  hostUidEl.value = res.hostUid || defaults.defaultHostUid;
  tokenEl.value = res.idToken || defaults.initialIdToken || '';
  render(Boolean(res.enabled), res.lastStatus);
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.lastStatus) {
    statusEl.textContent = changes.lastStatus.newValue;
  }
});

btn.addEventListener('click', () => {
  chrome.storage.local.get(['enabled'], (res) => {
    const next = !res.enabled;
    chrome.storage.local.set({
      enabled: next,
      hostName: hostNameEl.value.trim(),
      hostUid: hostUidEl.value.trim(),
      hostEmail: defaults.defaultHostEmail || '',
      idToken: tokenEl.value.trim()
    }, () => {
      render(next, next ? 'Connecting...' : 'Paused');
      if (next) {
        chrome.runtime.sendMessage({ type: 'SYNC_NOW', captureFrame: true });
      }
    });
  });
});

syncBtn.addEventListener('click', () => {
  chrome.storage.local.set({
    enabled: true,
    hostName: hostNameEl.value.trim(),
    hostUid: hostUidEl.value.trim(),
    hostEmail: defaults.defaultHostEmail || '',
    idToken: tokenEl.value.trim()
  }, () => {
    render(true, 'Syncing & capturing frame...');
    chrome.runtime.sendMessage({ type: 'SYNC_NOW', captureFrame: true });
  });
});`;

  const readme = `DAY5 Portal Host Chrome Extension (v1.2.0)
=========================================
1. Extract this ZIP folder to a permanent folder on your Windows PC.
2. Open Chrome / Edge and go to chrome://extensions
3. Enable "Developer mode" (top-right toggle).
4. Click "Load unpacked" and select the extracted folder.
5. Sign in to https://logistics.amazon.eg in a Chrome tab.
6. In DAY5 → Amazon Portal, click "Copy Host Token" and paste it into the extension if needed.
   (This ZIP is already pre-filled with your current UID, Name, Email, and Token when downloaded!)
7. Click the DAY5 Portal Host extension icon and press "Enable Host".
Your browser will register in portalHosts/${hostUid} with live screenshots & remote command control!
`;

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('background.js', backgroundJs);
  zip.file('content.js', contentJs);
  zip.file('popup.html', popupHtml);
  zip.file('popup.js', popupJs);
  zip.file('README.txt', readme);

  const blob = await zip.generateAsync({type: 'blob'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DAY5-Portal-Host-Extension.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
