import React, { useMemo, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { formatCurrency } from '../../lib/utils';
import { Action, Card, Copy, Row, palette } from './ui';
import { printReport } from './reception';

const PORTAL_BASE_URL = 'https://shafy-physio-reception-web.vercel.app';

export function MobileReceptionPowerCard({ appointments = [], centerName = 'مركز شافي للعلاج الطبيعي' }) {
  const [selectedPatient, setSelectedPatient] = useState(null);

  const cashBreakdown = useMemo(() => {
    const totals = { cash: 0, card: 0, instapay: 0, wallet: 0, total: 0 };
    appointments.forEach((a) => {
      const amt = Number(a.paidAmount || a.amountPaid || (a.paid ? a.totalCost || a.fees || 0 : 0));
      if (!amt) return;
      const m = String(a.paymentMethod || 'cash').toLowerCase();
      if (m.includes('card') || m.includes('فيزا')) totals.card += amt;
      else if (m.includes('insta') || m.includes('إنستا')) totals.instapay += amt;
      else if (m.includes('wallet') || m.includes('محفظة')) totals.wallet += amt;
      else totals.cash += amt;
      totals.total += amt;
    });
    return totals;
  }, [appointments]);

  const delayedWaiting = useMemo(() => {
    const now = Date.now();
    return appointments.filter((a) => {
      const st = String(a.status || '').toLowerCase();
      if (st !== 'waiting' && st !== 'arrived') return false;
      const t = a.checkedInAt ? Date.parse(a.checkedInAt) : null;
      return t && now - t >= 15 * 60000;
    });
  }, [appointments]);

  const firstWithPatient = selectedPatient || appointments.find((a) => a.patientId);
  const portalUrl = firstWithPatient?.patientId
    ? `${PORTAL_BASE_URL}/patient-portal/${firstWithPatient.patientId}`
    : '';
  const qrUrl = portalUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(portalUrl)}`
    : '';

  const handlePrintShiftCloseout = () => {
    printReport({
      title: 'تقرير تقفيل الوردية اليومي',
      center: centerName,
      date: new Date().toISOString().slice(0, 10),
      sections: [
        {
          label: 'ملخص التحصيل حسب طريقة الدفع',
          columns: ['طريقة الدفع', 'المبلغ'],
          rows: [
            ['كاش (Cash)', formatCurrency(cashBreakdown.cash)],
            ['فيزا (Card)', formatCurrency(cashBreakdown.card)],
            ['إنستاباي (InstaPay)', formatCurrency(cashBreakdown.instapay)],
            ['محفظة إلكترونية', formatCurrency(cashBreakdown.wallet)],
            ['الإجمالي الكلي', formatCurrency(cashBreakdown.total)],
          ],
        },
      ],
    });
  };

  return (
    <Card style={styles.wrap}>
      <Copy kind="heading" style={styles.title}>⚡ أدوات الاستقبال السريعة (تقفيل الوردية + QR المريض)</Copy>

      {delayedWaiting.length > 0 && (
        <View style={styles.alertBox}>
          <Copy style={styles.alertText}>
            ⚠️ تنبيه انتظار: يوجد {delayedWaiting.length} مرضى تجاوز انتظارهم 15 دقيقة بالصالة!
          </Copy>
        </View>
      )}

      <View style={styles.cashBox}>
        <Copy kind="label" style={styles.cashLine}>
          💰 كاش: {formatCurrency(cashBreakdown.cash)} · فيزا: {formatCurrency(cashBreakdown.card)} · إنستاباي: {formatCurrency(cashBreakdown.instapay)}
        </Copy>
        <Copy kind="heading" style={styles.cashTotal}>
          إجمالي تحصيل الوردية: {formatCurrency(cashBreakdown.total)}
        </Copy>
      </View>

      <Row style={styles.actionsRow}>
        <Action compact icon="print-outline" onPress={handlePrintShiftCloseout}>
          طباعة تقفيل الوردية
        </Action>
        {firstWithPatient?.patientId && (
          <Action
            compact
            tone="primary"
            icon="qr-code-outline"
            onPress={() => setSelectedPatient((prev) => (prev ? null : firstWithPatient))}
          >
            {selectedPatient ? 'إخفاء QR المريض' : 'QR بوابة المريض'}
          </Action>
        )}
      </Row>

      {selectedPatient && qrUrl ? (
        <View style={styles.qrBox}>
          <Image source={{ uri: qrUrl }} style={styles.qrImg} />
          <Copy kind="label" style={{ textAlign: 'center', marginTop: 6 }}>
            بوابة التمارين المنزلية: {selectedPatient.patientName || 'المريض'}
          </Copy>
          <Action
            compact
            tone="whatsapp"
            icon="logo-whatsapp"
            onPress={() => {
              const phone = String(selectedPatient.patientPhone || selectedPatient.patientMobile || '').replace(/[^0-9]/g, '');
              Linking.openURL(
                `https://wa.me/${phone}?text=${encodeURIComponent(
                  `مرحباً أ/ ${selectedPatient.patientName || ''} 🌸 ده رابط بوابتك الشخصية لتمارين التأهيل المنزلي من ${centerName}:\n${portalUrl}`
                )}`
              );
            }}
          >
            إرسال رابط البوابة واتساب
          </Action>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontSize: 15, color: palette.ink },
  alertBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fca5a5', borderRadius: 12, padding: 10 },
  alertText: { color: '#b91c1c', fontWeight: '800', fontSize: 13 },
  cashBox: { backgroundColor: '#f5f3ff', borderRadius: 12, padding: 10, gap: 4 },
  cashLine: { color: '#5b21b6', fontSize: 12 },
  cashTotal: { color: '#4c1d95', fontSize: 15 },
  actionsRow: { flexWrap: 'wrap', gap: 8 },
  qrBox: { alignItems: 'center', padding: 12, backgroundColor: '#f8fafc', borderRadius: 14, gap: 8 },
  qrImg: { width: 150, height: 150, borderRadius: 10 },
});
