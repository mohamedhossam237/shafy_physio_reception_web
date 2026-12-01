import React from 'react';
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { getPrescriptionVideoUrl, normalizeVideoUrl } from './exerciseService';

const number = new Intl.NumberFormat('ar-EG');
const date = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Qatar',
});
const styles = StyleSheet.create({
  page: { fontFamily: 'PlexArabic', fontSize: 11, color: '#183149', paddingTop: 43, paddingBottom: 59, paddingHorizontal: 42, backgroundColor: '#ffffff' },
  text: { direction: 'rtl', textAlign: 'right', lineHeight: 1.22 },
  paragraph: { direction: 'rtl', textAlign: 'right', lineHeight: 1.27, marginBottom: 3 },
  topLine: { position: 'absolute', top: 0, left: 0, right: 0, height: 6, backgroundColor: '#0b766b' },
  header: { backgroundColor: '#12344a', color: '#ffffff', padding: 17, borderRadius: 12, marginBottom: 13 },
  center: { fontSize: 11, color: '#bdede3', marginBottom: 4 },
  title: { fontSize: 26, fontWeight: 600, lineHeight: 1.3 },
  info: { backgroundColor: '#eef6f5', borderRadius: 10, padding: 12, marginBottom: 15 },
  metaRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 5 },
  meta: { flex: 1 },
  caption: { fontSize: 9, color: '#436175' },
  value: { fontWeight: 600, fontSize: 12 },
  exercise: { borderBottomWidth: 1, borderBottomColor: '#dbe8eb', marginBottom: 14, paddingBottom: 14 },
  headingRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 8 },
  ordinal: { width: 25, paddingVertical: 2, backgroundColor: '#0b766b', color: '#ffffff', borderRadius: 6, textAlign: 'center', fontWeight: 600 },
  exerciseTitle: { flex: 1, fontSize: 16, fontWeight: 600 },
  dosage: { flexDirection: 'row-reverse', gap: 6, marginBottom: 9 },
  dosageItem: { flex: 1, backgroundColor: '#f3f6f8', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 8 },
  blockTitle: { fontWeight: 600, color: '#0b6b60', marginBottom: 3 },
  pictures: { flexDirection: 'row-reverse', gap: 8, marginTop: 3, marginBottom: 7 },
  picture: { flex: 1, backgroundColor: '#f3f6f8', borderRadius: 8, padding: 7 },
  image: { width: '100%', height: 92, objectFit: 'contain', backgroundColor: '#ffffff' },
  pictureLabel: { textAlign: 'center', marginTop: 4 },
  video: { color: '#075e55', fontWeight: 600, textDecoration: 'underline', paddingVertical: 4 },
  footer: { position: 'absolute', top: 785, left: 42, right: 42, borderTopWidth: 1, borderTopColor: '#dbe8eb', paddingTop: 6, flexDirection: 'row-reverse', justifyContent: 'space-between', color: '#436175', fontSize: 9 },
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

function Notes({ title, text }) {
  if (!text?.trim()) return null;
  return (
    <View wrap={text.length > 420}>
      <Text minPresenceAhead={20} style={[styles.text, styles.blockTitle]}>{title}</Text>
      <Text style={styles.paragraph}>{text.trim()}</Text>
    </View>
  );
}

function Exercise({ exercise, photos, index }) {
  const video = getPrescriptionVideoUrl(exercise);
  const notes = exercise.prescribedNotes || exercise.clinicalNotes || exercise.notes;
  const instructionLength = (exercise.instructions || []).reduce((total, step) => total + step.length + 30, 0);
  const canSplit = instructionLength + (notes?.length || 0) > 650;
  return (
    <View wrap={canSplit} style={styles.exercise}>
      <View wrap={false} minPresenceAhead={86} style={styles.headingRow}>
        <Text style={styles.ordinal}>{number.format(index + 1)}</Text>
        <Text style={[styles.text, styles.exerciseTitle]}>{exercise.name_ar || exercise.name}</Text>
      </View>
      <View wrap={false} style={styles.dosage}>
        <Meta style={styles.dosageItem} label="المجموعات" value={exercise.prescribedSets || exercise.defaultSets} />
        <Meta style={styles.dosageItem} label="التكرارات" value={exercise.prescribedReps || exercise.defaultReps} />
        <Meta style={styles.dosageItem} label="مدة الثبات" value={exercise.prescribedHoldTime || exercise.defaultHoldTime} />
        <Meta style={styles.dosageItem} label="معدل التمرين" value={exercise.prescribedFrequency || exercise.defaultFrequency} />
      </View>
      {photos.length > 0 && (
        <View wrap={false} style={styles.pictures}>
          {photos.map(({ src, image }, i) => {
            const label = i === 0 ? 'وضع البداية' : 'وضع الحركة';
            return (
              <View key={`${i}-${src}`} style={styles.picture}>
                {image ? (
                  <>
                    <Image src={image} cache={false} style={styles.image} />
                    <Text style={[styles.text, styles.caption, styles.pictureLabel]}>{label}</Text>
                  </>
                ) : (
                  <Link src={src} style={[styles.text, styles.video, styles.pictureLabel]}>{`صورة ${label}`}</Link>
                )}
              </View>
            );
          })}
        </View>
      )}
      {exercise.instructions?.length > 0 && (
        <View>
          <Text minPresenceAhead={20} style={[styles.text, styles.blockTitle]}>طريقة الأداء</Text>
          {exercise.instructions.map((step, i) => (
            <Text key={i} style={styles.paragraph}>{`${number.format(i + 1)}. ${step}`}</Text>
          ))}
        </View>
      )}
      <Notes title="ملاحظات التمرين" text={notes} />
      {video && <Link src={video} style={[styles.text, styles.video]}>مشاهدة فيديو التمرين</Link>}
    </View>
  );
}

export function ExercisePrescriptionDocument({ program, photos, createdAt }) {
  return (
    <Document title="برنامج التأهيل المنزلي" language="ar" author={program.centerName || 'شافي'} creationDate={createdAt}>
      <Page size="A4" style={styles.page}>
        <View fixed style={styles.topLine} />
        <View fixed style={styles.footer}>
          <Text>برنامج التأهيل المنزلي</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
        <View wrap={false} style={styles.header}>
          <Text style={[styles.text, styles.center]}>{program.centerName || 'مركز شافي للعلاج الطبيعي'}</Text>
          <Text style={[styles.text, styles.title]}>برنامج التأهيل المنزلي</Text>
        </View>
        <View style={styles.info}>
          <View wrap={false} style={styles.metaRow}>
            <Meta style={styles.meta} label="المريض" value={program.patientName?.trim() || 'المريض العزيز'} />
            <Meta style={styles.meta} label="أُعدّ بواسطة" value={program.doctorName || 'فريق العلاج الطبيعي'} />
            <Meta style={styles.meta} label="التاريخ" value={date.format(createdAt)} />
          </View>
          <Notes title="التشخيص" text={program.diagnosis} />
          <Notes title="تعليمات عامة" text={program.generalNotes} />
        </View>
        {program.exercises.map((exercise, index) => (
          <Exercise key={exercise.id} exercise={exercise} photos={photos[index]} index={index} />
        ))}
      </Page>
    </Document>
  );
}

export function registerPrescriptionFont(directory) {
  Font.register({
    family: 'PlexArabic',
    fonts: [
      { src: `${directory}/IBMPlexSansArabic-Regular.ttf`, fontWeight: 400 },
      { src: `${directory}/IBMPlexSansArabic-SemiBold.ttf`, fontWeight: 600 },
    ],
  });
}

async function loadPhoto(rawUrl) {
  const src = normalizeVideoUrl(rawUrl);
  if (!src) return null;

  try {
    const response = await fetch(src, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(7000) });
    if (response.ok && /^image\/(jpeg|png)\b/i.test(response.headers.get('content-type') || '')) {
      return { src, image: await response.blob() };
    }
  } catch {
    // Keep the original image available as a link if the catalog cannot be reached.
  }
  return { src, image: null };
}

export async function buildExercisePrescriptionPdf(program) {
  registerPrescriptionFont(`${window.location.origin}/fonts`);
  const photos = await Promise.all(program.exercises.map(async (exercise) => {
    const images = await Promise.all((exercise.images || []).slice(0, 2).map(loadPhoto));
    return images.filter(Boolean);
  }));
  return pdf(<ExercisePrescriptionDocument program={program} photos={photos} createdAt={new Date()} />).toBlob();
}
