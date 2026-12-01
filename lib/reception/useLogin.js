import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';

export function useLogin(router) {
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
    e?.preventDefault();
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

  return {
    authError,
    email,
    setEmail,
    password,
    setPassword,
    showPw,
    setShowPw,
    loading,
    localError,
    handleSubmit,
  };
}
