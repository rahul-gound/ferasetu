import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageConfig } from '../../i18n';

type LanguageTab = 'all' | 'english' | 'in' | 'eu';

interface SetupLanguagePickerProps {
  value: string;
  onChange: (code: string) => void;
  detectedLabel?: string | null;
  isAutoDetected?: boolean;
  label?: string;
  helperText?: string;
}

const REGION_BADGE = (lang: LanguageConfig): string => {
  if (lang.code === 'en-gb') return 'UK · EU';
  if (lang.code === 'en') return 'US';
  if (lang.code === 'hi-latn') return 'IN';
  const part = lang.locale.split('-')[1];
  return part ? part.toUpperCase() : lang.region.toUpperCase();
};

export default function SetupLanguagePicker({
  value,
  onChange,
  detectedLabel = null,
  isAutoDetected = false,
  label = 'Language',
  helperText = 'Used for your counter workspace and default storefront labels. You can change this anytime.',
}: SetupLanguagePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<LanguageTab>('all');
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedLanguage = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === value) || SUPPORTED_LANGUAGES[0],
    [value]
  );

  const counts = useMemo(() => {
    const english = SUPPORTED_LANGUAGES.filter((l) => l.code === 'en' || l.code === 'en-gb').length;
    const indian = SUPPORTED_LANGUAGES.filter((l) => l.region === 'in').length;
    const eu = SUPPORTED_LANGUAGES.filter((l) => l.region === 'eu').length;
    return { all: SUPPORTED_LANGUAGES.length, english, indian, eu };
  }, []);

  const filteredLanguages = useMemo(() => {
    const base = SUPPORTED_LANGUAGES.filter((lang) => {
      if (activeTab === 'english') return lang.code === 'en' || lang.code === 'en-gb';
      if (activeTab === 'in') return lang.region === 'in';
      if (activeTab === 'eu') return lang.region === 'eu';
      return true;
    });

    const normalized = query.trim().toLowerCase();
    if (!normalized) return base;

    return base.filter((lang) => {
      const badge = REGION_BADGE(lang).toLowerCase();
      return (
        lang.nativeName.toLowerCase().includes(normalized) ||
        lang.englishName.toLowerCase().includes(normalized) ||
        lang.code.toLowerCase().includes(normalized) ||
        lang.locale.toLowerCase().includes(normalized) ||
        badge.includes(normalized) ||
        (normalized === 'uk' && lang.code === 'en-gb') ||
        (normalized === 'british' && lang.code === 'en-gb') ||
        (normalized === 'europe' && lang.region === 'eu') ||
        (normalized === 'india' && lang.region === 'in')
      );
    });
  }, [activeTab, query]);

  const closePicker = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const openPicker = () => {
    setQuery('');
    setActiveIndex(0);
    setIsOpen(true);
  };

  const handleSelect = (code: string) => {
    onChange(code);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => searchRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePicker();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const activeEl = containerRef.current?.querySelector(`[data-lang-idx="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredLanguages.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredLanguages.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredLanguages.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredLanguages.length) % filteredLanguages.length);
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredLanguages[activeIndex];
      if (target) handleSelect(target.code);
    }
  };

  const tabs: { id: LanguageTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'english', label: 'English', count: counts.english },
    { id: 'in', label: 'India', count: counts.indian },
    { id: 'eu', label: 'Europe', count: counts.eu },
  ];

  const pickerPanel = (isMobile: boolean) => (
    <div className="flex flex-col min-h-0 h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-100 shrink-0">
        <div>
          <p className="text-sm font-semibold text-slate-900">Choose your language</p>
          <p className="text-xs text-slate-600 mt-0.5">
            English (US &amp; UK), all 22 Indian languages, and all 24 EU languages.
          </p>
        </div>
        <button
          type="button"
          onClick={closePicker}
          aria-label="Close language picker"
          className="h-9 w-9 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF] cursor-pointer"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      {/* Search */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="relative">
          <Search
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search by language or country (e.g. Hindi, French, UK)"
            aria-label="Search languages"
            data-testid="setup-language-search"
            className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none transition-colors focus:bg-white focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
          />
        </div>
      </div>

      {/* Flat Underline Filter Tabs (nav-rule.md compliant) */}
      <div
        role="tablist"
        aria-label="Filter languages by region"
        className="flex items-center gap-4 px-4 border-b border-slate-100 overflow-x-auto shrink-0"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setActiveIndex(0);
              }}
              data-testid={`lang-tab-${tab.id}`}
              className={`relative py-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active ? 'text-[#0052FF]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span className="ml-1 text-[12px] font-medium tabular-nums text-slate-400">
                {tab.count}
              </span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0052FF] rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Language List */}
      <ul
        role="listbox"
        aria-label="Available languages"
        className={
          isMobile
            ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-0.5'
            : 'max-h-72 overflow-y-auto overscroll-contain p-2 space-y-0.5'
        }
      >
        {filteredLanguages.map((lang, index) => {
          const isSelected = lang.code === value;
          const isActive = index === activeIndex;
          return (
            <li key={lang.code}>
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                data-lang-idx={index}
                data-testid={`setup-lang-option-${lang.code}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => handleSelect(lang.code)}
                className={`w-full min-h-[48px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#EFF6FF] text-[#0052FF]'
                    : isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex items-center gap-3">
                  <span
                    className={`shrink-0 inline-flex items-center justify-center min-w-[44px] px-1.5 py-0.5 rounded-md text-[12px] font-medium tabular-nums ${
                      isSelected
                        ? 'bg-[#DBEAFE] text-[#0052FF]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {REGION_BADGE(lang)}
                  </span>
                  <div className="min-w-0">
                    <span
                      dir={lang.direction}
                      className="block truncate text-sm font-semibold leading-snug"
                    >
                      {lang.nativeName}
                    </span>
                    <span className="block truncate text-xs text-slate-600 leading-snug">
                      {lang.englishName}
                    </span>
                  </div>
                </div>
                {isSelected && (
                  <Check size={16} strokeWidth={2.2} className="shrink-0 text-[#0052FF]" aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}

        {filteredLanguages.length === 0 && (
          <li className="py-10 px-4 text-center">
            <p className="text-sm font-medium text-slate-700">No language matched "{query}"</p>
            <p className="text-xs text-slate-500 mt-1">
              Try searching for English, UK, Hindi, Tamil, French, or German.
            </p>
          </li>
        )}
      </ul>
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-baseline justify-between gap-2 mb-1.5">
        <label
          htmlFor="setup-language-trigger"
          className="text-sm font-medium text-slate-900"
        >
          {label}
        </label>
        {isAutoDetected && detectedLabel && (
          <span className="text-xs text-slate-600">
            Detected for {detectedLabel}
          </span>
        )}
      </div>

      <button
        ref={triggerRef}
        id="setup-language-trigger"
        type="button"
        onClick={() => (isOpen ? closePicker() : openPicker())}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        data-testid="setup-language-trigger"
        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/35 focus-visible:border-[#0052FF] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Globe size={18} strokeWidth={1.75} className="text-[#0052FF] shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex items-baseline gap-2 truncate">
            <span dir={selectedLanguage.direction} className="text-sm font-semibold text-slate-900">
              {selectedLanguage.nativeName}
            </span>
            {selectedLanguage.nativeName !== selectedLanguage.englishName && (
              <span className="text-xs text-slate-600 truncate">
                {selectedLanguage.englishName}
              </span>
            )}
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-500 hidden sm:inline">
            {REGION_BADGE(selectedLanguage)}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            className={`text-slate-500 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {helperText && (
        <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
          {helperText}
        </p>
      )}

      {isOpen && (
        <>
          {/* Desktop Popover */}
          <div className="hidden md:block absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-slate-200 bg-white shadow-[0_18px_40px_-12px_rgba(15,23,42,0.16),0_4px_12px_-4px_rgba(15,23,42,0.06)] overflow-hidden">
            {pickerPanel(false)}
          </div>

          {/* Mobile Bottom Sheet */}
          <div className="md:hidden fixed inset-0 z-[70] bg-slate-950/35 backdrop-blur-[2px]">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Choose your language"
              className="absolute inset-x-0 bottom-0 max-h-[82vh] flex flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl overflow-hidden"
            >
              {pickerPanel(true)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
