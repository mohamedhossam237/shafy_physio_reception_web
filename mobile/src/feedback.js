import { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import { HIGH_PAIN, subscribePatientFeedback } from '../../lib/patientFeedback';
import { Action, Card, Copy, More, Row, palette } from './ui';

export function usePatientFeedback() {
  const { centerId, centerDoctors } = useAuth();
  const key = (centerDoctors || []).map(d => d.uid || d.id).filter(Boolean).slice(0, 30).join(',');
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!centerId && !key) return undefined;
    return subscribePatientFeedback(db, { centerId, doctorIds: key ? key.split(',') : [] }, setItems);
  }, [centerId, key]);
  return items;
}

export function PatientFeedback() {
  const items = usePatientFeedback();
  const since = useMemo(() => Date.now() - 2 * 24 * 60 * 60 * 1000, []);
  if (!items.length) return null;
  const urgent = items.filter(item => item.at >= since && item.pain >= HIGH_PAIN).length;
  return (
    <More
      key={urgent ? 'urgent' : 'calm'}
      defaultOpen={urgent > 0}
      title={urgent ? `⚠️ ${urgent} مريض بيشتكي من ألم شديد` : 'آراء المرضى من البوابة'}
    >
      {items.slice(0, 5).map(item => (
        <Card key={item.key}>
          <Row>
            <View style={{ flex: 1 }}>
              <Copy kind="heading">{item.name}</Copy>
              <Copy kind="muted">{[item.pain !== null && `الألم ${item.pain}/10`, item.at && new Date(item.at).toISOString().slice(0, 10)].filter(Boolean).join(' · ')}</Copy>
            </View>
            {item.phone ? <Action compact tone={item.pain >= HIGH_PAIN ? 'danger' : 'soft'} icon="call-outline" onPress={() => Linking.openURL(`tel:${item.phone}`).catch(() => {})}>اتصال</Action> : null}
          </Row>
          {item.note ? <Copy style={{ color: palette.ink }}>{item.note}</Copy> : null}
        </Card>
      ))}
    </More>
  );
}
