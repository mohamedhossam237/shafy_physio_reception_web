import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { isUnpaidAbsence } from './attendance';
import { formatCurrency, getTodayString, format12h } from '../utils';
import { notify, confirmAction } from '../receptionPlatform';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from './finance';
import { mergeLinkedVisits } from './visits';

export function useTreasury() {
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
        [...s1.docs, ...s2.docs, ...s3.docs, ...s4.docs].forEach(d => {
          map.set(`${d.ref.parent.id}/${d.id}`, { ...d.data(), id: d.id });
        });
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
          const key = `appointments/${d.id}`;
          if (!map.has(key)) map.set(key, { ...d.data(), id: d.id });
        });
      }

      const records = Array.from(map.values()).filter((a) => {
          if (!centerId) return true;
          if (a.centerId && a.centerId !== centerId) return false;
          if (a.center_id && a.center_id !== centerId) return false;
          if (a.clinicId && a.clinicId !== centerId) return false;
          const matchesCenter = a.centerId === centerId || a.center_id === centerId || a.clinicId === centerId;
          const matchesDoc = docIds.length > 0 && (docIds.includes(a.doctorId) || docIds.includes(a.doctorUID) || docIds.includes(a.doctorID));
          return matchesCenter || matchesDoc;
      });
      setAppointments(mergeLinkedVisits(records).filter(a => a.status !== 'cancelled' && !isUnpaidAbsence(a)));
    } catch (err) {
      console.error('Error loading appointments revenue:', err);
    }
  };

  useEffect(() => {
    loadAppointmentsRevenue();
  }, [user, centerId, selectedDate, centerDoctors.length]);

  // Handle Adding Manual Income
  const handleSaveIncome = async (e) => {
    e?.preventDefault();
    const amountNum = Number(incAmount);
    if (!incTitle.trim() || !amountNum || amountNum <= 0) {
      notify('يرجى كتابة بيان الإيراد وتحديد مبلغ صحيح');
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
    e?.preventDefault();
    const amountNum = Number(expAmount);
    if (!expTitle.trim() || !amountNum || amountNum <= 0) {
      notify('يرجى كتابة بيان المصروف وتحديد مبلغ صحيح');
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
    if (!(await confirmAction(`هل أنت متأكد من حذف حركة "${title}" من الخزينة؟`))) return;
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

  return {
    profile,
    centerName,
    centerDoctors,
    centerSessionPrice,
    selectedDate,
    setSelectedDate,
    loading,
    toastMsg,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    showIncomeModal,
    setShowIncomeModal,
    incTitle,
    setIncTitle,
    incAmount,
    setIncAmount,
    incCategory,
    setIncCategory,
    incPaymentMethod,
    setIncPaymentMethod,
    incPayerName,
    setIncPayerName,
    incDoctorId,
    setIncDoctorId,
    incReceiptNo,
    setIncReceiptNo,
    incNotes,
    setIncNotes,
    savingInc,
    showExpenseModal,
    setShowExpenseModal,
    expTitle,
    setExpTitle,
    expAmount,
    setExpAmount,
    expCategory,
    setExpCategory,
    expPaymentMethod,
    setExpPaymentMethod,
    expRecipient,
    setExpRecipient,
    expDoctorId,
    setExpDoctorId,
    expInvoiceNo,
    setExpInvoiceNo,
    expNotes,
    setExpNotes,
    savingExp,
    showToast,
    loadAppointmentsRevenue,
    handleSaveIncome,
    handleSaveExpense,
    handleDeleteTransaction,
    unifiedTransactions,
    summary,
    filteredLedger,
  };
}
