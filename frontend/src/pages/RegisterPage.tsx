import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';

export default function RegisterPage() {
  const { register, user, isLoading, getDirectAuthUrl } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTriggeredRef = useRef(false);

  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (refCode) {
      try {
        localStorage.setItem('fera_referral_code', refCode);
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
      register();
    } catch (err) {
      console.error('[RegisterPage] Auto-redirect failed, falling back to direct URL:', err);
      const fallbackUrl = getDirectAuthUrl ? getDirectAuthUrl('sign-up') : null;
      if (fallbackUrl) {
        window.location.replace(fallbackUrl);
      }
    }
  }, [user, isLoading, register, getDirectAuthUrl]);

  const directAuthUrl = getDirectAuthUrl ? getDirectAuthUrl('sign-up') : '#';

  return (
    <>
      <SEO
        title="Create Your Store • FeraSetu"
        description="Create your free independent online store in minutes with FeraSetu. 0% platform commission, direct payments, and zero technical jargon."
        noindex
      />
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white text-[#091124]">
        <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16">
          <Link to="/" className="w-fit">
            <img src="/logo-official.png" alt="FeraSetu" className="h-9 w-auto object-contain" />
          </Link>

          <div className="my-12 max-w-sm space-y-6">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF4ED] text-[#EA580C]">
              <Loader2 className="h-7 w-7 animate-spin" strokeWidth={2} />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#091124]">
                Setting up registration
              </h1>
              <p className="text-[15px] text-[#526077] leading-relaxed">
                Opening store signup on FeraSetu. If the browser doesn’t redirect automatically, use the button below.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <Button asChild size="lg" variant="brand" className="w-full">
                <a href={directAuthUrl}>
                  <span>Continue to create store</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link to="/">Back to home</Link>
              </Button>
            </div>
          </div>

          <p className="inline-flex items-center gap-2 text-xs text-[#526077]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#EA580C]" strokeWidth={2} />
            Free store address on ferasetu.store · 0% platform fee
          </p>
        </div>

        <div className="hidden lg:block lg:col-span-7 p-6">
          <div className="relative h-full w-full overflow-hidden rounded-3xl bg-[#091124]">
            <img
              src="/redesign/hero-shopkeeper.jpg"
              alt="Smiling independent shopkeeper assisting a customer at a retail tablet counter"
              className="h-full w-full object-cover opacity-95"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#091124]/80 via-[#091124]/15 to-transparent" />
            <div className="absolute bottom-10 left-10 right-10 max-w-lg text-white space-y-2">
              <p className="font-display text-2xl font-bold leading-snug">
                Start selling online in minutes—without giving up your margin.
              </p>
              <p className="text-sm text-[#CBD5E1]">
                Keep your customer list, prices, and brand completely under your control.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
