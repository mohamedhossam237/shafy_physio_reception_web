import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';
import { Mail, Lock, Eye, EyeOff, ShieldCheck, AlertCircle, Sparkles } from 'lucide-react';

export default function ReceptionLoginPage() {
  const router = useRouter();
  const { user, login, authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (user) {
      router.replace('/');
    }
  }, [user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setLocalError('يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }
    setLoading(true);
    setLocalError('');
    try {
      await login(email, password);
      router.replace('/');
    } catch (err) {
      if (err.message !== 'ACCESS_DENIED') {
        const code = err?.code || '';
        if (code === 'auth/user-not-found') setLocalError('الحساب غير مسجل بالنظام');
        else if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          setLocalError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
        } else {
          setLocalError(err.message || 'تعذر تسجيل الدخول، يرجى المحاولة مرة أخرى');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #3b0764 50%, #6d28d9 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <Head>
        <title>تسجيل الدخول | شافي مساعد استقبال المركز (Shafy Reception Assistant)</title>
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="icon" type="image/png" href="/shafy-reception-icon.png" />
        <link rel="shortcut icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/shafy-reception-icon.png" />
      </Head>

      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '460px',
          padding: '36px 32px',
          borderRadius: '26px',
          background: 'rgba(255, 255, 255, 0.98)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.32)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <div
            style={{
              width: '84px',
              height: '84px',
              margin: '0 auto 14px',
              borderRadius: '24px',
              background: '#ffffff',
              padding: '4px',
              boxShadow: '0 10px 26px rgba(124, 58, 237, 0.25)',
              border: '2px solid #ede9fe',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <img
              src="/shafy-reception-icon.png"
              alt="Shafy Reception"
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 12px',
              borderRadius: '999px',
              background: '#f5f3ff',
              color: '#7c3aed',
              fontSize: '0.74rem',
              fontWeight: 900,
              marginBottom: '8px',
            }}
          >
            <Sparkles size={14} color="#7c3aed" />
            <span>SHAFY CENTER RECEPTION ASSISTANT</span>
          </div>

          <h1 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
            بوابة استقبال ومساعد المركز
          </h1>
          <p style={{ fontSize: '0.86rem', color: '#64748b', marginTop: '6px', fontWeight: 600 }}>
            سجل الدخول لإدارة مواعيد المرضى، طابور الانتظار، وتحصيل الجلسات
          </p>
        </div>

        {(localError || authError) && (
          <div
            style={{
              marginBottom: '18px',
              padding: '12px 14px',
              borderRadius: '14px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontSize: '0.84rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{localError || authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-group">
            <label className="form-label">البريد الإلكتروني لموظف الاستقبال</label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={18}
                color="#94a3b8"
                style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="email"
                className="form-input"
                placeholder="reception@shafycenter.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ paddingRight: '42px', direction: 'ltr', textAlign: 'right' }}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">كلمة المرور</label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={18}
                color="#94a3b8"
                style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type={showPw ? 'text' : 'password'}
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: '42px', paddingLeft: '40px', direction: 'ltr', textAlign: 'right' }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{
              width: '100%',
              padding: '13px',
              fontSize: '0.96rem',
              marginTop: '6px',
              borderRadius: '14px',
            }}
          >
            {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول لبوابة الاستقبال'}
          </button>
        </form>

        {/* Quick Demo Fill Button */}
        <div
          style={{
            marginTop: '16px',
            padding: '12px 14px',
            borderRadius: '14px',
            background: '#faf5ff',
            border: '1px dashed #c084fc',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#6d28d9' }}>
              حساب موظف الاستقبال التجريبي
            </span>
            <button
              type="button"
              onClick={() => {
                setEmail('reception.physio@shafy.dev');
                setPassword('password123');
              }}
              style={{
                background: '#ede9fe',
                color: '#6d28d9',
                border: 'none',
                borderRadius: '8px',
                padding: '4px 10px',
                fontSize: '0.74rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              تعبئة تلقائية
            </button>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b', direction: 'ltr', textAlign: 'left', fontFamily: 'monospace' }}>
            <div>Email: <b>reception.physio@shafy.dev</b></div>
            <div>Password: <b>password123</b></div>
          </div>
        </div>

        <div
          style={{
            marginTop: '22px',
            paddingTop: '16px',
            borderTop: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            fontSize: '0.76rem',
            color: '#64748b',
            fontWeight: 700,
          }}
        >
          <ShieldCheck size={16} color="#7c3aed" />
          <span>مرتبط مباشرة مع بوابة مدير المركز وبوابة أخصائيي العلاج الطبيعي</span>
        </div>
      </div>
    </div>
  );
}
