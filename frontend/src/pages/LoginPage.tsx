import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowRight, Loader2, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';

export default function LoginPage() {
  const { login, user, isLoading, getDirectAuthUrl } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTriggeredRef = useRef(false);

  useEffect(() => {
    const returnTo = searchParams.get('return_to');
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
      try {
        sessionStorage.setItem('fera_auth_return_to', returnTo);
      } catch {}
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (user || isLoading || redirectTriggeredRef.current) return;
    redirectTriggeredRef.current = true;
    try {
      login();
    } catch (err) {
      console.error('[LoginPage] Auto-redirect failed, falling back to direct URL:', err);
      const fallbackUrl = getDirectAuthUrl ? getDirectAuthUrl('sign-in') : null;
      if (fallbackUrl) {
        window.location.replace(fallbackUrl);
      }
    }
  }, [user, isLoading, login, getDirectAuthUrl]);

  const directAuthUrl = getDirectAuthUrl ? getDirectAuthUrl('sign-in') : '#';

  return (
    <>
      <SEO
        title="Sign In • FeraSetu"
        description="Sign in to your FeraSetu merchant workspace to manage your products, track customer orders, and configure your independent online store."
        noindex
      />
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white text-[#091124]">
        {/* Left Clean Portal Panel */}
        <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16">
          <Link to="/" className="w-fit">
            <img src="/logo-official.png" alt="FeraSetu" className="h-9 w-auto object-contain" />
          </Link>

          <div className="my-12 max-w-sm space-y-6">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF5FF] text-[#0052FF]">
              <Loader2 className="h-7 w-7 animate-spin" strokeWidth={2} />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#091124]">
                Opening secure sign-in
              </h1>
              <p className="text-[15px] text-[#526077] leading-relaxed">
                Redirecting you to your merchant portal. If nothing happens after a few seconds, continue below.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <Button asChild size="lg" variant="default" className="w-full">
                <a href={directAuthUrl}>
                  <span>Continue to sign in</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link to="/">Back to home</Link>
              </Button>
            </div>
          </div>

          <p className="inline-flex items-center gap-2 text-xs text-[#526077]">
            <Lock className="h-3.5 w-3.5 text-[#0052FF]" strokeWidth={2} />
            Encrypted single sign-on for FeraSetu merchants
          </p>
        </div>

        {/* Right Editorial Studio Photograph */}
        <div className="hidden lg:block lg:col-span-7 p-6">
          <div className="relative h-full w-full overflow-hidden rounded-3xl bg-[#091124]">
            <img
              src="/redesign/merchant-studio.jpg"
              alt="Wooden merchant desk with open laptop, white coffee mug, notepad, and smartphone"
              className="h-full w-full object-cover opacity-95"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#091124]/80 via-[#091124]/15 to-transparent" />
            <div className="absolute bottom-10 left-10 right-10 max-w-lg text-white space-y-2">
              <p className="font-display text-2xl font-bold leading-snug">
                Your business is yours. The internet should be too.
              </p>
              <p className="text-sm text-[#CBD5E1]">
                0% platform commission. Direct customer relationships.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
