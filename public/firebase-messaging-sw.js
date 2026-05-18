importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// Initialize the Firebase app in the service worker by passing in
// your app's Firebase config object.
// https://firebase.google.com/docs/web/setup#config-object
// We need the config from environment variables, but since this is a static file,
// we usually use a query parameter setup or fetch from an API, OR just put placeholder
// for the user to fill out. Wait, since it's Next.js, we can't easily inject process.env here.
// But we can fetch it or hardcode the initialization.
// Since we don't know the exact config, I'll write a generic init that expects the client 
// to pass the config, or instruct the user to update this.

const firebaseConfig = {
  // Replace these with your project's configuration
  // You will need to hardcode your config here since process.env doesn't work in standard service workers
  // or use a bundler plugin to inject them.
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function(payload) {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/logo.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
