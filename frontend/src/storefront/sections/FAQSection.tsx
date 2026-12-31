import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { sanitizeText } from '../utilities/formatting';

interface FAQItem {
  q: string;
  a: string;
}

interface FAQSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

const DEFAULT_FAQS: FAQItem[] = [
  {
    q: 'How does Cash on Delivery work?',
    a: 'Choose Cash on Delivery at checkout. When your order arrives, inspect the package and pay by cash or UPI QR.',
  },
  {
    q: 'How quickly will my order be dispatched?',
    a: 'Orders are packed and dispatched within 24 to 48 hours directly from our shop with WhatsApp updates.',
  },
  {
    q: 'Can I order or ask questions directly on WhatsApp?',
    a: 'Yes. Every product includes a WhatsApp button, and you can send your full bag straight to our store number.',
  },
  {
    q: 'What is the return and replacement policy?',
    a: 'We offer a straightforward 7-day replacement window for damaged or mismatched items. Message us with your order number.',
  },
];

export default function FAQSection({
  config = {},
  variant = 'accordion',
}: FAQSectionProps) {
  const title = sanitizeText((config.title as string) || 'Frequently Asked Questions');
  const layoutVariant = (config.variant as string) || variant;

  // Read custom merchant/AI FAQ items from config first (supports both items[] and q1/a1 shorthand)
  const rawItems = Array.isArray(config.items)
    ? config.items
    : Array.isArray(config.faqs)
    ? config.faqs
    : [];

  let faqs: FAQItem[] = rawItems
    .filter((item: any) => item && typeof item === 'object' && (item.q || item.question) && (item.a || item.answer))
    .map((item: any) => ({
      q: sanitizeText(String(item.q || item.question)),
      a: sanitizeText(String(item.a || item.answer)),
    }));

  if (faqs.length === 0 && (config.q1 || config.q2)) {
    for (let i = 1; i <= 6; i++) {
      const q = config[`q${i}`];
      const a = config[`a${i}`];
      if (typeof q === 'string' && q.trim() && typeof a === 'string' && a.trim()) {
        faqs.push({ q: sanitizeText(q), a: sanitizeText(a) });
      }
    }
  }

  if (faqs.length === 0) {
    faqs = DEFAULT_FAQS;
  }

  const [openIndex, setOpenIndex] = useState<number | null>(0);

  if (layoutVariant === 'two-column') {
    return (
      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-[var(--theme-color-surface)] border-b border-[var(--theme-color-border)]">
        <div className="max-w-[var(--theme-max-width)] mx-auto">
          <h2
            className="text-2xl sm:text-3xl font-bold text-[var(--theme-color-text)] mb-8"
            style={{ fontFamily: 'var(--theme-font-heading)' }}
          >
            {title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {faqs.map((faq, idx) => (
              <div key={idx} className="pb-5 border-b border-[var(--theme-color-border)]">
                <h3 className="font-semibold text-sm sm:text-base text-[var(--theme-color-text)] mb-2">
                  {faq.q}
                </h3>
                <p className="text-sm text-[var(--theme-color-text-muted)] leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-6 bg-[var(--theme-color-surface)] border-b border-[var(--theme-color-border)]">
      <div className="max-w-2xl mx-auto">
        <h2
          className="text-2xl sm:text-3xl font-bold text-[var(--theme-color-text)] text-center mb-8"
          style={{ fontFamily: 'var(--theme-font-heading)' }}
        >
          {title}
        </h2>

        <div className="divide-y divide-[var(--theme-color-border)] border-y border-[var(--theme-color-border)]">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={idx} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-[var(--theme-color-text)] focus:outline-none cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.75}
                    className={`shrink-0 text-[var(--theme-color-text-muted)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  className={`grid transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isOpen ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="text-sm text-[var(--theme-color-text-muted)] leading-relaxed pb-1">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
