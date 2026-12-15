import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { ShieldCheck, CheckCircle2, Calendar, Printer, X, ArrowUpCircle, ArrowDownCircle, Plus, Trash2, Zap } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES, PAYMENT_METHODS } from './treasury';
import { useDailyReport } from '@/lib/reception/useDailyReport';

export default function StaffQualityControlPage() {
  const {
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
  } = useDailyReport();

  return (
    <ReceptionLayout
      title="ضبط جودة الفريق والتقرير اليومي (Staff Quality Control & Daily Report)"
      subtitle="استمارة الجودة المعتمدة للمركز: عد آلي لحالات كل دكتور، وحساب آلي للوارد والصادر، واعتماد مباشر مع الإدارة"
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
        {/* Top Control Bar */}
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
              تاريخ استمارة الجودة والتقرير:
            </span>
            <input
              type="date"
              className="form-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ width: 'auto' }}
            />

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 12px',
                borderRadius: '999px',
                background: '#f5f3ff',
                color: '#6d28d9',
                fontSize: '0.76rem',
                fontWeight: 900,
                border: '1px solid #ddd6fe',
              }}
            >
              <Zap size={14} color="#7c3aed" />
              <span>عد آلي حي: {totalCasesSum} حالة مسجلة اليوم</span>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleMarkAllCompliant}
              className="btn btn-outline"
              style={{
                borderColor: '#86efac',
                color: '#15803d',
                background: '#f0fdf4',
                padding: '8px 14px',
                fontSize: '0.82rem',
              }}
            >
              <CheckCircle2 size={15} />
              <span>اعتماد الكل كملتزم باليونيفورم والبروتوكول (100%)</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-primary"
              style={{ padding: '8px 16px', fontSize: '0.82rem' }}
            >
              <Printer size={15} />
              <span>طباعة الاستمارة الرسمية</span>
            </button>
          </div>
        </div>

        {/* Paper Container: Replicating the physical Staff Quality Control & Daily Report Sheet */}
        <div
          className="glass-panel"
          style={{
            padding: '30px',
            background: '#ffffff',
            borderRadius: '20px',
            border: '2px solid #cbd5e1',
            boxShadow: '0 8px 30px rgba(0,0,0,0.06)',
          }}
        >
          {/* Header matching user's paper */}
          <div
            style={{
              textAlign: 'center',
              borderBottom: '2px solid #0f172a',
              paddingBottom: '16px',
              marginBottom: '20px',
            }}
          >
            <h2
              style={{
                fontSize: '1.45rem',
                fontWeight: 900,
                color: '#0f172a',
                margin: '0 0 6px 0',
                letterSpacing: '-0.5px',
              }}
            >
              {centerName || 'المركز المصرى للعلاج الطبيعى'}
            </h2>

            <div
              style={{
                display: 'inline-block',
                border: '1.5px solid #6d28d9',
                borderRadius: '8px',
                padding: '4px 20px',
                background: '#f5f3ff',
                color: '#6d28d9',
                fontSize: '1.05rem',
                fontWeight: 900,
                margin: '6px 0',
                letterSpacing: '0.5px',
              }}
            >
              Staff Quality Control
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: '12px',
                fontSize: '0.88rem',
                fontWeight: 800,
                color: '#334155',
              }}
            >
              <div>
                <span>التاريخ (Date): </span>
                <strong style={{ color: '#6d28d9', direction: 'ltr', display: 'inline-block' }}>
                  {selectedDate}
                </strong>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    background: '#ecfdf5',
                    color: '#059669',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    border: '1px solid #a7f3d0',
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} />
                  بث وتحديث مباشر (Live Auto-Sync)
                </span>
                <span>مسؤول الاستقبال: <strong>{profile?.name_ar || profile?.name || 'الاستقبال'}</strong></span>
              </div>
            </div>
          </div>

          {/* Section 1: Staff Quality Control Table */}
          <div style={{ overflowX: 'auto', marginBottom: '28px' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'center',
                border: '2px solid #334155',
                fontSize: '0.86rem',
              }}
            >
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #334155' }}>
                  <th style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a', width: '22%' }}>
                    الاسم (Name)
                  </th>
                  <th style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a', width: '18%' }}>
                    البروتوكول (Protocol)
                  </th>
                  <th style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a', width: '16%' }}>
                    الزي الطبي (Uniform)
                  </th>
                  <th style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a', width: '15%' }}>
                    عدد الحالات (Cases No.)
                  </th>
                  <th style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a', width: '13%' }}>
                    التأخيرات (Delays)
                  </th>
                  <th style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a', width: '16%' }}>
                    اعتماد الإدارة والجودة (Status)
                  </th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                      جاري تحميل بيانات الأخصائيين والعد الآلي للحالات...
                    </td>
                  </tr>
                ) : centerDoctors.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                      لا يوجد أخصائيون مسجلون بالمركز
                    </td>
                  </tr>
                ) : (
                  centerDoctors.map((docItem, idx) => {
                    const docId = docItem.uid || docItem.id;
                    const entry = qualityData[docId] || {};
                    const isProtocolCompliant = (entry.protocol !== undefined ? entry.protocol : 'compliant') === 'compliant';
                    const isUniformCompliant = (entry.uniform !== undefined ? entry.uniform : 'compliant') === 'compliant';
                    
                    // AUTO-COUNT CASES FOR THIS DOCTOR LIVE!
                    const autoCases = getDoctorCases(docId, docItem.name_ar, docItem.name);
                    const autoCount = autoCases.length;
                    const displayCasesCount = entry.customCasesCount !== undefined ? entry.customCasesCount : autoCount;
                    
                    const delaysVal = entry.delays || '0 د';
                    const isApproved = entry.status === 'admin_approved';

                    return (
                      <tr
                        key={docId}
                        style={{
                          background: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                          borderBottom: '1px solid #cbd5e1',
                        }}
                      >
                        {/* Name */}
                        <td style={{ padding: '10px 12px', border: '1px solid #cbd5e1', textAlign: 'right' }}>
                          <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.92rem' }}>
                            {docItem.name_ar || docItem.name}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#0d9488', fontWeight: 700 }}>
                            🚪 {docItem.assignedRoom || 'عيادة التقييم (1)'}
                          </div>
                        </td>

                        {/* Protocol */}
                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1' }}>
                          <select
                            className="form-input"
                            value={isProtocolCompliant ? 'compliant' : 'non_compliant'}
                            onChange={(e) => handleUpdateDoctorQuality(docItem, 'protocol', e.target.value)}
                            style={{
                              padding: '5px 8px',
                              fontSize: '0.78rem',
                              fontWeight: 800,
                              background: isProtocolCompliant ? '#f0fdf4' : '#fef2f2',
                              color: isProtocolCompliant ? '#15803d' : '#b91c1c',
                              borderColor: isProtocolCompliant ? '#86efac' : '#fca5a5',
                              width: '100%',
                            }}
                          >
                            <option value="compliant">✓ ملتزم بالبروتوكول (Compliant)</option>
                            <option value="non_compliant">✗ غير ملتزم بالبروتوكول</option>
                          </select>
                        </td>

                        {/* Uniform */}
                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1' }}>
                          <select
                            className="form-input"
                            value={isUniformCompliant ? 'compliant' : 'non_compliant'}
                            onChange={(e) => handleUpdateDoctorQuality(docItem, 'uniform', e.target.value)}
                            style={{
                              padding: '5px 8px',
                              fontSize: '0.78rem',
                              fontWeight: 800,
                              background: isUniformCompliant ? '#f0fdf4' : '#fef2f2',
                              color: isUniformCompliant ? '#15803d' : '#b91c1c',
                              borderColor: isUniformCompliant ? '#86efac' : '#fca5a5',
                              width: '100%',
                            }}
                          >
                            <option value="compliant">✓ زي رسمي كامل (Scrub)</option>
                            <option value="non_compliant">✗ مخالف للزي الطبي</option>
                          </select>
                        </td>

                        {/* Cases No. (AUTO COUNTED LIVE!) */}
                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: '4px 12px',
                                  borderRadius: '8px',
                                  background: displayCasesCount > 0 ? '#f5f3ff' : '#f1f5f9',
                                  border: `1.5px solid ${displayCasesCount > 0 ? '#8b5cf6' : '#cbd5e1'}`,
                                  color: displayCasesCount > 0 ? '#6d28d9' : '#64748b',
                                  fontWeight: 900,
                                  fontSize: '1.05rem',
                                  minWidth: '45px',
                                }}
                              >
                                {displayCasesCount}
                              </span>
                              <span style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800 }}>حالة</span>
                            </div>

                            <span
                              style={{
                                fontSize: '0.66rem',
                                color: '#0d9488',
                                fontWeight: 800,
                                background: '#f0fdfa',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                border: '1px solid #99f6e4',
                              }}
                            >
                              ⚡ معدود آلياً
                            </span>
                          </div>
                        </td>

                        {/* Delays */}
                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1' }}>
                          <input
                            type="text"
                            className="form-input"
                            value={delaysVal}
                            placeholder="0 د"
                            onChange={(e) => handleUpdateDoctorQuality(docItem, 'delays', e.target.value)}
                            style={{
                              padding: '5px',
                              textAlign: 'center',
                              fontWeight: 800,
                              fontSize: '0.8rem',
                              color: delaysVal !== '0 د' && delaysVal !== '0' && delaysVal ? '#dc2626' : '#15803d',
                              width: '90px',
                              margin: '0 auto',
                              display: 'block',
                            }}
                          />
                        </td>

                        {/* Quality Approval / Admin status */}
                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1' }}>
                          <button
                            type="button"
                            onClick={() => handleToggleAdminApproval(docItem)}
                            className={`btn ${isApproved ? 'btn-outline' : 'btn-primary'}`}
                            style={{
                              padding: '6px 10px',
                              fontSize: '0.74rem',
                              width: '100%',
                              background: isApproved ? '#f0fdf4' : 'linear-gradient(135deg, #059669, #10b981)',
                              borderColor: isApproved ? '#86efac' : 'transparent',
                              color: isApproved ? '#166534' : '#ffffff',
                            }}
                          >
                            <ShieldCheck size={14} />
                            <span>{isApproved ? '✓ معتمد إدارة' : 'اعتماد الإدارة'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}

                {/* Total Row matching paper */}
                <tr style={{ background: '#e2e8f0', fontWeight: 900, borderTop: '2px solid #334155' }}>
                  <td colSpan={3} style={{ padding: '12px 14px', textAlign: 'right', border: '1px solid #cbd5e1', fontSize: '0.95rem', color: '#0f172a' }}>
                    الإجمالي (Total Cases):
                  </td>
                  <td style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontSize: '1.15rem', color: '#6d28d9' }}>
                    <strong>{totalCasesSum}</strong> حالة
                  </td>
                  <td colSpan={2} style={{ padding: '12px 10px', border: '1px solid #cbd5e1', fontSize: '0.82rem', color: '#334155', textAlign: 'right' }}>
                    إجمالي أخصائيي المركز: <strong>{centerDoctors.length} أخصائي</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 2: Daily Report (صادر / وارد) - AUTO COUNTED LIVE! */}
          <div
            style={{
              border: '2px solid #334155',
              borderRadius: '12px',
              overflow: 'hidden',
              marginTop: '16px',
            }}
          >
            {/* Header banner */}
            <div
              style={{
                background: '#0f172a',
                color: '#ffffff',
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontWeight: 900,
                fontSize: '1.05rem',
              }}
            >
              <span>Daily Report (التقرير اليومي للصادر والوارد)</span>
              <span
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color: '#ddd6fe',
                }}
              >
                ⚡ الوارد محسوب آلياً من الجلسات والكشوفات
              </span>
            </div>

            {/* Two Columns Grid: صادر (Left) | وارد (Right) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                background: '#ffffff',
                minHeight: '280px',
              }}
            >
              {/* Right Column: وارد (Inflow / Income) - AUTO COUNTED! */}
              <div
                style={{
                  borderLeft: '2px solid #334155',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: 'rgba(240, 253, 244, 0.4)',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1.5px solid #86efac',
                      paddingBottom: '8px',
                      marginBottom: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 900, fontSize: '1.05rem' }}>
                      <ArrowUpCircle size={20} />
                      <span>وارد (Inflow)</span>
                      <span style={{ fontSize: '0.74rem', color: '#0d9488', fontWeight: 800 }}>
                        (حساب آلي حي)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowIncomeModal(true)}
                      className="btn btn-outline no-print"
                      style={{ padding: '4px 10px', fontSize: '0.74rem', borderColor: '#86efac', color: '#15803d' }}
                    >
                      <Plus size={13} />
                      <span>+ إضافة وارد إضافي</span>
                    </button>
                  </div>

                  {/* Summary of Auto Counted Sessions Income */}
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: '#ecfdf5',
                      border: '1.5px solid #a7f3d0',
                      marginBottom: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div>
                      <strong style={{ color: '#065f46' }}>⚡ إيراد الجلسات والكشوفات المحسوبة آلياً:</strong>
                      <div style={{ fontSize: '0.72rem', color: '#059669' }}>
                        إجمالي {autoIncomeBreakdown.autoApptsCount} حالة مسجلة اليوم
                      </div>
                    </div>
                    <span style={{ fontSize: '1rem', fontWeight: 900, color: '#15803d' }}>
                      {formatCurrency(autoIncomeBreakdown.autoApptsTotal)}
                    </span>
                  </div>

                  {/* All Inflow Items */}
                  {autoIncomeBreakdown.allInflow.length === 0 ? (
                    <div style={{ color: '#64748b', fontSize: '0.8rem', padding: '16px 0', textAlign: 'center' }}>
                      لا يوجد وارد مسجل اليوم
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
                      {autoIncomeBreakdown.allInflow.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: '#ffffff',
                            border: '1px solid #bbf7d0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: '0.82rem',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 800, color: '#0f172a' }}>{item.title}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                              {item.doctorName ? `👨‍⚕️ ${item.doctorName} • ` : ''}⏰ {item.time} • 💳 {item.method}
                              {item.isAuto ? ' • (حالة تلقائية)' : ''}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: '#15803d', fontSize: '0.92rem' }}>
                              +{formatCurrency(item.amount)}
                            </strong>
                            {!item.isAuto && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTransaction(item.id)}
                                className="no-print"
                                style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Inflow Subtotal */}
                <div
                  style={{
                    marginTop: '16px',
                    paddingTop: '10px',
                    borderTop: '2px dashed #86efac',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontWeight: 900,
                  }}
                >
                  <span style={{ color: '#15803d', fontSize: '0.95rem' }}>
                    إجمالي الوارد (محسوب تلقائياً):
                  </span>
                  <span style={{ color: '#15803d', fontSize: '1.25rem' }}>
                    {formatCurrency(autoIncomeBreakdown.totalAutoInflow)}
                  </span>
                </div>
              </div>

              {/* Left Column: صادر (Outflow / Expenses) */}
              <div
                style={{
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: 'rgba(255, 241, 242, 0.4)',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1.5px solid #fca5a5',
                      paddingBottom: '8px',
                      marginBottom: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#be123c', fontWeight: 900, fontSize: '1.05rem' }}>
                      <ArrowDownCircle size={20} />
                      <span>صادر (Outflow)</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowExpenseModal(true)}
                      className="btn btn-outline no-print"
                      style={{ padding: '4px 10px', fontSize: '0.74rem', borderColor: '#fca5a5', color: '#be123c' }}
                    >
                      <Plus size={13} />
                      <span>+ إضافة صادر</span>
                    </button>
                  </div>

                  {expenseList.length === 0 ? (
                    <div style={{ color: '#64748b', fontSize: '0.8rem', padding: '16px 0', textAlign: 'center' }}>
                      لا يوجد صادر مسجل اليوم
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
                      {expenseList.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: '#ffffff',
                            border: '1px solid #fecdd3',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: '0.82rem',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 800, color: '#0f172a' }}>{item.title}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                              ⏰ {item.time} • 💳 {item.method}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: '#be123c', fontSize: '0.92rem' }}>
                              -{formatCurrency(item.amount)}
                            </strong>
                            <button
                              type="button"
                              onClick={() => handleDeleteTransaction(item.id)}
                              className="no-print"
                              style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Outflow Subtotal */}
                <div
                  style={{
                    marginTop: '16px',
                    paddingTop: '10px',
                    borderTop: '2px dashed #fca5a5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontWeight: 900,
                  }}
                >
                  <span style={{ color: '#be123c', fontSize: '0.95rem' }}>إجمالي الصادر:</span>
                  <span style={{ color: '#be123c', fontSize: '1.25rem' }}>
                    {formatCurrency(totalExpenseSum)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Balance & Signatures Row */}
            <div
              style={{
                background: '#f8fafc',
                borderTop: '2px solid #334155',
                padding: '16px 20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.88rem', fontWeight: 800 }}>
                    الصافي المحسوب تلقائياً (إجمالي الوارد - إجمالي الصادر):{' '}
                  </span>
                  <strong
                    style={{
                      fontSize: '1.35rem',
                      fontWeight: 900,
                      color: netBalance >= 0 ? '#15803d' : '#dc2626',
                    }}
                  >
                    {formatCurrency(netBalance)}
                  </strong>
                </div>

                <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 700 }}>
                  تاريخ اليوم: {selectedDate}
                </div>
              </div>

              {/* Signatures */}
              <div
                style={{
                  paddingTop: '14px',
                  borderTop: '1px solid #cbd5e1',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '20px',
                }}
              >
                <div style={{ width: '220px' }}>
                  <div style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '32px' }}>
                    توقيع مسؤول الاستقبال:
                  </div>
                  <div style={{ borderBottom: '1.5px solid #334155' }} />
                </div>

                <div style={{ width: '220px' }}>
                  <div style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '32px' }}>
                    اعتماد وتوقيع إدارة المركز:
                  </div>
                  <div style={{ borderBottom: '1.5px solid #334155' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Add Income (وارد يدوي إضافي) */}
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
              maxWidth: '500px',
              padding: '24px',
              background: '#ffffff',
              borderRadius: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ArrowUpCircle size={22} color="#059669" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                  تسجيل وارد إضافي (Inflow)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIncomeModal(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '6px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveIncome} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">بيان الوارد *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="مثال: بيع حزام قطني / دفعة باقة تأهيل..."
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">المبلغ (ج.م) *</label>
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

              <div className="form-group">
                <label className="form-label">اسم المسدد / المريض (اختياري)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="اسم الشخص أو المريض"
                  value={incPayerName}
                  onChange={(e) => setIncPayerName(e.target.value)}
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
                  {savingInc ? 'جاري الحفظ...' : 'تأكيد وحفظ الوارد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Expense (صادر) */}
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
              maxWidth: '500px',
              padding: '24px',
              background: '#ffffff',
              borderRadius: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ArrowDownCircle size={22} color="#dc2626" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                  تسجيل صادر جديد (Outflow)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '6px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">بيان الصادر *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="مثال: شراء جل ألتراساوند / سلفة أخصائي / نظافة..."
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">المبلغ المصروف (ج.م) *</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="150"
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
                    <option value="cash">نقدي من الدرج (Cash)</option>
                    <option value="instapay">تحويل إنستا باي (InstaPay)</option>
                    <option value="card">بطاقة المركز البنكية</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">المستلم / المورد (اختياري)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="اسم الشخص أو المحل / المورد"
                  value={expRecipient}
                  onChange={(e) => setExpRecipient(e.target.value)}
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
