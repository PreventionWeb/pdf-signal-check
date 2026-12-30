// Developer-only spike page. Runs one backend configuration on public synthetic inputs and posts the receipt to the local runner.
const params = new URLSearchParams(location.search), config = JSON.parse(params.get('config') || '{}');
const send = async body => { document.querySelector('#out').textContent = JSON.stringify(body).slice(0, 2000);
  await fetch('/result', { method: 'POST', body: JSON.stringify(body) }); };
// Fill the cache Transformers.js reads, in parallel, so timed visits measure startup and compute instead of the network.
async function prefetch(urls) {
  const cache = await caches.open('transformers-cache');
  return Promise.all(urls.map(async url => {
    if (await cache.match(url)) return { url, status: 'cached' };
    const local = Object.entries(config.local || {}).find(([suffix]) => url.endsWith(suffix))?.[1];
    const response = await fetch(local || url); if (response.ok) await cache.put(url, response);
    return { url, status: response.status };
  }));
}
async function main() {
  if (config.prefetch) { await send({ prefetched: await prefetch(config.prefetch) }); return; }
  // A service worker left by an earlier configuration would isolate this one too.
  const stale = config.serviceWorker ? [] : await navigator.serviceWorker.getRegistrations();
  if (stale.length) { await Promise.all(stale.map(registration => registration.unregister())); location.reload(); return; }
  if (config.serviceWorker && !crossOriginIsolated && !sessionStorage.reloaded) {
    sessionStorage.reloaded = '1';
    await navigator.serviceWorker.register('/isolate-sw.js'); await navigator.serviceWorker.ready;
    location.reload(); return;
  }
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  // Main-thread stalls matter as much as elapsed time: record the longest gap between 10 ms ticks.
  let last = performance.now(), longestGapMs = 0;
  setInterval(() => { const now = performance.now(); longestGapMs = Math.max(longestGapMs, now - last); last = now; }, 10);
  worker.onerror = event => send({ error: event.message || 'worker failed to start' });
  worker.onmessage = ({ data }) => send({ ...data, page: { crossOriginIsolated, longestGapMs, visibility: document.visibilityState, userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency } });
  worker.postMessage(config);
}
main().catch(error => send({ error: error.message }));
