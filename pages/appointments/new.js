import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useRouter } from 'next/router';
import { CalendarPlus, User, Calendar, DollarSign, Search, MessageCircle, Tag, Plus } from 'lucide-react';
import { formatCurrency, format12h, FAMILY_RELATIONS, DEFAULT_TIME_SLOTS, MARITAL_STATUSES } from '@/lib/utils';
import { PATIENT_DISCOUNT_REASONS } from '@/lib/discountService';
import { useBooking } from '@/lib/reception/useBooking';
import { DictationLabel } from '@/components/common/VoiceDictation';
import BookingDictationCard from '@/components/reception/BookingDictationCard';

const sectionTitle = { fontSize: '1.02rem', fontWeight: 900, color: '#0f172a', margin: 0 };
const sectionHead = { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' };

function Chip({ active, onClick, children, color = '#7c3aed', disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: '8px 14px',
        borderRadius: '10px',
        border: `1.5px solid ${active ? color : '#cbd5e1'}`,
        background: active ? color : '#ffffff',
        color: active ? '#ffffff' : '#334155',
        fontWeight: 800,
        fontSize: '0.82rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: 'inherit',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      {children}
    </button>
  );
}

export default function BookNewAppointmentPage() {
  const router = useRouter();
  const {
    centerDoctors,
    centerServices,
    centerSessionPrice,
    patientSearch,
    setPatientSearch,
    selectedPatientId,
    setSelectedPatientId,
    patientName,
    setPatientName,
    patientPhone,
    setPatientPhone,
    familyRelation,
    setFamilyRelation,
    diagnosisOrReason,
    setDiagnosisOrReason,
    patientAddress,
    setPatientAddress,
    patientAge,
    setPatientAge,
    patientOccupation,
    setPatientOccupation,
    patientMaritalStatus,
    setPatientMaritalStatus,
    selectedDoctorId,
    handleSelectDoctor,
    date,
    setDate,
    time,
    setTime,
    bookedSlots,
    sessionFee,
    extraCost,
    extraServiceIds,
    toggleExtraService,
    paymentStatus,
    setPaymentStatus,
    paymentMethod,
    setPaymentMethod,
    sendWhatsApp,
    setSendWhatsApp,
    hasDiscount,
    setHasDiscount,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    discountReason,
    setDiscountReason,
    customDiscountReason,
    setCustomDiscountReason,
    discountAuthorizedBy,
    setDiscountAuthorizedBy,
    discountNotes,
    setDiscountNotes,
    saving,
    errorMsg,
    handleSelectExistingPatient,
    matchingPatients,
    generateRandomPhoneId,
    totalBeforeDiscount,
    discountCalc,
    finalPayable,
    handleSubmit,
    dictationParsing,
    dictationError,
    applyBookingDictation,
  } = useBooking(router, { simpleSession: true });

  const extras = (centerServices || []).filter((s) => s.status !== 'inactive');

  return (
    <ReceptionLayout title="حجز جلسة علاج طبيعي" subtitle="اسم المريض، الموعد، والدفع — وخلاص">
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '820px', margin: '0 auto' }}
      >
        {errorMsg && (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: '14px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontWeight: 800,
              fontSize: '0.88rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        <BookingDictationCard onApply={applyBookingDictation} parsing={dictationParsing} error={dictationError} />

        {/* 1. المريض */}
        <div className="glass-panel" style={{ padding: '22px' }}>
          <div style={sectionHead}>
            <User size={20} color="#7c3aed" />
            <h3 style={sectionTitle}>1. المريض</h3>
          </div>

          <div style={{ position: 'relative', marginBottom: '14px' }}>
            <Search
              size={18}
              color="#94a3b8"
              style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              placeholder="ابحث عن مريض مسجل بالاسم أو الهاتف..."
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              style={{ paddingRight: '42px', background: '#f8fafc' }}
            />
            {matchingPatients.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  left: 0,
                  zIndex: 50,
                  marginTop: '6px',
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #cbd5e1',
                  boxShadow: '0 14px 30px rgba(15, 23, 42, 0.14)',
                  overflow: 'hidden',
                }}
              >
                {matchingPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectExistingPatient(p)}
                    style={{
                      width: '100%',
                      padding: '11px 16px',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      textAlign: 'right',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.9rem' }}>{p.name || p.patientName}</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>📞 {p.phone || p.mobile || '—'}</div>
                    </div>
                    <span className="badge badge-blue">اختيار</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <DictationLabel
                value={patientName}
                onChange={(next) => {
                  setPatientName(next);
                  if (selectedPatientId) setSelectedPatientId('');
                }}
              >
                اسم المريض *
              </DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="الاسم"
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  if (selectedPatientId) setSelectedPatientId('');
                }}
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label className="form-label">رقم الهاتف (واتساب)</label>
                <button
                  type="button"
                  onClick={generateRandomPhoneId}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#7c3aed',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  بدون هاتف
                </button>
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="01012345678"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                style={{ direction: 'ltr', textAlign: 'right' }}
              />
            </div>
          </div>

          <details style={{ marginTop: '12px' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: '0.84rem', color: '#64748b' }}>
              بيانات إضافية (اختياري)
            </summary>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginTop: '12px' }}>
              <div className="form-group">
                <label className="form-label">السن</label>
                <input type="number" min="0" max="120" className="form-input" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">الوظيفة</label>
                <input type="text" className="form-input" value={patientOccupation} onChange={(e) => setPatientOccupation(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">الحالة الاجتماعية</label>
                <select className="form-input" value={patientMaritalStatus} onChange={(e) => setPatientMaritalStatus(e.target.value)}>
                  <option value="">— غير محدد —</option>
                  {MARITAL_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">صلة القرابة بصاحب الرقم</label>
                <select className="form-input" value={familyRelation} onChange={(e) => setFamilyRelation(e.target.value)}>
                  {FAMILY_RELATIONS.map((rel) => (
                    <option key={rel.id} value={rel.id}>{rel.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">العنوان</label>
                <input type="text" className="form-input" value={patientAddress} onChange={(e) => setPatientAddress(e.target.value)} />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">التشخيص / الشكوى</label>
                <input type="text" className="form-input" value={diagnosisOrReason} onChange={(e) => setDiagnosisOrReason(e.target.value)} />
              </div>
            </div>
          </details>
        </div>

        {/* 2. الموعد */}
        <div className="glass-panel" style={{ padding: '22px' }}>
          <div style={sectionHead}>
            <Calendar size={20} color="#4f46e5" />
            <h3 style={sectionTitle}>2. الأخصائي والموعد</h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group">
              <label className="form-label">الأخصائي *</label>
              <select className="form-input" value={selectedDoctorId} onChange={(e) => handleSelectDoctor(e.target.value)}>
                {centerDoctors.map((d) => (
                  <option key={d.uid || d.id} value={d.uid || d.id}>
                    {d.name_ar || d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">التاريخ *</label>
              <input type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {DEFAULT_TIME_SLOTS.map((slot) => {
              const isBooked = bookedSlots.includes(slot);
              return (
                <Chip key={slot} active={time === slot} disabled={isBooked} onClick={() => setTime(slot)}>
                  {format12h(slot)}
                  {isBooked ? ' (محجوز)' : ''}
                </Chip>
              );
            })}
          </div>
        </div>

        {/* 3. الدفع */}
        <div className="glass-panel" style={{ padding: '22px' }}>
          <div style={sectionHead}>
            <DollarSign size={20} color="#059669" />
            <h3 style={sectionTitle}>3. الجلسة والدفع</h3>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '14px 16px',
              borderRadius: '14px',
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
            }}
          >
            <span style={{ fontWeight: 900, color: '#0f766e' }}>جلسة علاج طبيعي</span>
            <span style={{ fontWeight: 900, color: '#0f766e' }}>{formatCurrency(Number(sessionFee) || centerSessionPrice || 0)}</span>
          </div>

          {extras.length > 0 && (
            <div style={{ marginTop: '14px' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#64748b', marginBottom: '8px' }}>
                خدمات إضافية (لو محتاجة)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {extras.map((srv) => {
                  const on = extraServiceIds.includes(srv.id);
                  return (
                    <Chip key={srv.id} active={on} color="#0d9488" onClick={() => toggleExtraService(srv)}>
                      {on ? '✓ ' : <Plus size={12} style={{ verticalAlign: 'middle' }} />} {srv.name} • {formatCurrency(srv.price)}
                    </Chip>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px', alignItems: 'center' }}>
            <Chip active={paymentStatus === 'paid'} color="#059669" onClick={() => setPaymentStatus('paid')}>تم الدفع</Chip>
            <Chip active={paymentStatus === 'unpaid'} color="#d97706" onClick={() => setPaymentStatus('unpaid')}>يدفع بعد الجلسة</Chip>
            {paymentStatus === 'paid' && (
              <select
                className="form-input"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                style={{ width: 'auto', minWidth: '150px', marginRight: 'auto' }}
              >
                <option value="cash">نقدي</option>
                <option value="instapay">إنستا باي</option>
                <option value="card">بطاقة</option>
                <option value="wallet">محفظة إلكترونية</option>
              </select>
            )}
          </div>

          <div
            style={{
              marginTop: '16px',
              padding: '12px 16px',
              borderRadius: '14px',
              background: hasDiscount ? '#f0fdf4' : '#f8fafc',
              border: hasDiscount ? '1.5px solid #86efac' : '1px dashed #cbd5e1',
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 800, fontSize: '0.88rem', color: '#334155', cursor: 'pointer' }}>
              <input type="checkbox" checked={hasDiscount} onChange={(e) => setHasDiscount(e.target.checked)} style={{ width: '17px', height: '17px', accentColor: '#16a34a' }} />
              <Tag size={17} color={hasDiscount ? '#16a34a' : '#64748b'} />
              <span>خصم للمريض</span>
            </label>

            {hasDiscount && (
              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Chip active={discountType === 'fixed'} color="#059669" onClick={() => setDiscountType('fixed')}>مبلغ (ج.م)</Chip>
                  <Chip active={discountType === 'percentage'} color="#059669" onClick={() => setDiscountType('percentage')}>نسبة (%)</Chip>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">{discountType === 'percentage' ? 'نسبة الخصم %' : 'قيمة الخصم'}</label>
                    <input
                      type="number"
                      min="0"
                      max={discountType === 'percentage' ? 100 : totalBeforeDiscount}
                      className="form-input"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      style={{ fontWeight: 900, color: '#059669' }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">السبب</label>
                    <select className="form-input" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)}>
                      {PATIENT_DISCOUNT_REASONS.map((r, i) => (
                        <option key={i} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {discountReason === 'بند مخصص آخر' && (
                  <input
                    type="text"
                    required
                    placeholder="اكتب سبب الخصم"
                    className="form-input"
                    value={customDiscountReason}
                    onChange={(e) => setCustomDiscountReason(e.target.value)}
                  />
                )}
                <input
                  type="text"
                  className="form-input"
                  placeholder="المفوّض بالخصم (اختياري)"
                  value={discountAuthorizedBy}
                  onChange={(e) => setDiscountAuthorizedBy(e.target.value)}
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder="ملاحظات (اختياري)"
                  value={discountNotes}
                  onChange={(e) => setDiscountNotes(e.target.value)}
                />
                <div style={{ fontSize: '0.84rem', color: '#059669', fontWeight: 800 }}>
                  خصم: -{formatCurrency(discountCalc.discountAmount)} ({discountCalc.ratePercent}%)
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: '16px',
              padding: '14px 18px',
              borderRadius: '14px',
              background: '#f0fdf4',
              border: '1px solid #86efac',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 800, color: '#166534', fontSize: '0.86rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={sendWhatsApp} onChange={(e) => setSendWhatsApp(e.target.checked)} />
              <MessageCircle size={17} color="#16a34a" />
              <span>تأكيد الموعد على واتساب</span>
            </label>
            <div style={{ fontSize: '1.12rem', fontWeight: 900, color: '#065f46' }}>
              الإجمالي: {formatCurrency(finalPayable)}
              {Number(extraCost) > 0 && (
                <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, marginRight: '8px' }}>
                  (جلسة + إضافات {formatCurrency(Number(extraCost))})
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button type="button" className="btn btn-outline" onClick={() => router.back()} disabled={saving}>
            إلغاء
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving} style={{ padding: '13px 28px', fontSize: '0.96rem' }}>
            <CalendarPlus size={18} />
            <span>{saving ? 'جاري الحفظ...' : 'تأكيد الحجز'}</span>
          </button>
        </div>
      </form>
    </ReceptionLayout>
  );
}
