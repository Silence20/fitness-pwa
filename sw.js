// Service Worker —— 应用外壳离线 + GIF 缓存
const SHELL = 'shell-v1';
const GIF = 'gif-cache-v1';
const SHELL_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './data/exercises.json',
  './data/categories.json',
  './data/equipment.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== SHELL && k !== GIF).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = e.request.url;

  // GIF：缓存优先（用原始 no-cors 请求，CDN 无 CORS 头也能显示/缓存）
  if (url.includes('static.exercisedb.dev/media/')) {
    e.respondWith(
      caches.open(GIF).then(async c => {
        const hit = await c.match(e.request);
        if (hit) return hit;
        try {
          const res = await fetch(e.request);   // 保持原始请求模式，得到不透明响应
          c.put(e.request, res.clone());          // 不透明响应也可缓存，供离线显示
          return res;
        } catch (err) {
          return hit || Response.error();
        }
      })
    );
    return;
  }

  // 应用外壳与数据：缓存优先，回退网络
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request))
  );
});
