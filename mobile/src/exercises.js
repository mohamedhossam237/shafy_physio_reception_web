import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { useExercisePatients } from '../../lib/reception/useExercisePatients';
import { useExercises } from '../../lib/reception/useExercises';
import {
  CATEGORIES, DIFFICULTY_LEVELS, EQUIPMENT_OPTIONS, MUSCLE_GROUPS,
  translateEquipment, translateForce, translateLevel, translateMechanic, translateMuscle,
} from '../../lib/exerciseService';
import { Action, Badge, Card, Choose, Copy, Detail, Empty, Feedback, Field, Icon, Page, Row, Sheet, palette } from './ui';
import { createExercisePrescriptionPdf } from './exercisePrescriptionPdf';

function ExerciseImage({ uri, name, large, onPress }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return <View style={styles.placeholder}><Icon name="fitness-outline" size={34} /></View>;
  }
  const image = (
    <Image
      source={{ uri }} style={large ? styles.largeImage : styles.image}
      resizeMode="contain" accessibilityLabel={name} onError={() => setFailed(true)}
    />
  );
  return onPress ? (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={`تكبير صورة ${name}`} onPress={onPress}>{image}</Pressable>
  ) : image;
}

function ExerciseCard({ item, controller: e }) {
  const [imageIndex, setImageIndex] = useState(0);
  const name = item.name_ar || item.name;
  const selected = e.selectedExercises.some(exercise => exercise.id === item.id);
  return (
    <Card>
      <ExerciseImage key={imageIndex} uri={item.images?.[imageIndex]} name={name} onPress={() => e.setSelectedExerciseForModal(item)} />
      <Copy kind="heading">{name}</Copy>
      <Row>
        <Badge>{translateLevel(item.level)}</Badge>
        <Badge>{translateMuscle(item.muscle_group)}</Badge>
      </Row>
      <Detail label="المعدات" value={translateEquipment(item.equipment)} />
      <Detail label="الجرعة المقترحة" value={`${item.defaultSets} × ${item.defaultReps}`} />
      <Row>
        {item.images?.length > 1 && (
          <Action icon="images-outline" onPress={() => setImageIndex((imageIndex + 1) % item.images.length)}>
            {imageIndex === 0 ? 'الوضع التالي' : 'تبديل الوضع'}
          </Action>
        )}
        <Action onPress={() => e.setSelectedExerciseForModal(item)}>التفاصيل</Action>
        <Action tone={selected ? 'danger' : 'primary'} icon={selected ? 'remove' : 'add'} onPress={() => e.handleToggleExercise(item)}>
          {selected ? 'إزالة من البرنامج' : 'إضافة للبرنامج'}
        </Action>
      </Row>
    </Card>
  );
}

function ExerciseDetails({ item, controller: e }) {
  const name = item.name_ar || item.name;
  const selected = e.selectedExercises.some(exercise => exercise.id === item.id);
  return (
    <Sheet title={name} close={() => e.setSelectedExerciseForModal(null)}>
      <Page>
        {item.images?.map((uri, index) => (
          <Card key={`${uri}:${index}`}>
            <Copy kind="label">{index === 0 ? 'وضع البداية' : `وضع الحركة ${index}`}</Copy>
            <ExerciseImage uri={uri} name={name} large />
          </Card>
        ))}
        <Card>
          <Detail label="المستوى" value={translateLevel(item.level)} />
          <Detail label="العضلة الأساسية" value={translateMuscle(item.muscle_group)} />
          <Detail label="العضلات المساعدة" value={item.secondary_muscles?.map(translateMuscle).join('، ')} />
          <Detail label="المعدات" value={translateEquipment(item.equipment)} />
          <Detail label="طريقة الحركة" value={translateMechanic(item.mechanic)} />
          <Detail label="نوع الجهد" value={translateForce(item.force)} />
          <Detail label="الجرعة المقترحة" value={`${item.defaultSets} × ${item.defaultReps}`} />
        </Card>
        <Card>
          <Copy kind="heading">طريقة الأداء</Copy>
          {item.instructions?.map((text, index) => <Copy key={index}>{`${index + 1}. ${text}`}</Copy>)}
          {item.clinicalNotes && <Copy kind="muted">{item.clinicalNotes}</Copy>}
        </Card>
        <Action tone={selected ? 'danger' : 'primary'} onPress={() => e.handleToggleExercise(item)}>
          {selected ? 'إزالة من البرنامج' : 'إضافة للبرنامج'}
        </Action>
      </Page>
    </Sheet>
  );
}

function ProgramExercise({ item, controller: e }) {
  const [showPresets, setShowPresets] = useState(false);
  const fields = [
    ['المجموعات', 'prescribedSets'], ['التكرارات', 'prescribedReps'],
    ['مدة الثبات', 'prescribedHoldTime'], ['التكرار الأسبوعي أو اليومي', 'prescribedFrequency'],
    ['التعليمات والاحتياطات', 'prescribedNotes'],
  ];
  return (
    <Card>
      <Copy kind="heading">{item.name_ar || item.name}</Copy>
      {fields.map(([label, field]) => (
        <Field key={field} label={label} value={item[field]} multiline={field === 'prescribedNotes'} onChange={value => e.handleUpdateExerciseParam(item.id, field, value)} />
      ))}
      <Field
        label="رابط فيديو شرح التمرين (مطلوب)"
        value={item.prescribedVideoUrl}
        onChange={value => e.handleUpdateExerciseParam(item.id, 'prescribedVideoUrl', value)}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        ltr
      />
      <Row>
        <Action onPress={() => setShowPresets(!showPresets)}>{showPresets ? 'إخفاء الاقتراحات' : 'الجرعات والاحتياطات الجاهزة'}</Action>
        <Action tone="danger" icon="trash-outline" onPress={() => e.handleToggleExercise(item)}>إزالة التمرين</Action>
      </Row>
      {showPresets && (
        <>
          <Row>
            {e.DOSAGE_PRESETS.map(preset => <Action key={preset.label} onPress={() => e.handleApplyDosagePreset(item.id, preset)}>{preset.label}</Action>)}
          </Row>
          <Choose label="التكرار المقترح" value={item.prescribedFrequency} options={e.FREQUENCY_PRESETS} onChange={frequency => e.handleApplyFrequencyPreset(item.id, frequency)} />
          <Row>
            {e.PRECAUTION_PRESETS.map(note => <Action key={note} onPress={() => e.handleAppendPrecautionNote(item.id, note)}>{note}</Action>)}
          </Row>
        </>
      )}
    </Card>
  );
}

function SharePrescriptionPdf({ program, onSave }) {
  const [fileUri, setFileUri] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function sharePdf() {
    setBusy(true);
    setError('');
    try {
      if (!await isAvailableAsync()) {
        setError('مشاركة الملفات غير متاحة على هذا الجهاز. يمكنك إرسال الروشتة كنص عبر واتساب.');
        return;
      }
      let uri = fileUri;
      if (!uri) {
        uri = await createExercisePrescriptionPdf(program);
        if (!active.current) return;
        await onSave();
        if (!active.current) return;
        setFileUri(uri);
      }
      await shareAsync(uri, {
        mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'مشاركة برنامج التأهيل المنزلي',
      });
    } catch (err) {
      if (active.current) setError(err.userMessage || 'تعذّر تجهيز ملف PDF أو مشاركته. حاول مرة أخرى.');
    } finally {
      if (active.current) setBusy(false);
    }
  }

  return (
    <Card>
      <Action icon="document-text-outline" tone="primary" onPress={sharePdf} busy={busy}>
        {fileUri ? 'مشاركة ملف PDF' : 'حفظ ومشاركة PDF'}
      </Action>
      <Copy kind="muted">اختَر واتساب والمريض من قائمة المشاركة.</Copy>
      {!!error && <Feedback error message={error} />}
    </Card>
  );
}

function Program({ controller: e, patients }) {
  const close = () => {
    if (e.showPreviewModal) e.setShowPreviewModal(false);
    else e.setIsPrescriptionDrawerOpen(false);
  };
  return (
    <Sheet title={e.showPreviewModal ? 'معاينة رسالة واتساب' : 'برنامج التأهيل المنزلي'} close={close}>
      {e.showPreviewModal ? (
        <Page>
          <SharePrescriptionPdf program={e.program} onSave={e.handleSavePdf} />
          <Card><Copy>{e.previewMessageText}</Copy></Card>
          <Action icon="copy-outline" onPress={e.handleCopyMessage}>نسخ نص البرنامج</Action>
          <Action icon="logo-whatsapp" tone="primary" busy={e.savingPrescription} onPress={e.handleSendWhatsApp}>فتح واتساب للإرسال</Action>
          <Action onPress={close}>العودة إلى البرنامج</Action>
        </Page>
      ) : (
        <Page>
          <Feedback message={e.toastMsg} />
          <Card>
            <Copy kind="heading">بيانات المريض</Copy>
            <Choose
              label="اختيار من سجل المرضى" value={e.patientId} searchable
              options={patients.map(item => ({ id: item.id, label: `${item.name || item.name_ar || item.patientName || 'مريض'} · ${item.phone || item.mobile || 'بدون هاتف'}` }))}
              onChange={e.handleSelectPatientDropdown}
            />
            <Field label="اسم المريض" value={e.patientName} onChange={value => { e.setPatientName(value); e.setPatientId(null); }} />
            <Field label="رقم واتساب" value={e.patientPhone} onChange={e.setPatientPhone} ltr keyboardType="phone-pad" />
            <Field label="التشخيص" value={e.diagnosis} onChange={e.setDiagnosis} />
            <Field label="تعليمات عامة" value={e.generalNotes} onChange={e.setGeneralNotes} multiline />
          </Card>
          {!e.selectedExercises.length && <Empty>أضف تمارين من المكتبة لإعداد البرنامج</Empty>}
          {e.selectedExercises.map(item => <ProgramExercise key={item.id} item={item} controller={e} />)}
          <Row>
            <Action icon="eye-outline" disabled={!e.selectedExercises.length} onPress={e.handleOpenPreviewModal}>معاينة الرسالة</Action>
            <Action icon="copy-outline" disabled={!e.selectedExercises.length} onPress={e.handleCopyMessage}>نسخ</Action>
            <Action icon="logo-whatsapp" tone="primary" disabled={!e.selectedExercises.length} busy={e.savingPrescription} onPress={e.handleSendWhatsApp}>فتح واتساب</Action>
          </Row>
        </Page>
      )}
    </Sheet>
  );
}

export function Exercises({ router }) {
  const p = useExercisePatients(router);
  const e = useExercises({
    initialPatient: p.initialPatient, patientsList: p.patientsList, currentDoctorName: p.profile?.name_ar || p.profile?.name,
    currentDoctorUid: p.user?.uid, centerName: p.centerName, centerId: p.centerId, openProgramOnAdd: false,
  });
  const [showFilters, setShowFilters] = useState(false);
  return (
    <>
      <Page
        items={e.exercises}
        empty={<Empty busy={e.loading}>لم نجد تمارين بهذه المواصفات</Empty>}
        renderItem={({ item }) => <ExerciseCard item={item} controller={e} />}
        footer={e.hasMore && <Action busy={e.loadingMore} onPress={e.handleLoadMore}>عرض المزيد من التمارين</Action>}
      >
        <Action tone="primary" icon="reader-outline" onPress={() => e.setIsPrescriptionDrawerOpen(true)}>
          برنامج التأهيل ({e.selectedExercises.length})
        </Action>
        <Feedback message={e.errorMsg || e.toastMsg} error={!!e.errorMsg} />
        <Card>
          <Field placeholder="ابحث باسم التمرين أو العضلة" value={e.searchQuery} onChange={e.setSearchQuery} />
          <Row>
            <Action icon="filter-outline" onPress={() => setShowFilters(!showFilters)}>{showFilters ? 'إخفاء الفلاتر' : 'الفلاتر'}</Action>
            {e.hasActiveFilters && <Action onPress={e.handleResetFilters}>إعادة ضبط الفلاتر</Action>}
            <Badge>{e.totalCount} تمرين</Badge>
          </Row>
          {showFilters && (
            <>
              <Choose label="المنطقة" value={e.selectedMuscle} onChange={e.setSelectedMuscle} options={MUSCLE_GROUPS} />
              <Choose label="المعدات" value={e.selectedEquipment} onChange={e.setSelectedEquipment} options={EQUIPMENT_OPTIONS} />
              <Choose label="نوع التمرين" value={e.selectedCategory} onChange={e.setSelectedCategory} options={CATEGORIES} />
              <Choose label="مستوى الصعوبة" value={e.selectedLevel} onChange={e.setSelectedLevel} options={DIFFICULTY_LEVELS} />
            </>
          )}
        </Card>
      </Page>
      {e.selectedExerciseForModal && <ExerciseDetails item={e.selectedExerciseForModal} controller={e} />}
      {e.isPrescriptionDrawerOpen && <Program controller={e} patients={p.patientsList} />}
    </>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 175, borderRadius: 12, backgroundColor: palette.soft },
  largeImage: { width: '100%', height: 260, borderRadius: 12, backgroundColor: palette.soft },
  placeholder: { height: 120, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.soft },
});
