import { CenterNutritionProvider } from '@/lib/centerNutrition';
import '@/styles/globals.css';
import Head from 'next/head';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import { useEffect } from 'react';

function AuthGuard({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && router.pathname !== '/login') {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #2563eb 100%)',
          color: '#ffffff',
          fontFamily: 'Cairo, sans-serif',
          gap: '14px',
        }}
      >
        <div
          style={{
            width: '72px',
            height: '72px',
            borderRadius: '20px',
            background: '#ffffff',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 14px 32px rgba(0,0,0,0.28)',
          }}
        >
          <img
            src="/shafy-logo.png"
            alt="Shafy"
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        </div>
        <div style={{ fontSize: '1.1rem', fontWeight: 900 }}>
          جاري تحميل بوابة شافي لاستقبال المركز...
        </div>
      </div>
    );
  }

  return children;
}

export default function App({ Component, pageProps }) {
  const router = useRouter();
  return (
    <AuthProvider onLogout={() => router.push('/login')}>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link rel="icon" type="image/png" href="/shafy-icon.png" />
      </Head>
      <AuthGuard>
        <CenterNutritionProvider>
          <Component {...pageProps} />
        </CenterNutritionProvider>
      </AuthGuard>
    </AuthProvider>
  );
}
