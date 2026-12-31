import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, Zap, Lock, ChevronRight } from 'lucide-react';
import PublicLayout from '../../components/public/PublicLayout';
import SEOHead from '../../components/seo/SEOHead';
import { COMPARISONS_DATA } from '../../content/comparisonsData';
import { useAuth } from '../../contexts/AuthContext';
import { PRIMARY_CTA_LABEL } from '../../config/plans';
import { ComparisonVersusBadge } from '../../components/compare/CompetitorLogos';

export default function CompareIndexPage() {
  const { register } = useAuth();
  const comparisons = Object.values(COMPARISONS_DATA);

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'Platform Comparisons', url: '/compare' },
  ];

  return (
    <PublicLayout>
      <SEOHead
        title="Compare Online Store Builders | FeraSetu"
        description="Compare monthly software fees, sales commissions, payout speed, and customer data ownership across FeraSetu, Shopify, WooCommerce, BigCommerce, Dukaan, and Wix/Squarespace."
        breadcrumbs={breadcrumbs}
      />

      {/* Hero */}
      <section className="pt-14 pb-16 md:pt-20 md:pb-24 bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-6"
          >
            <Link to="/" className="hover:text-blue-600 transition-colors">
              Home
            </Link>
            <ChevronRight size={12} className="text-slate-400" />
            <span className="text-slate-900 font-semibold">Compare</span>
          </nav>

          <p className="text-xs font-semibold text-[#0052FF] tracking-wide mb-3">
            Platform Comparison
          </p>

          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#091124] tracking-[-0.03em] leading-[1.1] max-w-3xl mb-5">
            See how FeraSetu compares to other store builders
          </h1>

          <p className="text-lg text-[#334155] leading-relaxed max-w-2xl mb-8">
            Compare monthly software fees, sales commissions, payout speed, and customer data ownership side by side.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => register()}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 px-6 rounded-2xl bg-[#C2410C] text-white font-semibold text-sm hover:bg-[#9A3412] transition-colors cursor-pointer"
            >
              <span>{PRIMARY_CTA_LABEL}</span>
              <ArrowRight size={16} />
            </button>
            <Link
              to="/pricing"
              className="inline-flex min-h-[48px] items-center justify-center px-5 rounded-2xl border border-[#D5DCE8] bg-white text-[#091124] font-semibold text-sm hover:bg-[#F7F9FC] transition-colors"
            >
              View pricing
            </Link>
          </div>
        </div>
      </section>

      {/* Comparisons Grid */}
      <section className="py-16 md:py-24 bg-slate-50 border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {comparisons.map((comp) => (
              <div
                key={comp.slug}
                className="p-8 rounded-xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all hover:shadow-md"
              >
                <div>
                  <div className="mb-6">
                    <div className="mb-3.5">
                      <span className="inline-block px-2.5 py-1 rounded-md bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider max-w-full truncate">
                        {comp.competitorCategory}
                      </span>
                    </div>
                    <div className="flex items-center">
                      <ComparisonVersusBadge slug={comp.slug} competitorName={comp.competitorName} size={42} />
                    </div>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 mb-2">
                    {comp.competitorName} Alternative
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-6">
                    {comp.subheading}
                  </p>
                  <div className="flex flex-wrap gap-2 mb-8">
                    {comp.pillarHighlights.slice(0, 2).map((h, i) => (
                      <div
                        key={i}
                        className="inline-flex items-baseline gap-1.5 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-1.5"
                      >
                        <span className="text-sm font-bold text-[#0052FF] tabular-nums">{h.metric}</span>
                        <span className="text-xs text-slate-600">{h.metricLabel.toLowerCase()}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <Link
                    to={`/compare/${comp.slug}`}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0052FF] hover:text-[#0045d8] transition-colors"
                  >
                    <span>Read full comparison</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
