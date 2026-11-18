import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import {
  Wallet,
  CreditCard,
  Banknote,
  ArrowDownCircle,
  ArrowUpCircle,
  Printer,
  Plus,
  CheckCircle2,
  Calendar,
  RefreshCw,
  FileText,
  Search,
  Filter,
  Trash2,
  DollarSign,
  User,
  Stethoscope,
  TrendingUp,
  Tag,
  X,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  limit,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatCurrency, getTodayString, format12h } from '@/lib/utils';

export const INCOME_CATEGORIES = [
  'جلسة علاج طبيعي وتأهيل',
  'باقة علاج طبيعي وتأهيل',
  'كشف وتقييم حركي أولي',
  'بيع مستلزمات طبية وأحزمة ودعامات',
  'تأمين صحي / عقد شركات',
  'إيداع / عهدة نقدية بالخزينة',
  'إيراد عام / متنوع',
];

export const EXPENSE_CATEGORIES = [
  'مستلزمات عيادة واستهلاكات طبية (جل/كحول/إلكترودات)',
  'صرف مستحقات / سلفة أخصائي علاج طبيعي',
  'أجور عمالة ونظافة وضيافة',
  'صيانة أجهزة وتجهيزات طبية',
  'فواتير ومرافق (إنترنت/كهرباء/مياه)',
  'مطبوعات وأوراق واستقبال',
  'استرداد أو تسوية مالية لمريض (Refund)',
  'نثريات ومصروفات عامة',
];

export const PAYMENT_METHODS = [
  { id: 'cash', label: 'نقدي بالدرج (Cash)' },
  { id: 'instapay', label: 'إنستا باي (InstaPay)' },
  { id: 'card', label: 'بطاقة بنكية (POS / Visa)' },
  { id: 'wallet', label: 'محفظة إلكترونية (Vodafone Cash / Smart)' },
];

export default function ReceptionTreasuryPage() {
  const { user, profile, centerId, centerName, centerDoctors, centerSessionPrice } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [appointments, setAppointments] = useState([]);
  const [manualTransactions, setManualTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  // Active Tab & Search
  const [activeTab, setActiveTab] = useState('all'); // all | income | expense | cash | digital
  const [searchQuery, setSearchQuery] = useState('');

  // Add Income Modal State
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incAmount, setIncAmount] = useState('');
  const [incCategory, setIncCategory] = useState(INCOME_CATEGORIES[0]);
  const [incPaymentMethod, setIncPaymentMethod] = useState('cash');
  const [incPayerName, setIncPayerName] = useState('');
  const [incDoctorId, setIncDoctorId] = useState('');
  const [incReceiptNo, setIncReceiptNo] = useState('');
  const [incNotes, setIncNotes] = useState('');
  const [savingInc, setSavingInc] = useState(false);

  // Add Expense Modal State
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expPaymentMethod, setExpPaymentMethod] = useState('cash');
  const [expRecipient, setExpRecipient] = useState('');
  const [expDoctorId, setExpDoctorId] = useState('');
  const [expInvoiceNo, setExpInvoiceNo] = useState('');
  const [expNotes, setExpNotes] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Real-time listener for manual transactions on selectedDate
  useEffect(() => {
    if (!user) return;
    setLoading(true);

    let q = query(
      collection(db, 'reception_expenses'),
      where('date', '==', selectedDate)
    );
    if (centerId) {
      q = query(
        collection(db, 'reception_expenses'),
        where('date', '==', selectedDate),
        where('centerId', '==', centerId)
      );
    }

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((item) => !centerId || item.centerId === centerId || item.center_id === centerId);
        setManualTransactions(list);
        setLoading(false);
      },
      (err) => {
        console.warn('Error listening to transactions:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user, centerId, selectedDate]);

  // Load appointments/sessions revenue strictly for this center on selected date
  const loadAppointmentsRevenue = async () => {
    if (!user) return;
    try {
      const map = new Map();

      if (centerId) {
        const [s1, s2, s3, s4] = await Promise.all([
          getDocs(
            query(
              collection(db, 'appointments'),
              where('centerId', '==', centerId),
              where('date', '==', selectedDate)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'appointments'),
              where('center_id', '==', centerId),
              where('date', '==', selectedDate)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'sessions'),
              where('centerId', '==', centerId),
              where('date', '==', selectedDate)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'sessions'),
              where('center_id', '==', centerId),
              where('date', '==', selectedDate)
            )
          ).catch(() => ({ docs: [] })),
        ]);
        [...s1.docs, ...s2.docs, ...s3.docs, ...s4.docs].forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      }

      const docIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
      for (const dId of docIds.slice(0, 10)) {
        const [snapD1, snapD2] = await Promise.all([
          getDocs(
            query(
              collection(db, 'appointments'),
              where('doctorId', '==', dId),
              where('date', '==', selectedDate)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'appointments'),
              where('doctorUID', '==', dId),
              where('date', '==', selectedDate)
            )
          ).catch(() => ({ docs: [] })),
        ]);
        [...snapD1.docs, ...snapD2.docs].forEach((d) => {
          if (!map.has(d.id)) map.set(d.id, { id: d.id, ...d.data() });
        });
      }

      const list = Array.from(map.values())
        .filter((a) => a.status !== 'cancelled')
        .filter((a) => {
          if (!centerId) return true;
          if (a.centerId && a.centerId !== centerId) return false;
          if (a.center_id && a.center_id !== centerId) return false;
          if (a.clinicId && a.clinicId !== centerId) return false;
          const matchesCenter = a.centerId === centerId || a.center_id === centerId || a.clinicId === centerId;
          const matchesDoc = docIds.length > 0 && (docIds.includes(a.doctorId) || docIds.includes(a.doctorUID) || docIds.includes(a.doctorID));
          return matchesCenter || matchesDoc;
        });
      setAppointments(list);
    } catch (err) {
      console.error('Error loading appointments revenue:', err);
    }
  };

  useEffect(() => {
    loadAppointmentsRevenue();
  }, [user, centerId, selectedDate, centerDoctors.length]);

  // Handle Adding Manual Income
  const handleSaveIncome = async (e) => {
    e.preventDefault();
    const amountNum = Number(incAmount);
    if (!incTitle.trim() || !amountNum || amountNum <= 0) {
      alert('يرجى كتابة بيان الإيراد وتحديد مبلغ صحيح');
      return;
    }

    setSavingInc(true);
    try {
      const selectedDoc = centerDoctors.find((d) => (d.uid || d.id) === incDoctorId);
      const payload = {
        type: 'income',
        title: incTitle.trim(),
        amount: amountNum,
        category: incCategory,
        paymentMethod: incPaymentMethod,
        payerName: incPayerName.trim() || 'عميل / مريض بالاستقبال',
        doctorId: incDoctorId || null,
        doctorName: selectedDoc?.name_ar || selectedDoc?.name || null,
        receiptNo: incReceiptNo.trim() || `REC-${Date.now().toString().slice(-6)}`,
        notes: incNotes.trim(),
        date: selectedDate,
        centerId: centerId || null,
        center_id: centerId || null,
        centerName: centerName || '',
        recordedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        recordedByUid: user.uid,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'reception_expenses'), payload);
      setShowIncomeModal(false);
      setIncTitle('');
      setIncAmount('');
      setIncPayerName('');
      setIncReceiptNo('');
      setIncNotes('');
      showToast(`تم تسجيل إيراد بقيمة ${formatCurrency(amountNum)} بنجاح في الخزينة`);
    } catch (err) {
      console.error('Error saving income:', err);
      showToast('حدث خطأ أثناء حفظ الإيراد');
    } finally {
      setSavingInc(false);
    }
  };

  // Handle Adding Manual Expense / Spending
  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const amountNum = Number(expAmount);
    if (!expTitle.trim() || !amountNum || amountNum <= 0) {
      alert('يرجى كتابة بيان المصروف وتحديد مبلغ صحيح');
      return;
    }

    setSavingExp(true);
    try {
      const selectedDoc = centerDoctors.find((d) => (d.uid || d.id) === expDoctorId);
      const payload = {
        type: 'expense',
        title: expTitle.trim(),
        amount: amountNum,
        category: expCategory,
        paymentMethod: expPaymentMethod,
        recipient: expRecipient.trim() || 'مورد / جهة خارجية',
        doctorId: expDoctorId || null,
        doctorName: selectedDoc?.name_ar || selectedDoc?.name || null,
        invoiceNo: expInvoiceNo.trim() || '',
        notes: expNotes.trim(),
        date: selectedDate,
        centerId: centerId || null,
        center_id: centerId || null,
        centerName: centerName || '',
        recordedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        recordedByUid: user.uid,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'reception_expenses'), payload);
      setShowExpenseModal(false);
      setExpTitle('');
      setExpAmount('');
      setExpRecipient('');
      setExpInvoiceNo('');
      setExpNotes('');
      showToast(`تم صرف وتسجيل مصروف بقيمة ${formatCurrency(amountNum)} من الخزينة`);
    } catch (err) {
      console.error('Error saving expense:', err);
      showToast('حدث خطأ أثناء حفظ المصروف');
    } finally {
      setSavingExp(false);
    }
  };

  // Handle Delete Transaction
  const handleDeleteTransaction = async (tId, title) => {
    if (!window.confirm(`هل أنت متأكد من حذف حركة "${title}" من الخزينة؟`)) return;
    try {
      await deleteDoc(doc(db, 'reception_expenses', tId));
      showToast('تم حذف الحركة المالية من السجل');
    } catch (err) {
      console.error('Error deleting transaction:', err);
    }
  };

  // Build Unified Ledger (Appointments revenue + manual transactions)
  const unifiedTransactions = useMemo(() => {
    const list = [];

    // 1. Appointments Revenue
    appointments.forEach((a) => {
      const amount =
        Number(a.paidAmount ?? a.totalCost ?? a.fees ?? a.packagePrice ?? a.sessionPrice ?? 0) || 0;
      const isPaid = a.paid === true || a.paymentStatus === 'paid' || Number(a.paidAmount) > 0;
      list.push({
        id: `appt_${a.id}`,
        type: 'income',
        source: 'appointment',
        title: `${a.packageName || a.bookingTypeLabel || 'جلسة علاج طبيعي'} - ${a.patientName || 'مريض'}`,
        amount,
        isPaid,
        category: a.packageName ? 'باقة علاج طبيعي وتأهيل' : 'جلسة علاج طبيعي وتأهيل',
        paymentMethod: a.paymentMethod || 'cash',
        payerName: a.patientName || 'مريض',
        doctorName: a.doctorName || 'أخصائي المركز',
        time: a.time || '—',
        receiptNo: a.id.slice(-6).toUpperCase(),
        notes: a.assignedRoom ? `الغرفة: ${a.assignedRoom}` : '',
        hasDiscount: Boolean(a.hasDiscount || Number(a.discountAmount) > 0),
        discountAmount: Number(a.discountAmount || 0),
        originalAmount: Number(a.originalAmount || 0),
        discountReason: a.discountReason || '',
      });
    });

    // 2. Manual Transactions (Income + Expense)
    manualTransactions.forEach((m) => {
      const isExp = m.type === 'expense' || (!m.type && m.amount); // backward compatibility
      list.push({
        id: m.id,
        type: isExp ? 'expense' : 'income',
        source: 'manual',
        title: m.title,
        amount: Number(m.amount) || 0,
        isPaid: true,
        category: m.category || (isExp ? 'مصروفات عامة' : 'إيراد متنوع'),
        paymentMethod: m.paymentMethod || 'cash',
        payerName: m.payerName || m.recipient || '—',
        doctorName: m.doctorName || null,
        time: m.createdAt?.toDate ? format12h(m.createdAt.toDate().toTimeString().slice(0, 5)) : '—',
        receiptNo: m.receiptNo || m.invoiceNo || m.id.slice(-5).toUpperCase(),
        notes: m.notes || '',
        recordedBy: m.recordedBy || 'الاستقبال',
        canDelete: true,
      });
    });

    return list.sort((a, b) => (b.time || '').localeCompare(a.time || ''));
  }, [appointments, manualTransactions]);

  // Financial Summary KPIs
  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let cashIncome = 0;
    let cashExpense = 0;
    let instaPayTotal = 0;
    let cardTotal = 0;
    let walletTotal = 0;
    let unpaidAppointments = 0;

    unifiedTransactions.forEach((t) => {
      if (t.type === 'income') {
        if (t.isPaid) {
          totalIncome += t.amount;
          if (t.paymentMethod === 'cash') cashIncome += t.amount;
          else if (t.paymentMethod === 'instapay') instaPayTotal += t.amount;
          else if (t.paymentMethod === 'card') cardTotal += t.amount;
          else if (t.paymentMethod === 'wallet') walletTotal += t.amount;
        } else {
          unpaidAppointments += t.amount;
        }
      } else if (t.type === 'expense') {
        totalExpense += t.amount;
        if (t.paymentMethod === 'cash') cashExpense += t.amount;
      }
    });

    const netCashInDrawer = cashIncome - cashExpense;
    const digitalTotal = instaPayTotal + cardTotal + walletTotal;
    const netOverall = totalIncome - totalExpense;

    const totalDiscountsToday = appointments.reduce((sum, a) => sum + Number(a.discountAmount || 0), 0);
    const discountedCountToday = appointments.filter((a) => (a.hasDiscount || Number(a.discountAmount) > 0)).length;

    return {
      totalIncome,
      totalExpense,
      cashIncome,
      cashExpense,
      netCashInDrawer,
      instaPayTotal,
      cardTotal,
      walletTotal,
      digitalTotal,
      netOverall,
      unpaidAppointments,
      totalDiscountsToday,
      discountedCountToday,
    };
  }, [unifiedTransactions]);

  // Filtered Ledger
  const filteredLedger = useMemo(() => {
    return unifiedTransactions.filter((t) => {
      // Tab filter
      if (activeTab === 'income' && t.type !== 'income') return false;
      if (activeTab === 'expense' && t.type !== 'expense') return false;
      if (activeTab === 'cash' && t.paymentMethod !== 'cash') return false;
      if (activeTab === 'digital' && t.paymentMethod === 'cash') return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (t.title || '').toLowerCase().includes(q);
        const matchPayer = (t.payerName || '').toLowerCase().includes(q);
        const matchDoc = (t.doctorName || '').toLowerCase().includes(q);
        const matchCat = (t.category || '').toLowerCase().includes(q);
        const matchRec = (t.receiptNo || '').toLowerCase().includes(q);
        if (!matchTitle && !matchPayer && !matchDoc && !matchCat && !matchRec) return false;
      }

      return true;
    });
  }, [unifiedTransactions, activeTab, searchQuery]);

  return (
    <ReceptionLayout
      title="إدارة الخزينة والمالية (الدخل والمصروفات اليومية)"
      subtitle="المتابعة الحية لكافة الإيرادات، المدفوعات، تحصيل النقدية والإلكتروني، وتسليم عهدة الوردية"
    >
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 120,
            padding: '14px 22px',
            borderRadius: '14px',
            background: '#0f172a',
            color: '#ffffff',
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontWeight: 800,
            fontSize: '0.9rem',
          }}
        >
          <CheckCircle2 size={18} color="#4ade80" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        {/* Top Controls & Action Buttons */}
        <div
          className="glass-panel no-print"
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Calendar size={18} color="#7c3aed" />
            <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>
              تاريخ الخزينة والوردية:
            </span>
            <input
              type="date"
              className="form-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ width: 'auto' }}
            />
            <button
              type="button"
              onClick={() => {
                loadAppointmentsRevenue();
                showToast('تم تحديث أرقام الخزينة والجلسات مباشرة');
              }}
              className="btn btn-outline"
              style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            >
              <RefreshCw size={15} />
              <span>تحديث حي</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Record Income Button */}
            <button
              type="button"
              onClick={() => setShowIncomeModal(true)}
              className="btn btn-primary"
              style={{
                background: 'linear-gradient(135deg, #059669, #10b981)',
                padding: '9px 16px',
                fontSize: '0.84rem',
              }}
            >
              <ArrowUpCircle size={16} />
              <span>+ تسجيل إيراد / مقبوضات</span>
            </button>

            {/* Record Spending Button */}
            <button
              type="button"
              onClick={() => setShowExpenseModal(true)}
              className="btn btn-primary"
              style={{
                background: 'linear-gradient(135deg, #e11d48, #be123c)',
                padding: '9px 16px',
                fontSize: '0.84rem',
              }}
            >
              <ArrowDownCircle size={16} />
              <span>- تسجيل مصروف / مدفوعات</span>
            </button>

            {/* Print Handover Button */}
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-outline"
              style={{ padding: '9px 14px', fontSize: '0.84rem' }}
            >
              <Printer size={16} />
              <span>طباعة كشف الخزينة</span>
            </button>
          </div>
        </div>

        {/* 5-Card Financial KPI Dashboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '14px',
          }}
        >
          {/* Card 1: Total Inflow */}
          <div
            className="glass-panel"
            style={{
              padding: '18px',
              border: '1.5px solid #86efac',
              background: '#f0fdf4',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 800 }}>
                إجمالي الدخل والمقبوضات
              </span>
              <ArrowUpCircle size={20} color="#16a34a" />
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#15803d', marginTop: '6px' }}>
              {formatCurrency(summary.totalIncome)}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px', fontWeight: 700 }}>
              جلسات وباقات ومبيعات مستلزمات
            </div>
          </div>

          {/* Card 2: Total Outflow */}
          <div
            className="glass-panel"
            style={{
              padding: '18px',
              border: '1.5px solid #fecdd3',
              background: '#fff1f2',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#9f1239', fontWeight: 800 }}>
                إجمالي المصروفات والمدفوعات
              </span>
              <ArrowDownCircle size={20} color="#e11d48" />
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#be123c', marginTop: '6px' }}>
              {formatCurrency(summary.totalExpense)}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px', fontWeight: 700 }}>
              مستلزمات، سلف أخصائيين، ونثريات
            </div>
          </div>

          {/* Card 3: Net Cash in Drawer */}
          <div
            className="glass-panel"
            style={{
              padding: '18px',
              background: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 60%, #7c3aed 100%)',
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#ddd6fe', fontWeight: 800 }}>
                النقدية الحالية بالدرج (Cash Handover)
              </span>
              <Banknote size={20} color="#ddd6fe" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 900, marginTop: '6px' }}>
              {formatCurrency(summary.netCashInDrawer)}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#ede9fe', marginTop: '3px', fontWeight: 600 }}>
              مقبوضات نقدية ({formatCurrency(summary.cashIncome)}) - مصروفات ({formatCurrency(summary.cashExpense)})
            </div>
          </div>

          {/* Card 4: Digital Payments Total */}
          <div
            className="glass-panel"
            style={{
              padding: '18px',
              border: '1.5px solid #c7d2fe',
              background: '#f5f3ff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#4338ca', fontWeight: 800 }}>
                المتحصلات الرقمية (Digital)
              </span>
              <CreditCard size={20} color="#6366f1" />
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#3730a3', marginTop: '6px' }}>
              {formatCurrency(summary.digitalTotal)}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px', fontWeight: 700 }}>
              InstaPay ({formatCurrency(summary.instaPayTotal)}) • Visa ({formatCurrency(summary.cardTotal)})
            </div>
          </div>

          {/* Card 5: Net Overall Shift Profit */}
          <div
            className="glass-panel"
            style={{
              padding: '18px',
              border: '1.5px solid #cbd5e1',
              background: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#334155', fontWeight: 800 }}>
                صافي دخل الوردية الشامل
              </span>
              <TrendingUp size={20} color="#0d9488" />
            </div>
            <div
              style={{
                fontSize: '1.6rem',
                fontWeight: 900,
                color: summary.netOverall >= 0 ? '#0f766e' : '#dc2626',
                marginTop: '6px',
              }}
            >
              {formatCurrency(summary.netOverall)}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px', fontWeight: 700 }}>
              {summary.unpaidAppointments > 0
                ? `يوجد ${formatCurrency(summary.unpaidAppointments)} غير محصل`
                : 'جميع الحسابات مستوفاة'}
            </div>
          </div>

          {/* Card 6: Discounts & Concessions Granted Today */}
          <div
            className="glass-panel"
            style={{
              padding: '18px',
              border: '1.5px solid #86efac',
              background: '#f0fdf4',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 800 }}>
                خصومات وتسهيلات اليوم 🏷️
              </span>
              <Tag size={20} color="#15803d" />
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#15803d', marginTop: '6px' }}>
              -{formatCurrency(summary.totalDiscountsToday)}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#166534', marginTop: '3px', fontWeight: 700 }}>
              {summary.discountedCountToday} حالة تم تطبيق خصم لها
            </div>
          </div>
        </div>

        {/* Filter Bar & Search */}
        <div
          className="glass-panel no-print"
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          {/* Segmented Filter Buttons */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`btn ${activeTab === 'all' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '7px 14px', fontSize: '0.78rem' }}
            >
              كل الحركات ({unifiedTransactions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('income')}
              className={`btn ${activeTab === 'income' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '7px 14px', fontSize: '0.78rem' }}
            >
              المقبوضات فقط
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('expense')}
              className={`btn ${activeTab === 'expense' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '7px 14px', fontSize: '0.78rem' }}
            >
              المصروفات فقط
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cash')}
              className={`btn ${activeTab === 'cash' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '7px 14px', fontSize: '0.78rem' }}
            >
              نقدية الدرج (Cash)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('digital')}
              className={`btn ${activeTab === 'digital' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '7px 14px', fontSize: '0.78rem' }}
            >
              إنستا باي والبطاقات
            </button>
          </div>

          {/* Search Box */}
          <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px', maxWidth: '380px' }}>
            <Search
              size={16}
              color="#94a3b8"
              style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              placeholder="بحث في البيان، المريض، الأخصائي، الإيصال..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingRight: '36px', paddingTop: '7px', paddingBottom: '7px', fontSize: '0.8rem' }}
            />
          </div>
        </div>

        {/* Live Transaction Ledger Table */}
        <div className="glass-panel" style={{ padding: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FileText size={20} color="#7c3aed" />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                سجل حركات الخزينة والوردية ({filteredLedger.length})
              </h3>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700 }}>
              تاريخ اليوم: <strong>{selectedDate}</strong>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
              جاري تحميل المعاملات المالية...
            </div>
          ) : filteredLedger.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
              لا توجد حركات مالية مطابقة للفلتر
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredLedger.map((t) => {
                const isIncome = t.type === 'income';
                return (
                  <div
                    key={t.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: '14px',
                      border: `1.5px solid ${isIncome ? '#bbf7d0' : '#fecdd3'}`,
                      background: isIncome ? 'rgba(240, 253, 244, 0.5)' : 'rgba(255, 241, 242, 0.5)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    {/* Right: Info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '12px',
                          background: isIncome ? '#dcfce7' : '#ffe4e6',
                          color: isIncome ? '#166534' : '#9f1239',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {isIncome ? <ArrowUpCircle size={22} /> : <ArrowDownCircle size={22} />}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.96rem', fontWeight: 900, color: '#0f172a' }}>
                            {t.title}
                          </span>
                          <span
                            className={`badge ${
                              isIncome ? 'badge-emerald' : 'badge-rose'
                            }`}
                            style={{ fontSize: '0.68rem', padding: '2px 8px' }}
                          >
                            {isIncome ? '+ إيراد / مقبوضات' : '- مصروف / مدفوعات'}
                          </span>
                          <span className="badge badge-blue" style={{ fontSize: '0.68rem' }}>
                            {t.category}
                          </span>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            flexWrap: 'wrap',
                            marginTop: '4px',
                            fontSize: '0.78rem',
                            color: '#64748b',
                            fontWeight: 700,
                          }}
                        >
                          <span>
                            💳 طريقة الدفع:{' '}
                            <strong style={{ color: '#0f172a' }}>
                              {PAYMENT_METHODS.find((p) => p.id === t.paymentMethod)?.label || t.paymentMethod}
                            </strong>
                          </span>
                          {t.payerName && <span>👤 الطرف: {t.payerName}</span>}
                          {t.doctorName && <span>👨‍⚕️ الأخصائي: {t.doctorName}</span>}
                          {t.receiptNo && <span>🧾 إيصال: #{t.receiptNo}</span>}
                          {t.time && <span>⏰ {t.time}</span>}
                          {t.notes && <span style={{ color: '#0f766e' }}>📝 {t.notes}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Left: Amount & Actions */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ textAlign: 'left' }}>
                        <div
                          style={{
                            fontSize: '1.18rem',
                            fontWeight: 900,
                            color: isIncome ? '#15803d' : '#be123c',
                          }}
                        >
                          {isIncome ? '+' : '-'} {formatCurrency(t.amount)}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>
                          {t.isPaid ? 'خالص ومسجل' : 'آجل / غير مسدد'}
                        </div>
                      </div>

                      {t.canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTransaction(t.id, t.title)}
                          className="btn btn-outline no-print"
                          style={{
                            padding: '6px 8px',
                            borderColor: '#fecaca',
                            color: '#dc2626',
                          }}
                          title="حذف الحركة"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Shift Handover Sign-off Section (Printable) */}
          <div
            style={{
              marginTop: '22px',
              padding: '18px 20px',
              borderRadius: '16px',
              background: '#f8fafc',
              border: '1.5px dashed #94a3b8',
              fontSize: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ fontWeight: 900, color: '#5b21b6', fontSize: '0.98rem' }}>
                📋 محضر تسليم عهدة وخزينة الاستقبال اليومية ({selectedDate})
              </div>
              <div style={{ color: '#64748b', fontWeight: 700 }}>
                {centerName}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <span style={{ color: '#64748b' }}>موظف الاستقبال المسلم: </span>
                <strong>{profile?.name_ar || profile?.name || 'مساعد الاستقبال'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>إجمالي النقدية المقبوضة: </span>
                <strong style={{ color: '#15803d' }}>{formatCurrency(summary.cashIncome)}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>إجمالي المصروفات النقدية: </span>
                <strong style={{ color: '#dc2626' }}>- {formatCurrency(summary.cashExpense)}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>صافي النقدية بالدرج للتسليم: </span>
                <strong style={{ color: '#5b21b6', fontSize: '1.02rem' }}>
                  {formatCurrency(summary.netCashInDrawer)}
                </strong>
              </div>
            </div>

            <div
              style={{
                paddingTop: '12px',
                borderTop: '1px solid #cbd5e1',
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '20px',
              }}
            >
              <div style={{ width: '220px' }}>
                <div style={{ color: '#64748b', marginBottom: '35px' }}>توقيع موظف الاستقبال:</div>
                <div style={{ borderBottom: '1px solid #475569' }} />
              </div>

              <div style={{ width: '220px' }}>
                <div style={{ color: '#64748b', marginBottom: '35px' }}>توقيع المستلم (الإدارة / الوردية التالية):</div>
                <div style={{ borderBottom: '1px solid #475569' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal 1: Record Income */}
      {showIncomeModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 110,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '540px',
              padding: '26px',
              background: '#ffffff',
              borderRadius: '22px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ArrowUpCircle size={22} color="#059669" />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                  تسجيل إيراد / مقبوضات جديدة في الخزينة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIncomeModal(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '7px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveIncome} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">بيان الإيراد / الخدمة *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="مثال: بيع حزام فقرات قطنية / دفعة باقة تأهيل / كشف استشاري..."
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">المبلغ المحصل (ج.م) *</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder={String(centerSessionPrice || 350)}
                    value={incAmount}
                    onChange={(e) => setIncAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">طريقة الدفع</label>
                  <select
                    className="form-input"
                    value={incPaymentMethod}
                    onChange={(e) => setIncPaymentMethod(e.target.value)}
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">التصنيف</label>
                  <select
                    className="form-input"
                    value={incCategory}
                    onChange={(e) => setIncCategory(e.target.value)}
                  >
                    {INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">الأخصائي المعالج (اختياري)</label>
                  <select
                    className="form-input"
                    value={incDoctorId}
                    onChange={(e) => setIncDoctorId(e.target.value)}
                  >
                    <option value="">عام للمركز (بدون أخصائي)</option>
                    {centerDoctors.map((d) => (
                      <option key={d.uid || d.id} value={d.uid || d.id}>
                        {d.name_ar || d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">اسم المسدد / المريض</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="اسم المريض أو المسدد"
                    value={incPayerName}
                    onChange={(e) => setIncPayerName(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">رقم الإيصال (اختياري)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="REC-00123"
                    value={incReceiptNo}
                    onChange={(e) => setIncReceiptNo(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">ملاحظات إضافية</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="أي تفاصيل أو شروط خاصة..."
                  value={incNotes}
                  onChange={(e) => setIncNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowIncomeModal(false)}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingInc}
                  style={{ background: 'linear-gradient(135deg, #059669, #10b981)' }}
                >
                  {savingInc ? 'جاري الحفظ...' : 'تأكيد وحفظ الإيراد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Record Expense / Spending */}
      {showExpenseModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 110,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '540px',
              padding: '26px',
              background: '#ffffff',
              borderRadius: '22px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ArrowDownCircle size={22} color="#dc2626" />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                  تسجيل مصروف / مدفوعات من الخزينة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '7px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">بيان المصروف *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="مثال: شراء جالون جل موجات صوتية / سلفة د. أحمد / صيانة تكييف..."
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">المبلغ المصروف (ج.م) *</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="200"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">طريقة الصرف</label>
                  <select
                    className="form-input"
                    value={expPaymentMethod}
                    onChange={(e) => setExpPaymentMethod(e.target.value)}
                  >
                    <option value="cash">نقدي من درج الخزينة (Cash)</option>
                    <option value="instapay">تحويل إنستا باي (InstaPay)</option>
                    <option value="card">بطاقة المركز البنكية</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">تصنيف المصروف</label>
                  <select
                    className="form-input"
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">الأخصائي المعني (اختياري)</label>
                  <select
                    className="form-input"
                    value={expDoctorId}
                    onChange={(e) => setExpDoctorId(e.target.value)}
                  >
                    <option value="">عام للمركز (بدون أخصائي)</option>
                    {centerDoctors.map((d) => (
                      <option key={d.uid || d.id} value={d.uid || d.id}>
                        {d.name_ar || d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">المستلم / المورد</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="اسم الشخص أو المورد المستلم"
                    value={expRecipient}
                    onChange={(e) => setExpRecipient(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">رقم الفاتورة / الإيصال</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="INV-5542"
                    value={expInvoiceNo}
                    onChange={(e) => setExpInvoiceNo(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">ملاحظات الصرف</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="سبب الصرف أو أي ملاحظة للمراجعة..."
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowExpenseModal(false)}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingExp}
                  style={{ background: 'linear-gradient(135deg, #e11d48, #be123c)' }}
                >
                  {savingExp ? 'جاري الصرف...' : 'تأكيد وصرف المبلغ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ReceptionLayout>
  );
}
