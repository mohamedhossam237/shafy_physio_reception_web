import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, doc, setDoc, getDocs, query, where, onSnapshot, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { isUnpaidAbsence } from './attendance';
import { getTodayString, formatCurrency, format12h } from '../utils';
import { confirmAction } from '../receptionPlatform';

export function useDailyReport() {
  const { user, profile, centerId, centerName, centerDoctors, centerSessionPrice } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [qualityData, setQualityData] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [todayAppointments, setTodayAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingDocId, setSavingDocId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Modals for Daily Report (صادر / وارد)
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incAmount, setIncAmount] = useState('');
  const [incCategory, setIncCategory] = useState('جلسة علاج طبيعي وتأهيل');
  const [incPaymentMethod, setIncPaymentMethod] = useState('cash');
  const [incPayerName, setIncPayerName] = useState('');
  const [savingInc, setSavingInc] = useState(false);

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('مستلزمات عيادة واستهلاكات طبية (جل/كحول/إلكترودات)');
  const [expPaymentMethod, setExpPaymentMethod] = useState('cash');
  const [expRecipient, setExpRecipient] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // 1. Real-time Listener for Staff Quality Control
  useEffect(() => {
    if (!user) return;
    setLoading(true);

    let q = query(
      collection(db, 'staff_quality_control'),
      where('date', '==', selectedDate)
    );
    if (centerId) {
      q = query(
        collection(db, 'staff_quality_control'),
        where('date', '==', selectedDate),
        where('centerId', '==', centerId)
      );
    }

    const unsubQuality = onSnapshot(
      q,
      (snapshot) => {
        const map = {};
        snapshot.docs.forEach((d) => {
          const item = d.data();
          if (!centerId || item.centerId === centerId || item.center_id === centerId) {
            map[item.doctorId || d.id] = { id: d.id, ...item };
          }
        });
        setQualityData(map);
        setLoading(false);
      },
      (err) => {
        console.warn('Error listening to quality data:', err);
        setLoading(false);
      }
    );

    return () => unsubQuality();
  }, [user, centerId, selectedDate]);

  // 2. Real-time Listener for Daily Report Transactions (صادر / وارد إضافي)
  useEffect(() => {
    if (!user) return;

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

    const unsubTrans = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((item) => !centerId || item.centerId === centerId || item.center_id === centerId);
        setTransactions(list);
      },
      (err) => {
        console.warn('Error listening to transactions:', err);
      }
    );

    return () => unsubTrans();
  }, [user, centerId, selectedDate]);

  // 3. REAL-TIME Live Listener for today's Appointments & Sessions to AUTO-COUNT cases & وارد strictly for this center!
  useEffect(() => {
    if (!user) return;

    const doctorIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
    if (profile?.doctorUid && !doctorIds.includes(profile.doctorUid)) {
      doctorIds.push(profile.doctorUid);
    }

    const isRecordForThisCenter = (data) => {
      if (!centerId) return true;
      if (data.centerId && data.centerId !== centerId) return false;
      if (data.center_id && data.center_id !== centerId) return false;
      if (data.clinicId && data.clinicId !== centerId) return false;
      const matchesCenter = data.centerId === centerId || data.center_id === centerId || data.clinicId === centerId;
      const matchesDoc = doctorIds.length > 0 && (doctorIds.includes(data.doctorId) || doctorIds.includes(data.doctorUID) || doctorIds.includes(data.doctorID));
      return matchesCenter || matchesDoc;
    };

    // Listen to appointments collection in real-time
    const qAppts = query(
      collection(db, 'appointments'),
      where('date', '==', selectedDate)
    );

    const unsubAppts = onSnapshot(
      qAppts,
      (snapshot) => {
        const apptMap = new Map();
        snapshot.docs.forEach((d) => {
          const data = d.data();
          if (data.status !== 'cancelled' && !isUnpaidAbsence(data) && isRecordForThisCenter(data)) {
            apptMap.set(d.id, { id: d.id, ...data });
          }
        });

        // Also query sessions for selected date
        getDocs(query(collection(db, 'sessions'), where('date', '==', selectedDate)))
          .then((sSnap) => {
            sSnap.docs.forEach((sd) => {
              const sData = sd.data();
              if (
                sData.status !== 'cancelled' &&
                !isUnpaidAbsence(sData) &&
                isRecordForThisCenter(sData) &&
                !apptMap.has(sd.id) &&
                !apptMap.has(sData.appointmentId)
              ) {
                apptMap.set(sd.id, { id: sd.id, ...sData });
              }
            });
            setTodayAppointments(Array.from(apptMap.values()));
          })
          .catch(() => {
            setTodayAppointments(Array.from(apptMap.values()));
          });
      },
      (err) => {
        console.warn('Error listening to appointments:', err);
      }
    );

    return () => unsubAppts();
  }, [user, centerId, selectedDate, centerDoctors.length]);

  // Helper: Auto-count cases for each specific doctor
  const getDoctorCases = (docId, docNameAr, docNameEn) => {
    return todayAppointments.filter((a) => {
      const aDocId = a.doctorId || a.doctorUID || a.doctorID || a.therapistUid || a.therapistId;
      if (aDocId && (aDocId === docId || aDocId === `center_${docId}`)) return true;
      if (a.doctorName && (a.doctorName === docNameAr || a.doctorName === docNameEn)) return true;
      return false;
    });
  };

  // Update a doctor's Quality Row
  const handleUpdateDoctorQuality = async (docItem, field, value) => {
    const docId = docItem.uid || docItem.id;
    setSavingDocId(docId);
    try {
      const currentEntry = qualityData[docId] || {};
      const docRefId = currentEntry.id || `quality_${selectedDate}_${docId}`;

      const updated = {
        ...currentEntry,
        date: selectedDate,
        doctorId: docId,
        doctorName: docItem.name_ar || docItem.name,
        doctorSpecialty: docItem.specialty_ar || 'علاج طبيعي وتأهيل',
        assignedRoom: docItem.assignedRoom || 'عيادة التقييم والكشف (1)',
        centerId: centerId || null,
        center_id: centerId || null,
        centerName: centerName || '',
        protocol: field === 'protocol' ? value : currentEntry.protocol !== undefined ? currentEntry.protocol : 'compliant',
        uniform: field === 'uniform' ? value : currentEntry.uniform !== undefined ? currentEntry.uniform : 'compliant',
        customCasesCount: field === 'customCasesCount' ? Number(value) : currentEntry.customCasesCount,
        delays: field === 'delays' ? value : currentEntry.delays || '0 د',
        notes: field === 'notes' ? value : currentEntry.notes || '',
        status: field === 'status' ? value : currentEntry.status || 'reception_confirmed',
        lastUpdatedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'staff_quality_control', docRefId), updated, { merge: true });
    } catch (err) {
      console.error('Error updating doctor quality:', err);
    } finally {
      setSavingDocId(null);
    }
  };

  // Toggle Admin Approval for a Doctor
  const handleToggleAdminApproval = async (docItem) => {
    const docId = docItem.uid || docItem.id;
    const currentEntry = qualityData[docId] || {};
    const isApproved = currentEntry.status === 'admin_approved';
    const nextStatus = isApproved ? 'reception_confirmed' : 'admin_approved';

    await handleUpdateDoctorQuality(docItem, 'status', nextStatus);
    showToast(
      nextStatus === 'admin_approved'
        ? `تم اعتماد الجودة من إدارة المركز للأخصائي "${docItem.name_ar || docItem.name}" (Admin Approved)`
        : `تم إلغاء اعتماد الإدارة والعودة لتأكيد الاستقبال`
    );
  };

  // Quick Action: Mark All Compliant
  const handleMarkAllCompliant = async () => {
    try {
      for (const docItem of centerDoctors) {
        const docId = docItem.uid || docItem.id;
        const currentEntry = qualityData[docId] || {};
        const docRefId = currentEntry.id || `quality_${selectedDate}_${docId}`;
        const autoCases = getDoctorCases(docId, docItem.name_ar, docItem.name).length;
        const payload = {
          ...currentEntry,
          date: selectedDate,
          doctorId: docId,
          doctorName: docItem.name_ar || docItem.name,
          doctorSpecialty: docItem.specialty_ar || 'علاج طبيعي وتأهيل',
          assignedRoom: docItem.assignedRoom || 'عيادة التقييم والكشف (1)',
          centerId: centerId || null,
          centerName: centerName || '',
          protocol: 'compliant',
          uniform: 'compliant',
          casesCount: autoCases,
          delays: currentEntry.delays || '0 د',
          status: 'admin_approved',
          adminApprovedBy: profile?.name_ar || profile?.name || 'مدير المركز',
          adminApprovedAt: new Date().toISOString(),
          lastUpdatedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'staff_quality_control', docRefId), payload, { merge: true });
      }
      showToast('تم اعتماد وتأكيد جودة جميع الأخصائيين والعيادات بنجاح (100% Quality Approved)');
    } catch (err) {
      console.error('Error marking all compliant:', err);
    }
  };

  // Add Income (وارد يدوي إضافي)
  const handleSaveIncome = async (e) => {
    e?.preventDefault();
    const amountNum = Number(incAmount);
    if (!incTitle.trim() || !amountNum || amountNum <= 0) return;
    setSavingInc(true);
    try {
      const payload = {
        type: 'income',
        title: incTitle.trim(),
        amount: amountNum,
        category: incCategory,
        paymentMethod: incPaymentMethod,
        payerName: incPayerName.trim() || 'عميل / مريض بالاستقبال',
        date: selectedDate,
        centerId: centerId || null,
        center_id: centerId || null,
        centerName: centerName || '',
        recordedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        createdAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'reception_expenses'), payload);
      setShowIncomeModal(false);
      setIncTitle('');
      setIncAmount('');
      setIncPayerName('');
      showToast(`تم تسجيل وارد إضافي بقيمة ${formatCurrency(amountNum)}`);
    } catch (err) {
      console.error('Error adding income:', err);
    } finally {
      setSavingInc(false);
    }
  };

  // Add Expense (صادر)
  const handleSaveExpense = async (e) => {
    e?.preventDefault();
    const amountNum = Number(expAmount);
    if (!expTitle.trim() || !amountNum || amountNum <= 0) return;
    setSavingExp(true);
    try {
      const payload = {
        type: 'expense',
        title: expTitle.trim(),
        amount: amountNum,
        category: expCategory,
        paymentMethod: expPaymentMethod,
        recipient: expRecipient.trim() || 'مورد / جهة خارجية',
        date: selectedDate,
        centerId: centerId || null,
        center_id: centerId || null,
        centerName: centerName || '',
        recordedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        createdAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'reception_expenses'), payload);
      setShowExpenseModal(false);
      setExpTitle('');
      setExpAmount('');
      setExpRecipient('');
      showToast(`تم تسجيل صادر بقيمة ${formatCurrency(amountNum)}`);
    } catch (err) {
      console.error('Error adding expense:', err);
    } finally {
      setSavingExp(false);
    }
  };

  // Delete Transaction
  const handleDeleteTransaction = async (tId) => {
    if (!(await confirmAction('هل تريد حذف هذا البند من التقرير اليومي؟'))) return;
    try {
      await deleteDoc(doc(db, 'reception_expenses', tId));
      showToast('تم الحذف بنجاح');
    } catch (err) {
      console.error('Error deleting transaction:', err);
    }
  };

  // AUTO-COUNTED INFLOW (الوارد التلقائي المحسوب من الجلسات والكشوفات والمقبوضات)
  const autoIncomeBreakdown = useMemo(() => {
    const autoList = [];
    let autoApptsTotal = 0;
    let autoApptsCount = 0;

    // 1. Auto-count from all today's appointments / sessions
    todayAppointments.forEach((a) => {
      const amt = Number(a.paidAmount ?? a.totalCost ?? a.fees ?? a.packagePrice ?? a.sessionPrice ?? centerSessionPrice ?? 350) || 0;
      const isPaid = a.paid === true || a.paymentStatus === 'paid' || Number(a.paidAmount) > 0;
      if (amt > 0) {
        autoApptsTotal += amt;
        autoApptsCount++;
        autoList.push({
          id: `appt_${a.id}`,
          title: `${a.packageName || a.bookingTypeLabel || 'جلسة علاج طبيعي'} - ${a.patientName || 'مريض'}`,
          doctorName: a.doctorName || 'أخصائي المركز',
          amount: amt,
          method: a.paymentMethod || 'cash',
          time: a.time || '—',
          isAuto: true,
          isPaid,
        });
      }
    });

    // 2. Manual Incomes from reception_expenses
    const manualList = [];
    let manualTotal = 0;
    transactions
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        const amt = Number(t.amount) || 0;
        manualTotal += amt;
        manualList.push({
          id: t.id,
          title: `${t.title} ${t.payerName ? `(${t.payerName})` : ''}`,
          amount: amt,
          method: t.paymentMethod || 'cash',
          time: t.createdAt?.toDate ? format12h(t.createdAt.toDate().toTimeString().slice(0, 5)) : '—',
          isAuto: false,
        });
      });

    const totalAutoInflow = autoApptsTotal + manualTotal;
    return {
      autoList,
      manualList,
      autoApptsTotal,
      autoApptsCount,
      manualTotal,
      totalAutoInflow,
      allInflow: [...autoList, ...manualList],
    };
  }, [todayAppointments, transactions]);

  // Expense List (صادر)
  const expenseList = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'expense' || (!t.type && t.amount))
      .map((t) => ({
        id: t.id,
        title: `${t.title} ${t.recipient ? `(${t.recipient})` : ''}`,
        amount: Number(t.amount) || 0,
        method: t.paymentMethod || 'cash',
        time: t.createdAt?.toDate ? format12h(t.createdAt.toDate().toTimeString().slice(0, 5)) : '—',
      }));
  }, [transactions]);

  // Auto-calculated total cases across all doctors
  const totalCasesSum = useMemo(() => {
    return centerDoctors.reduce((sum, docItem) => {
      const docId = docItem.uid || docItem.id;
      const entry = qualityData[docId] || {};
      const autoCount = getDoctorCases(docId, docItem.name_ar, docItem.name).length;
      const finalCount = entry.customCasesCount !== undefined ? entry.customCasesCount : autoCount;
      return sum + finalCount;
    }, 0);
  }, [centerDoctors, qualityData, todayAppointments]);

  const totalExpenseSum = useMemo(() => {
    return expenseList.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [expenseList]);

  const netBalance = autoIncomeBreakdown.totalAutoInflow - totalExpenseSum;

  return {
    profile,
    centerName,
    centerDoctors,
    centerSessionPrice,
    selectedDate,
    setSelectedDate,
    qualityData,
    loading,
    toastMsg,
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
    savingExp,
    getDoctorCases,
    handleUpdateDoctorQuality,
    handleToggleAdminApproval,
    handleMarkAllCompliant,
    handleSaveIncome,
    handleSaveExpense,
    handleDeleteTransaction,
    autoIncomeBreakdown,
    expenseList,
    totalCasesSum,
    totalExpenseSum,
    netBalance,
  };
}
