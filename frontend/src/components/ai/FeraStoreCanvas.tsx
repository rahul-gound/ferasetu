import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Blocks,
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
  Plus,
  Rocket,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui/button';
import TemplateRenderer from '../shop/TemplateRenderer';
import { THEMES_LIST, THEME_REGISTRY } from '../../storefront/theme/themeDefinitions';
import {
  FERASETU_20_COMPONENTS,
  createSectionFromComponent,
  getFeraComponentSpec,
  type FeraComponentCategory,
} from '../../storefront/library/ferasetuComponents';
import { sectionsToOpenUiLang } from '../../storefront/library/openUiLang';
import type { ShopProduct } from '../../types/template';
import type { StorefrontSection, ThemeId } from '../../storefront/theme/themeTypes';
import { ACCENT_SWATCHES, type StoreCanvasState } from './storePromptPatcher';

type ViewportMode = 'desktop' | 'tablet' | 'mobile';
type CanvasTab = 'preview' | 'components' | 'sections' | 'code';
type CodeFormat = 'openui' | 'json';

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

const SECTION_LABELS: Record<string, string> = Object.fromEntries(
  FERASETU_20_COMPONENTS.map((c) => [c.type, c.label])
);

const COMPONENT_CATEGORIES: Array<{ id: 'all' | FeraComponentCategory; label: string }> = [
  { id: 'all', label: 'All (20)' },
  { id: 'essential', label: 'Essential' },
  { id: 'merchandising', label: 'Products' },
  { id: 'trust', label: 'Trust' },
  { id: 'conversion', label: 'Convert' },
  { id: 'story', label: 'Story' },
];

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
  const [codeFormat, setCodeFormat] = useState<CodeFormat>('openui');
  const [copiedCode, setCopiedCode] = useState(false);
  const [componentFilter, setComponentFilter] = useState<'all' | FeraComponentCategory>('all');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);

  const activeTheme = THEME_REGISTRY[state.themeId] || THEME_REGISTRY.retail;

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

  const handleRemoveSection = (id: string) => {
    const nextSections = state.sections.filter((s) => s.id !== id);
    if (editingSectionId === id) setEditingSectionId(null);
    onChangeState({ ...state, sections: nextSections });
    toast.success('Component removed');
  };

  const handleMoveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= state.sections.length) return;
    const next = [...state.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeState({ ...state, sections: next });
  };

  const handleAddComponent = (type: string) => {
    const created = createSectionFromComponent(type);
    if (!created) return;
    const next = [...state.sections];
    const footerIdx = next.findIndex((s) => s.type === 'footer');
    if (footerIdx >= 0 && type !== 'announcement' && type !== 'header') {
      next.splice(footerIdx, 0, created);
    } else if (type === 'announcement') {
      next.unshift(created);
    } else {
      next.push(created);
    }
    onChangeState({ ...state, sections: next }, `Added ${created.label}`);
    setEditingSectionId(created.id);
    setActiveTab('sections');
    toast.success(`Added ${created.label}`);
  };

  const handleUpdateSectionVariant = (id: string, variant: string) => {
    const nextSections = state.sections.map((s) =>
      s.id === id ? { ...s, variant } : s
    );
    onChangeState({ ...state, sections: nextSections });
  };

  const handleUpdateSectionProp = (id: string, key: string, value: unknown) => {
    const nextSections: StorefrontSection[] = state.sections.map((sec) => {
      if (sec.id !== id) return sec;
      const nextConfig: Record<string, unknown> = { ...sec.config, [key]: value };
      if (sec.type === 'hero' && key === 'headline') nextConfig.title = value;
      if (sec.type === 'hero' && key === 'subheadline') nextConfig.subtitle = value;
      return { ...sec, config: nextConfig };
    });
    onChangeState({ ...state, sections: nextSections });
  };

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

  const openUiSource = sectionsToOpenUiLang({
    themeId: state.themeId,
    overrides: state.overrides,
    sections: state.sections,
  });

  const activeCodeText = codeFormat === 'openui' ? openUiSource : configJson;

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(activeCodeText);
      setCopiedCode(true);
      toast.success(codeFormat === 'openui' ? 'OpenUI Lang copied' : 'Storefront JSON copied');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error('Could not copy');
    }
  };

  const filteredLibrary =
    componentFilter === 'all'
      ? FERASETU_20_COMPONENTS
      : FERASETU_20_COMPONENTS.filter((c) => c.category === componentFilter);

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
      {/* Canvas Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 h-14 shrink-0 border-b border-[#E5EAF2] bg-white">
        {/* Left: Flat Wayfinding Tabs (nav-rule.md compliant) */}
        <div
          role="tablist"
          aria-label="Canvas view"
          className="flex items-center gap-0.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] p-0.5"
        >
          {(
            [
              { id: 'preview', label: 'Preview', icon: <Eye size={14} strokeWidth={1.75} /> },
              { id: 'components', label: 'Components', icon: <Blocks size={14} strokeWidth={1.75} /> },
              { id: 'sections', label: 'Sections', icon: <Layers size={14} strokeWidth={1.75} /> },
              { id: 'code', label: 'OpenUI', icon: <Code2 size={14} strokeWidth={1.75} /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-[#091124] border border-[#E5EAF2]'
                  : 'text-[#526077] hover:text-[#091124] border border-transparent'
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Center: Viewport Switcher */}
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
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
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
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5EAF2] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#F7F9FC] cursor-pointer"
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
            className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EAF2] bg-white text-[#526077] hover:text-[#091124] hover:bg-[#F7F9FC] cursor-pointer"
          >
            {isExpanded ? <Minimize2 size={14} strokeWidth={1.75} /> : <Maximize2 size={14} strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close canvas"
            title="Close canvas"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EAF2] bg-white text-[#526077] hover:text-[#091124] hover:bg-[#F7F9FC] cursor-pointer"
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
                  className={`h-5 w-5 rounded-full transition-transform cursor-pointer ${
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
        {/* PREVIEW TAB */}
        {activeTab === 'preview' && (
          <div className="flex justify-center min-h-full">
            <div
              className={`${frameWidthClass} transition-all duration-300 bg-white rounded-2xl border border-[#E5EAF2] shadow-ambient-md overflow-hidden`}
            >
              {products.length === 0 && (
                <div className="flex items-center justify-between gap-2 bg-[#EFF5FF] border-b border-[#BFDBFE] px-4 py-2 text-xs text-[#0B2A6F]">
                  <span>
                    Showing your live store layout. Upload products in Catalog to display your real photos and prices.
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
                renderModularSections={true}
              />
            </div>
          </div>
        )}

        {/* 20 CUSTOMIZABLE COMPONENTS TAB */}
        {activeTab === 'components' && (
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#091124]">
                  FeraSetu Storefront Components (20)
                </h3>
                <p className="text-xs text-[#526077]">
                  Add any customizable component below. Components marked for products pull your real uploaded images.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {COMPONENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setComponentFilter(cat.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                    componentFilter === cat.id
                      ? 'bg-[#EFF5FF] border-[#0052FF] text-[#0052FF] font-semibold'
                      : 'bg-white border-[#E5EAF2] text-[#475569] hover:text-[#091124]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredLibrary.map((comp) => {
                const count = state.sections.filter((s) => s.type === comp.type).length;
                return (
                  <div
                    key={comp.type}
                    className="rounded-2xl border border-[#E5EAF2] bg-white p-4 flex flex-col justify-between gap-3 hover:border-[#CBD5E1] transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#091124]">{comp.label}</span>
                        {comp.usesProductImage && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857] shrink-0">
                            Real photos
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475569] leading-relaxed">{comp.description}</p>
                      <p className="text-[11px] font-mono text-[#64748B]">
                        {comp.openUiName} • {comp.variants.length} variant{comp.variants.length > 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9]">
                      <span className="text-xs text-[#64748B] tabular-nums">
                        {count > 0 ? `${count} on page` : 'Not added'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddComponent(comp.type)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#0052FF] hover:bg-[#0047E0] active:translate-y-0.5 active:scale-[0.985] text-white px-3 text-xs font-semibold transition-all cursor-pointer"
                      >
                        <Plus size={13} strokeWidth={2.25} />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SECTIONS & LIVE CUSTOMIZER TAB */}
        {activeTab === 'sections' && (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5EAF2] flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#091124]">Page Sections</h3>
                  <p className="text-xs text-[#526077]">
                    Click Customize on any component to change its layout, text, color, or motion.
                  </p>
                </div>
                <span className="text-xs text-[#526077] tabular-nums shrink-0">
                  {state.sections.filter((s) => s.enabled !== false).length} of {state.sections.length} visible
                </span>
              </div>

              <ul className="divide-y divide-[#E5EAF2]">
                {state.sections.map((section, idx) => {
                  const enabled = section.enabled !== false;
                  const spec = getFeraComponentSpec(section.type);
                  const isEditing = editingSectionId === section.id;
                  return (
                    <li
                      key={section.id}
                      className={enabled ? 'bg-white' : 'bg-[#F7F9FC] opacity-75'}
                    >
                      <div className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#091124] truncate">
                            {SECTION_LABELS[section.type] || section.label || section.type}
                          </p>
                          <p className="text-xs font-mono text-[#64748B] truncate">
                            {spec?.openUiName || section.type}
                            {section.variant ? ` • ${section.variant}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {spec && (
                            <button
                              type="button"
                              onClick={() => setEditingSectionId(isEditing ? null : section.id)}
                              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold cursor-pointer ${
                                isEditing
                                  ? 'border-[#0052FF] bg-[#EFF5FF] text-[#0052FF]'
                                  : 'border-[#E5EAF2] bg-white text-[#334155] hover:bg-[#F7F9FC]'
                              }`}
                            >
                              <SlidersHorizontal size={12} strokeWidth={2} />
                              <span className="hidden sm:inline">Customize</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleMoveSection(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Move ${section.type} up`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF2] text-[#334155] hover:bg-[#F7F9FC] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp size={14} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSection(idx, 1)}
                            disabled={idx === state.sections.length - 1}
                            aria-label={`Move ${section.type} down`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF2] text-[#334155] hover:bg-[#F7F9FC] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown size={14} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSection(section.id)}
                            aria-label={enabled ? `Hide ${section.type}` : `Show ${section.type}`}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                              enabled
                                ? 'border-[#BFDBFE] bg-[#EFF5FF] text-[#0052FF]'
                                : 'border-[#E5EAF2] bg-white text-[#64748B]'
                            }`}
                          >
                            {enabled ? <Eye size={14} strokeWidth={1.75} /> : <EyeOff size={14} strokeWidth={1.75} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSection(section.id)}
                            aria-label={`Remove ${section.type}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF2] text-[#64748B] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 size={13} strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>

                      {isEditing && spec && (
                        <div className="px-5 pb-5 pt-2 bg-[#F8FAFC] border-t border-[#E5EAF2] space-y-3">
                          {spec.variants.length > 1 && (
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Layout variant
                              </label>
                              <select
                                value={section.variant || spec.defaultVariant}
                                onChange={(e) => handleUpdateSectionVariant(section.id, e.target.value)}
                                className="h-9 w-full rounded-lg border border-[#D5DCE8] bg-white px-2.5 text-xs font-medium text-[#091124] focus:border-[#0052FF] focus:outline-none"
                              >
                                {spec.variants.map((v) => (
                                  <option key={v.value} value={v.value}>
                                    {v.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {spec.customizableProps.map((prop) => {
                              const currentVal = (section.config || {})[prop.key];
                              if (prop.control === 'boolean') {
                                return (
                                  <label
                                    key={prop.key}
                                    className="flex items-center gap-2 text-xs font-medium text-[#334155] pt-2 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(currentVal ?? spec.defaultConfig[prop.key])}
                                      onChange={(e) =>
                                        handleUpdateSectionProp(section.id, prop.key, e.target.checked)
                                      }
                                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#0052FF]"
                                    />
                                    <span>{prop.label}</span>
                                  </label>
                                );
                              }
                              if (prop.control === 'select' && prop.options) {
                                return (
                                  <div key={prop.key}>
                                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                                      {prop.label}
                                    </label>
                                    <select
                                      value={String(currentVal ?? spec.defaultConfig[prop.key] ?? prop.options[0]?.value ?? '')}
                                      onChange={(e) =>
                                        handleUpdateSectionProp(section.id, prop.key, e.target.value)
                                      }
                                      className="h-9 w-full rounded-lg border border-[#D5DCE8] bg-white px-2.5 text-xs text-[#091124] focus:border-[#0052FF] focus:outline-none"
                                    >
                                      {prop.options.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                );
                              }
                              if (prop.control === 'textarea') {
                                return (
                                  <div key={prop.key} className="sm:col-span-2">
                                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                                      {prop.label}
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={String(currentVal ?? '')}
                                      placeholder={prop.placeholder}
                                      onChange={(e) =>
                                        handleUpdateSectionProp(section.id, prop.key, e.target.value)
                                      }
                                      className="w-full rounded-lg border border-[#D5DCE8] bg-white px-2.5 py-2 text-xs text-[#091124] focus:border-[#0052FF] focus:outline-none resize-none"
                                    />
                                  </div>
                                );
                              }
                              if (prop.control === 'number') {
                                return (
                                  <div key={prop.key}>
                                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                                      {prop.label}
                                    </label>
                                    <input
                                      type="number"
                                      min={prop.min}
                                      max={prop.max}
                                      value={Number(currentVal ?? spec.defaultConfig[prop.key] ?? prop.min ?? 2)}
                                      onChange={(e) =>
                                        handleUpdateSectionProp(section.id, prop.key, Number(e.target.value))
                                      }
                                      className="h-9 w-full rounded-lg border border-[#D5DCE8] bg-white px-2.5 text-xs text-[#091124] tabular-nums focus:border-[#0052FF] focus:outline-none"
                                    />
                                  </div>
                                );
                              }
                              if (prop.control === 'color') {
                                return (
                                  <div key={prop.key}>
                                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                                      {prop.label}
                                    </label>
                                    <input
                                      type="color"
                                      value={String(currentVal || '#0052FF')}
                                      onChange={(e) =>
                                        handleUpdateSectionProp(section.id, prop.key, e.target.value)
                                      }
                                      className="h-9 w-full rounded-lg border border-[#D5DCE8] bg-white p-1 cursor-pointer"
                                    />
                                  </div>
                                );
                              }
                              return (
                                <div key={prop.key}>
                                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                                    {prop.label}
                                  </label>
                                  <input
                                    type="text"
                                    value={String(currentVal ?? '')}
                                    placeholder={prop.placeholder}
                                    onChange={(e) =>
                                      handleUpdateSectionProp(section.id, prop.key, e.target.value)
                                    }
                                    className="h-9 w-full rounded-lg border border-[#D5DCE8] bg-white px-2.5 text-xs text-[#091124] focus:border-[#0052FF] focus:outline-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {/* OPENUI LANG & JSON TAB */}
        {activeTab === 'code' && (
          <div className="mx-auto max-w-3xl rounded-2xl border border-[#182848] bg-[#091124] overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#182848]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCodeFormat('openui')}
                  className={`h-7 px-2.5 rounded-md font-mono text-xs cursor-pointer ${
                    codeFormat === 'openui'
                      ? 'bg-[#0052FF] text-white'
                      : 'text-[#CBD5E1] hover:bg-[#101C36]'
                  }`}
                >
                  storefront.openui
                </button>
                <button
                  type="button"
                  onClick={() => setCodeFormat('json')}
                  className={`h-7 px-2.5 rounded-md font-mono text-xs cursor-pointer ${
                    codeFormat === 'json'
                      ? 'bg-[#0052FF] text-white'
                      : 'text-[#CBD5E1] hover:bg-[#101C36]'
                  }`}
                >
                  storefront.config.json
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopyConfig}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#26385E] bg-[#101C36] px-2.5 text-xs font-semibold text-white hover:bg-[#182848] cursor-pointer"
              >
                {copiedCode ? <Check size={13} className="text-[#60A5FA]" /> : <Copy size={13} />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-[#DBEAFE] overflow-x-auto leading-relaxed max-h-[65vh] overflow-y-auto">
              {activeCodeText}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
