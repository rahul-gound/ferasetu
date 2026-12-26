import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Palette,
  Store,
  Sparkles,
  ShoppingBag,
  Truck,
  ShieldCheck,
  MessageCircle,
  HelpCircle,
} from 'lucide-react';
import { Button } from '../ui/button';

interface WebsiteDesignQuestionsCardProps {
  onApplyDesign: (prompt: string) => void;
  disabled?: boolean;
}

const SHOP_STYLES = [
  { id: 'retail', label: 'Clean Retail' },
  { id: 'market', label: 'Grocery Market' },
  { id: 'atelier', label: 'Luxury Boutique' },
  { id: 'artisan', label: 'Handmade Craft' },
  { id: 'dine', label: 'Bakery & Cafe' },
  { id: 'electronic', label: 'Electronics' },
  { id: 'studio', label: 'Services / Coaching' },
];

const COLOR_OPTIONS = [
  { id: 'blue', label: 'Blue', hex: '#0052FF' },
  { id: 'orange', label: 'Saffron', hex: '#EA580C' },
  { id: 'green', label: 'Green', hex: '#059669' },
  { id: 'navy', label: 'Navy', hex: '#091124' },
  { id: 'crimson', label: 'Crimson', hex: '#E11D48' },
];

const SECTION_OPTIONS = [
  { id: 'trust', label: 'Trust Badges', icon: ShieldCheck },
  { id: 'story', label: 'Store Story', icon: Store },
  { id: 'faq', label: 'FAQ', icon: HelpCircle },
  { id: 'reviews', label: 'Reviews', icon: Sparkles },
  { id: 'announcement', label: 'Promo Top Bar', icon: ShoppingBag },
];

const CORNER_OPTIONS = [
  { id: 'rounded', label: 'Rounded corners' },
  { id: 'sharp', label: 'Sharp corners' },
];

export default function WebsiteDesignQuestionsCard({
  onApplyDesign,
  disabled = false,
}: WebsiteDesignQuestionsCardProps) {
  const [style, setStyle] = useState<string>('retail');
  const [color, setColor] = useState<string>('blue');
  const [corners, setCorners] = useState<string>('rounded');
  const [selectedSections, setSelectedSections] = useState<string[]>(['trust', 'faq']);
  const [headline, setHeadline] = useState<string>('');
  const [submitted, setSubmitted] = useState(false);

  const toggleSection = (id: string) => {
    setSelectedSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBuild = () => {
    const styleLabel = SHOP_STYLES.find((s) => s.id === style)?.label || 'Clean Retail';
    const colorLabel = COLOR_OPTIONS.find((c) => c.id === color)?.label || 'Blue';
    const includedNames = selectedSections
      .map((id) => SECTION_OPTIONS.find((s) => s.id === id)?.label)
      .filter(Boolean);

    const parts = [
      `Design my ${styleLabel} website in ${color} (${colorLabel}) with ${corners === 'sharp' ? 'sharp corners' : 'rounded corners'}.`,
    ];
    if (includedNames.length > 0) {
      parts.push(`Show ${includedNames.join(', ')}.`);
    }
    if (headline.trim().length >= 3) {
      parts.push(`Change headline to "${headline.trim()}"`);
    }

    setSubmitted(true);
    onApplyDesign(parts.join(' '));
  };

  return (
    <div className="rounded-2xl border border-[#DCE2EC] bg-white p-4 sm:p-5 space-y-4 max-w-xl">
      <div className="flex items-start gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFF5FF] text-[#0052FF]">
          <Palette size={16} strokeWidth={1.75} />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#091124]">
            Quick website builder questions
          </p>
          <p className="text-xs text-[#526077]">
            Pick what you like and I will update your live store preview right away.
          </p>
        </div>
      </div>

      {/* 1. Style */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[#334155]">1. What look fits your shop?</p>
        <div className="flex flex-wrap gap-1.5">
          {SHOP_STYLES.map((opt) => {
            const active = style === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStyle(opt.id)}
                className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0052FF] bg-[#EFF5FF] text-[#0052FF]'
                    : 'border-[#E5EAF2] bg-white text-[#334155] hover:bg-[#F7F9FC]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Brand Color */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[#334155]">2. Pick a main color</p>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((opt) => {
            const active = color === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setColor(opt.id)}
                className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0052FF] bg-[#EFF5FF] text-[#091124]'
                    : 'border-[#E5EAF2] bg-white text-[#334155] hover:bg-[#F7F9FC]'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: opt.hex }}
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Sections & Components */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[#334155]">3. Sections &amp; icons to include</p>
        <div className="flex flex-wrap gap-1.5">
          {SECTION_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = selectedSections.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleSection(opt.id)}
                className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0052FF] bg-[#EFF5FF] text-[#0052FF]'
                    : 'border-[#E5EAF2] bg-white text-[#334155] hover:bg-[#F7F9FC]'
                }`}
              >
                {active ? <Check size={12} strokeWidth={2.5} /> : <Icon size={12} strokeWidth={1.75} />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Corners & Headline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#334155]">4. Card shape</p>
          <div className="flex gap-1.5">
            {CORNER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCorners(opt.id)}
                className={`flex-1 min-h-[36px] rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  corners === opt.id
                    ? 'border-[#0052FF] bg-[#EFF5FF] text-[#0052FF]'
                    : 'border-[#E5EAF2] bg-white text-[#334155] hover:bg-[#F7F9FC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ai-design-headline" className="block text-xs font-semibold text-[#334155]">
            5. Top headline (optional)
          </label>
          <input
            id="ai-design-headline"
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Fresh Daily Essentials"
            className="h-9 w-full rounded-lg border border-[#DCE2EC] bg-white px-3 text-xs text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
          <Truck size={12} strokeWidth={1.75} />
          <MessageCircle size={12} strokeWidth={1.75} />
          <span>Works for offline &amp; online orders</span>
        </span>
        <Button
          type="button"
          size="sm"
          variant="default"
          disabled={disabled}
          onClick={handleBuild}
        >
          <span>{submitted ? 'Update design' : 'Build my preview'}</span>
          <ArrowRight size={14} strokeWidth={2} />
        </Button>
      </div>
    </div>
  );
}
