import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, LayoutDashboard, Menu, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { PRIMARY_CTA_LABEL } from '../../config/plans';
import { Button } from '../ui/button';

export default function PublicNavbar() {
  const { user } = useAuth();
  const { getLocalizedLink } = useLanguage();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const navItems = [
    { label: 'Storefronts', href: '/#storefronts', isHash: true },
    { label: 'How it works', href: '/#how-it-works', isHash: true },
    { label: 'Pricing', href: getLocalizedLink('/pricing'), isHash: false },
    { label: 'Compare', href: getLocalizedLink('/compare'), isHash: false },
    { label: 'Docs', href: getLocalizedLink('/docs'), isHash: false },
  ];

  const isActive = (href: string) =>
    !href.includes('#') && (location.pathname === href || location.pathname.startsWith(`${href}/`));

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-colors duration-200 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200'
          : 'bg-white border-b border-slate-200/70'
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-lg">
          <img
            src="/logo-official.png"
            alt="FeraSetu"
            width={156}
            height={40}
            className="h-9 w-auto object-contain"
          />
        </Link>

        {/* Primary Desktop Navigation — flat wayfinding links per nav-rule.md */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
          {navItems.map((item) =>
            item.isHash ? (
              <a
                key={item.label}
                href={item.href}
                className="px-3.5 py-2 text-[14px] font-medium text-[#334155] hover:text-[#1D4ED8] transition-colors rounded-lg"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.href}
                className={`px-3.5 py-2 text-[14px] font-medium transition-colors rounded-lg ${
                  isActive(item.href)
                    ? 'text-[#1E40AF] bg-[#EFF6FF]'
                    : 'text-[#334155] hover:text-[#1D4ED8]'
                }`}
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {user ? (
            <Button asChild size="default" className="px-4 sm:px-5">
              <Link to="/dashboard">
                <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />
                <span>Dashboard</span>
              </Link>
            </Button>
          ) : (
            <>
              <Link
                to={getLocalizedLink('/login')}
                className="hidden sm:inline-flex items-center px-3.5 py-2 text-[14px] font-semibold text-[#0F172A] hover:text-[#1D4ED8] transition-colors"
              >
                Sign in
              </Link>
              <Button asChild variant="brand" size="default" className="px-3.5 sm:px-5">
                <Link to={getLocalizedLink('/register')}>
                  <span className="whitespace-nowrap text-[13px] sm:text-sm">{PRIMARY_CTA_LABEL}</span>
                  <ArrowRight className="h-4 w-4 hidden sm:inline" strokeWidth={2} />
                </Link>
              </Button>
            </>
          )}

          {/* Mobile Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex lg:hidden h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-5 pb-6 pt-3 shadow-ambient-md">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) =>
              item.isHash ? (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[48px] items-center rounded-xl px-4 text-[15px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[48px] items-center rounded-xl px-4 text-[15px] font-medium ${
                    isActive(item.href)
                      ? 'bg-[#EFF6FF] text-[#1E40AF]'
                      : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </Link>
              )
            )}
            <Link
              to={getLocalizedLink('/contact')}
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-[48px] items-center rounded-xl px-4 text-[15px] font-medium ${
                isActive(getLocalizedLink('/contact'))
                  ? 'bg-[#EFF6FF] text-[#1E40AF]'
                  : 'text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              Contact / Support
            </Link>
          </nav>

          {!user && (
            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col gap-2.5">
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link to={getLocalizedLink('/login')}>Sign in</Link>
              </Button>
              <Button asChild variant="brand" size="lg" className="w-full">
                <Link to={getLocalizedLink('/register')}>{PRIMARY_CTA_LABEL}</Link>
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
