// Booking alerts for the reception desk, like the Shafy assistant app: a live Firestore
// listener raises a phone notification for every new booking made after sign-in
// (from the doctor app, the patient app or another desk) and for cancellations.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { format12h } from '../../lib/utils';

const CHANNEL_ID = 'bookings';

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
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const doctorIds = (centerDoctors || []).map(d => d.uid || d.id).filter(Boolean).slice(0, 30);
  const doctorKey = doctorIds.join(',');

  useEffect(() => {
    if (!user) return undefined;
    initNotifications().catch(() => {});
    const response = Notifications.addNotificationResponseReceivedListener(event => {
      const path = event.notification.request.content.data?.path;
      if (path) onOpenRef.current?.(path);
    });
    return () => response.remove();
  }, [user]);

  useEffect(() => {
    if (!user || (!centerId && !doctorKey)) return undefined;
    const startedAt = Date.now();
    const known = new Map();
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
          if (created > startedAt - 5000 && data.bookedByUid !== user.uid) {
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
    const stops = sources.map(source => onSnapshot(source, handle, error => console.warn('Booking listener:', error?.message)));
    return () => stops.forEach(stop => stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, selfName, centerId, doctorKey]);

  const markRead = useCallback(() => {
    setUnread(0);
    Notifications.setBadgeCountAsync(0).catch(() => {});
  }, []);
  const clear = useCallback(() => { setAlerts([]); setUnread(0); }, []);

  return { alerts, unread, markRead, clear };
}
