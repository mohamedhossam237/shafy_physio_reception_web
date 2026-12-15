// Booking alerts for the reception desk, like the Shafy assistant app: a live Firestore
// listener raises a phone notification for every new booking made after sign-in
// (from the doctor app, the patient app or another desk) and for cancellations.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { format12h } from '../../lib/utils';
import { HIGH_PAIN, subscribePatientFeedback } from '../../lib/patientFeedback';

const CHANNEL_ID = 'bookings';
// When the listener was last alive, so bookings made while the app was closed are reported on the next open.
const SEEN_KEY = 'reception.alerts.lastSeen';
const CATCH_UP_MS = 24 * 60 * 60 * 1000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function initNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'الحجوزات',
      description: 'تنبيهات الحجوزات الجديدة والإلغاءات',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 200, 250],
      lightColor: '#643bb6',
      sound: 'default',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

function millis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

async function present(alert) {
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: alert.key,
      content: {
        title: alert.title,
        body: alert.body,
        data: { path: alert.path, appointmentId: alert.appointmentId },
        color: '#643bb6',
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
  } catch (error) {
    console.warn('Notification failed:', error);
  }
}

// Lets the receptionist confirm that this phone shows and sounds alerts.
export async function sendTestNotification() {
  const granted = await initNotifications();
  if (!granted) return false;
  await present({ key: `test-${Date.now()}`, title: 'تنبيه تجريبي من شافي', body: 'الإشعارات شغالة على الموبايل ده.', path: '/' });
  return true;
}

function describe(appointment) {
  const when = [appointment.date, appointment.time && format12h(appointment.time)].filter(Boolean).join(' · ');
  return [appointment.patientName || 'مريض', when, appointment.doctorName].filter(Boolean).join(' — ');
}

/**
 * Listens to the center's appointments while signed in. Returns the in-app alert
 * list (newest first) with an unread count for the header bell.
 */
export function useBookingAlerts({ user, selfName, centerId, centerDoctors, onOpen }) {
  const [alerts, setAlerts] = useState([]);
  const [unread, setUnread] = useState(0);
  const [allowed, setAllowed] = useState(true);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const doctorIds = (centerDoctors || []).map(d => d.uid || d.id).filter(Boolean).slice(0, 30);
  const doctorKey = doctorIds.join(',');

  useEffect(() => {
    if (!user) return undefined;
    initNotifications().then(setAllowed).catch(() => {});
    const response = Notifications.addNotificationResponseReceivedListener(event => {
      const path = event.notification.request.content.data?.path;
      if (path) onOpenRef.current?.(path);
    });
    return () => response.remove();
  }, [user]);

  useEffect(() => {
    if (!user || (!centerId && !doctorKey)) return undefined;
    let since = Date.now();
    let stops = [];
    let stopped = false;
    const known = new Map();
    const remember = () => AsyncStorage.setItem(SEEN_KEY, String(Date.now())).catch(() => {});
    const raise = (alert) => {
      setAlerts(previous => previous.some(item => item.key === alert.key) ? previous : [alert, ...previous].slice(0, 50));
      setUnread(count => count + 1);
      present(alert);
    };
    const handle = (snapshot) => {
      snapshot.docChanges().forEach(change => {
        const data = change.doc.data();
        const id = change.doc.id;
        const previous = known.get(id);
        known.set(id, data.status || 'pending');
        if (change.type === 'added' && previous === undefined) {
          const created = millis(data.createdAt);
          if (created > since - 5000 && data.bookedByUid !== user.uid) {
            raise({
              key: `new-${id}`, appointmentId: id, at: Date.now(), kind: 'new',
              title: data.status === 'pending' || !data.status ? 'حجز جديد بانتظار التأكيد' : 'حجز جديد',
              body: describe(data),
              path: data.status === 'pending' || !data.status ? '/notifications' : '/',
            });
          }
        } else if (change.type === 'modified' && previous && previous !== 'cancelled' && data.status === 'cancelled'
          && (!data.updatedByReceptionist || data.updatedByReceptionist !== selfName)) {
          raise({
            key: `cancel-${id}-${Date.now()}`, appointmentId: id, at: Date.now(), kind: 'cancelled',
            title: 'تم إلغاء حجز', body: describe(data), path: '/appointments',
          });
        }
      });
    };
    const sources = [];
    if (centerId) {
      sources.push(query(collection(db, 'appointments'), where('centerId', '==', centerId)));
      sources.push(query(collection(db, 'appointments'), where('center_id', '==', centerId)));
    }
    if (doctorIds.length) {
      sources.push(query(collection(db, 'appointments'), where('doctorId', 'in', doctorIds)));
    }
    const listen = async () => {
      const seen = Number(await AsyncStorage.getItem(SEEN_KEY).catch(() => 0)) || 0;
      if (stopped) return;
      if (seen) since = Math.max(seen, Date.now() - CATCH_UP_MS);
      stops = sources.map(source => onSnapshot(source, snapshot => { handle(snapshot); remember(); }, error => console.warn('Booking listener:', error?.message)));
      // feedback the patient sends from the QR home portal
      const seenFeedback = new Set();
      stops.push(subscribePatientFeedback(db, { centerId, doctorIds }, items => {
        items.filter(item => item.at > since && !seenFeedback.has(item.key)).forEach(item => {
          seenFeedback.add(item.key);
          const urgent = item.pain >= HIGH_PAIN;
          raise({
            key: `feedback-${item.key}`, at: item.at, kind: 'feedback',
            title: urgent ? `ألم شديد ${item.pain}/10 من مريض` : 'رأي جديد من بوابة المريض',
            body: [item.name, item.pain !== null && `الألم ${item.pain}/10`, item.note].filter(Boolean).join(' — '),
            path: '/',
          });
        });
      }));
    };
    listen();
    const heartbeat = setInterval(remember, 60000);
    return () => { stopped = true; clearInterval(heartbeat); stops.forEach(stop => stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, selfName, centerId, doctorKey]);

  const markRead = useCallback(() => {
    setUnread(0);
    Notifications.setBadgeCountAsync(0).catch(() => {});
  }, []);
  const clear = useCallback(() => { setAlerts([]); setUnread(0); }, []);

  return { alerts, unread, allowed, markRead, clear };
}
