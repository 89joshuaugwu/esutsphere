import { useState, useEffect } from 'react';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { db } from '@/lib/firebase';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { useAuth } from './useAuth';
import toast from 'react-hot-toast';

export function useFCM() {
  const { user } = useAuth();
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermissionAndGetToken = async () => {
    if (!user) return null;
    try {
      const supported = await isSupported();
      if (!supported) {
        toast.error("Push notifications are not supported in this browser.");
        return null;
      }

      const permissionResult = await Notification.requestPermission();
      setPermission(permissionResult);

      if (permissionResult === 'granted') {
        const messaging = getMessaging();
        // NOTE: User must provide a VAPID key in the env variable NEXT_PUBLIC_FIREBASE_VAPID_KEY
        const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
        if (!vapidKey) {
          console.warn("No VAPID key found. Push notifications will not work until NEXT_PUBLIC_FIREBASE_VAPID_KEY is set.");
          toast.error("Push notifications configuration missing (VAPID key).");
          return null;
        }

        const currentToken = await getToken(messaging, { vapidKey });
        
        if (currentToken) {
          setFcmToken(currentToken);
          // Save token to firestore
          await updateDoc(doc(db, 'users', user.uid), {
            fcmTokens: arrayUnion(currentToken)
          });
          toast.success("Push notifications enabled!");
          return currentToken;
        } else {
          console.log('No registration token available. Request permission to generate one.');
          return null;
        }
      } else {
        toast.error("Notification permission denied.");
        return null;
      }
    } catch (err) {
      console.error('An error occurred while retrieving token. ', err);
      toast.error("Failed to setup notifications.");
      return null;
    }
  };

  useEffect(() => {
    let unsubscribe = () => {};
    const setupListener = async () => {
      const supported = await isSupported();
      if (supported && permission === 'granted') {
        const messaging = getMessaging();
        unsubscribe = onMessage(messaging, (payload) => {
          console.log('Message received. ', payload);
          if (payload.notification) {
            toast(payload.notification.title || "New Notification", {
              icon: payload.notification.image ? <img src={payload.notification.image} className="w-8 h-8 rounded-full" /> : '🔔',
            });
          }
        });
      }
    };
    setupListener();
    return () => unsubscribe();
  }, [permission]);

  return { requestPermissionAndGetToken, fcmToken, permission };
}
