// Supply only the same public settings used by the Firebase web client.
export function GET() {
  const settings = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  };
  const worker = `
const cacheName = "acadesphere-static-v1";
const offline = "/offline.html";
const assets = [offline, "/brand/app-192.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key === "esutsphere-cache-v1" || (key.startsWith("acadesphere-static-") && key !== cacheName))
      .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match(offline)));
  } else if (assets.includes(url.pathname) && !url.search) {
    event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
  }
});
self.addEventListener("notificationclick", event => {
  event.stopImmediatePropagation();
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/notifications"));
});
const config = ${JSON.stringify(settings)};
if (config.apiKey && config.projectId && config.appId && config.messagingSenderId) {
  try {
    importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js",
                  "https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js");
    firebase.initializeApp(config);
    firebase.messaging().onBackgroundMessage(payload => {
      if (!payload.notification && payload.data?.title) {
        return self.registration.showNotification(payload.data.title, {
          body: payload.data.body || "", icon: "/brand/app-192.png"
        });
      }
    });
  } catch { /* Keep the offline page available if messaging is unsupported. */ }
}`;
  return new Response(worker, { headers: {
    "Content-Type": "application/javascript; charset=UTF-8",
    "Cache-Control": "no-cache, must-revalidate",
    "Service-Worker-Allowed": "/",
  } });
}
