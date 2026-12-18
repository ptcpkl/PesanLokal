import { Policy, CookieNotice } from './components/Policies.jsx';
import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import SplashScreen from './components/SplashScreen.jsx';
import InteractionLayer from './components/ui/InteractionLayer.jsx';
import Landing from './pages/Landing.jsx';

// halaman selain beranda dimuat saat dibuka agar bundel awal tetap ringan
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const BusinessDashboard = lazy(() => import('./pages/BusinessDashboard.jsx'));
const PelakuHome = lazy(() => import('./pages/PelakuHome.jsx'));
const BusinessRegister = lazy(() => import('./pages/BusinessRegister.jsx'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'));
const AdminCommand = lazy(() => import('./pages/AdminCommand.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const ConsumerDashboard = lazy(() => import('./pages/ConsumerDashboard.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));

// hak akses di server tetap divalidasi per endpoint; guard ini hanya mengarahkan tampilan
function Protected({ children, admin = false, verified = false, owner = false }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  if (!admin && user.role === 'admin') return <Navigate to="/admin" replace />;
  if (owner && user.account_type !== 'pelaku') return <Navigate to="/akun" replace />;
  if (verified && !user.email_verified) return <NeedVerification />;
  return children;
}

function NeedVerification() {
  return (
    <main className="min-h-dvh bg-blue-50 bg-dots flex items-center justify-center p-5 font-body text-navy-800">
      <div className="w-full max-w-md bg-white rounded-3xl border border-blue-200 shadow-plate p-8 text-center">
        <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-navy-500">VERIFIKASI DIPERLUKAN</p>
        <h1 className="font-heading font-extrabold text-xl mt-2">Verifikasi email dulu</h1>
        <p className="text-sm text-navy-500 mt-2 leading-relaxed">Pendaftaran usaha hanya untuk akun dengan email terverifikasi. Selesaikan verifikasi email akunmu, lalu kembali ke beranda dan pilih “Daftarkan Usaha”.</p>
        <Link to="/" className="mt-6 inline-flex items-center justify-center bg-navy-800 hover:bg-navy-700 text-blue-50 text-sm font-heading font-bold px-5 py-3 rounded-xl transition-colors">Kembali ke beranda</Link>
      </div>
    </main>
  );
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <SplashScreen />
      <InteractionLayer />
      <CookieNotice />
      <div key={pathname}>
        <Suspense fallback={<div className="min-h-dvh bg-blue-50" aria-busy="true" />}>
        <Routes>
          <Route path="/privasi" element={<Policy isPrivacy />} />
          <Route path="/syarat" element={<Policy />} />
          <Route path="/" element={<Landing />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/akun" element={<Protected><ConsumerDashboard /></Protected>} />
          <Route path="/dashboard" element={<Protected owner><BusinessDashboard /></Protected>} />
          <Route path="/usaha" element={<Protected owner><PelakuHome /></Protected>} />
          <Route path="/daftar-usaha" element={<Protected verified><BusinessRegister /></Protected>} />
          <Route path="/admin" element={<Protected admin><AdminDashboard /></Protected>} />
          <Route path="/admin/peta" element={<Protected admin><AdminCommand /></Protected>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </div>
    </>
  );
}
