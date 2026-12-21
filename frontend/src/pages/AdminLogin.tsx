import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Home,
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { verifyAdminStatus, clearAdminSession } from '../services/adminAuth';
import { Button } from '../components/ui/button';
import SEO from '../components/SEO';

export default function AdminLogin() {
  const { user, isLoading: isAuthLoading, login, logout } = useAuth();
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [forbiddenError, setForbiddenError] = useState<string | null>(null);
  const [devPassword, setDevPassword] = useState('');
  const [devUsername, setDevUsername] = useState('admin@ferasetu.com');
  const [devLoading, setDevLoading] = useState(false);
  const [showDevLogin, setShowDevLogin] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let isCurrent = true;

    async function evaluateAdminSession() {
      if (isAuthLoading) return;

      if (!user) {
        const cachedToken = localStorage.getItem('admin_token');
        if (cachedToken) {
          setCheckingAdmin(true);
          const res = await verifyAdminStatus(cachedToken);
          if (!isCurrent) return;
          setCheckingAdmin(false);

          if (res.status === 'authorized') {
            navigate('/admin/dashboard', { replace: true });
            return;
          }
          clearAdminSession();
        }
        return;
      }

      setCheckingAdmin(true);
      try {
        const result = await verifyAdminStatus();
        if (!isCurrent) return;

        if (result.status === 'authorized') {
          navigate('/admin/dashboard', { replace: true });
        } else if (result.status === 'forbidden') {
          setForbiddenError(
            result.errorMessage || 'This account is not authorized as a platform administrator.'
          );
        } else {
          clearAdminSession();
        }
      } catch (err) {
        console.error('[AdminLogin] Verification failed:', err);
      } finally {
        if (isCurrent) setCheckingAdmin(false);
      }
    }

    evaluateAdminSession();
    return () => {
      isCurrent = false;
    };
  }, [user, isAuthLoading, navigate]);

  const handleWorkOSLogin = () => {
    try {
      sessionStorage.setItem('fera_auth_return_to', '/admin/dashboard');
    } catch {}
    login();
  };

  const handleSwitchAccount = () => {
    clearAdminSession();
    logout();
    setForbiddenError(null);
    try {
      sessionStorage.setItem('fera_auth_return_to', '/admin/dashboard');
    } catch {}
  };

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setDevLoading(true);
    try {
      const rawApi = import.meta.env.VITE_API_URL || '/api';
      const apiBase = rawApi.replace(/\/+$/, '');
      const loginUrl = apiBase.endsWith('/api')
        ? `${apiBase}/admin/login`
        : `${apiBase}/api/admin/login`;

      const res = await fetch(loginUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: devUsername, password: devPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      localStorage.setItem('admin_token', data.token);
      toast.success('Local dev session started');
      navigate('/admin/dashboard');
    } catch (err: any) {
      toast.error(err.message || 'Dev login failed');
    } finally {
      setDevLoading(false);
    }
  };

  const isDev = import.meta.env.DEV;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#091124] px-5 py-12 text-white">
      <SEO title="Admin Sign In — FeraSetu" noindex />

      <div className="w-full max-w-md space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#CBD5E1] hover:text-white transition-colors"
        >
          <Home size={15} strokeWidth={1.75} />
          <span>Back to FeraSetu</span>
        </Link>

        <div className="rounded-3xl border border-[#26385E] bg-[#101C36] p-8 sm:p-10 space-y-6">
          <div className="space-y-3 text-center">
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${
                forbiddenError
                  ? 'border-[#FCA5A5]/40 bg-[#DC2626]/15 text-[#FCA5A5]'
                  : 'border-[#60A5FA]/30 bg-[#0052FF]/20 text-[#93C5FD]'
              }`}
            >
              {forbiddenError ? <ShieldAlert size={22} strokeWidth={1.75} /> : <ShieldCheck size={22} strokeWidth={1.75} />}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-white">
              Admin sign in
            </h1>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Platform operations for authorized FeraSetu administrators.
            </p>
          </div>

          {(isAuthLoading || checkingAdmin) && (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 size={24} className="animate-spin text-[#60A5FA]" />
              <p className="text-sm text-[#CBD5E1]">Verifying administrator session</p>
            </div>
          )}

          {!isAuthLoading && !checkingAdmin && forbiddenError && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#FCA5A5]/30 bg-[#DC2626]/10 p-4 text-sm text-[#FEE2E2]">
                <p className="font-semibold text-white">Access denied</p>
                <p className="mt-1 text-xs leading-relaxed text-[#FECACA]">
                  Signed in as <span className="font-semibold text-white">{user?.email}</span>.{' '}
                  {forbiddenError}
                </p>
              </div>

              <div className="space-y-2.5">
                <Button type="button" variant="brand" size="lg" onClick={handleSwitchAccount} className="w-full">
                  <LogOut size={16} strokeWidth={2} />
                  <span>Switch account</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => navigate('/dashboard')}
                  className="w-full border-[#26385E] bg-transparent text-[#CBD5E1] hover:bg-[#182848] hover:text-white"
                >
                  <ArrowLeft size={16} strokeWidth={2} />
                  <span>Return to store dashboard</span>
                </Button>
              </div>
            </div>
          )}

          {!isAuthLoading && !checkingAdmin && !forbiddenError && (
            <div className="space-y-5">
              <Button type="button" variant="default" size="xl" onClick={handleWorkOSLogin} className="w-full">
                <span>Continue with WorkOS</span>
                <ArrowRight size={17} strokeWidth={2} />
              </Button>

              <p className="text-center text-xs text-[#94A3B8]">
                Protected by WorkOS AuthKit SSO and MFA.
              </p>

              {isDev && (
                <div className="border-t border-[#26385E] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowDevLogin((prev) => !prev)}
                    className="mx-auto inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white"
                  >
                    <KeyRound size={12} />
                    <span>{showDevLogin ? 'Hide local dev login' : 'Local dev login'}</span>
                  </button>

                  {showDevLogin && (
                    <form onSubmit={handleDevLogin} className="mt-3 space-y-2.5">
                      <input
                        value={devUsername}
                        onChange={(e) => setDevUsername(e.target.value)}
                        placeholder="Admin email"
                        className="h-10 w-full rounded-xl border border-[#26385E] bg-[#091124] px-3 text-xs text-white placeholder:text-[#64748B] focus:border-[#60A5FA] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={devPassword}
                        onChange={(e) => setDevPassword(e.target.value)}
                        placeholder="Password"
                        className="h-10 w-full rounded-xl border border-[#26385E] bg-[#091124] px-3 text-xs text-white placeholder:text-[#64748B] focus:border-[#60A5FA] focus:outline-none"
                      />
                      <Button type="submit" variant="brand" size="sm" disabled={devLoading} className="w-full">
                        {devLoading ? 'Verifying' : 'Sign in'}
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
