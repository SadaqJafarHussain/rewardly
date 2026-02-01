// Firebase Messaging Service Worker
// Place this file in the PUBLIC folder (public/firebase-messaging-sw.js)

importScripts(
  "https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js"
);
importScripts(
  "https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js"
);

// Initialize Firebase in Service Worker
firebase.initializeApp({
  apiKey: "AIzaSyCisdabWoB-kDX6e-fVn6SzJ6TsdCe8ROU",
  authDomain: "social-reqards-webapp.firebaseapp.com",
  projectId: "social-reqards-webapp",
  storageBucket: "social-reqards-webapp.firebasestorage.app",
  messagingSenderId: "186623391588",
  appId: "1:186623391588:web:de704c55b1be5dc639ac71",
});

const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
  console.log("Background message received:", payload);

  const notificationTitle = payload.notification?.title || "ريواردز";
  const notificationOptions = {
    body: payload.notification?.body || "لديك إشعار جديد",
    icon: "/icon-192.png",
    badge: "/badge-72.png",
    tag: payload.data?.tag || "default",
    data: payload.data,
    vibrate: [200, 100, 200],
    actions: [
      { action: "open", title: "فتح التطبيق" },
      { action: "close", title: "إغلاق" },
    ],
    dir: "rtl",
    lang: "ar",
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Handle notification click
self.addEventListener("notificationclick", (event) => {
  console.log("Notification clicked:", event);

  event.notification.close();

  if (event.action === "close") return;

  // Open or focus the app
  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // If app is already open, focus it
        for (const client of clientList) {
          if (
            client.url.includes("social-reqards-webapp") &&
            "focus" in client
          ) {
            return client.focus();
          }
        }
        // Otherwise open new window
        if (clients.openWindow) {
          return clients.openWindow("/");
        }
      })
  );
});
