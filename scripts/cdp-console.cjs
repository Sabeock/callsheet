const http = require('http');
const PORT = 9222;
const url = process.argv[2];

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
  const events = [];
  const send = (method, params = {}) =>
    new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      events.push('EXCEPTION: ' + (d.exception?.description || d.text));
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      events.push('CONSOLE ' + msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (msg.method === 'Log.entryAdded') {
      const e = msg.params.entry;
      if (e.level === 'error') events.push('LOG: ' + e.text + ' ' + (e.url || ''));
    }
  };
  await new Promise((r) => (ws.onopen = r));
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1600, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, 8000));

  const dom = await send('Runtime.evaluate', {
    expression: `(() => {
      const app = document.querySelector('#app');
      const page = document.querySelector('uni-page');
      return JSON.stringify({
        appHtmlLen: app ? app.innerHTML.length : -1,
        appHtml: app ? app.innerHTML.slice(0, 400) : '',
        pageAttr: page ? page.getAttribute('data-page') : 'NO_PAGE',
        href: location.href,
        uniRoute: (window.__uniConfig && window.__uniConfig.router && window.__uniConfig.router.currentRoute) || 'n/a'
      });
    })()`,
    returnByValue: true,
  });

  console.log('=== DOM ===');
  console.log(dom.result.result.value);
  console.log('=== EVENTS (' + events.length + ') ===');
  console.log(events.slice(0, 20).join('\n'));
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
