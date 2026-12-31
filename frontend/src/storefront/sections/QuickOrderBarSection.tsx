import { MessageCircle, ShoppingBag } from 'lucide-react';
import { useStorefront } from '../runtime/StorefrontProvider';
import { formatPrice, formatWhatsAppPhone, sanitizeText } from '../utilities/formatting';

interface QuickOrderBarSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

/**
 * Fitts's Law mobile thumb-zone bar: instant cart & WhatsApp order action.
 */
export default function QuickOrderBarSection({
  config = {},
  variant = 'clean',
}: QuickOrderBarSectionProps) {
  const { shopName, shopPhone, cart, openCart } = useStorefront();

  const label = sanitizeText((config.label as string) || `Order direct from ${shopName}`);
  const whatsappText = sanitizeText((config.whatsappText as string) || 'Order on WhatsApp');
  const showCartButton = config.showCartButton !== false;
  const styleVariant = String(config.variant || variant || 'clean');
  const isSticky = config.position === 'sticky';

  const cartCount = (cart || []).reduce((sum, item) => sum + (item.quantity || 1), 0);
  const cartTotal = (cart || []).reduce((sum, item) => {
    const unitPrice = item.variant?.price ?? (item.sale_price != null && item.sale_price > 0 ? item.sale_price : item.price) ?? 0;
    return sum + unitPrice * (item.quantity || 1);
  }, 0);

  const handleWhatsApp = () => {
    const phone = formatWhatsAppPhone(shopPhone);
    const itemsLine =
      cartCount > 0
        ? `\nItems in bag: ${cartCount} (Total ${formatPrice(cartTotal)})`
        : '';
    const msg = `Namaste ${shopName}! I would like to place an order.${itemsLine}`;
    if (phone) {
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const isBrand = styleVariant === 'brand';

  return (
    <section
      className={`${
        isSticky ? 'sticky bottom-0 z-30' : 'relative'
      } px-4 sm:px-6 py-4 border-y ${
        isBrand
          ? 'bg-[var(--theme-color-primary,#0052FF)] border-[var(--theme-color-primary,#0052FF)] text-white'
          : 'bg-white border-[var(--theme-color-border,#E2E8F0)] text-[var(--theme-color-text,#0F172A)]'
      }`}
    >
      <div className="max-w-[var(--theme-max-width)] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate">{label}</p>
          <p
            className={`text-xs ${
              isBrand ? 'text-white/85' : 'text-[var(--theme-color-text-muted,#475569)]'
            }`}
          >
            {cartCount > 0
              ? `${cartCount} item${cartCount > 1 ? 's' : ''} ready • ${formatPrice(cartTotal)}`
              : 'Direct UPI, Cash on Delivery, and zero marketplace fee'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleWhatsApp}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:translate-y-0.5 active:scale-[0.985] cursor-pointer ${
              isBrand
                ? 'bg-white text-[#091124] hover:bg-slate-100 shadow-sm'
                : 'bg-[#059669] text-white hover:bg-[#047857] shadow-[0_2px_4px_rgba(5,150,105,0.2)]'
            }`}
          >
            <MessageCircle size={16} strokeWidth={1.75} />
            <span>{whatsappText}</span>
          </button>

          {showCartButton && (
            <button
              type="button"
              onClick={openCart}
              className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:translate-y-0.5 active:scale-[0.985] cursor-pointer border ${
                isBrand
                  ? 'border-white/40 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[var(--theme-color-border,#E2E8F0)] bg-white text-[var(--theme-color-text,#0F172A)] hover:bg-slate-50'
              }`}
            >
              <ShoppingBag size={16} strokeWidth={1.75} />
              <span>{cartCount > 0 ? `Bag (${cartCount})` : 'Open Bag'}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
