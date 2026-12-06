import React from 'react';
import { Document, Font, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { MEAL_SLOTS, portionValues } from './nutritionCatalog';
import { computeProgramNutritionSummary, getGoalLabel } from './nutritionPrescription';

const fmt = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const styles = StyleSheet.create({
  page: {
    fontFamily: 'PlexArabic',
    fontSize: 10.5,
    color: '#183149',
    paddingTop: 38,
    paddingBottom: 52,
    paddingHorizontal: 38,
    backgroundColor: '#ffffff',
  },
  text: { direction: 'rtl', textAlign: 'right', lineHeight: 1.25 },
  paragraph: { direction: 'rtl', textAlign: 'right', lineHeight: 1.32, marginBottom: 3 },
  topLine: { position: 'absolute', top: 0, left: 0, right: 0, height: 6, backgroundColor: '#0b766b' },
  header: { backgroundColor: '#0f3d3e', color: '#ffffff', padding: 16, borderRadius: 12, marginBottom: 12 },
  center: { fontSize: 10.5, color: '#a7f3d0', marginBottom: 3 },
  title: { fontSize: 22, fontWeight: 600, lineHeight: 1.3 },
  info: { backgroundColor: '#eef6f5', borderRadius: 10, padding: 11, marginBottom: 12 },
  metaRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 5 },
  meta: { flex: 1 },
  caption: { fontSize: 8.5, color: '#436175' },
  value: { fontWeight: 600, fontSize: 11 },
  summaryRow: { flexDirection: 'row-reverse', gap: 6, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#d5e6e4',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  summaryNum: { fontSize: 12, fontWeight: 600, color: '#0b766b', marginTop: 2 },
  mealSection: { marginBottom: 12, borderWidth: 1, borderColor: '#dceae8', borderRadius: 10, padding: 10 },
  mealHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e2efed',
    paddingBottom: 5,
    marginBottom: 7,
  },
  mealTitle: { fontSize: 13.5, fontWeight: 600, color: '#0b5c54' },
  mealMeta: { fontSize: 9, color: '#47626d' },
  foodRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingVertical: 5,
  },
  foodHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  foodName: { fontSize: 11, fontWeight: 600, color: '#13303b' },
  foodAmount: { fontSize: 10, fontWeight: 600, color: '#0b766b' },
  foodMacros: { fontSize: 9, color: '#475569', marginTop: 2 },
  foodNote: { fontSize: 9, color: '#334155', marginTop: 2 },
  notesBox: { backgroundColor: '#f8fcfb', borderRadius: 10, borderWidth: 1, borderColor: '#cfe0df', padding: 10, marginTop: 8 },
  blockTitle: { fontWeight: 600, color: '#0b6b60', marginBottom: 4, fontSize: 11 },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 38,
    right: 38,
    borderTopWidth: 1,
    borderTopColor: '#dbe8eb',
    paddingTop: 6,
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    color: '#436175',
    fontSize: 8.5,
  },
});

function Meta({ label, value, style }) {
  if (!value) return null;
  return (
    <View style={style}>
      <Text style={[styles.text, styles.caption]}>{label}</Text>
      <Text style={[styles.text, styles.value]}>{value}</Text>
    </View>
  );
}

let fontRegistered = false;
function ensureArabicFont() {
  if (fontRegistered || typeof window === 'undefined') return;
  Font.register({
    family: 'PlexArabic',
    fonts: [
      { src: `${window.location.origin}/fonts/IBMPlexSansArabic-Regular.ttf`, fontWeight: 400 },
      { src: `${window.location.origin}/fonts/IBMPlexSansArabic-SemiBold.ttf`, fontWeight: 600 },
    ],
  });
  fontRegistered = true;
}

export function NutritionPrescriptionDocument({ program, createdAt }) {
  const summary = computeProgramNutritionSummary(program.meals);
  const daily = summary.dailyTotals;

  return (
    <Document
      title="روشتة التغذية العلاجية والتأهيل الغذائي"
      language="ar"
      author={program.centerName || 'شافي'}
      creationDate={createdAt}
    >
      <Page size="A4" style={styles.page}>
        <View fixed style={styles.topLine} />
        <View fixed style={styles.footer}>
          <Text>برنامج التغذية العلاجية والتأهيل الغذائي</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>

        <View wrap={false} style={styles.header}>
          <Text style={[styles.text, styles.center]}>{program.centerName || 'مركز شافي للعلاج الطبيعي والتأهيل'}</Text>
          <Text style={[styles.text, styles.title]}>روشتة التغذية العلاجية والتأهيل الغذائي</Text>
        </View>

        <View wrap={false} style={styles.info}>
          <View style={styles.metaRow}>
            <Meta style={styles.meta} label="المريض" value={program.patientName?.trim() || 'المريض العزيز'} />
            <Meta style={styles.meta} label="أُعدّ بواسطة" value={program.doctorName || 'أخصائي التغذية العلاجية'} />
            <Meta style={styles.meta} label="التاريخ" value={dateFmt.format(createdAt)} />
          </View>
          <View style={styles.metaRow}>
            <Meta style={styles.meta} label="الهدف العلاجي" value={getGoalLabel(program.clinicalGoal)} />
            {program.diagnosis ? <Meta style={styles.meta} label="التشخيص / الحالة" value={program.diagnosis} /> : null}
          </View>
        </View>

        <View wrap={false} style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.caption}>السعرات اليومية</Text>
            <Text style={styles.summaryNum}>{daily.energy != null ? `${fmt.format(daily.energy)} سعرة` : '—'}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.caption}>البروتين</Text>
            <Text style={styles.summaryNum}>{daily.protein != null ? `${fmt.format(daily.protein)} جم` : '—'}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.caption}>الكربوهيدرات</Text>
            <Text style={styles.summaryNum}>{daily.carbs != null ? `${fmt.format(daily.carbs)} جم` : '—'}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.caption}>الدهون</Text>
            <Text style={styles.summaryNum}>{daily.fat != null ? `${fmt.format(daily.fat)} جم` : '—'}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.caption}>الماء المستهدف</Text>
            <Text style={styles.summaryNum}>{`${program.waterTargetLiters || 2.5} لتر`}</Text>
          </View>
        </View>

        {MEAL_SLOTS.map((slot) => {
          const items = Array.isArray(program.meals?.[slot.id]) ? program.meals[slot.id] : [];
          if (!items.length) return null;
          const slotTotals = summary.byMeal[slot.id]?.totals;

          return (
            <View key={slot.id} wrap={false} style={styles.mealSection}>
              <View style={styles.mealHeader}>
                <Text style={[styles.text, styles.mealTitle]}>{`${slot.label} (${slot.timeHint})`}</Text>
                <Text style={[styles.text, styles.mealMeta]}>
                  {slotTotals?.energy != null
                    ? `${fmt.format(slotTotals.energy)} سعرة · ${fmt.format(slotTotals.protein || 0)} جم بروتين`
                    : ''}
                </Text>
              </View>
              {items.map((entry, idx) => {
                const p = portionValues(entry.food, Number(entry.amount));
                const note = entry.note?.trim() || entry.food.preparation;
                return (
                  <View key={`${entry.food.id}-${idx}`} style={styles.foodRow}>
                    <View style={styles.foodHeader}>
                      <Text style={[styles.text, styles.foodName]}>{`${idx + 1}. ${entry.food.name}`}</Text>
                      <Text style={[styles.text, styles.foodAmount]}>
                        {`${entry.amount} ${entry.food.packaged ? 'جم/مل' : 'جم'}`}
                      </Text>
                    </View>
                    <Text style={[styles.text, styles.foodMacros]}>
                      {`السعرات: ${p.energy != null ? fmt.format(p.energy) : '—'} | بروتين: ${p.protein != null ? fmt.format(p.protein) : '—'} جم | كارب: ${p.carbs != null ? fmt.format(p.carbs) : '—'} جم | دهون: ${p.fat != null ? fmt.format(p.fat) : '—'} جم`}
                    </Text>
                    {note ? <Text style={[styles.text, styles.foodNote]}>{`ملاحظة: ${note}`}</Text> : null}
                  </View>
                );
              })}
            </View>
          );
        })}

        {program.supplementsNotes?.trim() ? (
          <View wrap={false} style={styles.notesBox}>
            <Text style={[styles.text, styles.blockTitle]}>المكملات والمشروبات الداعمة</Text>
            <Text style={styles.paragraph}>{program.supplementsNotes.trim()}</Text>
          </View>
        ) : null}

        {program.generalNotes?.trim() ? (
          <View wrap={false} style={styles.notesBox}>
            <Text style={[styles.text, styles.blockTitle]}>تعليمات وإرشادات الأخصائي</Text>
            <Text style={styles.paragraph}>{program.generalNotes.trim()}</Text>
          </View>
        ) : null}
      </Page>
    </Document>
  );
}

export async function buildNutritionPrescriptionPdf(program) {
  ensureArabicFont();
  return pdf(<NutritionPrescriptionDocument program={program} createdAt={new Date()} />).toBlob();
}
