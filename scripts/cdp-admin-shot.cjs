const http = require('http');
const fs = require('fs');

const PORT = 9222;
const [url, widthArg, heightArg, outPath, waitArg] = process.argv.slice(2);
const width = Number(widthArg) || 1440;
const height = Number(heightArg) || 900;
const waitMs = Number(waitArg) || 6000;

function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: PORT, path }, (res) => {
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
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, waitMs));

  // 先截登录页
  const loginShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(outPath.replace('.png', '-login.png'), Buffer.from(loginShot.result.data, 'base64'));

  // 登录运营账号
  const loginExpr = `fetch('/api/v1/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' })
  }).then(r => r.json()).then(d => { localStorage.setItem('admin_token', d.data.token); return d.data.admin.name; })`;
  const lg = await send('Runtime.evaluate', { expression: loginExpr, awaitPromise: true, returnByValue: true });
  console.log('login:', JSON.stringify(lg.result.result.value));

  await send('Page.reload', { ignoreCache: true });
  await new Promise((r) => setTimeout(r, waitMs));

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
  console.log('saved', outPath);
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
