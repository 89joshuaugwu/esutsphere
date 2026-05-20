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
  apiKey: "AIzaSyAM1nVWNjL29EZx9QLkvZVnKeKDMzUVBZQ",
  authDomain: "esutsphere.firebaseapp.com",
  projectId: "esutsphere",
  storageBucket: "esutsphere.firebasestorage.app",
  messagingSenderId: "48493367725",
  appId: "1:48493367725:web:9774dec47a83b121f31124",
  measurementId: "G-2F3HZRXWDC"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function(payload) {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  
  // FCM automatically displays notifications if the payload contains the 'notification' property.
  // To avoid duplicate notifications, only show custom notifications if payload.notification is NOT present.
  if (!payload.notification) {
    const notificationTitle = payload.data?.title || 'ESUTSphere';
    const notificationOptions = {
      body: payload.data?.body || '',
      icon: payload.data?.senderAvatar || '/logo.png',
      data: payload.data
    };
    self.registration.showNotification(notificationTitle, notificationOptions);
  }
});
