/**
 * 以摄影师身份登录后截图（H5 演示用）
 * 用法: node cdp-login-shot.cjs <url> <deviceId> <width> <height> <out.png>
 */
const http = require('http');
const fs = require('fs');

const PORT = 9222;
const [url, deviceId, widthArg, heightArg, outPath] = process.argv.slice(2);
const width = Number(widthArg) || 390;
const height = Number(heightArg) || 1600;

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
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, 6000));

  // 调 dev-login 拿摄影师 token 写进 storage，然后刷新
  const loginExpr = `fetch('http://127.0.0.1:3000/api/v1/auth/dev-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId: '${deviceId}' })
  }).then(r => r.json()).then(d => {
    localStorage.setItem('token', d.data.token);
    return d.data.user.nickname;
  })`;
  const login = await send('Runtime.evaluate', { expression: loginExpr, awaitPromise: true, returnByValue: true });
  console.log('login:', JSON.stringify(login.result.result.value));

  await send('Page.reload', { ignoreCache: true });
  await new Promise((r) => setTimeout(r, 7000));

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
  console.log('saved', outPath);
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
