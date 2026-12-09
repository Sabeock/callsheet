/**
 * 后台多 tab 截图：登录后依次点击侧边栏并截图
 * 用法: node cdp-admin-tabs.cjs <baseUrl> <outDir>
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 9222;
const [baseUrl, outDir] = process.argv.slice(2);

function getJson(pathname) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: PORT, path: pathname }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

(async () => {
  const list = await getJson('/json');
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) =>
    new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  await new Promise((r) => (ws.onopen = r));

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: baseUrl });
  await new Promise((r) => setTimeout(r, 5000));

  // 登录
  const loginExpr = `fetch('/api/v1/admin/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' })
  }).then(r => r.json()).then(d => { localStorage.setItem('admin_token', d.data.token); return d.data.admin.name; })`;
  await send('Runtime.evaluate', { expression: loginExpr, awaitPromise: true, returnByValue: true });
  await send('Page.reload', { ignoreCache: true });
  await new Promise((r) => setTimeout(r, 6000));

  const tabs = [
    { key: 'photographers', name: 'admin-photographers' },
    { key: 'studios', name: 'admin-studios' },
    { key: 'complaints', name: 'admin-complaints' },
    { key: 'appeals', name: 'admin-appeals' },
    { key: 'finance', name: 'admin-finance' },
  ];

  for (const t of tabs) {
    const expr = `(() => {
      const navs = [...document.querySelectorAll('.nav')];
      const idx = ${tabs.findIndex((x) => x.key === t.key)};
      if (navs[idx]) { navs[idx].click(); return 'clicked ' + idx; }
      return 'no nav';
    })()`;
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    console.log(t.key, '->', r.result.result.value);
    await new Promise((rr) => setTimeout(rr, 2500));
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, `${t.name}.png`), Buffer.from(shot.result.data, 'base64'));
  }

  console.log('done');
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
