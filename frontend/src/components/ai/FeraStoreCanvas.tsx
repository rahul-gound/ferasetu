import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  Palette,
  Rocket,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui/button';
import TemplateRenderer from '../shop/TemplateRenderer';
import { THEMES_LIST, THEME_REGISTRY } from '../../storefront/theme/themeDefinitions';
import type { ShopProduct } from '../../types/template';
import type { StorefrontSection, ThemeId } from '../../storefront/theme/themeTypes';
import { ACCENT_SWATCHES, type StoreCanvasState } from './storePromptPatcher';

type ViewportMode = 'desktop' | 'tablet' | 'mobile';
type CanvasTab = 'preview' | 'sections' | 'code';

interface FeraStoreCanvasProps {
  state: StoreCanvasState;
  products: ShopProduct[];
  storeHost: string;
  liveStoreUrl: string;
  isDirty: boolean;
  isPublished: boolean;
  canUndo: boolean;
  isSaving: boolean;
  isPublishing: boolean;
  isExpanded: boolean;
  onChangeState: (next: StoreCanvasState, reason?: string) => void;
  onUndo: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onToggleExpand: () => void;
  onClose: () => void;
}

const SECTION_LABELS: Record<string, string> = {
  announcement: 'Announcement Bar',
  header: 'Header & Navigation',
  hero: 'Hero Banner',
  'trust-strip': 'Trust Badges',
  'category-grid': 'Category Grid',
  'product-grid': 'Product Catalog',
  'featured-product': 'Featured Item',
  'brand-story': 'Store Story',
  testimonials: 'Customer Reviews',
  faq: 'Common Questions',
  newsletter: 'Email Updates',
  footer: 'Footer',
  navbar: 'Navigation Bar',
  banner: 'Hero Banner',
  productGrid: 'Product Grid',
  contact: 'Contact Info',
};

export default function FeraStoreCanvas({
  state,
  products,
  storeHost,
  liveStoreUrl,
  isDirty,
  isPublished,
  canUndo,
  isSaving,
  isPublishing,
  isExpanded,
  onChangeState,
  onUndo,
  onSaveDraft,
  onPublish,
  onToggleExpand,
  onClose,
}: FeraStoreCanvasProps) {
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [activeTab, setActiveTab] = useState<CanvasTab>('preview');
  const [copiedCode, setCopiedCode] = useState(false);

  const activeTheme = THEME_REGISTRY[state.themeId] || THEME_REGISTRY.market;

  const handleSelectTheme = (themeId: ThemeId) => {
    const def = THEME_REGISTRY[themeId];
    if (!def) return;
    onChangeState(
      {
        ...state,
        themeId,
        overrides: {
          ...state.overrides,
          primaryColor: def.colors.primary,
          accentColor: def.colors.accent,
        },
        sections: def.defaultSections.map((s) => ({ ...s, config: { ...s.config } })),
      },
      `Switched to ${def.name}`
    );
  };

  const handleToggleSection = (id: string) => {
    const nextSections = state.sections.map((s) =>
      s.id === id ? { ...s, enabled: s.enabled === false ? true : false } : s
    );
    onChangeState({ ...state, sections: nextSections });
  };

  const handleMoveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= state.sections.length) return;
    const next = [...state.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeState({ ...state, sections: next });
  };

  const handleUpdateHeroText = (field: 'title' | 'subtitle', value: string) => {
    const nextSections: StorefrontSection[] = state.sections.map((sec) => {
      if (sec.type !== 'hero' && sec.type !== 'banner') return sec;
      const nextConfig: Record<string, unknown> = {
        ...sec.config,
        [field]: value,
      };
      if (field === 'title') nextConfig.headline = value;
      if (field === 'subtitle') nextConfig.subheadline = value;
      return { ...sec, config: nextConfig };
    });
    onChangeState({ ...state, sections: nextSections });
  };

  const heroSection = state.sections.find((s) => s.type === 'hero' || s.type === 'banner');
  const heroTitle = String(heroSection?.config?.title || heroSection?.config?.headline || '');
  const heroSubtitle = String(
    heroSection?.config?.subtitle || heroSection?.config?.subheadline || ''
  );

  const configJson = JSON.stringify(
    {
      name: state.shopName,
      template: state.themeId,
      overrides: state.overrides,
      sections: state.sections,
    },
    null,
    2
  );

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(configJson);
      setCopiedCode(true);
      toast.success('Storefront config copied');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error('Could not copy config');
    }
  };

  const frameWidthClass =
    viewport === 'desktop'
      ? 'w-full'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full'
      : 'w-[390px] max-w-full';

  return (
    <section
      aria-label="Live storefront canvas"
      className="flex flex-1 flex-col min-w-0 h-full min-h-0 bg-[#F7F9FC] border-l border-[#E5EAF2]"
    >
      {/* Canvas Toolbar — Clean Linear/v0 Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 h-14 shrink-0 border-b border-[#E5EAF2] bg-white">
        {/* Left: Flat Wayfinding Tabs (Preview / Sections / Code) */}
        <div
          role="tablist"
          aria-label="Canvas view"
          className="flex items-center gap-0.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] p-0.5"
        >
          {(
            [
              { id: 'preview', label: 'Preview', icon: <Eye size={14} strokeWidth={1.75} /> },
              { id: 'sections', label: 'Sections', icon: <Layers size={14} strokeWidth={1.75} /> },
              { id: 'code', label: 'Config', icon: <Code2 size={14} strokeWidth={1.75} /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-white text-[#091124] border border-[#E5EAF2]'
                  : 'text-[#526077] hover:text-[#091124] border border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Center: Viewport Switcher (only on Preview tab) */}
        {activeTab === 'preview' && (
          <div className="hidden xl:flex items-center gap-1 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] p-0.5">
            {(
              [
                { id: 'desktop', label: 'Desktop view', icon: <Monitor size={14} strokeWidth={1.75} /> },
                { id: 'tablet', label: 'Tablet view', icon: <Tablet size={14} strokeWidth={1.75} /> },
                { id: 'mobile', label: 'Mobile view', icon: <Smartphone size={14} strokeWidth={1.75} /> },
              ] as const
            ).map((vp) => (
              <button
                key={vp.id}
                type="button"
                aria-label={vp.label}
                aria-pressed={viewport === vp.id}
                onClick={() => setViewport(vp.id)}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewport === vp.id
                    ? 'bg-white text-[#0052FF] border border-[#E5EAF2]'
                    : 'text-[#526077] hover:text-[#091124] border border-transparent'
                }`}
              >
                {vp.icon}
              </button>
            ))}
          </div>
        )}

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5">
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              aria-label="Undo last canvas change"
              title="Undo last change"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5EAF2] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#F7F9FC]"
            >
              <RotateCcw size={13} strokeWidth={2} />
              <span className="hidden sm:inline">Undo</span>
            </button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={onSaveDraft}
            className="h-9 px-3 rounded-xl"
          >
            {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} strokeWidth={2} />}
            <span>Save</span>
          </Button>

          <Button
            type="button"
            variant="brand"
            size="sm"
            disabled={isPublishing || isSaving}
            onClick={onPublish}
            className="h-9 px-3 rounded-xl"
          >
            {isPublishing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Rocket size={13} strokeWidth={2} />
            )}
            <span>Publish</span>
          </Button>

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Exit full canvas' : 'Expand canvas'}
            title={isExpanded ? 'Show chat' : 'Expand canvas'}
            className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EAF2] bg-white text-[#526077] hover:text-[#091124] hover:bg-[#F7F9FC]"
          >
            {isExpanded ? <Minimize2 size={14} strokeWidth={1.75} /> : <Maximize2 size={14} strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close canvas"
            title="Close canvas"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EAF2] bg-white text-[#526077] hover:text-[#091124] hover:bg-[#F7F9FC]"
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Browser Address Bar + Quick Theme/Color Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 shrink-0 border-b border-[#E5EAF2] bg-[#F7F9FC]">
        <div className="flex items-center gap-2 min-w-0 rounded-lg border border-[#E5EAF2] bg-white px-2.5 h-8 flex-1 max-w-md">
          <Globe size={13} className="text-[#0052FF] shrink-0" strokeWidth={2} />
          <span className="truncate font-mono text-xs text-[#091124]">{storeHost}</span>
          <span
            className={`ml-auto shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
              isDirty
                ? 'bg-[#FFF4ED] text-[#C2410C]'
                : isPublished
                ? 'bg-[#ECFDF5] text-[#059669]'
                : 'bg-[#EFF5FF] text-[#0052FF]'
            }`}
          >
            {isDirty ? 'Unsaved' : isPublished ? 'Live' : 'Draft'}
          </span>
          {liveStoreUrl && (
            <a
              href={liveStoreUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Open live store"
              className="text-[#526077] hover:text-[#0052FF] shrink-0"
            >
              <ExternalLink size={12} strokeWidth={2} />
            </a>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1 pr-1 border-r border-[#E5EAF2]">
            <Palette size={13} className="text-[#526077] shrink-0" strokeWidth={1.75} />
            {ACCENT_SWATCHES.slice(0, 5).map((sw) => {
              const selected =
                (state.overrides.primaryColor || activeTheme.colors.primary).toLowerCase() ===
                sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  title={`Set primary color: ${sw.label}`}
                  aria-label={`Set primary color ${sw.label}`}
                  onClick={() =>
                    onChangeState({
                      ...state,
                      overrides: { ...state.overrides, primaryColor: sw.hex },
                    })
                  }
                  className={`h-5 w-5 rounded-full transition-transform ${
                    selected ? 'ring-2 ring-offset-1 ring-[#091124] scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}
          </div>

          <select
            aria-label="Select storefront theme"
            value={state.themeId}
            onChange={(e) => handleSelectTheme(e.target.value as ThemeId)}
            className="h-8 rounded-lg border border-[#E5EAF2] bg-white px-2 text-xs font-semibold text-[#091124] focus:border-[#0052FF] focus:outline-none"
          >
            {THEMES_LIST.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Canvas Viewport Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
        {activeTab === 'preview' && (
          <div className="flex justify-center min-h-full">
            <div
              className={`${frameWidthClass} transition-all duration-300 bg-white rounded-2xl border border-[#E5EAF2] shadow-ambient-md overflow-hidden`}
            >
              {products.length === 0 && (
                <div className="flex items-center justify-between gap-2 bg-[#EFF5FF] border-b border-[#BFDBFE] px-4 py-2 text-xs text-[#0B2A6F]">
                  <span>
                    Showing your live store layout. Add products in Catalog to populate real prices and photos.
                  </span>
                </div>
              )}
              <TemplateRenderer
                sections={state.sections}
                products={products}
                shopName={state.shopName}
                shopLogo={state.logoUrl}
                shopPhone={state.shopPhone}
                theme={state.themeId}
                themeId={state.themeId}
                overrides={state.overrides}
                themeOverrides={state.overrides}
                isPreview={true}
                previewMode={true}
                showPreviewBanner={false}
              />
            </div>
          </div>
        )}

        {activeTab === 'sections' && (
          <div className="mx-auto max-w-2xl space-y-6">
            {heroSection && (
              <div className="rounded-2xl border border-[#E5EAF2] bg-white p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-[#091124]">
                  Hero Headline &amp; Intro
                </h3>
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="canvas-hero-title"
                      className="block text-xs font-semibold text-[#334155] mb-1.5"
                    >
                      Headline
                    </label>
                    <input
                      id="canvas-hero-title"
                      type="text"
                      value={heroTitle}
                      onChange={(e) => handleUpdateHeroText('title', e.target.value)}
                      placeholder="Your store headline"
                      className="h-10 w-full rounded-xl border border-[#D5DCE8] bg-white px-3 text-sm text-[#091124] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="canvas-hero-subtitle"
                      className="block text-xs font-semibold text-[#334155] mb-1.5"
                    >
                      Subtitle
                    </label>
                    <textarea
                      id="canvas-hero-subtitle"
                      rows={2}
                      value={heroSubtitle}
                      onChange={(e) => handleUpdateHeroText('subtitle', e.target.value)}
                      placeholder="Short description of what you sell"
                      className="w-full rounded-xl border border-[#D5DCE8] bg-white px-3 py-2 text-sm text-[#091124] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5EAF2] flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#091124]">Page Sections</h3>
                <span className="text-xs text-[#526077] tabular-nums">
                  {state.sections.filter((s) => s.enabled !== false).length} of {state.sections.length} visible
                </span>
              </div>
              <ul className="divide-y divide-[#E5EAF2]">
                {state.sections.map((section, idx) => {
                  const enabled = section.enabled !== false;
                  return (
                    <li
                      key={section.id}
                      className={`flex items-center justify-between gap-3 px-5 py-3 ${
                        enabled ? 'bg-white' : 'bg-[#F7F9FC] opacity-70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#091124] truncate">
                          {SECTION_LABELS[section.type] || section.type}
                        </p>
                        <p className="text-xs font-mono text-[#64748B]">{section.id}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveSection(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move ${section.type} up`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF2] text-[#334155] hover:bg-[#F7F9FC] disabled:opacity-35"
                        >
                          <ArrowUp size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSection(idx, 1)}
                          disabled={idx === state.sections.length - 1}
                          aria-label={`Move ${section.type} down`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF2] text-[#334155] hover:bg-[#F7F9FC] disabled:opacity-35"
                        >
                          <ArrowDown size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSection(section.id)}
                          aria-label={enabled ? `Hide ${section.type}` : `Show ${section.type}`}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                            enabled
                              ? 'border-[#BFDBFE] bg-[#EFF5FF] text-[#0052FF]'
                              : 'border-[#E5EAF2] bg-white text-[#64748B]'
                          }`}
                        >
                          {enabled ? <Eye size={14} strokeWidth={1.75} /> : <EyeOff size={14} strokeWidth={1.75} />}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {activeTab === 'code' && (
          <div className="mx-auto max-w-3xl rounded-2xl border border-[#182848] bg-[#091124] overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#182848]">
              <span className="font-mono text-xs text-[#CBD5E1]">storefront.config.json</span>
              <button
                type="button"
                onClick={handleCopyConfig}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#26385E] bg-[#101C36] px-2.5 text-xs font-semibold text-white hover:bg-[#182848]"
              >
                {copiedCode ? <Check size={13} className="text-[#60A5FA]" /> : <Copy size={13} />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-[#DBEAFE] overflow-x-auto leading-relaxed max-h-[65vh] overflow-y-auto">
              {configJson}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
