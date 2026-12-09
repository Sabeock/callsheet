const http = require('http');
const PORT = 9222;

function getJson(path) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port: PORT, path }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
        });
      })
      .on('error', reject);
  });
}

(async () => {
  const list = await getJson('/json');
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const msgId = ++id;
      pending.set(msgId, resolve);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  await new Promise((resolve) => (ws.onopen = resolve));

  const expr = `(() => {
    const vw = window.innerWidth;
    const bad = [];
    document.querySelectorAll('uni-page-body, uni-view, uni-text, uni-image').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > vw + 2 || r.right > vw + 2) {
        bad.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), w: Math.round(r.width), x: Math.round(r.x), right: Math.round(r.right) });
      }
    });
    const row = document.querySelector('.price-row');
    const rowCs = row ? getComputedStyle(row) : null;
    return JSON.stringify({
      vw,
      docScrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      priceRow: row ? { display: rowCs.display, width: Math.round(row.getBoundingClientRect().width), gridTemplate: rowCs.gridTemplateColumns } : null,
      offenders: bad.slice(0, 14)
    }, null, 2);
  })()`;

  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  console.log(res.result.result.value || JSON.stringify(res.result));
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
