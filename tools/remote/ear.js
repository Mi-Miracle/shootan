/* Живе на сторінці гри cast.html: носить повідомлення між нею і hand.js. Сторінка каже { shutan: 'hand', m }, відповідь { shutan: 'ear', m }. */
(() => {
  if (globalThis.shutanEar) return; globalThis.shutanEar = true; let port = null; const tell = (m) => postMessage({ shutan: 'ear', m }, location.origin);
  const link = () => { try { port = chrome.runtime.connect(); } catch { tell({ gone: true }); return null; } port.onMessage.addListener(tell); port.onDisconnect.addListener(() => { port = null; }); return port; }; // розширення перезавантажили: gone
  addEventListener('message', (e) => { if (e.source !== window || e.data?.shutan !== 'hand') return; try { (port ?? link())?.postMessage(e.data.m); } catch { port = null; } }); link();
})();
