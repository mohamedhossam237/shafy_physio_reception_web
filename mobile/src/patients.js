import { useState } from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import { openWhatsApp } from '../../lib/receptionPlatform';
import { normalizePhoneForWhatsApp } from '../../lib/wapilot';
import { useBooking } from '../../lib/reception/useBooking';
import { usePatients } from '../../lib/reception/usePatients';
import { usePatientRegistration } from '../../lib/reception/usePatientRegistration';
import { PAYMENT_METHODS } from '../../lib/reception/finance';
import { DEFAULT_TIME_SLOTS, FAMILY_RELATIONS, MARITAL_STATUSES, format12h, formatCurrency } from '../../lib/utils';
import { DiscountFields } from './appointments';
import { doctorOptions, packageOptions, roomOptions } from './reception';
import { Action, Avatar, Badge, Card, Chips, Choose, Copy, DateField, Detail, Empty, Feedback, Field, Hero, Icon, IconButton, Page, Row, Sheet, TimeField, Toggle, palette } from './ui';

const withoutPackage = { id: '', label: 'بدون باقة — جلسات منفردة' };
const maritalOptions = [{ id: '', label: 'غير محدد' }, ...MARITAL_STATUSES];
const paymentStatuses = [
  { id: 'paid', label: 'تم التحصيل الآن' },
  { id: 'unpaid', label: 'يدفع بعد الجلسة' },
  { id: 'package', label: 'مخصوم من باقة سابقة' },
];

// One-shot booking dictation: everything is said at once, then the AI parser
// distributes it over the patient, doctor, date and time fields.
function BookingVoiceCard({ b }) {
  const [transcript, setTranscript] = useState('');
  const [filled, setFilled] = useState(null);
  async function apply() {
    setFilled(null);
    const count = await b.applyBookingDictation(transcript);
    setFilled(count);
  }
  return (
    <Card>
      <Copy kind="heading">🎙️ سجّل الحجز كله بالصوت</Copy>
      <Copy kind="muted">
        اضغط المايك وقل البيانات مرة واحدة، مثال: «محمد علي، 35 سنة، مدرس، متزوج، رقمه 01012345678، ساكن في الهرم، عنده خشونة ركبة، بكرة الساعة 5 مع دكتور أحمد».
      </Copy>
      <Field dictation multiline placeholder="النص المُملى سيظهر هنا ويمكنك تعديله..." value={transcript} onChange={setTranscript} />
      <Action tone="primary" icon="sparkles-outline" busy={b.dictationParsing} disabled={!transcript.trim()} onPress={apply}>
        وزّع البيانات على الحقول
      </Action>
      <Feedback message={b.dictationError} error />
      {filled > 0 && !b.dictationError ? <Feedback message={`تم ملء ${filled} حقل — راجع البيانات في كل خطوة قبل التأكيد.`} /> : null}
    </Card>
  );
}

export function Booking({ router }) {
  const b = useBooking(router, { allowWhatsAppFallback: true, apiBaseUrl: PORTAL_BASE_URL });
  const [step, setStep] = useState(0);
  const [validation, setValidation] = useState('');
  const steps = ['المريض', 'الخدمة والموعد', 'الدفع والتأكيد'];
  const serviceOptions = [
    { id: '', label: 'الخدمة الافتراضية لنوع الحجز' },
    ...b.centerServices.map(service => ({
      id: service.id,
      label: `${service.name} · ${service.category || 'خدمة'} · ${formatCurrency(service.price)}`,
    })),
  ];

  function next() {
    const message = step === 0 && !b.patientName.trim()
      ? 'أدخل اسم المريض أو اختره من السجل.'
      : step === 1 && (!b.selectedDoctorId || !b.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) || b.bookedSlots.includes(b.time))
        ? 'اختر الأخصائي وتاريخًا ووقتًا متاحًا.' : '';
    setValidation(message);
    if (!message) setStep(previous => previous + 1);
  }

  return (
    <Page key={step}>
      <Row style={styles.stepper}>
        {steps.map((label, index) => {
          const done = index < step;
          const active = index === step;
          return (
            <Pressable
              key={label} accessibilityRole="button" accessibilityState={{ selected: active, disabled: index > step }}
              disabled={index > step} onPress={() => { setValidation(''); setStep(index); }} style={styles.step}
            >
              <View style={[styles.stepDot, (active || done) && styles.stepDotActive]}>
                {done ? <Icon name="checkmark" size={16} color="#fff" /> : <Copy kind="label" style={[styles.stepNumber, active && styles.stepNumberActive]}>{String(index + 1)}</Copy>}
              </View>
              <Copy kind="label" style={[styles.stepLabel, (active || done) && styles.stepLabelActive]}>{label}</Copy>
              <View style={[styles.stepBar, (active || done) && styles.stepBarActive]} />
            </Pressable>
          );
        })}
      </Row>
      <Feedback message={validation || b.errorMsg} error />
      {step === 0 && <BookingVoiceCard b={b} />}
      {step === 0 && (
        <Card>
          <Copy kind="heading">بيانات المريض</Copy>
          <Field label="البحث عن مريض مسجل" placeholder="اكتب الاسم أو رقم الهاتف" value={b.patientSearch} onChange={b.setPatientSearch} />
          {b.matchingPatients.map(patient => (
            <Pressable
              key={patient.id} accessibilityRole="button"
              onPress={() => b.handleSelectExistingPatient(patient)}
              style={({ pressed }) => [styles.match, b.selectedPatientId === patient.id && styles.matchActive, pressed && styles.pressed]}
            >
              <Avatar name={patient.name || patient.patientName || patient.name_ar} size={38} />
              <View style={styles.fill}>
                <Copy kind="label">{patient.name || patient.patientName || patient.name_ar}</Copy>
                <Copy kind="muted">{patient.phone || patient.mobile || 'بدون هاتف'}</Copy>
              </View>
              {b.selectedPatientId === patient.id && <Icon name="checkmark-circle" color={palette.green} />}
            </Pressable>
          ))}
          {b.selectedPatientId && <Badge>ملف مريض مسجل</Badge>}
          <Field dictation label="اسم المريض" value={b.patientName} onChange={value => { b.setPatientName(value); b.setSelectedPatientId(''); }} />
          <Field label="رقم الهاتف" value={b.patientPhone} onChange={b.setPatientPhone} keyboardType="phone-pad" ltr />
          <Row><Action icon="shuffle-outline" onPress={b.generateRandomPhoneId}>إنشاء معرّف بدون هاتف</Action></Row>
          <Choose label="صلة القرابة بصاحب الرقم" value={b.familyRelation} onChange={b.setFamilyRelation} options={FAMILY_RELATIONS} />
          <Field
            dictation label="عنوان المريض" placeholder="المنطقة، الشارع، رقم العقار" icon="location-outline"
            value={b.patientAddress} onChange={b.setPatientAddress} autoComplete="street-address" textContentType="fullStreetAddress"
          />
          <Field label="السن" value={b.patientAge} onChange={b.setPatientAge} keyboardType="number-pad" />
          <Field dictation label="الوظيفة" placeholder="مثال: مدرس، مهندس، ربة منزل" value={b.patientOccupation} onChange={b.setPatientOccupation} />
          <Choose label="الحالة الاجتماعية" value={b.patientMaritalStatus} options={maritalOptions} onChange={b.setPatientMaritalStatus} />
          <Field dictation label="التشخيص أو سبب الزيارة" value={b.diagnosisOrReason} onChange={b.setDiagnosisOrReason} multiline />
        </Card>
      )}
      {step === 1 && (
        <Card>
          <Copy kind="heading">الخدمة والموعد</Copy>
          <Choose
            label="نوع الحجز" value={b.bookingType} options={b.bookingTypes}
            onChange={id => b.handleSelectBookingType(b.bookingTypes.find(item => item.id === id))}
          />
          <Choose
            label="خدمة المركز" value={b.selectedServiceId} options={serviceOptions} searchable
            onChange={id => b.handleSelectService(b.centerServices.find(item => item.id === id) || null)}
          />
          {b.bookingType === 'package_session' && (
            <Choose
              label="الباقة" value={b.selectedPackageId} options={packageOptions(b.centerPackages)}
              onChange={id => b.handleSelectPackage(b.centerPackages.find(item => item.id === id))}
            />
          )}
          <Choose label="الأخصائي" value={b.selectedDoctorId} options={doctorOptions(b.centerDoctors)} onChange={b.handleSelectDoctor} searchable />
          <Choose label="الغرفة" value={b.assignedRoom} options={roomOptions(b.centerRooms)} onChange={b.setAssignedRoom} />
          <DateField value={b.date} onChange={b.setDate} future />
          <Choose
            label="الأوقات المقترحة" value={b.time} onChange={b.setTime}
            options={DEFAULT_TIME_SLOTS.map(time => ({
              id: time, label: format12h(time) + (b.bookedSlots.includes(time) ? ' · محجوز' : ''), disabled: b.bookedSlots.includes(time),
            }))}
          />
          <TimeField label="اختيار وقت آخر" value={b.time} onChange={b.setTime} />
        </Card>
      )}
      {step === 2 && (
        <>
          <Card>
            <Copy kind="heading">ملخص الحجز</Copy>
            <Detail label="المريض" value={b.patientName} />
            <Detail label="العنوان" value={b.patientAddress.trim()} />
            <Detail label="الموعد" value={`${b.date} · ${format12h(b.time)}`} />
            <Detail label="الأخصائي" value={doctorOptions(b.centerDoctors).find(item => item.id === b.selectedDoctorId)?.label} />
          </Card>
          <Card>
            <Copy kind="heading">التحصيل المالي</Copy>
            <Field label="رسوم الخدمة (ج.م)" value={b.sessionFee} onChange={b.setSessionFee} keyboardType="decimal-pad" />
            <Field label="التكلفة الإضافية (ج.م)" value={b.extraCost} onChange={b.setExtraCost} keyboardType="decimal-pad" />
            <Choose label="حالة الدفع" options={paymentStatuses} value={b.paymentStatus} onChange={b.setPaymentStatus} />
            <Choose label="وسيلة الدفع" options={PAYMENT_METHODS} value={b.paymentMethod} onChange={b.setPaymentMethod} />
            <Toggle label="تطبيق خصم للمريض" value={b.hasDiscount} onChange={b.setHasDiscount} />
            {b.hasDiscount && <DiscountFields
              type={b.discountType} setType={b.setDiscountType} value={b.discountValue} setValue={b.setDiscountValue}
              reason={b.discountReason} setReason={b.setDiscountReason} custom={b.customDiscountReason} setCustom={b.setCustomDiscountReason}
              approver={b.discountAuthorizedBy} setApprover={b.setDiscountAuthorizedBy} notes={b.discountNotes} setNotes={b.setDiscountNotes} original={b.totalBeforeDiscount}
            />}
            <Detail label="المبلغ المستحق" value={formatCurrency(b.finalPayable)} />
          </Card>
          <Card>
            <Toggle label="إرسال تأكيد الحجز عبر واتساب" value={b.sendWhatsApp} onChange={b.setSendWhatsApp} />
            <Row style={styles.waNote}>
              <Icon name="logo-whatsapp" size={18} color={palette.whatsapp} />
              <Copy kind="muted" style={styles.fill}>يُرسل التأكيد تلقائياً عبر WAPilot، وتُجدول رسالة متابعة للاطمئنان على المريض بعد ٣ أيام من الموعد.</Copy>
            </Row>
            <Field dictation label="ملاحظات الحجز" value={b.notes} onChange={b.setNotes} multiline />
          </Card>
        </>
      )}
      {step < 2 ? (
        <Action tone="primary" icon="arrow-back" busy={step === 1 && b.slotsLoading} onPress={next}>متابعة</Action>
      ) : (
        <Action tone="primary" icon="checkmark-done-outline" busy={b.saving} onPress={() => b.handleSubmit()}>حفظ الحجز</Action>
      )}
      {step > 0 && <Action onPress={() => { setValidation(''); setStep(step - 1); }}>الخطوة السابقة</Action>}
    </Page>
  );
}

function patientInfo(item) {
  const name = item.name || item.name_ar || item.patientName || 'مريض';
  const phone = item.phone || item.mobile || item.patientPhone || '';
  const total = Number(item.totalSessions || item.packageSessionsCount || 0);
  const completed = Number(item.completedSessions || 0);
  const remaining = Number(item.remainingSessions ?? Math.max(0, total - completed));
  const realPhone = /^\+?\d{8,15}$/.test(phone.replace(/\s/g, '')) && !phone.startsWith('000');
  return { name, phone, total, completed, remaining, realPhone, packageName: item.packageName || item.activePackageName };
}

const PORTAL_BASE_URL = 'https://shafy-physio-reception-web.vercel.app';

const patientFilters = [
  { id: 'all', label: 'الكل' },
  { id: 'package', label: 'باقة نشطة' },
  { id: 'renewal', label: 'قرب انتهاء الباقة' },
  { id: 'none', label: 'بدون باقة' },
];

export function PatientCard({ item, router, onPackage, onDeduct, onQr, onInfo }) {
  const info = patientInfo(item);
  const progress = info.total > 0 ? Math.min(1, info.completed / info.total) : 0;
  const needsRenewal = info.total > 0 && info.remaining > 0 && info.remaining <= 2;
  const adherenceDays = Array.isArray(item.homeAdherenceLogs) ? item.homeAdherenceLogs.length : 0;
  const personalLine = [item.age ? `${item.age} سنة` : null, item.occupation, item.maritalStatus].filter(Boolean).join(' • ');
  return (
    <Card style={styles.patientCard}>
      <Row style={styles.patientHead}>
        <Avatar name={info.name} size={48} />
        <View style={styles.fill}>
          <Copy kind="heading" style={styles.patientName}>{info.name}</Copy>
          <Copy kind="muted" style={styles.ltrText}>{info.phone || 'بدون هاتف'}</Copy>
          {personalLine ? <Copy kind="muted" numberOfLines={1}>{personalLine}</Copy> : null}
        </View>
        <Row style={styles.contact}>
          {onQr && (
            <IconButton
              icon="qr-code-outline"
              label={`QR بوابة ${info.name}`}
              size={40}
              color={palette.primary}
              background="#f5f3ff"
              onPress={() => onQr(item)}
            />
          )}
          {info.realPhone && (
            <>
              <IconButton icon="call-outline" label={`اتصال بـ ${info.name}`} size={40} onPress={() => Linking.openURL(`tel:${info.phone}`).catch(() => {})} />
              <IconButton
                icon="logo-whatsapp" label={`واتساب ${info.name}`} size={40}
                color={palette.whatsapp} background={palette.whatsappSoft}
                onPress={() => openWhatsApp(normalizePhoneForWhatsApp(info.phone), `مرحباً ${info.name} 👋`).catch(() => {})}
              />
            </>
          )}
        </Row>
      </Row>
      {(item.doctorName || item.diagnosis || item.address || adherenceDays > 0) && (
        <Row style={styles.tags}>
          {item.doctorName ? <View style={styles.tag}><Icon name="medkit-outline" size={14} /><Copy kind="label" style={styles.tagText}>{item.doctorName}</Copy></View> : null}
          {item.diagnosis ? <View style={styles.tag}><Icon name="document-text-outline" size={14} /><Copy kind="label" style={styles.tagText} numberOfLines={1}>{item.diagnosis}</Copy></View> : null}
          {item.address ? <View style={styles.tag}><Icon name="location-outline" size={14} /><Copy kind="label" style={styles.tagText} numberOfLines={1}>{item.address}</Copy></View> : null}
          {adherenceDays > 0 && <View style={styles.tag}><Icon name="checkmark-circle-outline" size={14} color={palette.green} /><Copy kind="label" style={[styles.tagText, { color: palette.green }]}>{`التزام منزلي: ${adherenceDays} يوم`}</Copy></View>}
          {item.totalDiscountsReceived > 0 && <View style={styles.tag}><Icon name="pricetag-outline" size={14} /><Copy kind="label" style={styles.tagText}>{`خصومات ${formatCurrency(item.totalDiscountsReceived)}`}</Copy></View>}
        </Row>
      )}
      {info.packageName && info.total > 0 ? (
        <View style={styles.packageBox}>
          <Row style={styles.packageHead}>
            <Icon name="layers-outline" size={16} color={needsRenewal ? '#d97706' : palette.green} />
            <Copy kind="label" style={[styles.fill, styles.packageName]}>{info.packageName}</Copy>
            <Copy kind="label" style={[styles.packageCount, needsRenewal && { color: '#b45309' }]}>{`${info.remaining} من ${info.total} متبقية`}</Copy>
          </Row>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: needsRenewal ? '#f59e0b' : palette.green }]} /></View>
          {needsRenewal && (
            <Copy kind="label" style={{ color: '#b45309', marginTop: 6, fontSize: 12 }}>
              ⚠️ الباقة قربت تخلص — يُنصح بعرض التجديد على المريض اليوم
            </Copy>
          )}
        </View>
      ) : null}
      <Row style={styles.patientActions}>
        <Action compact tone="primary" icon="calendar-outline" onPress={() => router.push('/appointments/new', { patientId: item.id })}>حجز جلسة</Action>
        {onQr && <Action compact icon="qr-code-outline" onPress={() => onQr(item)}>QR البوابة</Action>}
        {info.remaining > 0 && <Action compact tone="success" icon="checkmark-done-outline" onPress={() => onDeduct(item)}>حضور جلسة باقة</Action>}
        <Action compact icon="layers-outline" onPress={() => onPackage(item)}>{info.packageName ? 'تغيير الباقة' : 'تفعيل باقة'}</Action>
        {onInfo && <Action compact icon="person-outline" onPress={() => onInfo(item)}>البيانات الشخصية</Action>}
        <Action compact icon="fitness-outline" onPress={() => router.push('/exercises', { patientId: item.id, name: info.name, phone: info.phone, diagnosis: item.diagnosis })}>برنامج منزلي</Action>
      </Row>
    </Card>
  );
}

export function Patients({ router }) {
  const p = usePatients();
  const [filter, setFilter] = useState('all');
  const [qrPatient, setQrPatient] = useState(null);
  const withPackage = p.patients ? p.patients.filter(item => patientInfo(item).remaining > 0).length : null;
  const renewalCount = p.patients
    ? p.patients.filter(item => {
        const i = patientInfo(item);
        return i.total > 0 && i.remaining > 0 && i.remaining <= 2;
      }).length
    : 0;
  const visible = p.filtered.filter(item => {
    const info = patientInfo(item);
    if (filter === 'package' && info.remaining <= 0) return false;
    if (filter === 'renewal' && !(info.total > 0 && info.remaining > 0 && info.remaining <= 2)) return false;
    if (filter === 'none' && info.remaining > 0) return false;
    return true;
  });
  const total = p.patients ? p.patients.length : p.filtered.length;
  const qrInfo = qrPatient ? patientInfo(qrPatient) : null;
  const qrPortalUrl = qrPatient ? `${PORTAL_BASE_URL}/patient-portal/${qrPatient.id}` : '';
  const qrImageUrl = qrPortalUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrPortalUrl)}`
    : '';

  async function handlePrintQrCard() {
    if (!qrPatient || !qrInfo) return;
    try {
      await Print.printAsync({
        html: `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
          body{font-family:sans-serif;text-align:center;padding:24px;color:#0f172a}
          .card{max-width:340px;margin:0 auto;border:2px solid #7c3aed;border-radius:18px;padding:22px}
          img{width:190px;height:190px;margin:14px auto;display:block}
          h2{margin:0 0 6px;color:#5b21b6} p{margin:4px 0;font-size:13px;color:#475569}
        </style></head><body><div class="card">
          <h2>بوابة التمارين المنزلية</h2>
          <p><strong>${qrInfo.name}</strong></p>
          <img src="${qrImageUrl}" />
          <p>امسح الكود بكاميرا الموبايل لمتابعة تمارينك اليومية وتسجيل إنجازك مباشرة بدون تسجيل دخول</p>
        </div></body></html>`,
      });
    } catch {
      Alert.alert('الطباعة', 'تعذرت طباعة كارت الـ QR على هذا الجهاز.');
    }
  }

  return (
    <>
      <Page
        items={visible}
        refreshing={p.loading}
        onRefresh={p.loadPatients}
        empty={<Empty busy={p.loading}>{p.search ? 'لا توجد ملفات مطابقة للبحث' : 'لا توجد ملفات مرضى في هذه القائمة'}</Empty>}
        renderItem={({ item }) => (
          <PatientCard
            item={item}
            router={router}
            onPackage={p.handleOpenAssignPackage}
            onDeduct={p.handleDeductPackageSession}
            onQr={setQrPatient}
            onInfo={p.handleOpenPersonalInfo}
          />
        )}
      >
        <Hero style={styles.patientsHero}>
          <Row style={styles.heroRow}>
            <View style={styles.fill}>
              <Copy style={styles.heroMuted}>ملفات المرضى</Copy>
              <Copy kind="heading" style={styles.heroNumber}>{p.loading && !total ? '…' : String(total)}</Copy>
              <Copy style={styles.heroMuted}>{withPackage != null ? `${withPackage} بباقة نشطة` : 'مريض مسجل'}</Copy>
            </View>
            <Action tone="light" icon="person-add-outline" onPress={() => router.push('/patients/new')}>مريض جديد</Action>
          </Row>
        </Hero>
        <Field placeholder="ابحث بالاسم أو الهاتف أو التشخيص" icon="search-outline" value={p.search} onChange={p.setSearch}
          trailing={p.search ? (
            <Pressable accessibilityRole="button" accessibilityLabel="مسح البحث" onPress={() => p.setSearch('')} hitSlop={10}>
              <Icon name="close-circle" size={20} color={palette.muted} />
            </Pressable>
          ) : null}
        />
        <Chips
          options={patientFilters.map(option => ({
            ...option,
            count: option.id === 'all' ? p.filtered.length : option.id === 'renewal' ? renewalCount : undefined,
          }))}
          value={filter} onChange={setFilter}
        />
        <Feedback message={p.toastMsg} />
      </Page>
      {qrPatient && qrInfo && (
        <Sheet title={`QR بوابة المريض — ${qrInfo.name}`} close={() => setQrPatient(null)}>
          <Page>
            <Card style={{ alignItems: 'center', gap: 12 }}>
              <Image
                source={{ uri: qrImageUrl }}
                style={{ width: 210, height: 210, borderRadius: 14, backgroundColor: '#f8fafc' }}
              />
              <Copy kind="heading" style={{ textAlign: 'center' }}>{qrInfo.name}</Copy>
              <Copy kind="muted" style={{ textAlign: 'center' }}>
                يمسح المريض الكود بكاميرا الموبايل لفتح تمارينه المنزلية وتسجيل التزامه اليومي بدون تسجيل دخول.
              </Copy>
              <Copy kind="label" style={{ color: palette.green }}>
                🏅 أيام الالتزام المنزلي المسجلة: {Array.isArray(qrPatient.homeAdherenceLogs) ? qrPatient.homeAdherenceLogs.length : 0} يوم
              </Copy>
              <Row style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 8, width: '100%' }}>
                <Action
                  compact
                  tone="whatsapp"
                  icon="logo-whatsapp"
                  onPress={() => {
                    const phone = normalizePhoneForWhatsApp(qrInfo.phone);
                    openWhatsApp(
                      phone,
                      `مرحباً أ/ ${qrInfo.name} 🌸\nده رابط بوابتك الشخصية لتمارين التأهيل المنزلي:\n${qrPortalUrl}\nاضغط "أتممت تمارين اليوم" بعد كل تمرين لمتابعة تحسنك لحظياً!`
                    ).catch(() => {});
                  }}
                >
                  إرسال واتساب
                </Action>
                <Action
                  compact
                  icon="copy-outline"
                  onPress={async () => {
                    await Clipboard.setStringAsync(qrPortalUrl);
                    Alert.alert('تم النسخ ✅', 'تم نسخ رابط بوابة المريض المنزلية بنجاح.');
                  }}
                >
                  نسخ الرابط
                </Action>
                <Action compact tone="primary" icon="print-outline" onPress={handlePrintQrCard}>
                  طباعة كارت QR
                </Action>
              </Row>
            </Card>
          </Page>
        </Sheet>
      )}
      {p.assignModalPatient && (
        <Sheet title="تفعيل باقة تأهيل" close={() => p.setAssignModalPatient(null)}>
          <Page>
            <Card>
              <Row style={styles.patientHead}>
                <Avatar name={p.assignModalPatient.name || p.assignModalPatient.patientName} />
                <Copy kind="heading" style={styles.fill}>{p.assignModalPatient.name || p.assignModalPatient.patientName}</Copy>
              </Row>
              <Choose label="الباقة" value={p.selectedPkgId} options={packageOptions(p.centerPackages)} onChange={p.setSelectedPkgId} />
              <Action tone="primary" icon="checkmark-done-outline" busy={p.savingPkg} disabled={!p.selectedPkgId} onPress={() => p.handleSavePackageAssignment()}>تأكيد تفعيل الباقة</Action>
            </Card>
          </Page>
        </Sheet>
      )}
      {p.infoModalPatient && (
        <Sheet title="البيانات الشخصية للمريض" close={() => p.setInfoModalPatient(null)}>
          <Page>
            <Feedback message={p.toastMsg} />
            <Card>
              <Row style={styles.patientHead}>
                <Avatar name={p.infoModalPatient.name || p.infoModalPatient.patientName} />
                <Copy kind="heading" style={styles.fill}>{p.infoModalPatient.name || p.infoModalPatient.patientName}</Copy>
              </Row>
              <Field label="السن" value={p.infoForm.age} onChange={value => p.setInfoForm(prev => ({ ...prev, age: value }))} keyboardType="number-pad" />
              <Field dictation label="الوظيفة" placeholder="مثال: مدرس، مهندس، ربة منزل" value={p.infoForm.occupation} onChange={value => p.setInfoForm(prev => ({ ...prev, occupation: value }))} />
              <Choose label="الحالة الاجتماعية" value={p.infoForm.maritalStatus} options={maritalOptions} onChange={value => p.setInfoForm(prev => ({ ...prev, maritalStatus: value }))} />
              <Action tone="primary" icon="checkmark-done-outline" busy={p.savingInfo} onPress={() => p.handleSavePersonalInfo()}>حفظ البيانات</Action>
            </Card>
          </Page>
        </Sheet>
      )}
    </>
  );
}

export function PatientRegistration({ router }) {
  const p = usePatientRegistration(router);
  return (
    <Page>
      <Feedback message={p.errorMsg} error />
      <Card>
        <Copy kind="heading">البيانات الشخصية</Copy>
        <Field dictation label="اسم المريض الكامل" value={p.name} onChange={p.setName} />
        <Field label="رقم الهاتف" value={p.phone} onChange={p.setPhone} keyboardType="phone-pad" ltr />
        <Row><Action icon="shuffle-outline" onPress={p.generateRandomPhone}>إنشاء معرّف مؤقت</Action></Row>
        <Choose label="صلة القرابة بصاحب الرقم" options={FAMILY_RELATIONS} value={p.relation} onChange={p.setRelation} />
        <Field label="العمر" value={p.age} onChange={p.setAge} keyboardType="number-pad" />
        <Choose label="النوع" value={p.gender} options={['ذكر', 'أنثى']} onChange={p.setGender} />
        <Field dictation label="الوظيفة" placeholder="مثال: مدرس، مهندس، ربة منزل" value={p.occupation} onChange={p.setOccupation} />
        <Choose label="الحالة الاجتماعية" value={p.maritalStatus} options={maritalOptions} onChange={p.setMaritalStatus} />
      </Card>
      <Card>
        <Copy kind="heading">المتابعة العلاجية</Copy>
        <Choose label="الأخصائي المسؤول" value={p.selectedDoctorId} options={doctorOptions(p.centerDoctors)} onChange={p.setSelectedDoctorId} searchable />
        <Choose label="باقة التأهيل" value={p.selectedPackageId} options={[withoutPackage, ...packageOptions(p.centerPackages)]} onChange={p.setSelectedPackageId} />
        <Field dictation label="التشخيص أو سبب الزيارة" value={p.diagnosis} onChange={p.setDiagnosis} multiline />
        <Field dictation label="الطبيب المحوّل" value={p.referringDoctor} onChange={p.setReferringDoctor} />
      </Card>
      <Action tone="primary" busy={p.submitting} onPress={() => p.handleSavePatient()}>حفظ ملف المريض</Action>
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  stepper: { flexWrap: 'nowrap', alignItems: 'flex-start', gap: 6 },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  stepDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: palette.surface, borderWidth: 2, borderColor: palette.border, alignItems: 'center', justifyContent: 'center' },
  stepDotActive: { backgroundColor: palette.accent, borderColor: palette.accent },
  stepNumber: { color: palette.muted, textAlign: 'center' },
  stepNumberActive: { color: '#fff' },
  stepLabel: { fontSize: 12, lineHeight: 17, color: palette.muted, textAlign: 'center' },
  stepLabelActive: { color: palette.accent },
  stepBar: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: palette.border },
  stepBarActive: { backgroundColor: palette.accent },
  match: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.background },
  matchActive: { borderColor: palette.green, backgroundColor: palette.greenSoft },
  waNote: { flexWrap: 'nowrap', alignItems: 'flex-start', backgroundColor: palette.whatsappSoft, borderRadius: 12, padding: 10 },
  patientHead: { flexWrap: 'nowrap', gap: 10 },
  patientName: { fontSize: 17, lineHeight: 24 },
  patientCard: { gap: 12 },
  ltrText: { writingDirection: 'ltr' },
  contact: { flexWrap: 'nowrap', gap: 6 },
  tags: { gap: 6 },
  tag: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 4, maxWidth: '100%', backgroundColor: palette.background, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { fontSize: 12, lineHeight: 17, flexShrink: 1 },
  packageBox: { backgroundColor: palette.greenSoft, borderRadius: 14, padding: 10, gap: 8 },
  packageHead: { flexWrap: 'nowrap', gap: 6 },
  packageName: { color: palette.green, fontSize: 13 },
  packageCount: { color: palette.green, fontSize: 12 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(8,120,97,0.15)', overflow: 'hidden', direction: 'ltr', flexDirection: 'row-reverse' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: palette.green },
  patientActions: { gap: 6 },
  patientsHero: { paddingVertical: 18 },
  heroRow: { flexWrap: 'nowrap', alignItems: 'center', gap: 12 },
  heroMuted: { color: '#e9defd', fontSize: 13 },
  heroNumber: { color: '#fff', fontSize: 30, lineHeight: 40 },
});
