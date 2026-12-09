// 用 Chrome DevTools Protocol 读取页面元素的真实计算样式
const http = require('http');

const PORT = 9222;
const TARGET_URL = process.argv[2] || 'http://127.0.0.1:5174/#/pages/photographer/detail?id=33333333-3333-4333-8333-000000000001';

function getJson(path) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port: PORT, path }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

(async () => {
  const list = await getJson('/json');
  const page = list.find((t) => t.type === 'page' && t.url.includes('5174')) || list[0];
  if (!page) throw new Error('no page target');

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
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };

  await new Promise((resolve) => (ws.onopen = resolve));

  const expr = `(() => {
    const el = document.querySelector('.price-value');
    if (!el) return 'NO_ELEMENT';
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const pr = el.parentElement.getBoundingClientRect();
    return JSON.stringify({
      text: el.textContent,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      parentRect: { x: Math.round(pr.x), y: Math.round(pr.y), w: Math.round(pr.width), h: Math.round(pr.height) },
      display: cs.display, color: cs.color, fontSize: cs.fontSize,
      visibility: cs.visibility, opacity: cs.opacity, overflow: cs.overflow,
      gridColumn: cs.gridColumn, justifySelf: cs.justifySelf,
      tag: el.tagName, html: el.outerHTML.slice(0, 160)
    });
  })()`;

  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  console.log(JSON.stringify(res.result, null, 2));
  ws.close();
  process.exit(0);
})().catch((e) => {
  console.error('ERR', e.message);
  process.exit(1);
});
