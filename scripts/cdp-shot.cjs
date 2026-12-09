/**
 * 通过 CDP 精确设置移动视口并截图（不受 Edge --window-size 与系统缩放影响）
 * 用法: node cdp-shot.cjs <url> <width> <height> <out.png> [waitMs]
 */
const http = require('http');
const fs = require('fs');

const PORT = 9222;
const [url, widthArg, heightArg, outPath, waitArg, deviceId] = process.argv.slice(2);
const width = Number(widthArg) || 390;
const height = Number(heightArg) || 1400;
const waitMs = Number(waitArg) || 7000;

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
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  await new Promise((resolve) => (ws.onopen = resolve));

  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Page.enable');
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, 1500));
  // 在目标 origin 上清登录态（在 about:blank 上清的是 null origin，无效）
  await send('Runtime.evaluate', { expression: 'localStorage.clear()' });

  // 指定身份：在目标页面（同源 5174）里调后端登录，写入 storage 后刷新
  if (deviceId) {
    const loginExpr = `fetch('http://127.0.0.1:3000/api/v1/auth/dev-login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: '${deviceId}' })
    }).then(r => r.json()).then(d => {
      if (!d || d.code !== 0) return 'fail';
      localStorage.setItem('token', d.data.token);
      return d.data.user.nickname;
    }).catch(e => 'err:' + e.message)`;
    const lg = await send('Runtime.evaluate', { expression: loginExpr, awaitPromise: true, returnByValue: true });
    console.log('login:', JSON.stringify(lg.result.result.value));
  }

  // 登录后经 about:blank 中转再进目标页，确保整页重新加载（同 URL 导航不会 reload）
  await send('Page.navigate', { url: 'about:blank' });
  await new Promise((r) => setTimeout(r, 600));
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, waitMs));

  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
  });
  if (!shot.result || !shot.result.data) throw new Error('capture failed: ' + JSON.stringify(shot).slice(0, 200));
  fs.writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));

  const check = await send('Runtime.evaluate', {
    expression: 'JSON.stringify({vw: innerWidth, scrollW: document.documentElement.scrollWidth})',
    returnByValue: true,
  });
  console.log('saved', outPath, check.result.result.value);
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
