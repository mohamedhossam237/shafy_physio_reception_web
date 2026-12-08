import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useRouter } from 'next/router';
import { CalendarPlus, User, Stethoscope, Calendar, DollarSign, Search, MessageCircle, Tag, Sparkles } from 'lucide-react';
import { formatCurrency, format12h, FAMILY_RELATIONS, DEFAULT_TIME_SLOTS, MARITAL_STATUSES } from '@/lib/utils';
import { PATIENT_DISCOUNT_REASONS } from '@/lib/discountService';
import { useBooking } from '@/lib/reception/useBooking';
import { DictationLabel } from '@/components/common/VoiceDictation';
import BookingDictationCard from '@/components/reception/BookingDictationCard';

export default function BookNewAppointmentPage() {
  const router = useRouter();
  const {
    centerDoctors,
    centerPackages,
    centerRooms,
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
    assignedRoom,
    setAssignedRoom,
    bookingTypes,
    bookingType,
    selectedServiceId,
    selectedPackageId,
    date,
    setDate,
    time,
    setTime,
    bookedSlots,
    sessionFee,
    setSessionFee,
    extraCost,
    setExtraCost,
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
    handleSelectBookingType,
    handleSelectService,
    handleSelectPackage,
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
  } = useBooking(router);

  return (
    <ReceptionLayout
      title="حجز موعد / جلسة علاج طبيعي جديدة"
      subtitle="ربط فوري مع جدول الأخصائي المعالج وتطبيق الموبايل والمركز المالي"
    >
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          maxWidth: '980px',
          margin: '0 auto',
        }}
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

        {/* Section 1: Patient Selection or Registration */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <User size={20} color="#7c3aed" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              1. بيانات المريض (بحث سريع أو تسجيل مريض جديد)
            </h3>
          </div>

          <div style={{ position: 'relative', marginBottom: '16px' }}>
            <Search
              size={18}
              color="#94a3b8"
              style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              placeholder="ابحث عن مريض مسجل بالاسم أو رقم الهاتف للتعبئة التلقائية..."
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
                      <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.9rem' }}>
                        {p.name || p.patientName}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        📞 {p.phone || p.mobile || '—'}{' '}
                        {p.packageName ? `• باقة: ${p.packageName}` : ''}
                      </div>
                    </div>
                    <span className="badge badge-blue">اختيار المريض</span>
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
                اسم المريض بالكامل *
              </DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="أدخل الاسم الثلاثي للمريض"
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
                  + توليد كود بدون هاتف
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

            <div className="form-group">
              <label className="form-label">صلة القرابة بصاحب الرقم (Relation)</label>
              <select
                className="form-input"
                value={familyRelation}
                onChange={(e) => setFamilyRelation(e.target.value)}
              >
                {FAMILY_RELATIONS.map((rel) => (
                  <option key={rel.id} value={rel.id}>
                    {rel.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '12px' }}>
            <DictationLabel value={patientAddress} onChange={setPatientAddress}>عنوان المريض</DictationLabel>
            <input
              type="text"
              className="form-input"
              placeholder="المنطقة، الشارع، رقم العقار"
              autoComplete="street-address"
              value={patientAddress}
              onChange={(e) => setPatientAddress(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginTop: '12px' }}>
            <div className="form-group">
              <label className="form-label">السن</label>
              <input
                type="number"
                min="0"
                max="120"
                className="form-input"
                placeholder="مثال: 38"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
              />
            </div>

            <div className="form-group">
              <DictationLabel value={patientOccupation} onChange={setPatientOccupation}>الوظيفة</DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="مثال: مدرس، مهندس، ربة منزل"
                value={patientOccupation}
                onChange={(e) => setPatientOccupation(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">الحالة الاجتماعية</label>
              <select
                className="form-input"
                value={patientMaritalStatus}
                onChange={(e) => setPatientMaritalStatus(e.target.value)}
              >
                <option value="">— غير محدد —</option>
                {MARITAL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '12px' }}>
            <DictationLabel value={diagnosisOrReason} onChange={setDiagnosisOrReason}>التشخيص المبدئي / الشكوى أو الطبيب المحول</DictationLabel>
            <input
              type="text"
              className="form-input"
              placeholder="مثال: انزلاق غضروفي قطني / تأهيل بعد عملية الرباط الصليبي..."
              value={diagnosisOrReason}
              onChange={(e) => setDiagnosisOrReason(e.target.value)}
            />
          </div>
        </div>

        {/* Section 2: Doctor, Room & Booking Type */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Stethoscope size={20} color="#0d9488" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              2. اختيار الأخصائي المعالج، الغرفة، ونوع الجلسة
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '18px' }}>
            <div className="form-group">
              <label className="form-label">الأخصائي المعالج بالمركز *</label>
              <select
                className="form-input"
                value={selectedDoctorId}
                onChange={(e) => handleSelectDoctor(e.target.value)}
              >
                {centerDoctors.map((d) => (
                  <option key={d.uid || d.id} value={d.uid || d.id}>
                    {d.name_ar || d.name} — ({d.specialty_ar || 'علاج طبيعي وتأهيل'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">الغرفة العلاجية / وحدة التأهيل</label>
              <select
                className="form-input"
                value={assignedRoom}
                onChange={(e) => setAssignedRoom(e.target.value)}
              >
                {centerRooms.map((r) => (
                  <option key={r.id || r.name} value={r.name}>
                    {r.name} ({r.type || 'علاج طبيعي'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '16px' }}>
            <label className="form-label">نوع الحجز / الزيارة</label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '10px',
              }}
            >
              {bookingTypes.map((t) => {
                const active = bookingType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectBookingType(t)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: `2px solid ${active ? t.color : '#e2e8f0'}`,
                      background: active ? t.bg : '#ffffff',
                      color: active ? t.color : '#334155',
                      fontWeight: 900,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                      textAlign: 'right',
                      fontFamily: 'inherit',
                    }}
                  >
                    <div>{active ? '✓ ' : ''}{t.label}</div>
                    <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '3px' }}>
                      {t.defaultPrice > 0 ? formatCurrency(t.defaultPrice) : 'حسب الباقة / مجاني'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Services Selector (خدمات وتخصصات المركز الإضافية المضافة من الإدارة) */}
          <div className="form-group" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={16} color="#0d9488" />
                <span>الخدمة العلاجية أو التقنية المحددة للجلسة (بتكلفة منفصلة):</span>
              </label>
              {selectedServiceId && (
                <button
                  type="button"
                  onClick={() => handleSelectService(null)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#64748b',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  إعادة تعيين للخدمة العامة ✕
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: '10px',
              }}
            >
              {/* Option 1: Standard Physio Session */}
              <button
                type="button"
                onClick={() => handleSelectService(null)}
                style={{
                  padding: '12px 14px',
                  borderRadius: '14px',
                  border: `2px solid ${!selectedServiceId ? '#0d9488' : '#e2e8f0'}`,
                  background: !selectedServiceId ? '#f0fdfa' : '#ffffff',
                  color: !selectedServiceId ? '#0f766e' : '#334155',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  textAlign: 'right',
                  fontFamily: 'inherit',
                  transition: 'all 0.15s ease',
                }}
              >
                <div>{!selectedServiceId ? '✓ ' : ''}جلسة علاج طبيعي قياسية</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '3px' }}>
                  علاج عام • {formatCurrency(centerSessionPrice || 350)}
                </div>
              </button>

              {/* Options from Admin configured centerServices */}
              {(centerServices || [])
                .filter((s) => s.status !== 'inactive')
                .map((srv) => {
                  const isSel = selectedServiceId === srv.id;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleSelectService(srv)}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '14px',
                        border: `2px solid ${isSel ? '#0d9488' : '#e2e8f0'}`,
                        background: isSel ? '#f0fdfa' : '#ffffff',
                        color: isSel ? '#0f766e' : '#334155',
                        fontWeight: 900,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        textAlign: 'right',
                        fontFamily: 'inherit',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{isSel ? '✓ ' : ''}{srv.name}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                        <span style={{ fontSize: '0.74rem', color: '#0d9488', fontWeight: 800 }}>
                          {formatCurrency(srv.price)} (تكلفة منفصلة)
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                          {srv.duration || 30} دقيقة
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Selected Service Detailed Banner */}
            {selectedServiceId && (
              <div
                style={{
                  marginTop: '10px',
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                {(() => {
                  const curSrv = (centerServices || []).find((s) => s.id === selectedServiceId);
                  if (!curSrv) return null;
                  return (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Sparkles size={16} color="#0d9488" />
                        <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f766e' }}>
                          الخدمة المحددة للجلسة: <strong>{curSrv.name}</strong> ({curSrv.category})
                        </span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#115e59', fontWeight: 800 }}>
                        السعر المحدد للخدمة: {formatCurrency(curSrv.price)} (تم تطبيقها تلقائياً)
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          {bookingType === 'package_session' && (
            <div className="form-group">
              <label className="form-label">اختر باقة التأهيل المعتمدة بالمركز</label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '10px',
                }}
              >
                {centerPackages
                  .filter((p) => p.status !== 'inactive')
                  .map((pkg) => {
                    const active = selectedPackageId === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg)}
                        style={{
                          padding: '13px 15px',
                          borderRadius: '14px',
                          border: `2px solid ${active ? '#4f46e5' : '#e2e8f0'}`,
                          background: active ? '#eef2ff' : '#f8fafc',
                          textAlign: 'right',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#1e293b' }}>
                          {pkg.name}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#4f46e5', fontWeight: 800, marginTop: '4px' }}>
                          {pkg.sessionsCount} جلسات • {formatCurrency(pkg.price)}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Date & Time Slots */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Calendar size={20} color="#4f46e5" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              3. تحديد التاريخ والموعد الزمني (Time Slots)
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '16px' }}>
            <div className="form-group">
              <label className="form-label">تاريخ الجلسة *</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">الوقت المحدد</label>
              <input
                type="time"
                className="form-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">اختر من المواعيد المتاحة للأخصائي:</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {DEFAULT_TIME_SLOTS.map((slot) => {
                const isBooked = bookedSlots.includes(slot);
                const isSel = time === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isBooked}
                    onClick={() => setTime(slot)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: '10px',
                      border: `1.5px solid ${
                        isBooked ? '#fecaca' : isSel ? '#7c3aed' : '#cbd5e1'
                      }`,
                      background: isBooked ? '#fef2f2' : isSel ? '#7c3aed' : '#ffffff',
                      color: isBooked ? '#dc2626' : isSel ? '#ffffff' : '#334155',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: isBooked ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit',
                      opacity: isBooked ? 0.65 : 1,
                    }}
                  >
                    {format12h(slot)} {isBooked ? '(محجوز)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 4: Financials & WhatsApp Confirmation */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <DollarSign size={20} color="#059669" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              4. الرسوم المالية وتأكيد الحجز عبر واتساب (WAPilot)
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">قيمة الكشف / الجلسة / الباقة (ج.م)</label>
              <input
                type="number"
                className="form-input"
                value={sessionFee}
                onChange={(e) => setSessionFee(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">رسوم أجهزة / خدمات إضافية (ج.م)</label>
              <input
                type="number"
                className="form-input"
                value={extraCost}
                onChange={(e) => setExtraCost(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">حالة التحصيل بالاستقبال</label>
              <select
                className="form-input"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
              >
                <option value="paid">تم التحصيل الآن (خالص)</option>
                <option value="unpaid">يدفع بعد الجلسة (آجل)</option>
                <option value="package">مخصوم من باقة سابقة</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">طريقة الدفع</label>
              <select
                className="form-input"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="cash">نقدي (Cash)</option>
                <option value="instapay">إنستا باي (InstaPay)</option>
                <option value="card">بطاقة بنكية (Visa / MasterCard)</option>
                <option value="wallet">محفظة إلكترونية</option>
              </select>
            </div>
          </div>

          {/* ========================================================
              PATIENT DISCOUNT & FACILITIES (خصومات وتسهيلات المريض)
             ======================================================== */}
          <div
            style={{
              marginTop: '16px',
              padding: '16px 20px',
              borderRadius: '16px',
              background: hasDiscount ? '#f0fdf4' : '#f8fafc',
              border: hasDiscount ? '1.5px solid #86efac' : '1px dashed #cbd5e1',
              transition: 'all 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  color: hasDiscount ? '#166534' : '#334155',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={hasDiscount}
                  onChange={(e) => setHasDiscount(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: '#16a34a' }}
                />
                <Tag size={19} color={hasDiscount ? '#16a34a' : '#64748b'} />
                <span>تطبيق خصم أو تسهيل خاص للمريض (Patient Discount) 🏷️</span>
              </label>

              {hasDiscount && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setDiscountType('fixed')}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: discountType === 'fixed' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: discountType === 'fixed' ? '#059669' : '#ffffff',
                      color: discountType === 'fixed' ? '#ffffff' : '#475569',
                    }}
                  >
                    مبلغ ثابت (ج.م)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('percentage')}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: discountType === 'percentage' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: discountType === 'percentage' ? '#059669' : '#ffffff',
                      color: discountType === 'percentage' ? '#ffffff' : '#475569',
                    }}
                  >
                    نسبة مئوية (%)
                  </button>
                </div>
              )}
            </div>

            {hasDiscount && (
              <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534' }}>
                        {discountType === 'percentage' ? 'نسبة الخصم (%) *' : 'قيمة الخصم (ج.م) *'}
                      </label>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        {(discountType === 'percentage'
                          ? [10, 20, 30, 50, 100]
                          : [50, 100, 150, 200, centerSessionPrice || 350]
                        ).map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setDiscountValue(String(val))}
                            style={{
                              background: discountValue === String(val) ? '#059669' : '#ffffff',
                              color: discountValue === String(val) ? '#ffffff' : '#166534',
                              border: '1px solid #86efac',
                              borderRadius: '6px',
                              padding: '2px 7px',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            {discountType === 'percentage' ? `${val}%` : `-${val}`}
                          </button>
                        ))}
                      </div>
                    </div>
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

                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '6px' }}>
                      سبب ومبرر الخصم *
                    </label>
                    <select
                      className="form-input"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                    >
                      {PATIENT_DISCOUNT_REASONS.map((r, i) => (
                        <option key={i} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '6px' }}>
                      المفوّض / صاحب صلاحية الخصم
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="مثال: موظف الاستقبال أو د. محمد (مدير المركز)"
                      value={discountAuthorizedBy}
                      onChange={(e) => setDiscountAuthorizedBy(e.target.value)}
                    />
                  </div>
                </div>

                {discountReason === 'بند مخصص آخر' && (
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '4px' }}>
                      اكتب بند الخصم المخصص *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="اذكر البند بالتفصيل..."
                      className="form-input"
                      value={customDiscountReason}
                      onChange={(e) => setCustomDiscountReason(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '4px' }}>
                    ملاحظات أو تفاصيل الخصم (تظهر للإدارة بالتقرير المالي)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="مثال: خصم لظروف المريض الاجتماعية أو قريب الموظف فلان..."
                    value={discountNotes}
                    onChange={(e) => setDiscountNotes(e.target.value)}
                  />
                </div>

                {/* Calculation live badge */}
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #bbf7d0',
                    borderRadius: '12px',
                    padding: '10px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    fontSize: '0.86rem',
                  }}
                >
                  <div style={{ color: '#475569' }}>
                    السعر قبل الخصم: <strong style={{ color: '#0f172a' }}>{formatCurrency(totalBeforeDiscount)}</strong>
                  </div>
                  <div style={{ color: '#059669', fontWeight: 800 }}>
                    قيمة الخصم: -{formatCurrency(discountCalc.discountAmount)} ({discountCalc.ratePercent}%)
                  </div>
                  <div style={{ color: '#047857', fontWeight: 900, fontSize: '0.98rem' }}>
                    المطلوب سداده بعد الخصم: {formatCurrency(discountCalc.finalAmount)}
                  </div>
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
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontWeight: 800,
                color: '#166534',
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={sendWhatsApp}
                onChange={(e) => setSendWhatsApp(e.target.checked)}
              />
              <MessageCircle size={18} color="#16a34a" />
              <span>إرسال رسالة تأكيد الموعد تلقائياً للمريض عبر واتساب (WAPilot)</span>
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {hasDiscount && discountCalc.discountAmount > 0 && (
                <div style={{ textAlign: 'left', fontSize: '0.82rem', color: '#64748b' }}>
                  <div>قبل الخصم: <del>{formatCurrency(totalBeforeDiscount)}</del></div>
                  <div style={{ color: '#059669', fontWeight: 800 }}>خصم: -{formatCurrency(discountCalc.discountAmount)}</div>
                </div>
              )}
              <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#065f46' }}>
                الإجمالي المطلوب: {formatCurrency(finalPayable)}
              </div>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => router.back()}
            disabled={saving}
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            style={{ padding: '13px 28px', fontSize: '0.96rem' }}
          >
            <CalendarPlus size={18} />
            <span>{saving ? 'جاري تسجيل الحجز...' : 'تأكيد وحفظ الحجز وإبلاغ الأخصائي'}</span>
          </button>
        </div>
      </form>
    </ReceptionLayout>
  );
}

