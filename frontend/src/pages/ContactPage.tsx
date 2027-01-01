import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  LifeBuoy,
  Mail,
  MessageCircle,
  BookOpen,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PublicLayout from '../components/public/PublicLayout';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useMarket } from '../contexts/MarketContext';
import { PRIMARY_CTA_LABEL, SUPPORT_EMAIL, getMarketCopy } from '../config/plans';

// Official support WhatsApp can be configured via VITE_WHATSAPP_URL, VITE_WHATSAPP_NUMBER, or VITE_SUPPORT_WHATSAPP
const CONFIGURED_WHATSAPP_URL = String(import.meta.env.VITE_WHATSAPP_URL || '').trim();
const CONFIGURED_WHATSAPP_NUMBER = String(
  import.meta.env.VITE_WHATSAPP_NUMBER || import.meta.env.VITE_SUPPORT_WHATSAPP || ''
).replace(/\D/g, '');

export default function ContactPage() {
  const { user } = useAuth();
  const { getLocalizedLink } = useLanguage();
  const { market } = useMarket();
  const marketCopy = getMarketCopy(market);
  const [copied, setCopied] = useState(false);

  const preSalesMessage = encodeURIComponent(
    `Hi FeraSetu team, I have a question about setting up my online store (${marketCopy.regionName} · ${marketCopy.currency}).`
  );
  const whatsappHref = CONFIGURED_WHATSAPP_URL
    ? CONFIGURED_WHATSAPP_URL
    : CONFIGURED_WHATSAPP_NUMBER
      ? `https://wa.me/${CONFIGURED_WHATSAPP_NUMBER}?text=${preSalesMessage}`
      : '';
  const hasWhatsappChannel = Boolean(whatsappHref);
  const preSalesEmailHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `Pre-sales inquiry — FeraSetu (${marketCopy.regionName})`
  )}&body=${preSalesMessage}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      toast.success('Email address copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy failed — please select the email address manually');
    }
  };

  return (
    <PublicLayout>
      <SEO
        title="Contact & Support | FeraSetu"
        description="Get help before or after launching your FeraSetu store. Email support@ferasetu.com, reach pre-sales inquiry support, or log in to manage an existing account ticket."
        canonicalPath="/contact"
      />

      {/* Hero */}
      <section className="bg-[#F8FAFC] border-b border-slate-200 py-14 sm:py-20">
        <div className="mx-auto max-w-[1040px] px-5 sm:px-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1E40AF] mb-5">
            <LifeBuoy className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>No login needed</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0F172A] max-w-2xl leading-[1.1]">
            Contact FeraSetu support
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#334155] max-w-2xl leading-relaxed">
            Questions about plans, {marketCopy.gatewayLabel} payouts, custom domains, or moving your catalog? Reach us directly below — no account required.
          </p>
        </div>
      </section>

      {/* Contact Channels */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-[1040px] px-5 sm:px-8 space-y-10">
          <div className={`grid grid-cols-1 gap-6 ${hasWhatsappChannel ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
            {/* Email Support Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                  <Mail className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">Email us</h2>
                <p className="text-sm text-[#334155] leading-relaxed">
                  Send general questions, billing inquiries, or migration details to our support inbox.
                </p>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=FeraSetu%20Support%20Inquiry`}
                  className="inline-block font-mono text-sm sm:text-base font-semibold text-[#1D4ED8] hover:underline break-all"
                >
                  {SUPPORT_EMAIL}
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="default" variant="default">
                  <a href={`mailto:${SUPPORT_EMAIL}?subject=FeraSetu%20Support%20Inquiry`}>
                    <Mail className="h-4 w-4" strokeWidth={1.75} />
                    <span>Send email</span>
                  </a>
                </Button>
                <Button type="button" size="default" variant="outline" onClick={handleCopyEmail}>
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700" strokeWidth={2} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" strokeWidth={1.75} />
                      <span>Copy address</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Pre-sales Inquiry Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#9A3412]">
                  <ArrowRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  Pre-sales inquiry
                </h2>
                <p className="text-sm text-[#334155] leading-relaxed">
                  Ask us about plans, {marketCopy.gatewayLabel} payout setup, custom domains, or moving your existing store before starting your trial.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="default" variant="brand">
                  <a href={preSalesEmailHref}>
                    <Mail className="h-4 w-4" strokeWidth={1.75} />
                    <span>Send pre-sales inquiry</span>
                  </a>
                </Button>
              </div>
            </div>

            {/* Direct WhatsApp Card (rendered only when configured via env var) */}
            {hasWhatsappChannel && (
              <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <MessageCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    WhatsApp chat
                  </h2>
                  <p className="text-sm text-[#334155] leading-relaxed">
                    Chat directly with the FeraSetu team on WhatsApp for quick setup and plan questions.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button asChild size="default" variant="whatsapp">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
                      <span>Message on WhatsApp</span>
                    </a>
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Existing Merchant Ticket Panel */}
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-7 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Already a FeraSetu merchant?
              </h2>
              <p className="text-sm text-[#334155] leading-relaxed">
                Log in to open a tracked account support ticket linked directly to your store, orders, domain, or payout settings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button asChild variant="outline" size="lg">
                <Link to={user ? '/support' : getLocalizedLink('/login')}>
                  <span>{user ? 'Open support tickets' : 'Log in for account ticket'}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </Button>
            </div>
          </div>

          {/* Helpful Self-Service Links */}
          <div className="border-t border-slate-200 pt-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-6 text-sm font-medium">
              <Link
                to={getLocalizedLink('/docs')}
                className="inline-flex items-center gap-2 text-[#1D4ED8] hover:underline"
              >
                <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Setup documentation</span>
              </Link>
              <Link
                to={getLocalizedLink('/community')}
                className="inline-flex items-center gap-2 text-[#1D4ED8] hover:underline"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Shopkeeper community</span>
              </Link>
              <Link
                to={getLocalizedLink('/pricing')}
                className="inline-flex items-center gap-2 text-[#1D4ED8] hover:underline"
              >
                <span>Plans &amp; pricing</span>
              </Link>
            </div>

            {!user && (
              <Button asChild variant="brand" size="default">
                <Link to={getLocalizedLink('/register')}>
                  <span>{PRIMARY_CTA_LABEL}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
