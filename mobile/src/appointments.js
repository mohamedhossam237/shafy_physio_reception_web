import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDashboard } from '../../lib/reception/useDashboard';
import { useSchedule } from '../../lib/reception/useSchedule';
import { useNotifications } from '../../lib/reception/useNotifications';
import { PAYMENT_METHODS } from '../../lib/reception/finance';
import { calculateDiscountValues, PATIENT_DISCOUNT_REASONS } from '../../lib/discountService';
import { format12h, formatCurrency, getStatusInfo, getTodayString } from '../../lib/utils';
import { canMarkAbsent, lateLabel, lateMinutes } from '../../lib/reception/attendance';
import { useNow } from '../../lib/reception/useNow';
import { Action, Avatar, Badge, Card, Chips, Choose, Copy, DateField, Detail, Empty, Feedback, Field, Hero, Icon, IconButton, More, Page, Row, SectionTitle, Sheet, Stat, palette } from './ui';
import { allDoctors, allStatuses, appointmentStatuses, doctorOptions, printReport, roomOptions } from './reception';
import { MobileReceptionPowerCard, delayedPatients } from './MobileReceptionPowerCard';
import { PatientFeedback } from './feedback';

const nextStep = {
  pending: { status: 'confirmed', label: 'تأكيد الحجز', icon: 'checkmark-circle-outline' },
  confirmed: { status: 'arrived', label: 'تسجيل الوصول', icon: 'log-in-outline' },
  arrived: { status: 'in_progress', label: 'بدء الجلسة', icon: 'play-circle-outline' },
  in_progress: { status: 'completed', label: 'إنهاء الجلسة', icon: 'flag-outline' },
  no_show: { status: 'arrived', label: 'وصل متأخر', icon: 'log-in-outline' },
};

export function Visit({ appointment, children, compact, hideTime, onAbsent }) {
  const now = useNow();
  const late = lateMinutes(appointment, now);
  const status = getStatusInfo(appointment.status);
  const phone = appointment.patientPhone || appointment.patientMobile;
  const value = appointment.totalCost ?? appointment.fees ?? appointment.sessionPrice ?? appointment.packagePrice;
  return (
    <Card style={[styles.visit, { borderRightColor: status.text }]}>
      <Row style={styles.visitHead}>
        <Avatar name={appointment.patientName} color={status.text} background={status.bg} />
        <View style={styles.fill}>
          <Copy kind="heading" style={styles.visitName}>{appointment.patientName || 'مريض'}</Copy>
          <Copy kind="muted">{[appointment.doctorName, appointment.serviceName || appointment.packageName || appointment.bookingTypeLabel].filter(Boolean).join(' · ')}</Copy>
        </View>
      </Row>
      <Row style={styles.meta}>
        <Badge color={status.text} background={status.bg}>{status.label}</Badge>
        {late > 0 && <Badge color="#b91c1c" background="#fee2e2">{lateLabel(late)}</Badge>}
        {!hideTime && <View style={styles.metaPill}><Icon name="time-outline" size={15} /><Copy kind="label" style={styles.metaText}>{format12h(appointment.time)}</Copy></View>}
        {appointment.date && appointment.date !== getTodayString() && (
          <View style={styles.metaPill}><Icon name="calendar-outline" size={15} /><Copy kind="label" style={styles.metaText}>{appointment.date}</Copy></View>
        )}
        {appointment.assignedRoom ? <View style={styles.metaPill}><Icon name="business-outline" size={15} /><Copy kind="label" style={styles.metaText}>{appointment.assignedRoom}</Copy></View> : null}
        {Number(value) > 0 && <View style={styles.metaPill}><Icon name="cash-outline" size={15} /><Copy kind="label" style={styles.metaText}>{formatCurrency(value)}</Copy></View>}
        {appointment.paid && <View style={[styles.metaPill, styles.paidPill]}><Icon name="checkmark-done" size={15} color={palette.green} /><Copy kind="label" style={[styles.metaText, { color: palette.green }]}>مدفوع</Copy></View>}
        {appointment.followUpScheduled && <View style={[styles.metaPill, styles.waPill]}><Icon name="logo-whatsapp" size={15} color={palette.whatsapp} /><Copy kind="label" style={[styles.metaText, { color: palette.whatsapp }]}>متابعة ٣ أيام</Copy></View>}
      </Row>
      {!compact && (
        <>
          <Detail label="رقم الهاتف" value={phone} />
          <Detail label="العنوان" value={appointment.patientAddress} />
          {appointment.discountAmount > 0 && <Detail label="الخصم المسجل" value={formatCurrency(appointment.discountAmount)} />}
          <Detail label="ملاحظات" value={appointment.notes || appointment.note} />
        </>
      )}
      {children}
      {onAbsent && canMarkAbsent(appointment, now) && (
        <Action compact icon="person-remove-outline" onPress={onAbsent}>تسجيل متغيب</Action>
      )}
    </Card>
  );
}

export function statusChips(stats) {
  return [
    { id: 'all', label: 'الكل', count: stats?.total },
    { id: 'pending', label: 'معلقة', count: stats?.pending },
    { id: 'confirmed', label: 'مؤكدة', count: stats?.confirmed },
    { id: 'arrived', label: 'وصل' },
    { id: 'in_progress', label: 'في الجلسة' },
    { id: 'completed', label: 'مكتملة', count: stats?.completed },
    { id: 'no_show', label: 'متغيب' },
    { id: 'cancelled', label: 'ملغاة' },
  ];
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'صباح الخير' : 'مساء الخير';
}

export function Dashboard({ router }) {
  const d = useDashboard({ allowWhatsAppFallback: true });
  const [filters, setFilters] = useState(false);
  const receipt = d.receiptModalItem;
  const delayed = delayedPatients(d.filteredAppointments || []).length;
  const name = d.profile?.name_ar || d.profile?.name || '';
  function printReceipt() {
    return printReport({
      title: 'إيصال الاستقبال', center: d.centerName, date: receipt.date,
      sections: [{ rows: [
        ['المريض', receipt.patientName], ['الأخصائي', receipt.doctorName],
        ['الموعد', format12h(receipt.time)], ['الخدمة', receipt.packageName || receipt.bookingTypeLabel],
        ['المبلغ', formatCurrency(d.paymentAmount)], ['الغرفة', d.assignedRoomModal],
        ['طريقة الدفع', PAYMENT_METHODS.find(method => method.id === d.paymentMethod)?.label || 'رصيد الباقة'],
      ] }],
    });
  }
  return (
    <>
      <Page
        items={d.filteredAppointments}
        refreshing={d.loading}
        onRefresh={d.loadTodayAppointments}
        empty={<Empty busy={d.loading}>لا توجد مواعيد مطابقة اليوم</Empty>}
        renderItem={({ item }) => {
          const step = nextStep[item.status || 'pending'];
          return (
            <Visit appointment={item} compact onAbsent={() => d.handleQuickStatusUpdate(item, 'no_show')}>
              {step && (
                <Action tone="primary" icon={step.icon} disabled={d.savingAction}
                  onPress={() => d.handleQuickStatusUpdate(item, step.status, step.status === 'in_progress' ? item.assignedRoom || d.centerRooms[0]?.name : undefined)}
                >{step.label}</Action>
              )}
              <Action compact icon="card-outline" onPress={() => d.handleOpenReceiptModal(item)}>{item.paid ? 'الإيصال' : 'تحصيل'}</Action>
              <More>
                <Row>
                  <Action compact tone="whatsapp" icon="logo-whatsapp" onPress={() => d.handleSendWhatsAppManual(item)}>تذكير</Action>
                  {!item.followUpScheduled && item.status !== 'cancelled' && (
                    <Action compact tone="whatsapp" icon="chatbubbles-outline" onPress={() => d.handleScheduleFollowUp(item)}>متابعة ٣ أيام</Action>
                  )}
                </Row>
              </More>
            </Visit>
          );
        }}
      >
        <Hero>
          <Copy style={styles.heroMuted}>{`${getTodayString()} · ${d.centerName || ''}`}</Copy>
          <Copy kind="heading" style={styles.heroTitle}>{`${greeting()}${name ? `، ${name}` : ''}`}</Copy>
          <Copy style={styles.heroMuted}>
            {d.stats.total ? `${d.stats.total} موعد اليوم · ${d.stats.waiting} في الانتظار أو داخل الجلسة` : 'لا توجد مواعيد مسجلة اليوم بعد'}
          </Copy>
          {d.stats.pending ? (
            <Row style={styles.heroActions}>
              <Action compact tone="light" icon="notifications-outline" onPress={() => router.push('/notifications')}>{`المعلقة (${d.stats.pending})`}</Action>
            </Row>
          ) : null}
        </Hero>
        <Feedback message={d.toastMsg} />
        <More key={delayed ? 'late' : 'calm'} defaultOpen={delayed > 0} title={delayed ? `⚠️ ${delayed} في الانتظار من أكثر من ربع ساعة` : 'أرقام اليوم وأدوات الوردية'}>
          <Row>
            <Stat label="في الانتظار" value={d.stats.waiting} />
            <Stat label="مكتملة" value={d.stats.completed} />
            <Stat label="أجهزة قيد الاستخدام" value={d.activeDevicesInUse} />
            <Stat label="قيمة حجوزات اليوم" value={formatCurrency(d.stats.income)} />
          </Row>
          <MobileReceptionPowerCard appointments={d.filteredAppointments || []} centerName={d.centerName} />
        </More>
        <PatientFeedback />
        <SectionTitle action={<Action compact tone="ghost" icon="options-outline" onPress={() => setFilters(true)}>{d.selectedDoctorFilter === 'all' ? 'الأخصائي' : 'أخصائي محدد'}</Action>}>طابور اليوم</SectionTitle>
        <Field placeholder="ابحث بالمريض أو الهاتف أو الأخصائي" value={d.searchQuery} onChange={d.setSearchQuery} />
        <Chips options={statusChips(d.stats)} value={d.statusFilter} onChange={d.setStatusFilter} />
      </Page>
      {filters && (
        <Sheet title="تصفية الطابور" close={() => setFilters(false)}>
          <Page>
            <Card>
              <Choose label="الأخصائي" value={d.selectedDoctorFilter} onChange={d.setSelectedDoctorFilter} options={[allDoctors, ...doctorOptions(d.centerDoctors)]} searchable />
              <Choose label="الحالة" value={d.statusFilter} onChange={d.setStatusFilter} options={[allStatuses, ...appointmentStatuses]} />
              <Action tone="primary" onPress={() => setFilters(false)}>عرض النتائج</Action>
            </Card>
          </Page>
        </Sheet>
      )}
      {receipt && (
        <Sheet title="تحصيل الرسوم وتوجيه المريض" close={() => d.setReceiptModalItem(null)}>
          <Page>
            <Visit appointment={receipt} compact />
            <Card>
              <Feedback message={d.toastMsg} />
              <Field label="المبلغ المحصل (ج.م)" value={d.paymentAmount} onChange={d.setPaymentAmount} keyboardType="decimal-pad" />
              <Choose label="طريقة الدفع" value={d.paymentMethod} onChange={d.setPaymentMethod} options={[...PAYMENT_METHODS, { id: 'package_balance', label: 'رصيد باقة سابقة' }]} />
              <Choose label="الغرفة" value={d.assignedRoomModal} onChange={d.setAssignedRoomModal} options={roomOptions(d.centerRooms)} />
              <Action tone="primary" icon="checkmark-done-outline" busy={d.savingAction} onPress={() => d.handleSavePaymentAndCheckIn()}>تأكيد التحصيل والتوجيه</Action>
              <Action icon="print-outline" onPress={printReceipt}>طباعة الإيصال</Action>
            </Card>
          </Page>
        </Sheet>
      )}
    </>
  );
}

export const discountTypes = [
  { id: 'fixed', label: 'مبلغ ثابت' },
  { id: 'percentage', label: 'نسبة مئوية' },
];

export function DiscountFields({ type, setType, value, setValue, reason, setReason, custom, setCustom, approver, setApprover, notes, setNotes, original }) {
  const totals = calculateDiscountValues(original, type, value);
  return (
    <>
      <Choose label="نوع الخصم" options={discountTypes} value={type} onChange={setType} />
      <Field label={type === 'percentage' ? 'نسبة الخصم (%)' : 'مبلغ الخصم (ج.م)'} value={value} onChange={setValue} keyboardType="decimal-pad" />
      <Row>
        {(type === 'percentage' ? [5, 10, 15, 20, 25] : [25, 50, 100, 150, 200]).map(option => (
          <Action key={option} onPress={() => setValue(String(option))}>{String(option)}{type === 'percentage' ? '%' : ''}</Action>
        ))}
      </Row>
      <Choose label="سبب الخصم" options={PATIENT_DISCOUNT_REASONS} value={reason} onChange={setReason} />
      {reason === 'بند مخصص آخر' && <Field label="سبب مخصص" value={custom} onChange={setCustom} />}
      <Field label="اعتماد الخصم بواسطة" value={approver} onChange={setApprover} />
      <Field label="ملاحظات الخصم" value={notes} onChange={setNotes} multiline />
      <Detail label="القيمة قبل الخصم" value={formatCurrency(totals.originalAmount)} />
      <Detail label="الخصم" value={formatCurrency(totals.discountAmount)} />
      <Detail label="القيمة بعد الخصم" value={formatCurrency(totals.finalAmount)} />
    </>
  );
}

const weekdays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateStrip(selected) {
  const today = new Date(`${getTodayString()}T12:00:00`);
  const days = Array.from({ length: 15 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index - 1);
    return date;
  });
  if (selected && !days.some(date => dayKey(date) === selected)) {
    days.unshift(new Date(`${selected}T12:00:00`));
  }
  return days;
}

export function DayStrip({ value, all, onSelect, onAll }) {
  const scroll = useRef(null);
  const today = getTodayString();
  return (
    <ScrollView
      ref={scroll} horizontal showsHorizontalScrollIndicator={false}
      style={styles.stripScroll} contentContainerStyle={styles.strip}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
    >
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: all }} onPress={onAll} style={[styles.day, styles.dayAll, all && styles.dayActive]}>
        <Icon name="infinite-outline" size={20} color={all ? '#fff' : palette.accent} />
        <Copy kind="label" style={[styles.dayName, all && styles.dayTextActive]}>الكل</Copy>
      </Pressable>
      {dateStrip(value).map(date => {
        const key = dayKey(date);
        const active = !all && key === value;
        return (
          <Pressable
            key={key} accessibilityRole="tab" accessibilityState={{ selected: active }}
            accessibilityLabel={`${weekdays[date.getDay()]} ${key}`}
            onPress={() => onSelect(key)}
            style={[styles.day, active && styles.dayActive]}
          >
            <Copy kind="muted" style={[styles.dayName, active && styles.dayTextActive]}>{key === today ? 'اليوم' : weekdays[date.getDay()]}</Copy>
            <Copy kind="heading" style={[styles.dayNumber, active && styles.dayTextActive]}>{String(date.getDate())}</Copy>
            {key === today && !active && <View style={styles.todayDot} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function StatusSheet({ appointment, close, onPick }) {
  return (
    <Sheet title={`حالة موعد ${appointment.patientName || 'المريض'}`} close={close}>
      <Page>
        <Card>
          <Copy kind="muted">يُبلَّغ المريض على واتساب عند التأكيد أو الإكمال أو الإلغاء، وتُجدول متابعة بعد ٣ أيام للحجوزات المؤكدة والمكتملة.</Copy>
        </Card>
        {appointmentStatuses.map(option => {
          const info = getStatusInfo(option.id);
          const active = (appointment.status || 'pending') === option.id;
          return (
            <Pressable
              key={option.id} accessibilityRole="button" accessibilityState={{ selected: active }}
              onPress={() => { close(); if (!active) onPick(option.id); }}
              style={({ pressed }) => [styles.statusOption, active && { borderColor: info.text, backgroundColor: info.bg }, pressed && styles.pressed]}
            >
              <View style={[styles.statusDot, { backgroundColor: info.text }]} />
              <Copy kind="label" style={styles.fill}>{option.label}</Copy>
              {active && <Icon name="checkmark-circle" color={info.text} />}
            </Pressable>
          );
        })}
      </Page>
    </Sheet>
  );
}

function timeParts(time) {
  const text = format12h(time) || '—';
  const [clock, ...rest] = text.split(' ');
  return { clock, period: rest.join(' ') };
}

export function ScheduleSlot({ item, onStep, onStatus, onDiscount, onFollowUp, onAbsent }) {
  const { clock, period } = timeParts(item.time);
  const info = getStatusInfo(item.status);
  const step = nextStep[item.status || 'pending'];
  return (
    <Row style={styles.slot}>
      <View style={styles.timeColumn}>
        <Copy kind="heading" style={styles.clock}>{clock}</Copy>
        <Copy kind="muted" style={styles.period}>{period}</Copy>
        <View style={[styles.timeLine, { backgroundColor: info.border || palette.border }]} />
      </View>
      <View style={styles.fill}>
        <Visit appointment={item} compact hideTime onAbsent={onAbsent}>
          <Row>
            {step && <Action compact tone="primary" icon={step.icon} onPress={() => onStep(step.status)}>{step.label}</Action>}
            <Action compact icon="swap-vertical-outline" onPress={onStatus}>الحالة</Action>
            <Action compact icon="pricetag-outline" onPress={onDiscount}>خصم</Action>
            {!item.followUpScheduled && item.status !== 'cancelled' && (
              <Action compact tone="whatsapp" icon="chatbubbles-outline" onPress={onFollowUp}>متابعة</Action>
            )}
          </Row>
        </Visit>
      </View>
    </Row>
  );
}

export function Schedule({ router }) {
  const s = useSchedule({ allowWhatsAppFallback: true });
  const [filters, setFilters] = useState(false);
  const [statusFor, setStatusFor] = useState(null);
  const appointment = s.selectedApptForDiscount;
  const original = appointment?.originalAmount || appointment?.basePrice || appointment?.totalCost || appointment?.fees || s.centerSessionPrice;
  const doctorName = s.doctorFilter === 'all' ? null : doctorOptions(s.centerDoctors).find(item => item.id === s.doctorFilter)?.label;
  const dayLabel = s.showAllDates ? 'كل التواريخ' : s.selectedDate === getTodayString() ? 'اليوم' : `${weekdays[new Date(`${s.selectedDate}T12:00:00`).getDay()]} ${s.selectedDate}`;
  const sorted = [...s.filtered].sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));
  return (
    <>
      <Page
        items={sorted}
        refreshing={s.loading}
        onRefresh={s.loadSchedule}
        empty={(
          <Empty busy={s.loading}>
            {s.search || s.statusFilter !== 'all' || doctorName ? 'لا توجد مواعيد مطابقة للفلاتر' : `لا توجد مواعيد ${s.showAllDates ? 'مسجلة' : `في ${dayLabel}`}`}
          </Empty>
        )}
        renderItem={({ item }) => (
          <ScheduleSlot
            item={item} onStep={status => s.handleStatusChange(item, status)} onStatus={() => setStatusFor(item)}
            onDiscount={() => s.handleOpenDiscountModal(item)} onFollowUp={() => s.handleScheduleFollowUp(item)}
            onAbsent={() => s.handleStatusChange(item, 'no_show')}
          />
        )}
      >
        <DayStrip
          value={s.selectedDate} all={s.showAllDates}
          onSelect={key => { s.setShowAllDates(false); s.setSelectedDate(key); }}
          onAll={() => s.setShowAllDates(true)}
        />
        <Row style={styles.searchRow}>
          <View style={styles.fill}>
            <Field placeholder="بحث بالاسم أو الهاتف" icon="search-outline" value={s.search} onChange={s.setSearch} />
          </View>
          <IconButton
            icon="options-outline" label="تصفية حسب الأخصائي" onPress={() => setFilters(true)}
            badge={doctorName ? 1 : 0} size={50}
          />
          <DateField iconOnly label="اختيار تاريخ آخر" value={s.selectedDate} onChange={key => { s.setShowAllDates(false); s.setSelectedDate(key); }} />
        </Row>
        <Chips options={statusChips()} value={s.statusFilter} onChange={s.setStatusFilter} />
        <Row style={styles.summary}>
          <Copy kind="label" style={styles.fill}>{dayLabel}</Copy>
          <Copy kind="muted">{s.loading ? 'جاري التحميل…' : `${sorted.length} موعد${doctorName ? ` · ${doctorName}` : ''}`}</Copy>
        </Row>
        <Feedback message={s.toastMsg} />
      </Page>
      {filters && (
        <Sheet title="تصفية المواعيد" close={() => setFilters(false)}>
          <Page>
            <Card>
              <Choose label="الأخصائي" value={s.doctorFilter} options={[allDoctors, ...doctorOptions(s.centerDoctors)]} onChange={s.setDoctorFilter} searchable />
              <Choose label="حالة الموعد" value={s.statusFilter} options={[allStatuses, ...appointmentStatuses]} onChange={s.setStatusFilter} />
              <Action tone="primary" onPress={() => setFilters(false)}>عرض النتائج</Action>
              {(doctorName || s.statusFilter !== 'all') && (
                <Action tone="ghost" icon="refresh-outline" onPress={() => { s.setDoctorFilter('all'); s.setStatusFilter('all'); }}>مسح الفلاتر</Action>
              )}
            </Card>
          </Page>
        </Sheet>
      )}
      {statusFor && (
        <StatusSheet appointment={statusFor} close={() => setStatusFor(null)} onPick={status => s.handleStatusChange(statusFor, status)} />
      )}
      {s.discountModalOpen && appointment && (
        <Sheet title={`خصم · ${appointment.patientName || 'المريض'}`} close={() => s.setDiscountModalOpen(false)}>
          <Page>
            <Card>
              <DiscountFields
                type={s.modalDiscountType} setType={s.setModalDiscountType} value={s.modalDiscountValue} setValue={s.setModalDiscountValue}
                reason={s.modalDiscountReason} setReason={s.setModalDiscountReason} custom={s.modalCustomReason} setCustom={s.setModalCustomReason}
                approver={s.modalAuthorizedBy} setApprover={s.setModalAuthorizedBy} notes={s.modalNotes} setNotes={s.setModalNotes} original={original}
              />
              <Action tone="primary" busy={s.submittingDiscount} onPress={() => s.handleSaveDiscount()}>حفظ الخصم</Action>
            </Card>
          </Page>
        </Sheet>
      )}
    </>
  );
}

export function Notifications() {
  const n = useNotifications({ allowWhatsAppFallback: true });
  return (
    <Page
      items={n.displayed}
      refreshing={n.loading}
      onRefresh={n.loadNotifications}
      empty={<Empty busy={n.loading}>لا توجد حجوزات في هذه القائمة</Empty>}
      renderItem={({ item }) => (
        <Visit appointment={item}>
          {(!item.status || item.status === 'pending') && (
            <Action tone="primary" onPress={() => n.handleConfirmBooking(item)} icon="logo-whatsapp">تأكيد الحجز وإشعار المريض</Action>
          )}
        </Visit>
      )}
    >
      <Card style={styles.notice}>
        <Row style={styles.noticeRow}>
          <Icon name="logo-whatsapp" color={palette.whatsapp} />
          <Copy kind="muted" style={styles.fill}>عند التأكيد يصل المريض إشعار واتساب تلقائي عبر WAPilot، وتُجدول رسالة متابعة بعد ٣ أيام.</Copy>
        </Row>
      </Card>
      <Chips
        options={[{ id: 'pending', label: 'معلقة', count: n.pendingList.length }, { id: 'all', label: 'كل الحجوزات', count: n.notifications.length }]}
        value={n.activeTab} onChange={n.setActiveTab}
      />
      <Feedback message={n.toastMsg} />
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  visit: { borderRightWidth: 4, gap: 12 },
  visitHead: { flexWrap: 'nowrap', alignItems: 'center', gap: 10 },
  visitName: { fontSize: 17, lineHeight: 24 },
  meta: { gap: 6 },
  metaPill: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 4, backgroundColor: palette.background, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  metaText: { fontSize: 12, lineHeight: 17 },
  paidPill: { backgroundColor: palette.greenSoft },
  waPill: { backgroundColor: palette.whatsappSoft },
  heroTitle: { color: '#fff', fontSize: 23, lineHeight: 32 },
  heroMuted: { color: '#e9defd' },
  heroActions: { marginTop: 6 },
  notice: { backgroundColor: palette.whatsappSoft, borderColor: palette.whatsappSoft },
  noticeRow: { flexWrap: 'nowrap', alignItems: 'flex-start' },
  pressed: { opacity: 0.6 },
  stripScroll: { flexGrow: 0, marginHorizontal: -16 },
  strip: { direction: 'ltr', flexDirection: 'row-reverse', gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
  day: { width: 62, minHeight: 72, borderRadius: 18, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayAll: { gap: 4 },
  dayActive: { backgroundColor: palette.accent, borderColor: palette.accent },
  dayName: { fontSize: 11, lineHeight: 16, textAlign: 'center' },
  dayNumber: { fontSize: 20, lineHeight: 26, textAlign: 'center' },
  dayTextActive: { color: '#fff' },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.accent, marginTop: 2 },
  searchRow: { flexWrap: 'nowrap', alignItems: 'center', gap: 8 },
  summary: { flexWrap: 'nowrap', marginTop: 2 },
  slot: { flexWrap: 'nowrap', alignItems: 'stretch', gap: 10 },
  timeColumn: { width: 54, alignItems: 'center', paddingTop: 14 },
  clock: { fontSize: 16, lineHeight: 22, textAlign: 'center' },
  period: { fontSize: 11, lineHeight: 15, textAlign: 'center' },
  timeLine: { flex: 1, width: 3, borderRadius: 2, marginTop: 8 },
  statusOption: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
});
