import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useConsent } from '../../contexts/ConsentContext';
import { useMarket } from '../../contexts/MarketContext';
import { getMarketCopy } from '../../config/plans';
import MarketSelector from '../marketing/MarketSelector';

export default function PublicFooter() {
  const { getLocalizedLink } = useLanguage();
  const { openPreferencesModal } = useConsent();
  const { market } = useMarket();
  const marketCopy = getMarketCopy(market);
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#0B1F3A] text-white border-t border-[#1E3A5F]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-2 pr-4">
            <Link
              to="/"
              className="inline-flex items-center mb-5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
              aria-label="FeraSetu home"
            >
              <img
                src="/logo-dark.svg"
                alt="FeraSetu"
                width={186}
                height={42}
                loading="lazy"
                className="h-10 w-auto object-contain"
              />
            </Link>
            <p className="font-display text-lg font-semibold text-white max-w-sm leading-snug mb-3">
              Your business is yours. The internet should be too.
            </p>
            <p className="text-sm text-[#CBD5E1] max-w-sm leading-relaxed mb-6">
              Direct online storefronts, orders, and payouts for independent shopkeepers. Zero marketplace commission.
            </p>
            <div className="inline-flex flex-wrap items-center gap-4 text-xs text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#60A5FA]" strokeWidth={1.75} aria-hidden="true" />
                0% platform fee
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-[#FB923C]" strokeWidth={1.75} aria-hidden="true" />
                Direct bank payouts
              </span>
            </div>
          </div>

          {/* Product */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Product</h3>
            <ul className="space-y-3 text-sm text-[#CBD5E1]">
              <li><a href="/#storefronts" className="hover:text-white transition-colors">Storefronts</a></li>
              <li><a href="/#how-it-works" className="hover:text-white transition-colors">How it works</a></li>
              <li><Link to={getLocalizedLink('/pricing')} className="hover:text-white transition-colors">Pricing</Link></li>
              <li><Link to={getLocalizedLink('/docs')} className="hover:text-white transition-colors">Documentation</Link></li>
              <li>
                <Link to={getLocalizedLink('/docs/payments-zero-commission')} className="hover:text-white transition-colors">
                  {market === 'IN' ? 'UPI / Cashfree Payments' : 'Stripe & Card Checkout'}
                </Link>
              </li>
              <li><Link to={getLocalizedLink('/docs/sovereign-commerce-answers')} className="hover:text-white transition-colors">FAQs &amp; Architecture</Link></li>
              <li><Link to={getLocalizedLink('/community')} className="hover:text-white transition-colors">Community</Link></li>
            </ul>
          </div>

          {/* Compare */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Compare</h3>
            <ul className="space-y-3 text-sm text-[#CBD5E1]">
              <li><Link to={getLocalizedLink('/compare')} className="hover:text-white transition-colors">All comparisons</Link></li>
              <li><Link to={getLocalizedLink('/compare/shopify-alternative')} className="hover:text-white transition-colors">Shopify alternative</Link></li>
              <li><Link to={getLocalizedLink('/compare/woocommerce-alternative')} className="hover:text-white transition-colors">WooCommerce alternative</Link></li>
              <li><Link to={getLocalizedLink('/compare/bigcommerce-alternative')} className="hover:text-white transition-colors">BigCommerce alternative</Link></li>
              <li><Link to={getLocalizedLink('/compare/dukaan-alternative')} className="hover:text-white transition-colors">Dukaan alternative</Link></li>
              <li><Link to={getLocalizedLink('/compare/wix-squarespace-alternative')} className="hover:text-white transition-colors">Wix &amp; Squarespace</Link></li>
              <li><Link to={getLocalizedLink('/compare/marketplace-alternative')} className="hover:text-white transition-colors">Marketplace alternative</Link></li>
            </ul>
          </div>

          {/* Resources & Support */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Support &amp; Resources</h3>
            <ul className="space-y-3 text-sm text-[#CBD5E1]">
              <li><Link to={getLocalizedLink('/contact')} className="font-medium text-white hover:text-[#93C5FD] transition-colors">Contact / Support</Link></li>
              <li><a href="mailto:support@ferasetu.com" className="hover:text-white transition-colors break-all">support@ferasetu.com</a></li>
              <li><Link to={getLocalizedLink('/free-online-store')} className="hover:text-white transition-colors">14-day free trial</Link></li>
              {market === 'IN' && (
                <>
                  <li><Link to={getLocalizedLink('/online-dukaan-banaye')} className="hover:text-white transition-colors">Online dukaan banaye</Link></li>
                  <li><Link to={getLocalizedLink('/kirana-store-online')} className="hover:text-white transition-colors">Kirana store online</Link></li>
                  <li><Link to={getLocalizedLink('/shopify-alternative-india')} className="hover:text-white transition-colors">Shopify alternative India</Link></li>
                </>
              )}
              <li><Link to={getLocalizedLink('/privacy')} className="hover:text-white transition-colors">Privacy policy</Link></li>
              <li><Link to={getLocalizedLink('/terms')} className="hover:text-white transition-colors">Terms of service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-[#1E3A5F] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-[#CBD5E1]">
            © {year} FeraSetu Technologies. Merchant stores run on{' '}
            <span className="font-mono text-white">ferasetu.store</span>. Payments powered by{' '}
            <span className="text-white font-medium">{marketCopy.gatewayLabel}</span>.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to={getLocalizedLink('/contact')}
              className="text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
            >
              Contact / Support
            </Link>
            <button
              type="button"
              onClick={openPreferencesModal}
              className="text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
            >
              Privacy choices
            </button>
            <MarketSelector variant="footer" />
          </div>
        </div>
      </div>
    </footer>
  );
}
