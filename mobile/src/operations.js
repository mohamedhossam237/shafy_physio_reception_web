import { useState } from 'react';
import { useTeam } from '../../lib/reception/useTeam';
import { useDailyReport } from '../../lib/reception/useDailyReport';
import { useTreasury } from '../../lib/reception/useTreasury';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from '../../lib/reception/finance';
import { format12h, formatCurrency } from '../../lib/utils';
import { doctorOptions, printReport } from './reception';
import { Action, Badge, Card, Choose, Copy, DateField, Detail, Empty, Feedback, Field, More, Page, Row, Sheet, Stat, palette } from './ui';

const roles = [
  { id: 'compliant', label: 'ملتزم' },
  { id: 'non_compliant', label: 'غير ملتزم' },
];
const transactions = [
  { id: 'all', label: 'الكل' },
  { id: 'income', label: 'الوارد' },
  { id: 'expense', label: 'الصادر' },
  { id: 'cash', label: 'النقدي' },
  { id: 'digital', label: 'الإلكتروني' },
];
const methodLabel = id => PAYMENT_METHODS.find(item => item.id === id)?.label || id;

export function Team({ router }) {
  const team = useTeam();
  const [tab, setTab] = useState('doctors');
  const options = [
    { id: 'doctors', label: 'الأخصائيون', items: team.centerDoctors },
    { id: 'rooms', label: 'الغرف', items: team.centerRooms },
    { id: 'devices', label: 'الأجهزة', items: team.centerDevices },
  ];
  const current = options.find(option => option.id === tab);
  return (
    <Page
      items={current.items}
      keyExtractor={item => `${tab}:${item.uid || item.id || item.name}`}
      empty={<Empty>لا توجد عناصر مسجلة لهذا القسم</Empty>}
      renderItem={({ item }) => {
        if (tab === 'rooms') {
          return (
            <Card>
              <Copy kind="heading">{item.name}</Copy>
              <Detail label="التخصص" value={item.type} />
              <Detail label="السعة" value={item.capacity} />
            </Card>
          );
        }
        if (tab === 'devices') {
          const inUse = (team.localDeviceStatus[item.id] || item.status) === 'in_use';
          return (
            <Card>
              <Copy kind="heading">{item.name}</Copy>
              <Badge>{inUse ? 'قيد التشغيل' : 'متاح'}</Badge>
              <Detail label="النوع" value={item.type} />
              <Detail label="الغرفة" value={item.room} />
              {inUse && <Detail label="المريض" value={item.currentPatientName} />}
              <Action onPress={() => team.handleToggleDeviceStatus(item)} icon="power-outline">{inUse ? 'إخلاء الجهاز' : 'تشغيل الجهاز'}</Action>
            </Card>
          );
        }
        const id = item.uid || item.id;
        const present = team.localCheckedIn[id] ?? (item.isCheckedIn === true || item.attendanceStatus === 'checked_in');
        return (
          <Card>
            <Copy kind="heading">{item.name_ar || item.name}</Copy>
            <Badge color={present ? palette.green : palette.muted}>{present ? 'حاضر' : 'غير حاضر'}</Badge>
            <Detail label="التخصص" value={item.specialty_ar || item.specialty} />
            <Detail label="الغرفة" value={item.assignedRoom} />
            <Detail label="الهاتف" value={item.phone} />
            <Row>
              <Action onPress={() => team.handleToggleDoctorAttendance(item)} icon="checkmark-circle-outline">{present ? 'تسجيل الانصراف' : 'تسجيل الحضور'}</Action>
              <Action onPress={() => router.push('/appointments/new', { doctorId: id })} icon="calendar-outline">حجز موعد</Action>
            </Row>
          </Card>
        );
      }}
    >
      <Row>
        {options.map(option => (
          <Action key={option.id} tone={tab === option.id ? 'primary' : 'soft'} onPress={() => setTab(option.id)}>{option.label} ({option.items.length})</Action>
        ))}
      </Row>
      <Feedback message={team.toastMsg} />
    </Page>
  );
}

function TransactionSheet({ controller: f, expense, detailed }) {
  const close = () => expense ? f.setShowExpenseModal(false) : f.setShowIncomeModal(false);
  const title = expense ? 'تسجيل مصروف' : 'تسجيل إيراد';
  return (
    <Sheet title={title} close={close}>
      <Page>
        <Card>
          <Field label="البيان" value={expense ? f.expTitle : f.incTitle} onChange={expense ? f.setExpTitle : f.setIncTitle} />
          <Field label="المبلغ (ج.م)" value={expense ? f.expAmount : f.incAmount} onChange={expense ? f.setExpAmount : f.setIncAmount} keyboardType="decimal-pad" />
          <Choose label="الفئة" value={expense ? f.expCategory : f.incCategory} onChange={expense ? f.setExpCategory : f.setIncCategory} options={expense ? EXPENSE_CATEGORIES : INCOME_CATEGORIES} />
          <Choose label="طريقة الدفع" value={expense ? f.expPaymentMethod : f.incPaymentMethod} onChange={expense ? f.setExpPaymentMethod : f.setIncPaymentMethod} options={PAYMENT_METHODS} />
          <Field label={expense ? 'المستفيد' : 'اسم الدافع'} value={expense ? f.expRecipient : f.incPayerName} onChange={expense ? f.setExpRecipient : f.setIncPayerName} />
          {detailed && (
            <>
              <Choose
                label="الأخصائي"
                value={expense ? f.expDoctorId : f.incDoctorId}
                onChange={expense ? f.setExpDoctorId : f.setIncDoctorId}
                options={[{ id: '', label: 'عام للمركز' }, ...doctorOptions(f.centerDoctors)]}
              />
              <Field label={expense ? 'رقم الفاتورة' : 'رقم الإيصال'} value={expense ? f.expInvoiceNo : f.incReceiptNo} onChange={expense ? f.setExpInvoiceNo : f.setIncReceiptNo} />
              <Field label="ملاحظات" value={expense ? f.expNotes : f.incNotes} onChange={expense ? f.setExpNotes : f.setIncNotes} multiline />
            </>
          )}
          <Action tone="primary" busy={expense ? f.savingExp : f.savingInc} onPress={() => expense ? f.handleSaveExpense() : f.handleSaveIncome()}>حفظ الحركة</Action>
        </Card>
      </Page>
    </Sheet>
  );
}

export function Treasury() {
  const t = useTreasury();
  const totals = [
    ['الإيرادات', t.summary.totalIncome], ['المصروفات', t.summary.totalExpense],
    ['صافي النقد بالدرج', t.summary.netCashInDrawer], ['المدفوعات الإلكترونية', t.summary.digitalTotal],
    ['صافي اليوم', t.summary.netOverall], ['المبالغ غير المحصلة', t.summary.unpaidAppointments],
    ['الخصومات', t.summary.totalDiscountsToday],
  ];
  function printLedger() {
    return printReport({
      title: 'كشف الخزينة', center: t.centerName, date: t.selectedDate, sections: [
        { rows: totals.map(([label, amount]) => [label, formatCurrency(amount)]) },
        { columns: ['البيان', 'التوقيت', 'الحركة', 'طريقة الدفع', 'المبلغ', 'الإيصال'], rows: t.filteredLedger.map(item => [
          item.title, format12h(item.time), item.type === 'expense' ? 'صادر' : 'وارد',
          methodLabel(item.paymentMethod), formatCurrency(item.amount), item.receiptNo,
        ]) },
      ],
    });
  }
  return (
    <>
      <Page
        items={t.filteredLedger} refreshing={t.loading} onRefresh={t.loadAppointmentsRevenue}
        empty={<Empty busy={t.loading}>لا توجد حركات مطابقة</Empty>}
        renderItem={({ item }) => (
          <Card>
            <Copy kind="heading">{item.title}</Copy>
            <Row>
              <Badge>{item.type === 'expense' ? 'صادر' : 'وارد'}</Badge>
              <Badge>{formatCurrency(item.amount)}</Badge>
              {!item.isPaid && <Badge color={palette.danger}>غير محصل</Badge>}
            </Row>
            <Detail label="التصنيف" value={item.category} />
            <Detail label="طريقة الدفع" value={methodLabel(item.paymentMethod)} />
            <Detail label="التوقيت" value={format12h(item.time)} />
            <Detail label="الطرف" value={item.payerName} />
            <Detail label="الأخصائي" value={item.doctorName} />
            <Detail label="رقم الإيصال" value={item.receiptNo} />
            <Detail label="سجلها" value={item.recordedBy} />
            <Detail label="ملاحظات" value={item.notes} />
            {item.hasDiscount && <Detail label={item.discountReason || 'الخصم'} value={formatCurrency(item.discountAmount)} />}
            {item.canDelete && <Action tone="danger" icon="trash-outline" onPress={() => t.handleDeleteTransaction(item.id, item.title)}>حذف الحركة</Action>}
          </Card>
        )}
      >
        <Feedback message={t.toastMsg} />
        <Card>
          <DateField label="تاريخ كشف الخزينة" value={t.selectedDate} onChange={t.setSelectedDate} />
          <Row>
            <Action tone="primary" icon="add" onPress={() => t.setShowIncomeModal(true)}>إيراد</Action>
            <Action icon="remove" onPress={() => t.setShowExpenseModal(true)}>مصروف</Action>
            <Action icon="print-outline" onPress={printLedger}>طباعة</Action>
          </Row>
        </Card>
        <Row>
          {totals.slice(0, 3).map(([label, amount]) => <Stat key={label} label={label} value={formatCurrency(amount)} />)}
        </Row>
        <More title="تفاصيل الدخل وطرق الدفع">
        <Row>
          {totals.slice(3).map(([label, amount]) => <Stat key={label} label={label} value={formatCurrency(amount)} />)}
        </Row>
        <Card>
          <Detail label="النقد الوارد" value={formatCurrency(t.summary.cashIncome)} />
          <Detail label="النقد الصادر" value={formatCurrency(t.summary.cashExpense)} />
          <Detail label="إنستا باي" value={formatCurrency(t.summary.instaPayTotal)} />
          <Detail label="البطاقات" value={formatCurrency(t.summary.cardTotal)} />
          <Detail label="المحافظ الإلكترونية" value={formatCurrency(t.summary.walletTotal)} />
        </Card>
        </More>
        <Choose label="نوع الحركة" value={t.activeTab} options={transactions} onChange={t.setActiveTab} />
        <Field placeholder="بحث بالبيان أو الدافع أو رقم الإيصال" value={t.searchQuery} onChange={t.setSearchQuery} />
      </Page>
      {t.showIncomeModal && <TransactionSheet controller={t} detailed />}
      {t.showExpenseModal && <TransactionSheet controller={t} expense detailed />}
    </>
  );
}

function QualityCard({ doctor, controller: report }) {
  const id = doctor.uid || doctor.id;
  const data = report.qualityData[id] || {};
  const cases = report.getDoctorCases(id, doctor.name_ar, doctor.name);
  const [delays, setDelays] = useState(null);
  return (
    <Card>
      <Copy kind="heading">{doctor.name_ar || doctor.name}</Copy>
      <Detail label="الغرفة" value={doctor.assignedRoom} />
      <Detail label="الحالات المسجلة" value={data.customCasesCount ?? cases.length} />
      <Choose label="الالتزام بالبروتوكول" value={data.protocol || 'compliant'} options={roles} onChange={value => report.handleUpdateDoctorQuality(doctor, 'protocol', value)} />
      <Choose label="الالتزام بالزي" value={data.uniform || 'compliant'} options={roles} onChange={value => report.handleUpdateDoctorQuality(doctor, 'uniform', value)} />
      <Field
        label="التأخيرات" value={delays ?? data.delays ?? '0 د'} onChange={setDelays}
        onEndEditing={() => {
          if (delays != null && delays !== data.delays) report.handleUpdateDoctorQuality(doctor, 'delays', delays);
          setDelays(null);
        }}
      />
      <Action icon="shield-checkmark-outline" onPress={() => report.handleToggleAdminApproval(doctor)}>
        {data.status === 'admin_approved' ? 'معتمد · إلغاء الاعتماد' : 'اعتماد الإدارة'}
      </Action>
    </Card>
  );
}

export function DailyReport() {
  const d = useDailyReport();
  const [tab, setTab] = useState('quality');
  const totals = [
    ['إجمالي الحالات', d.totalCasesSum],
    ['وارد اليوم', formatCurrency(d.autoIncomeBreakdown.totalAutoInflow)],
    ['صادر اليوم', formatCurrency(d.totalExpenseSum)],
    ['الصافي', formatCurrency(d.netBalance)],
  ];
  const entries = tab === 'income' ? d.autoIncomeBreakdown.allInflow : d.expenseList;
  function printDaily() {
    const financialRows = items => items.map(item => [item.title, formatCurrency(item.amount), methodLabel(item.method), format12h(item.time)]);
    return printReport({
      title: 'التقرير اليومي', center: d.centerName, date: d.selectedDate, sections: [
        { rows: totals },
        { label: 'جودة الفريق', columns: ['الأخصائي', 'عدد الحالات', 'البروتوكول', 'الزي', 'التأخيرات', 'الاعتماد'], rows: d.centerDoctors.map(doctor => {
          const id = doctor.uid || doctor.id;
          const entry = d.qualityData[id] || {};
          return [doctor.name_ar || doctor.name, entry.customCasesCount ?? d.getDoctorCases(id, doctor.name_ar, doctor.name).length,
            entry.protocol === 'non_compliant' ? 'غير ملتزم' : 'ملتزم', entry.uniform === 'non_compliant' ? 'غير ملتزم' : 'ملتزم',
            entry.delays || '0', entry.status === 'admin_approved' ? 'معتمد' : 'قيد المراجعة'];
        }) },
        { label: 'الوارد', rows: financialRows(d.autoIncomeBreakdown.allInflow) },
        { label: 'الصادر', rows: financialRows(d.expenseList) },
      ],
    });
  }
  return (
    <>
      <Page
        items={tab === 'quality' ? d.centerDoctors : entries}
        keyExtractor={item => `${tab}:${item.uid || item.id}:${d.selectedDate}`}
        empty={<Empty busy={d.loading}>لا توجد بيانات لهذا القسم</Empty>}
        renderItem={({ item }) => tab === 'quality' ? <QualityCard doctor={item} controller={d} /> : (
          <Card>
            <Copy kind="heading">{item.title}</Copy>
            <Detail label="المبلغ" value={formatCurrency(item.amount)} />
            <Detail label="الوسيلة" value={methodLabel(item.method)} />
            <Detail label="التوقيت" value={format12h(item.time)} />
            <Detail label="الأخصائي" value={item.doctorName} />
            {item.isAuto ? (
              <Badge>{item.isPaid ? 'محصل من الجلسات' : 'مستحق من الجلسات'}</Badge>
            ) : (
              <Action tone="danger" icon="trash-outline" onPress={() => d.handleDeleteTransaction(item.id)}>حذف الحركة</Action>
            )}
          </Card>
        )}
      >
        <Card>
          <DateField label="تاريخ التقرير" value={d.selectedDate} onChange={d.setSelectedDate} />
          <Row>
            <Action icon="print-outline" onPress={printDaily}>طباعة التقرير</Action>
            <Action icon="checkmark-done-outline" onPress={d.handleMarkAllCompliant}>الكل ملتزم</Action>
          </Row>
        </Card>
        <Feedback message={d.toastMsg} />
        <Row>{totals.map(([label, value]) => <Stat key={label} label={label} value={value} />)}</Row>
        <Choose label="جزء التقرير" value={tab} onChange={setTab} options={[
          { id: 'quality', label: 'جودة الفريق' }, { id: 'income', label: 'الوارد' }, { id: 'expense', label: 'الصادر' },
        ]} />
        {tab === 'income' && <Action tone="primary" icon="add" onPress={() => d.setShowIncomeModal(true)}>إضافة إيراد</Action>}
        {tab === 'expense' && <Action tone="primary" icon="add" onPress={() => d.setShowExpenseModal(true)}>إضافة مصروف</Action>}
      </Page>
      {d.showIncomeModal && <TransactionSheet controller={d} />}
      {d.showExpenseModal && <TransactionSheet controller={d} expense />}
    </>
  );
}
