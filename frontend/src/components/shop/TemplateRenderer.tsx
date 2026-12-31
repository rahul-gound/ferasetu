import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import type { ShopProduct, TemplateSection } from '../../types/template';
import { StorefrontProvider, useStorefront } from '../../storefront/runtime/StorefrontProvider';
import { resolveStorefrontTheme } from '../../storefront/theme/themeResolver';
import type { MerchantThemeOverrides } from '../../storefront/theme/themeTypes';
import { normalizeLegacySections } from '../../storefront/compatibility/legacySectionAdapter';
import { getMotionAiClassName } from '../../storefront/utilities/motionAi';
import { GripVertical, Wand2, ChevronUp, ChevronDown, Copy, Trash2, Plus } from 'lucide-react';

// Lazy-loaded sections — shoppers only download the sections their store actually renders
const AnnouncementBarSection = lazy(() => import('../../storefront/sections/AnnouncementBarSection'));
const HeaderSection = lazy(() => import('../../storefront/sections/HeaderSection'));
const HeroSection = lazy(() => import('../../storefront/sections/HeroSection'));
const CategoryGridSection = lazy(() => import('../../storefront/sections/CategoryGridSection'));
const ProductGridSection = lazy(() => import('../../storefront/sections/ProductGridSection'));
const FeaturedProductSection = lazy(() => import('../../storefront/sections/FeaturedProductSection'));
const TrustStripSection = lazy(() => import('../../storefront/sections/TrustStripSection'));
const BrandStorySection = lazy(() => import('../../storefront/sections/BrandStorySection'));
const TestimonialsSection = lazy(() => import('../../storefront/sections/TestimonialsSection'));
const FAQSection = lazy(() => import('../../storefront/sections/FAQSection'));
const NewsletterSection = lazy(() => import('../../storefront/sections/NewsletterSection'));
const FooterSection = lazy(() => import('../../storefront/sections/FooterSection'));
const DividerSection = lazy(() => import('../../storefront/sections/DividerSection'));
const ImageBannerSection = lazy(() => import('../../storefront/sections/ImageBannerSection'));
const AiAssistantSection = lazy(() => import('../../storefront/sections/AiAssistantSection'));
const BentoGridSection = lazy(() => import('../../storefront/sections/BentoGridSection'));
const MarqueeSection = lazy(() => import('../../storefront/sections/MarqueeSection'));
const CollectionTabsSection = lazy(() => import('../../storefront/sections/CollectionTabsSection'));
const QuickOrderBarSection = lazy(() => import('../../storefront/sections/QuickOrderBarSection'));
const StatsStripSection = lazy(() => import('../../storefront/sections/StatsStripSection'));
const ComparisonTableSection = lazy(() => import('../../storefront/sections/ComparisonTableSection'));
const PromoCountdownSection = lazy(() => import('../../storefront/sections/PromoCountdownSection'));

// Lazy-loaded overlays & modals — downloaded strictly on demand when opened
const ProductDetailModal = lazy(() => import('../../storefront/components/ProductDetailModal'));
const CartDrawer = lazy(() => import('../../storefront/components/CartDrawer'));
const CustomerAuthModal = lazy(() => import('../../storefront/components/CustomerAuthModal'));
const CustomerAccountDrawer = lazy(() => import('../../storefront/components/CustomerAccountDrawer'));
const TrackOrderModal = lazy(() => import('./TrackOrderModal'));

// Builder-only inspector — never downloaded in live shopper storefronts
const InCanvasInspectorModal = lazy(() => import('../../builder/modals/InCanvasInspectorModal'));

// Lazy-loaded dedicated templates — only the active theme template is fetched
const RetailStorefrontTemplate = lazy(() => import('../../storefront/templates/retail/RetailStorefrontTemplate'));
const MonoElectronicTemplate = lazy(() => import('../../storefront/templates/electronic/MonoElectronicTemplate'));
const IronGymTemplate = lazy(() => import('../../storefront/templates/gym/IronGymTemplate'));

function LazyStorefrontOverlays({
  showTrackModal,
  onCloseTrackModal,
  shopId,
  shopName,
  currencySymbol,
}: {
  showTrackModal: boolean;
  onCloseTrackModal: () => void;
  shopId: string;
  shopName: string;
  currencySymbol?: string;
}) {
  const {
    selectedProduct,
    isCartOpen,
    isCustomerAuthOpen,
    isCustomerAccountOpen,
  } = useStorefront();

  return (
    <Suspense fallback={null}>
      {selectedProduct && <ProductDetailModal />}
      {isCartOpen && <CartDrawer />}
      {isCustomerAuthOpen && <CustomerAuthModal />}
      {isCustomerAccountOpen && <CustomerAccountDrawer />}
      {showTrackModal && (
        <TrackOrderModal
          isOpen={showTrackModal}
          onClose={onCloseTrackModal}
          shopId={shopId}
          shopName={shopName}
          currencySymbol={currencySymbol}
        />
      )}
    </Suspense>
  );
}

const SectionFallback = () => (
  <div className="w-full min-h-[48px] bg-transparent" aria-hidden="true" />
);

const TemplateFallback = () => (
  <div className="min-h-screen w-full flex flex-col gap-6 p-6 bg-[var(--theme-color-bg,#ffffff)] transition-opacity duration-200" aria-hidden="true">
    <div className="h-14 w-full rounded-xl bg-slate-100/70" />
    <div className="h-72 w-full rounded-2xl bg-slate-100/70" />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div className="h-56 rounded-xl bg-slate-100/70" />
      <div className="h-56 rounded-xl bg-slate-100/70" />
      <div className="h-56 rounded-xl bg-slate-100/70 hidden md:block" />
      <div className="h-56 rounded-xl bg-slate-100/70 hidden md:block" />
    </div>
  </div>
);

export interface TemplateRendererProps {
  sections?: TemplateSection[] | any[];
  products: ShopProduct[];
  shopName?: string;
  shopId?: string;
  shopPhone?: string;
  shopLogo?: string;
  currency?: string;
  currencySymbol?: string;
  theme?: string | Record<string, unknown>;
  themeId?: string;
  overrides?: MerchantThemeOverrides | Record<string, unknown>;
  themeOverrides?: MerchantThemeOverrides | Record<string, unknown>;
  isPreview?: boolean;
  previewMode?: boolean;
  showPreviewBanner?: boolean;
  renderModularSections?: boolean;
  shop?: {
    id?: string;
    name?: string;
    description?: string;
    phone?: string;
    logo_url?: string;
  };
  initialProductId?: string | null;
  initialOrderId?: string | null;
  isService?: boolean;
  businessType?: 'retail' | 'service';
  onSelectSection?: (sectionId: string) => void;
  selectedSectionId?: string | null;
  onRemoveSection?: (sectionId: string) => void;
  onReorderSections?: (newSections: any[]) => void;
  onInsertSectionAt?: (index: number, blockType: string, customConfig?: any) => void;
  onUpdateSectionConfig?: (id: string, newConfig: Record<string, any>) => void;
  onDuplicateSection?: (id: string) => void;
}

export default function TemplateRenderer({
  sections = [],
  products,
  shopName,
  shopId,
  shopPhone = '',
  shopLogo,
  currency,
  currencySymbol,
  theme,
  themeId: propThemeId,
  overrides,
  themeOverrides,
  isPreview = false,
  previewMode = false,
  showPreviewBanner = false,
  renderModularSections = false,
  shop,
  initialProductId,
  initialOrderId,
  isService,
  businessType,
  onSelectSection,
  selectedSectionId,
  onRemoveSection,
  onReorderSections,
  onInsertSectionAt,
  onUpdateSectionConfig,
  onDuplicateSection,
}: TemplateRendererProps) {
  const [showTrackModal, setShowTrackModal] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [draggedSectionIndex, setDraggedSectionIndex] = useState<number | null>(null);
  const [activeDropTargetIndex, setActiveDropTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    const handleOpenTrack = () => setShowTrackModal(true);
    window.addEventListener('fera-open-track-order', handleOpenTrack);
    return () => window.removeEventListener('fera-open-track-order', handleOpenTrack);
  }, []);

  const effectiveThemeInput = theme ?? propThemeId;
  const effectiveShopName = shopName || shop?.name || 'My Store';
  const effectiveShopId = shopId || shop?.id || 'store';
  const effectiveShopPhone = shopPhone || shop?.phone || '';
  const effectiveShopLogo = shopLogo || shop?.logo_url;
  const effectiveIsPreview = Boolean(isPreview || previewMode);

  const effectiveOverrides = useMemo(() => {
    const direct = overrides || themeOverrides;
    if (direct && typeof direct === 'object' && Object.keys(direct).length > 0) {
      return direct;
    }
    if (
      effectiveThemeInput &&
      typeof effectiveThemeInput === 'object' &&
      'overrides' in effectiveThemeInput &&
      typeof (effectiveThemeInput as any).overrides === 'object'
    ) {
      return (effectiveThemeInput as any).overrides;
    }
    return {};
  }, [overrides, themeOverrides, effectiveThemeInput]);

  // 1. Resolve theme ID safely
  const resolvedThemeId = useMemo(() => {
    if (typeof effectiveThemeInput === 'string') return effectiveThemeInput;
    if (
      effectiveThemeInput &&
      typeof effectiveThemeInput === 'object' &&
      'id' in effectiveThemeInput &&
      typeof (effectiveThemeInput as any).id === 'string'
    ) {
      return (effectiveThemeInput as any).id;
    }
    if (
      effectiveThemeInput &&
      typeof effectiveThemeInput === 'object' &&
      'template' in effectiveThemeInput &&
      typeof (effectiveThemeInput as any).template === 'string'
    ) {
      return (effectiveThemeInput as any).template;
    }
    return 'market';
  }, [effectiveThemeInput]);

  // 2. Normalize sections safely (guarantees legacy sections work seamlessly)
  const normalizedSections = useMemo(() => {
    return normalizeLegacySections(sections, effectiveShopName);
  }, [sections, effectiveShopName]);

  // 3. Resolve theme definition and CSS variables
  const resolvedTheme = useMemo(() => {
    return resolveStorefrontTheme(resolvedThemeId, effectiveOverrides, normalizedSections);
  }, [resolvedThemeId, effectiveOverrides, normalizedSections]);

  // Helper for Section Reordering directly inside preview
  const handleMoveUp = (index: number) => {
    if (index <= 0 || !onReorderSections) return;
    const newSections = [...normalizedSections];
    const [moved] = newSections.splice(index, 1);
    newSections.splice(index - 1, 0, moved);
    onReorderSections(newSections);
  };

  const handleMoveDown = (index: number) => {
    if (index >= normalizedSections.length - 1 || !onReorderSections) return;
    const newSections = [...normalizedSections];
    const [moved] = newSections.splice(index, 1);
    newSections.splice(index + 1, 0, moved);
    onReorderSections(newSections);
  };

  // Drag and Drop between sections on Preview Canvas
  const handleDragOverZone = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (activeDropTargetIndex !== index) {
      setActiveDropTargetIndex(index);
    }
  };

  const handleDropOnZone = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveDropTargetIndex(null);

    // Case 1: Reordering an existing section inside the preview
    if (draggedSectionIndex !== null) {
      if (draggedSectionIndex === index || !onReorderSections) {
        setDraggedSectionIndex(null);
        return;
      }
      const newSections = [...normalizedSections];
      const [moved] = newSections.splice(draggedSectionIndex, 1);
      const targetPos = index > draggedSectionIndex ? index - 1 : index;
      newSections.splice(targetPos, 0, moved);
      setDraggedSectionIndex(null);
      onReorderSections(newSections);
      return;
    }

    // Case 2: Dropping a new block or component from the sidebar
    try {
      const payloadStr =
        e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (payloadStr) {
        const payload = JSON.parse(payloadStr);
        if (payload.type && onInsertSectionAt) {
          onInsertSectionAt(index, payload.type, payload.config || payload.defaultProps);
          return;
        }
      }
    } catch {
      // If plain text was dropped representing block type
      const plainType = e.dataTransfer.getData('text/plain');
      if (plainType && onInsertSectionAt) {
        onInsertSectionAt(index, plainType);
      }
    }
  };

  // Currently inspected section for modal
  const editingSection = useMemo(() => {
    if (!editingSectionId) return null;
    return normalizedSections.find((s) => s.id === editingSectionId) || null;
  }, [editingSectionId, normalizedSections]);

  const getAnimationClass = (anim?: string) => getMotionAiClassName(anim);

  const effectiveIsService = Boolean(
    isService ||
    (shop as any)?.is_service === 1 ||
    (shop as any)?.is_service === true ||
    (shop as any)?.isService === true ||
    (shop as any)?.business_type === 'service' ||
    (shop as any)?.businessType === 'service' ||
    (shop as any)?.category === 'coaching'
  );

  // Render the modular 20-component engine on retail when customized or requested
  const useModularForRetail =
    renderModularSections ||
    normalizedSections.some((s) =>
      [
        'collection-tabs',
        'featured-product',
        'bento-grid',
        'image-banner',
        'marquee',
        'stats-strip',
        'comparison-table',
        'promo-countdown',
        'brand-story',
        'testimonials',
        'faq',
        'newsletter',
        'quick-order-bar',
      ].includes(s.type)
    ) ||
    normalizedSections.some(
      (s) => s.type === 'hero' && (Boolean(s.config?.headline) || Boolean(s.config?.useRealProductImage))
    );

  return (
    <StorefrontProvider
      shopId={effectiveShopId}
      shopName={effectiveShopName}
      shopPhone={effectiveShopPhone}
      shopLogo={effectiveShopLogo}
      currency={currency}
      currencySymbol={currencySymbol}
      products={products}
      isService={effectiveIsService}
      businessType={effectiveIsService ? 'service' : (businessType || 'retail')}
      initialProductId={initialProductId}
      initialOrderId={initialOrderId}
    >
      <div
        className="fera-storefront-root min-h-screen text-[var(--theme-color-text)] bg-[var(--theme-color-bg)] transition-colors duration-200"
        style={{
          ...resolvedTheme.cssVariables,
          fontFamily: 'var(--theme-font-body), system-ui, sans-serif',
        }}
      >
        {/* Preview Banner */}
        {isPreview && showPreviewBanner && (
          <div className="sticky top-0 z-[100] bg-gradient-to-r from-orange-500 to-amber-500 text-white px-4 py-2 flex items-center justify-between text-xs font-bold shadow-sm">
            <span className="flex items-center gap-1.5">
              <span>👁️</span> Live Store Preview &mdash; Theme: <span className="uppercase">{resolvedTheme.name}</span>
            </span>
            <span className="opacity-90 font-medium hidden sm:inline">
              Drag &amp; drop components or tap edit to shape live
            </span>
          </div>
        )}

        {/* Dedicated Retail / Gym / Electronic Storefront Layouts */}
        {resolvedTheme.id === 'retail' && !useModularForRetail ? (
          <Suspense fallback={<TemplateFallback />}>
            <RetailStorefrontTemplate
              products={products}
              shopName={effectiveShopName}
              shopPhone={effectiveShopPhone}
              shopLogo={effectiveShopLogo}
              currencySymbol={currencySymbol}
              isPreview={effectiveIsPreview}
            />
          </Suspense>
        ) : resolvedTheme.id === 'gym' ? (
          <Suspense fallback={<TemplateFallback />}>
            <IronGymTemplate />
          </Suspense>
        ) : resolvedTheme.id === 'electronic' ? (
          <Suspense fallback={<TemplateFallback />}>
            <MonoElectronicTemplate />
          </Suspense>
        ) : (
          <div className="relative">
            {/* Top Drop Zone (Position 0) in Preview Mode - only visible during active drag */}
            {effectiveIsPreview && activeDropTargetIndex === 0 && (
              <div
                onDragOver={(e) => handleDragOverZone(e, 0)}
                onDragLeave={() => setActiveDropTargetIndex(null)}
                onDrop={(e) => handleDropOnZone(e, 0)}
                className="transition-all duration-200 py-4 px-4 flex items-center justify-center bg-orange-500/15 border-2 border-dashed border-orange-500 scale-[1.01]"
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-800 text-orange-600 text-[11px] font-bold shadow-2xs">
                  <Plus size={12} />
                  <span>Drop block or component here (Top of Page)</span>
                </div>
              </div>
            )}

            {/* Render Normalized Storefront Sections */}
            {resolvedTheme.sections.map((section, idx) => {
              if (section.enabled === false) return null;

              const key = section.id;
              const config = (section.config || {}) as Record<string, any>;
              const variant = section.variant;
              const isSelected = selectedSectionId === key;
              const animClass = getAnimationClass(config.animation);

              const renderContent = () => {
                switch (section.type) {
                  case 'announcement':
                    return <AnnouncementBarSection key={key} config={config} variant={variant} />;

                  case 'header':
                    return (
                      <HeaderSection
                        key={key}
                        config={config}
                        variant={resolvedTheme.headerVariant || variant}
                      />
                    );

                  case 'hero':
                    return (
                      <HeroSection
                        key={key}
                        config={config}
                        variant={resolvedTheme.heroVariant || variant}
                      />
                    );

                  case 'bento-grid':
                  case 'bento':
                  case 'bento-showcase':
                    return <BentoGridSection key={key} config={config} variant={variant} />;

                  case 'marquee':
                  case 'ticker':
                    return <MarqueeSection key={key} config={config} variant={variant} />;

                  case 'category-grid':
                    return <CategoryGridSection key={key} config={config} variant={variant} />;

                  case 'collection-tabs':
                    return <CollectionTabsSection key={key} config={config} variant={variant} />;

                  case 'stats-strip':
                    return <StatsStripSection key={key} config={config} variant={variant} />;

                  case 'comparison-table':
                    return <ComparisonTableSection key={key} config={config} variant={variant} />;

                  case 'promo-countdown':
                    return <PromoCountdownSection key={key} config={config} variant={variant} />;

                  case 'quick-order-bar':
                    return <QuickOrderBarSection key={key} config={config} variant={variant} />;

                  case 'product-grid':
                    return (
                      <ProductGridSection
                        key={key}
                        config={config}
                        variant={resolvedTheme.cardVariant || variant}
                      />
                    );

                  case 'featured-product':
                    return <FeaturedProductSection key={key} config={config} variant={variant} />;

                  case 'trust-strip':
                    return <TrustStripSection key={key} config={config} variant={variant} />;

                  case 'brand-story':
                    return <BrandStorySection key={key} config={config} variant={variant} />;

                  case 'testimonials':
                    return <TestimonialsSection key={key} config={config} variant={variant} />;

                  case 'faq':
                    return <FAQSection key={key} config={config} variant={variant} />;

                  case 'newsletter':
                    return <NewsletterSection key={key} config={config} variant={variant} />;

                  case 'divider':
                  case 'separator':
                  case 'line':
                    return <DividerSection key={key} config={config} variant={variant} />;

                  case 'image-banner':
                  case 'image-section':
                  case 'banner-image':
                    return <ImageBannerSection key={key} config={config} variant={variant} />;

                  case 'ai-assistant':
                  case 'ai_assistant':
                  case 'ai-chat':
                  case 'ai-concierge':
                    return (
                      <AiAssistantSection
                        key={key}
                        id={key}
                        config={config}
                        variant={variant}
                        onRemove={() => {
                          if (onRemoveSection) {
                            onRemoveSection(key);
                          }
                        }}
                        isPreview={effectiveIsPreview}
                      />
                    );

                  case 'footer':
                    return (
                      <FooterSection
                        key={key}
                        config={config}
                        variant={resolvedTheme.footerVariant || variant}
                      />
                    );

                  default:
                    return null;
                }
              };

              if (effectiveIsPreview && onSelectSection) {
                return (
                  <React.Fragment key={key}>
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectSection(key);
                      }}
                      className={`group relative transition-all duration-200 ${animClass} ${
                        isSelected
                          ? 'ring-2 ring-orange-500 ring-offset-2 z-20 shadow-md'
                          : 'hover:outline-dashed hover:outline-2 hover:outline-orange-400/80'
                      }`}
                    >
                      {/* Floating In-Preview Control Bar */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute top-2 right-2 sm:right-4 z-30 flex items-center gap-1.5 p-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 shadow-xl backdrop-blur-md transition-all ${
                          isSelected ? 'opacity-100 scale-100' : 'opacity-0 group-hover:opacity-100 scale-95 group-hover:scale-100'
                        }`}
                      >
                        {/* Cursor Drag Handle */}
                        <div
                          draggable
                          onDragStart={(e) => {
                            setDraggedSectionIndex(idx);
                            e.dataTransfer.setData('application/json', JSON.stringify({ index: idx, id: key }));
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-grab active:cursor-grabbing hover:bg-orange-50 hover:text-orange-600 transition-colors"
                          title="Drag to reorder position"
                        >
                          <GripVertical size={14} />
                          <span className="text-[10px] font-bold">#{idx + 1}</span>
                        </div>

                        {/* Block Label & Active Animation badge */}
                        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-bold text-slate-800 dark:text-slate-200 capitalize">
                          {section.label || section.type.replace(/-/g, ' ')}
                          {config.animation && config.animation !== 'none' && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 font-extrabold">
                              ✨ {config.animation}
                            </span>
                          )}
                        </span>

                        {/* Quick Edit Visual Inspector Button */}
                        <button
                          type="button"
                          onClick={() => setEditingSectionId(key)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                          title="Edit text, shape image, animation & icons"
                        >
                          <Wand2 size={13} />
                          <span>Quick Edit</span>
                        </button>

                        {/* Move Up */}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveUp(idx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                          title="Move up"
                        >
                          <ChevronUp size={14} />
                        </button>

                        {/* Move Down */}
                        <button
                          type="button"
                          disabled={idx === normalizedSections.length - 1}
                          onClick={() => handleMoveDown(idx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                          title="Move down"
                        >
                          <ChevronDown size={14} />
                        </button>

                        {/* Duplicate */}
                        {onDuplicateSection && (
                          <button
                            type="button"
                            onClick={() => onDuplicateSection(key)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Duplicate block"
                          >
                            <Copy size={13} />
                          </button>
                        )}

                        {/* Remove */}
                        {onRemoveSection && (
                          <button
                            type="button"
                            onClick={() => onRemoveSection(key)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            title="Remove section"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>

                      {/* Actual Section Visual Content */}
                      <div className="relative">
                        <Suspense fallback={<SectionFallback />}>
                          {renderContent()}
                        </Suspense>
                      </div>
                    </div>

                    {/* Inter-Section Drop Zone (Position idx + 1) - only visible during active drag */}
                    {activeDropTargetIndex === idx + 1 && (
                      <div
                        onDragOver={(e) => handleDragOverZone(e, idx + 1)}
                        onDragLeave={() => setActiveDropTargetIndex(null)}
                        onDrop={(e) => handleDropOnZone(e, idx + 1)}
                        className="transition-all duration-200 py-4 px-4 flex items-center justify-center bg-orange-500/15 border-2 border-dashed border-orange-500 scale-[1.01]"
                      >
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-800 text-orange-600 text-[11px] font-bold shadow-2xs">
                          <Plus size={12} />
                          <span>Drop here (Position #{idx + 2})</span>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              }

              return (
                <Suspense key={key} fallback={<SectionFallback />}>
                  {renderContent()}
                </Suspense>
              );
            })}
          </div>
        )}

        {/* Global Storefront Overlays (mounted & fetched only when opened) */}
        <LazyStorefrontOverlays
          showTrackModal={showTrackModal}
          onCloseTrackModal={() => setShowTrackModal(false)}
          shopId={effectiveShopId}
          shopName={effectiveShopName}
          currencySymbol={currencySymbol}
        />

        {/* In-Canvas Visual Inspector Modal (builder preview only) */}
        {effectiveIsPreview && editingSection && onUpdateSectionConfig && (
          <Suspense fallback={null}>
            <InCanvasInspectorModal
              isOpen={Boolean(editingSectionId)}
              onClose={() => setEditingSectionId(null)}
              section={editingSection}
              onUpdateConfig={onUpdateSectionConfig}
            />
          </Suspense>
        )}
      </div>
    </StorefrontProvider>
  );
}
