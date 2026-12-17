// Artist House service worker: keeps the pages you've opened available offline.
// Static assets: cache-first. Pages: network-first, falling back to the last copy. API (except avatars): network only.
const V = "ah-v5";
const STATIC = `${V}-static`;
const PAGES = `${V}-pages`;
const IMG = `${V}-img`;
const OFFLINE = "/offline";
const ok = (r) => r && r.ok && r.type === "basic";
const isHtml = (r) => ok(r) && !r.redirected && (r.headers.get("content-type") || "").includes("text/html");

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add(OFFLINE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(V) && k !== "ah-share").map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function warm(urls) {
  const pages = await caches.open(PAGES);
  const stat = await caches.open(STATIC);
  await Promise.all(
    urls.map(async (u) => {
      try {
        const res = await fetch(u, { credentials: "same-origin" });
        if (!isHtml(res)) return;
        const html = await res.clone().text();
        await pages.put(u, res);
        // Also keep the scripts and styles the page needs, so it works (not just shows) offline.
        const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])];
        await Promise.all(assets.map(async (a) => (await stat.match(a)) || stat.add(a).catch(() => {})));
      } catch {}
    }),
  );
}

self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "warm" && Array.isArray(d.urls)) e.waitUntil(warm(d.urls));
  // Sign-out: forget every personal page and picture on this device.
  if (d.type === "clear") e.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(IMG), caches.delete("ah-share")]).then(() => caches.open(PAGES)).then((c) => c.add(OFFLINE)));
});

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (ok(res)) (await caches.open(name)).put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const net = fetch(req)
    .then((res) => {
      if (ok(res)) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || net;
}

// Keep the page cache small: drop the oldest entries past a limit (the offline page is re-added on install/clear).
async function trim(cache, max = 80) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) if (!k.url.endsWith(OFFLINE)) await cache.delete(k);
}

// Full page loads only. The page cache holds nothing but HTML, so an offline fallback is always a real page.
async function networkFirstPage(req) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (isHtml(res)) cache.put(req, res.clone()).then(() => trim(cache));
    return res;
  } catch {
    const exact = await cache.match(req, { ignoreVary: true });
    const loose = exact || (await cache.match(new URL(req.url).pathname, { ignoreVary: true }));
    return loose || (await cache.match(OFFLINE)) || Response.error();
  }
}

// Share target: a photo shared from the camera roll arrives as a POST. Keep it on the device (never in the page cache)
// and open /share, where you pick the quest. Nothing is uploaded until you choose.
const SHARE = "ah-share";
async function receiveShare(req) {
  try {
    const form = await req.formData();
    const file = form.get("photo");
    const cache = await caches.open(SHARE);
    await cache.delete("/share/photo");
    if (file && typeof file !== "string") await cache.put("/share/photo", new Response(file, { headers: { "content-type": file.type || "image/jpeg" } }));
  } catch {}
  return Response.redirect("/share", 303);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  // Only the OS share sheet's form post; the /share page's own server action (Next-Action header) goes to the server.
  if (req.method === "POST" && new URL(req.url).pathname === "/share" && !req.headers.has("next-action")) return e.respondWith(receiveShare(req));
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/_next/static/") || p === "/icon" || p === "/apple-icon" || p === "/manifest.webmanifest") return e.respondWith(cacheFirst(req, STATIC));
  if (p.startsWith("/api/avatar")) return e.respondWith(staleWhileRevalidate(req, IMG));
  if (p.startsWith("/api/") || p === "/sw.js") return;
  // In-app navigations (RSC data requests) are left to the network: offline they fail, the router falls back
  // to a full page load, and that is answered from the page cache above.
  if (req.mode === "navigate") return e.respondWith(networkFirstPage(req));
});

// ---- Push notifications ----
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { title: "Artist House", body: e.data && e.data.text() }; }
  e.waitUntil(
    self.registration.showNotification(m.title || "Artist House", {
      body: m.body || "",
      icon: "/icon",
      badge: "/badge.png",
      tag: m.tag,
      renotify: !!m.tag,
      data: { url: m.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const win = list.find((c) => new URL(c.url).origin === url.origin);
      if (win) return win.focus().then((w) => (w || win).navigate(url.href)).catch(() => self.clients.openWindow(url.href));
      return self.clients.openWindow(url.href);
    }),
  );
});

// Subscriptions can be rotated by the browser; re-save the new one under the same account.
self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((list) => list.forEach((c) => c.postMessage({ type: "push-resubscribe" }))),
  );
});
