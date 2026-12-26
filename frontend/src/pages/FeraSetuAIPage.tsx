// =============================================================================
// FeraSetu AI — Flagship Storefront Studio & Operations Copilot
// Synthesized from awesome-design-md AI systems:
//   - Anthropic / Claude: quiet editorial prose, collapsible reasoning,
//     inline interactive Artifact cards, warm calm spacing
//   - Gemini / OpenAI: centered floating composer in the empty state
//   - Perplexity: left conversation history drawer, crisp tonal pills
//   - v0: split-pane live interactive storefront Canvas (TemplateRenderer)
// Palette locked to FeraSetu DESIGN.md: White, #F7F9FC, #091124, #0052FF, #EA580C
// =============================================================================

import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  ArrowUp,
  BrainCircuit,
  Check,
  CheckCircle,
  ChevronDown,
  Coins,
  Copy,
  FileText,
  Globe,
  History,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Package,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  SquarePen,
  Store,
  Trash2,
  Volume2,
  X,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { Button } from '../components/ui/button';
import FeraStoreCanvas from '../components/ai/FeraStoreCanvas';
import WebsiteDesignQuestionsCard from '../components/ai/WebsiteDesignQuestionsCard';
import { formatCredits, useWordByWordReveal } from '../components/ai/useWordByWordReveal';
import {
  applyPromptPatchToStore,
  type StoreCanvasState,
} from '../components/ai/storePromptPatcher';
import { THEME_REGISTRY } from '../storefront/theme/themeDefinitions';
import { normalizeLegacySections } from '../storefront/compatibility/legacySectionAdapter';
import type { ThemeId } from '../storefront/theme/themeTypes';
import type { ShopProduct } from '../types/template';

// ---------------------------------------------------------------------------
// Types & Persistence
// ---------------------------------------------------------------------------

type ComposerMode = 'storefront' | 'operations' | 'copy';

interface CanvasPatchSummary {
  changes: string[];
  themeName: string;
}

interface ProposedAction {
  id: string;
  toolName: string;
  riskLevel: 'read_only' | 'reversible_write' | 'sensitive';
  preview: string;
  requiresApproval: boolean;
}

interface CreditBreakdown {
  complexity?: 'simple' | 'standard' | 'complex';
  totalTokens?: number;
  creditsDeducted?: number;
  remainingCredits?: number;
}

interface TicketCreatedInfo {
  id: string;
  subject: string;
  status: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
  mode?: ComposerMode;
  canvasPatch?: CanvasPatchSummary;
  proposedActions?: ProposedAction[];
  creditBreakdown?: CreditBreakdown;
  ticketCreated?: TicketCreatedInfo;
  feedbackLogged?: boolean;
  showDesignForm?: boolean;
  animateReveal?: boolean;
  image?: string;
}

interface StoredThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: Message[];
}

interface WebsiteRecord {
  name?: string;
  template?: string;
  published?: boolean | number;
  config?: {
    phone?: string;
    logo?: string;
    overrides?: StoreCanvasState['overrides'];
  };
  theme?: {
    id?: string;
    overrides?: StoreCanvasState['overrides'];
  };
  sections?: unknown[];
}

const THREADS_STORAGE_KEY = 'ferasetu_ai_threads_v1';

const MODES: Array<{ id: ComposerMode; label: string; placeholder: string; icon: ReactNode }> = [
  {
    id: 'storefront',
    label: 'Storefront',
    placeholder: 'Describe a store layout, switch colors, or change your hero headline',
    icon: <LayoutTemplate size={14} strokeWidth={1.75} />,
  },
  {
    id: 'operations',
    label: 'Operations',
    placeholder: 'Check low stock, pending orders, or today’s revenue',
    icon: <Package size={14} strokeWidth={1.75} />,
  },
  {
    id: 'copy',
    label: 'Write copy',
    placeholder: 'Write a product description, Hindi translation, or WhatsApp message',
    icon: <FileText size={14} strokeWidth={1.75} />,
  },
];

const QUICK_PROMPTS: Array<{ label: string; prompt: string; mode: ComposerMode; icon: ReactNode }> = [
  {
    label: 'Build my online store',
    prompt: 'Build my online store website with a clean retail layout',
    mode: 'storefront',
    icon: <Store size={14} strokeWidth={1.75} />,
  },
  {
    label: 'Boutique layout in navy',
    prompt: 'Switch my storefront to a minimal boutique theme with deep navy accents',
    mode: 'storefront',
    icon: <LayoutTemplate size={14} strokeWidth={1.75} />,
  },
  {
    label: 'Check low stock',
    prompt: 'Which of my products are running low on stock and need restocking?',
    mode: 'operations',
    icon: <AlertTriangle size={14} strokeWidth={1.75} />,
  },
  {
    label: 'Draft WhatsApp promo',
    prompt: 'Write a short WhatsApp message to share my store link with repeat customers',
    mode: 'copy',
    icon: <MessageSquare size={14} strokeWidth={1.75} />,
  },
];

function loadStoredThreads(): StoredThread[] {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function saveStoredThreads(threads: StoredThread[]) {
  try {
    // Strip large data-URI image previews before saving to localStorage
    const compact = threads.slice(0, 20).map((t) => ({
      ...t,
      messages: t.messages.slice(-40).map((m) => ({
        ...m,
        image: m.image && m.image.startsWith('data:') ? undefined : m.image,
      })),
    }));
    localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(compact));
  } catch {}
}

// ---------------------------------------------------------------------------
// Editorial Markdown Renderer (Anthropic / Claude reading typography)
// ---------------------------------------------------------------------------

function renderInline(line: string): ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[#091124]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[13px] text-[#091124]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function EditorialProse({ text }: { text: string }) {
  const clean = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const blocks = clean.split(/\n{2,}/);

  return (
    <div className="space-y-3 text-[15px] leading-[1.68] text-[#1E293B]">
      {blocks.map((block, idx) => {
        const lines = block.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length === 0) return null;

        // Heading block
        if (lines.length === 1 && /^#{1,3}\s+/.test(lines[0])) {
          const title = lines[0].replace(/^#{1,3}\s+/, '');
          return (
            <h3 key={idx} className="font-display text-base font-semibold text-[#091124] pt-1">
              {renderInline(title)}
            </h3>
          );
        }

        // Code block
        if (lines[0].startsWith('```')) {
          const codeBody = block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '');
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl border border-[#182848] bg-[#091124] p-4 font-mono text-[13px] leading-relaxed text-[#DBEAFE]"
            >
              {codeBody}
            </pre>
          );
        }

        // Bullet list block
        const allBullets = lines.every((l) => /^[-*•]\s+/.test(l.trim()));
        if (allBullets) {
          return (
            <ul key={idx} className="space-y-1.5 pl-5 list-disc marker:text-[#64748B]">
              {lines.map((item, j) => (
                <li key={j} className="leading-[1.65]">
                  {renderInline(item.trim().replace(/^[-*•]\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        // Numbered list block
        const allNumbered = lines.every((l) => /^\d+\.\s+/.test(l.trim()));
        if (allNumbered) {
          return (
            <ol key={idx} className="space-y-1.5 pl-5 list-decimal marker:text-[#64748B]">
              {lines.map((item, j) => (
                <li key={j} className="leading-[1.65]">
                  {renderInline(item.trim().replace(/^\d+\.\s+/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} className="max-w-[66ch]">
            {lines.map((line, j) => (
              <span key={j}>
                {renderInline(line)}
                {j < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Message Turn (Claude × OpenAI × Perplexity editorial layout)
// ---------------------------------------------------------------------------

function MessageTurn({
  message,
  onOpenCanvas,
  onUndo,
  onSpeak,
  onApplyDesignPrompt,
  onOpenSupport,
  canUndo,
  isBusy,
}: {
  message: Message;
  onOpenCanvas: () => void;
  onUndo: () => void;
  onSpeak: (text: string) => void;
  onApplyDesignPrompt: (prompt: string) => void;
  onOpenSupport: () => void;
  canUndo: boolean;
  isBusy: boolean;
}) {
  const isUser = message.role === 'user';
  const [showThoughts, setShowThoughts] = useState(false);
  const [copied, setCopied] = useState(false);

  const contentStr = typeof message.content === 'string' ? message.content : '';
  const { displayedText, isRevealing, skip } = useWordByWordReveal(
    contentStr,
    Boolean(!isUser && message.animateReveal)
  );
  const thoughtMatch = contentStr.match(/<think>([\s\S]*?)<\/think>/);
  const thoughts = thoughtMatch ? thoughtMatch[1].trim() : null;
  const plainText = contentStr
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      toast.success('Copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy');
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] space-y-2 rounded-2xl bg-[#EFF3F8] px-4 py-3 text-[15px] leading-relaxed text-[#091124]">
          {message.image && (
            <img
              src={message.image}
              alt="Uploaded attachment"
              className="max-h-52 w-auto rounded-xl object-cover border border-[#DCE2EC]"
            />
          )}
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </div>
    );
  }

  return (
    <article className="space-y-3 group">
      {/* Quiet Reasoning Disclosure */}
      {thoughts && (
        <div>
          <button
            type="button"
            onClick={() => setShowThoughts((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#526077] hover:bg-[#EFF3F8] hover:text-[#091124] transition-colors"
          >
            <BrainCircuit size={13} strokeWidth={1.75} />
            <span>{showThoughts ? 'Hide thought process' : 'Thought process'}</span>
            <ChevronDown
              size={13}
              className={`transition-transform duration-200 ${showThoughts ? 'rotate-180' : ''}`}
            />
          </button>
          {showThoughts && (
            <div className="mt-2 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] p-3.5 text-xs font-mono leading-relaxed text-[#334155]">
              {thoughts}
            </div>
          )}
        </div>
      )}

      {/* Borderless Editorial Assistant Reply (word-by-word reveal for new messages) */}
      <div
        onClick={isRevealing ? skip : undefined}
        className={isRevealing ? 'cursor-pointer' : undefined}
        title={isRevealing ? 'Click to show full reply' : undefined}
      >
        <EditorialProse text={displayedText} />
        {isRevealing && (
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[#0052FF] align-middle"
          />
        )}
      </div>

      {/* Claude-Style Inline Interactive Canvas Artifact Card */}
      {message.canvasPatch && (
        <div className="rounded-2xl border border-[#DCE2EC] bg-white overflow-hidden max-w-lg transition-colors hover:border-[#BFDBFE]">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E5EAF2] bg-[#F7F9FC]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#0052FF]">
                <LayoutTemplate size={15} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#091124]">
                  {message.canvasPatch.themeName}
                </p>
                <p className="text-xs text-[#526077]">Live storefront Canvas updated</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCanvas}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#0052FF] px-3 text-xs font-semibold text-white hover:bg-[#0042D6] transition-colors"
            >
              <span>Open</span>
              <ArrowRight size={12} strokeWidth={2} />
            </button>
          </div>
          <ul className="px-4 py-3 space-y-1.5 text-xs text-[#334155]">
            {message.canvasPatch.changes.map((c) => (
              <li key={c} className="flex items-start gap-2">
                <Check size={13} className="mt-0.5 shrink-0 text-[#059669]" strokeWidth={2.5} />
                <span>{c}</span>
              </li>
            ))}
          </ul>
          {canUndo && (
            <div className="flex items-center justify-end border-t border-[#F1F5F9] px-4 py-2">
              <button
                type="button"
                onClick={onUndo}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#526077] hover:text-[#091124]"
              >
                <RotateCcw size={12} strokeWidth={1.75} />
                <span>Undo change</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Real Support Ticket Opened Confirmation */}
      {message.ticketCreated && (
        <div className="max-w-md rounded-2xl border border-[#BFDBFE] bg-[#EFF5FF] px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0052FF]">
              Support ticket opened #{message.ticketCreated.id.slice(0, 8)}
            </p>
            <p className="text-xs text-[#334155] truncate mt-0.5">
              {message.ticketCreated.subject}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSupport}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#0052FF] px-3 text-xs font-semibold text-white hover:bg-[#0042D6] transition-colors cursor-pointer"
          >
            <span>View</span>
            <ArrowRight size={12} strokeWidth={2} />
          </button>
        </div>
      )}

      {/* Simple Website Design Questions Form */}
      {message.showDesignForm && (
        <WebsiteDesignQuestionsCard
          disabled={isBusy}
          onApplyDesign={onApplyDesignPrompt}
        />
      )}

      {/* Subtle feedback logged confirmation */}
      {message.feedbackLogged && (
        <p className="text-[11px] font-medium text-[#526077]">
          Thanks for sharing — your feedback has been passed to the FeraSetu team.
        </p>
      )}

      {/* Quiet Utility Row (Claude / OpenAI restraint) */}
      <div className="flex items-center gap-1 pt-0.5 text-[#64748B]">
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy response"
          className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium hover:bg-[#EFF3F8] hover:text-[#091124] transition-colors"
        >
          {copied ? <Check size={13} className="text-[#059669]" /> : <Copy size={13} strokeWidth={1.75} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
        <button
          type="button"
          onClick={() => onSpeak(plainText)}
          aria-label="Read aloud"
          className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium hover:bg-[#EFF3F8] hover:text-[#091124] transition-colors"
        >
          <Volume2 size={13} strokeWidth={1.75} />
          <span>Listen</span>
        </button>
        {message.creditBreakdown && typeof message.creditBreakdown.creditsDeducted === 'number' && !isRevealing && (
          <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] tabular-nums">
            <span>{formatCredits(message.creditBreakdown.creditsDeducted)} cr used</span>
            <span>·</span>
            <span>{formatCredits(message.creditBreakdown.remainingCredits)} left</span>
            {message.creditBreakdown.complexity && (
              <>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline capitalize">{message.creditBreakdown.complexity}</span>
              </>
            )}
            {typeof message.creditBreakdown.totalTokens === 'number' && message.creditBreakdown.totalTokens > 0 && (
              <>
                <span className="hidden md:inline">·</span>
                <span className="hidden md:inline">{message.creditBreakdown.totalTokens} tok</span>
              </>
            )}
          </span>
        )}
      </div>
    </article>
  );
}

function ApprovalBanner({
  action,
  onConfirm,
  onReject,
}: {
  action: ProposedAction;
  onConfirm: () => void;
  onReject: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[#FED7AA] bg-[#FFF4ED] p-4 max-w-xl space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#9A3412]">
        <AlertTriangle size={14} strokeWidth={2} />
        <span>Confirmation needed</span>
      </div>
      <p className="text-sm leading-relaxed text-[#091124]">{action.preview}</p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="default" size="sm" onClick={onConfirm} className="rounded-xl">
          <CheckCircle size={13} />
          <span>Confirm</span>
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onReject} className="rounded-xl">
          <XCircle size={13} />
          <span>Cancel</span>
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main FeraSetu AI Studio Page
// ---------------------------------------------------------------------------

export default function FeraSetuAIPage() {
  const { user, updateUser } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Thread history state
  const [threads, setThreads] = useState<StoredThread[]>(() => loadStoredThreads());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string>(() => crypto.randomUUID());

  // Active conversation state (empty array triggers centered Gemini/Claude/v0 opening!)
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ComposerMode>('storefront');
  const [isListening, setIsListening] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState<ProposedAction[]>([]);
  const [selectedImage, setSelectedImage] = useState<{
    file: File;
    previewUrl: string;
    name: string;
  } | null>(null);

  // Live Canvas state
  const initialCanvasOpen = searchParams.get('canvas') === '1';
  const [isCanvasOpen, setIsCanvasOpen] = useState(initialCanvasOpen);
  const [isCanvasExpanded, setIsCanvasExpanded] = useState(false);
  const [mobilePane, setMobilePane] = useState<'chat' | 'canvas'>(
    initialCanvasOpen ? 'canvas' : 'chat'
  );
  const [canvasHistory, setCanvasHistory] = useState<StoreCanvasState[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [hasHydratedSite, setHasHydratedSite] = useState(false);

  const [canvasState, setCanvasState] = useState<StoreCanvasState>(() => ({
    shopName: user?.business_name || 'My Store',
    shopPhone: user?.phone || '',
    logoUrl: '',
    themeId: 'retail',
    overrides: {
      primaryColor: THEME_REGISTRY.retail.colors.primary,
      accentColor: THEME_REGISTRY.retail.colors.accent,
    },
    sections: THEME_REGISTRY.retail.defaultSections.map((s) => ({
      ...s,
      config: { ...s.config },
    })),
  }));

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const hasInitializedQuery = useRef(false);

  const storeSlug = user?.subdomain || user?.organization?.store_slug || 'yourshop';
  const storeHost = user?.custom_domain || `${storeSlug}.ferasetu.store`;
  const liveStoreUrl = storeHost ? `https://${storeHost}` : '';

  const isEmptyState = messages.length === 0;
  const activeModeMeta = MODES.find((m) => m.id === mode) || MODES[0];

  // Hydrate real website record
  const { data: websiteData } = useQuery<WebsiteRecord | null>({
    queryKey: ['website'],
    queryFn: async () => {
      try {
        const res = await api.get('/website');
        return res.data as WebsiteRecord;
      } catch {
        return null;
      }
    },
  });

  // Hydrate real merchant catalog
  const { data: products = [] } = useQuery<ShopProduct[]>({
    queryKey: ['products'],
    queryFn: async () => {
      try {
        const res = await api.get('/products');
        return (res.data?.products || res.data || []) as ShopProduct[];
      } catch {
        return [];
      }
    },
  });

  useEffect(() => {
    if (!websiteData || hasHydratedSite) return;
    const savedThemeId = (websiteData.template ||
      websiteData.theme?.id ||
      'retail') as ThemeId;
    const validThemeId: ThemeId = THEME_REGISTRY[savedThemeId] ? savedThemeId : 'retail';
    const def = THEME_REGISTRY[validThemeId];
    const savedName = websiteData.name || user?.business_name || 'My Store';
    const normalizedSections =
      Array.isArray(websiteData.sections) && websiteData.sections.length > 0
        ? normalizeLegacySections(websiteData.sections as any[], savedName)
        : def.defaultSections.map((s) => ({ ...s, config: { ...s.config } }));

    setCanvasState({
      shopName: savedName,
      shopPhone: websiteData.config?.phone || user?.phone || '',
      logoUrl: websiteData.config?.logo || '',
      themeId: validThemeId,
      overrides: {
        primaryColor: def.colors.primary,
        accentColor: def.colors.accent,
        ...(websiteData.theme?.overrides || websiteData.config?.overrides || {}),
      },
      sections: normalizedSections,
    });
    setIsPublished(Boolean(websiteData.published));
    setHasHydratedSite(true);
  }, [websiteData, hasHydratedSite, user]);

  // Persist current conversation to local history whenever messages grow
  useEffect(() => {
    if (messages.length === 0) return;
    const firstUser = messages.find((m) => m.role === 'user');
    const title = firstUser
      ? firstUser.content.slice(0, 56) + (firstUser.content.length > 56 ? '…' : '')
      : 'Store conversation';
    setThreads((prev) => {
      const rest = prev.filter((t) => t.id !== conversationId);
      const next: StoredThread[] = [
        { id: conversationId, title, updatedAt: new Date().toISOString(), messages },
        ...rest,
      ].slice(0, 20);
      saveStoredThreads(next);
      return next;
    });
  }, [messages, conversationId]);

  useEffect(() => {
    if (searchParams.get('canvas') === '1') {
      setIsCanvasOpen(true);
      setMobilePane('canvas');
    }
  }, [searchParams]);

  useEffect(() => {
    if (!isEmptyState) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isEmptyState]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const pushCanvasChange = useCallback(
    (next: StoreCanvasState) => {
      setCanvasHistory((prev) => [...prev.slice(-14), canvasState]);
      setCanvasState(next);
      setIsDirty(true);
    },
    [canvasState]
  );

  const handleUndoCanvas = useCallback(() => {
    if (canvasHistory.length === 0) return;
    const previous = canvasHistory[canvasHistory.length - 1];
    setCanvasHistory((prev) => prev.slice(0, -1));
    setCanvasState(previous);
    setIsDirty(true);
    toast.success('Reverted last Canvas change');
  }, [canvasHistory]);

  const handleSaveDraft = useCallback(async () => {
    setIsSaving(true);
    try {
      await api.post('/website', {
        name: canvasState.shopName,
        template: canvasState.themeId,
        theme: { id: canvasState.themeId, overrides: canvasState.overrides },
        config: {
          phone: canvasState.shopPhone,
          logo: canvasState.logoUrl,
          overrides: canvasState.overrides,
        },
        sections: canvasState.sections,
      });
      setIsDirty(false);
      queryClient.invalidateQueries({ queryKey: ['website'] });
      toast.success('Draft saved');
      return true;
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Could not save draft');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [canvasState, queryClient]);

  const handlePublish = useCallback(async () => {
    setIsPublishing(true);
    try {
      const saved = await handleSaveDraft();
      if (!saved) return;
      await api.post('/website/publish', { published: true });
      setIsPublished(true);
      queryClient.invalidateQueries({ queryKey: ['website'] });
      toast.success('Storefront published live');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Could not publish right now');
    } finally {
      setIsPublishing(false);
    }
  }, [handleSaveDraft, queryClient]);

  const handleOpenCanvas = () => {
    setIsCanvasOpen(true);
    setIsCanvasExpanded(false);
    setMobilePane('canvas');
  };

  const handleCloseCanvas = () => {
    setIsCanvasOpen(false);
    setIsCanvasExpanded(false);
    setMobilePane('chat');
    if (searchParams.get('canvas')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('canvas');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const speakText = useCallback(
    async (text: string) => {
      if (!text) return;
      try {
        const res = await api.post('/voice/text-to-speech', {
          text,
          language: language || 'en',
        });
        const data = res.data as { audio: string | null };
        if (data.audio) {
          if (audioRef.current) audioRef.current.pause();
          const audio = new Audio(`data:audio/wav;base64,${data.audio}`);
          audioRef.current = audio;
          audio.play().catch(() => {});
        }
      } catch {
        toast.error('Voice playback unavailable');
      }
    },
    [language]
  );

  // Exclusive backend chat endpoint — zero secret leaks
  const sendMutation = useMutation({
    mutationFn: async (payload: {
      message: string;
      conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
    }) => {
      const lang = language || user?.preferred_language || 'en';
      try {
        const res = await api.post('/v1/ai/chat', {
          message: payload.message,
          language: lang,
          conversationId,
          conversationHistory: payload.conversationHistory,
        });
        return res.data as {
          content: string;
          model: string;
          proposedActions?: ProposedAction[];
          aiCreditsBalance?: number;
          creditsDeducted?: number;
          creditBreakdown?: CreditBreakdown;
          ticketCreated?: TicketCreatedInfo | null;
          feedbackLogged?: any;
          designGuidance?: { designIntent?: boolean; vagueWebsiteRequest?: boolean };
        };
      } catch {
        const res = await api.post('/ai/chat', {
          message: payload.message,
          language: lang,
          conversationId,
          conversationHistory: payload.conversationHistory,
        });
        return res.data as {
          content: string;
          model: string;
          proposedActions?: ProposedAction[];
          aiCreditsBalance?: number;
          creditsDeducted?: number;
          creditBreakdown?: CreditBreakdown;
          ticketCreated?: TicketCreatedInfo | null;
          feedbackLogged?: any;
          designGuidance?: { designIntent?: boolean; vagueWebsiteRequest?: boolean };
        };
      }
    },
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Choose a PNG, JPG, or WEBP image');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSelectedImage({ file, previewUrl: reader.result as string, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const clearSelectedImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const sendMessage = useCallback(
    (text: string, overrideMode?: ComposerMode) => {
      const trimmed = text.trim();
      if ((!trimmed && !selectedImage) || sendMutation.isPending) return;

      const activeMode = overrideMode || mode;
      const messageContent =
        trimmed ||
        'Review this uploaded product photo, suggest a clear title and price, and show it inside my storefront Canvas.';

      const userMsg: Message = {
        id: `${Date.now()}-u`,
        role: 'user',
        content: messageContent,
        timestamp: new Date().toISOString(),
        mode: activeMode,
        image: selectedImage?.previewUrl,
      };

      const nextMessages = [...messages, userMsg];
      setMessages(nextMessages);
      setInput('');
      clearSelectedImage();

      // Immediate deterministic Canvas patch when user asks to build or edit storefront
      const patch = applyPromptPatchToStore(messageContent, canvasState);
      let patchSummary: CanvasPatchSummary | undefined;

      if (patch.shouldOpenCanvas || (activeMode === 'storefront' && /\b(build|create|change|update|make|style|switch)\b/i.test(messageContent))) {
        setIsCanvasOpen(true);
        setMobilePane('canvas');
      }
      if (patch.matched) {
        pushCanvasChange(patch.nextState);
        patchSummary = {
          changes: patch.changes,
          themeName: THEME_REGISTRY[patch.nextState.themeId]?.name || 'Storefront',
        };
      }

      const history = nextMessages
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      sendMutation.mutate(
        { message: messageContent, conversationHistory: history },
        {
          onSuccess: (data) => {
            if (typeof data.aiCreditsBalance === 'number') {
              updateUser({ ai_credits_balance: data.aiCreditsBalance });
            }
            const assistantMsg: Message = {
              id: `${Date.now()}-a`,
              role: 'assistant',
              content: data.content,
              timestamp: new Date().toISOString(),
              model: data.model || 'FeraSetu AI',
              canvasPatch: patchSummary,
              proposedActions: data.proposedActions,
              creditBreakdown: data.creditBreakdown,
              ticketCreated: data.ticketCreated || undefined,
              feedbackLogged: Boolean(data.feedbackLogged),
              showDesignForm: Boolean(data.designGuidance?.vagueWebsiteRequest),
              animateReveal: true,
            };
            setMessages((prev) => [...prev, assistantMsg]);

            const approvals = (data.proposedActions ?? []).filter((a) => a.requiresApproval);
            if (approvals.length > 0) {
              setPendingApprovals((prev) => [...prev, ...approvals]);
            }

            if (autoPlay) {
              const clean = data.content
                .replace(/<think>[\s\S]*?<\/think>/g, '')
                .replace(/\*\*([^*]+)\*\*/g, '$1')
                .replace(/#/g, '')
                .trim();
              speakText(clean);
            }
          },
          onError: (err: any) => {
            if (patchSummary) {
              setMessages((prev) => [
                ...prev,
                {
                  id: `${Date.now()}-local`,
                  role: 'assistant',
                  content:
                    'Your live storefront Canvas has been updated. Review the preview beside this chat, then select **Save** or **Publish** when you are ready.',
                  timestamp: new Date().toISOString(),
                  model: 'FeraSetu Canvas',
                  canvasPatch: patchSummary,
                },
              ]);
              return;
            }
            const status = err?.response?.status;
            if (status === 402) toast.error('AI credits exhausted. Add credits to continue.');
            else if (status === 429) toast.error('Please wait a moment before sending again.');
            else if (status === 401) toast.error('Session expired. Please sign in again.');
            else toast.error('Could not reach FeraSetu AI. Please try again.');
          },
        }
      );
    },
    [messages, selectedImage, sendMutation, mode, canvasState, pushCanvasChange, autoPlay, speakText, updateUser]
  );

  useEffect(() => {
    const q = searchParams.get('q');
    if (q && !hasInitializedQuery.current) {
      hasInitializedQuery.current = true;
      sendMessage(q);
    }
  }, [searchParams, sendMessage]);

  const startVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      toast.error('Voice input is not supported in this browser');
      return;
    }
    const recognition = new SR();
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        setTimeout(() => sendMessage(transcript), 250);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      toast.error('Voice input unavailable');
    };
    recognition.start();
  };

  const handleApproval = (actionId: string, confirmed: boolean) => {
    const action = pendingApprovals.find((a) => a.id === actionId);
    setPendingApprovals((prev) => prev.filter((a) => a.id !== actionId));
    if (!action) return;
    if (confirmed && action.toolName.includes('website')) {
      handleOpenCanvas();
      toast.success('Opened storefront Canvas');
    } else if (confirmed) {
      toast.success('Action confirmed');
    } else {
      toast('Cancelled');
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setPendingApprovals([]);
    setInput('');
    setConversationId(crypto.randomUUID());
    setHistoryOpen(false);
  };

  const handleSelectThread = (thread: StoredThread) => {
    setConversationId(thread.id);
    setMessages(thread.messages);
    setPendingApprovals([]);
    setHistoryOpen(false);
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveStoredThreads(next);
      return next;
    });
    if (id === conversationId) handleNewChat();
  };

  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const credits = user?.ai_credits_balance ?? 20;
  const isLoading = sendMutation.isPending;
  const canSend = Boolean(input.trim() || selectedImage) && !isLoading;

  // Shared floating composer (Anthropic / Claude / Gemini / v0 geometry)
  const composerBlock = (
    <div className="w-full rounded-[22px] border border-[#DCE2EC] bg-white p-2.5 shadow-[0_2px_10px_rgba(9,17,36,0.04)] focus-within:border-[#0052FF]/60 focus-within:ring-2 focus-within:ring-[#0052FF]/10 transition-all">
      {selectedImage && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF5FF] px-3 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={selectedImage.previewUrl}
              alt="Attached upload"
              className="h-9 w-9 rounded-lg object-cover shrink-0"
            />
            <span className="truncate text-xs font-medium text-[#091124]">{selectedImage.name}</span>
          </div>
          <button
            type="button"
            onClick={clearSelectedImage}
            aria-label="Remove attached image"
            className="rounded-lg p-1 text-[#526077] hover:bg-white hover:text-[#091124]"
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      )}

      <textarea
        ref={textareaRef}
        rows={isEmptyState ? 2 : 1}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(input);
          }
        }}
        disabled={isLoading}
        placeholder={activeModeMeta.placeholder}
        className="w-full resize-none bg-transparent px-2.5 py-1.5 text-[15px] leading-relaxed text-[#091124] placeholder:text-[#64748B] focus:outline-none min-h-[44px] max-h-[160px]"
      />

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 pt-2 border-t border-[#F1F5F9]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            aria-label="Attach image"
            title="Attach product image"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#526077] hover:bg-[#F1F5F9] hover:text-[#091124] transition-colors"
          >
            <Plus size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={startVoice}
            disabled={isLoading}
            aria-label="Voice input"
            title="Voice input"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              isListening
                ? 'bg-[#DC2626] text-white'
                : 'text-[#526077] hover:bg-[#F1F5F9] hover:text-[#091124]'
            }`}
          >
            <Mic size={15} strokeWidth={1.75} />
          </button>

          <span className="mx-1 h-4 w-px bg-[#E5EAF2]" aria-hidden="true" />

          {/* Quiet Composer Mode Switcher (Storefront / Operations / Copy) */}
          <div role="tablist" aria-label="Assistant mode" className="flex items-center gap-0.5">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(m.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#EFF5FF] text-[#0052FF]'
                      : 'text-[#526077] hover:bg-[#F1F5F9] hover:text-[#091124]'
                  }`}
                >
                  {m.icon}
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          aria-label="Send message"
          disabled={!canSend}
          onClick={() => sendMessage(input)}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
            canSend
              ? 'bg-[#0052FF] text-white hover:bg-[#0042D6] active:scale-95 cursor-pointer'
              : 'bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed'
          }`}
        >
          {isLoading ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={16} strokeWidth={2.2} />}
        </button>
      </div>
    </div>
  );

  return (
    <div id="ferasetu-ai-page" className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-white">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageSelect}
      />

      {/* Quiet Studio Top Chrome (56px, single hairline border) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E5EAF2] bg-white px-4 z-20">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            aria-label="Conversation history"
            title="Recent conversations"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#526077] hover:bg-[#F1F5F9] hover:text-[#091124] transition-colors"
          >
            <History size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#526077] hover:bg-[#F1F5F9] hover:text-[#091124] transition-colors"
          >
            <SquarePen size={16} strokeWidth={1.75} />
          </button>

          <span className="mx-1 h-4 w-px bg-[#E5EAF2]" aria-hidden="true" />

          <span className="font-display text-[15px] font-semibold text-[#091124] truncate">
            FeraSetu AI
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate('/ai-credits')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] tabular-nums"
            title="AI credits remaining"
          >
            <Coins size={14} className="text-[#EA580C]" strokeWidth={1.75} />
            <span>{formatCredits(credits)} credits left</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoPlay((prev) => !prev)}
            aria-label={autoPlay ? 'Mute auto voice replies' : 'Enable auto voice replies'}
            className={`hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              autoPlay ? 'bg-[#EFF5FF] text-[#0052FF]' : 'text-[#526077] hover:bg-[#F1F5F9]'
            }`}
          >
            {autoPlay ? <Mic size={14} strokeWidth={1.75} /> : <MicOff size={14} strokeWidth={1.75} />}
          </button>

          <div className="relative hidden sm:block" ref={langDropdownRef}>
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9]"
            >
              <Globe size={13} strokeWidth={1.75} />
              <span className="hidden md:inline">{currentLang?.nativeName || 'English'}</span>
              <ChevronDown size={12} />
            </button>
            {langOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-[#E5EAF2] bg-white py-1.5 shadow-ambient-lg z-50">
                {SUPPORTED_LANGUAGES.slice(0, 8).map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setLanguage(lang.code);
                      setLangOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-xs font-medium ${
                      language === lang.code
                        ? 'bg-[#EFF5FF] text-[#0052FF]'
                        : 'text-[#334155] hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <span>{lang.nativeName}</span>
                    {language === lang.code && <Check size={12} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={isCanvasOpen ? handleCloseCanvas : handleOpenCanvas}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              isCanvasOpen
                ? 'border-[#BFDBFE] bg-[#EFF5FF] text-[#0052FF]'
                : 'border-[#E5EAF2] bg-white text-[#091124] hover:bg-[#F7F9FC]'
            }`}
          >
            {isCanvasOpen ? (
              <>
                <PanelRightClose size={14} strokeWidth={1.75} />
                <span className="hidden sm:inline">Hide Canvas</span>
              </>
            ) : (
              <>
                <PanelRightOpen size={14} strokeWidth={1.75} />
                <span className="hidden sm:inline">Canvas</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Slide-over Conversation History Drawer (Perplexity / Claude rail) */}
      {historyOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-[#091124]/25"
            onClick={() => setHistoryOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Conversation history"
            className="absolute inset-y-14 left-0 z-40 flex w-72 flex-col border-r border-[#E5EAF2] bg-white shadow-ambient-lg"
          >
            <div className="flex items-center justify-between border-b border-[#E5EAF2] px-4 py-3">
              <span className="text-sm font-semibold text-[#091124]">Recent chats</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#526077] hover:bg-[#F1F5F9]"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-2.5 border-b border-[#F1F5F9]">
              <button
                type="button"
                onClick={handleNewChat}
                className="flex h-9 w-full items-center gap-2 rounded-lg border border-[#E5EAF2] bg-[#F7F9FC] px-3 text-xs font-medium text-[#091124] hover:bg-[#EFF3F8]"
              >
                <Plus size={14} strokeWidth={1.75} />
                <span>New conversation</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
              {threads.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[#64748B]">
                  Conversations appear here after your first message.
                </p>
              ) : (
                threads.map((thread) => (
                  <div
                    key={thread.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      thread.id === conversationId
                        ? 'bg-[#EFF5FF] text-[#0052FF]'
                        : 'text-[#334155] hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectThread(thread)}
                      className="flex-1 min-w-0 truncate text-left font-medium"
                    >
                      {thread.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(thread.id)}
                      aria-label="Delete conversation"
                      className="opacity-0 group-hover:opacity-100 rounded p-1 text-[#64748B] hover:text-[#DC2626] transition-opacity"
                    >
                      <Trash2 size={12} strokeWidth={1.75} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        </>
      )}

      {/* Mobile Chat / Canvas Switcher */}
      {isCanvasOpen && (
        <div
          role="tablist"
          aria-label="Studio pane"
          className="flex lg:hidden shrink-0 border-b border-[#E5EAF2] bg-white px-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'chat'}
            onClick={() => setMobilePane('chat')}
            className={`flex-1 min-h-[44px] border-b-2 text-sm font-semibold transition-colors ${
              mobilePane === 'chat'
                ? 'border-[#0052FF] text-[#0052FF]'
                : 'border-transparent text-[#526077]'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'canvas'}
            onClick={() => setMobilePane('canvas')}
            className={`flex-1 min-h-[44px] border-b-2 text-sm font-semibold transition-colors ${
              mobilePane === 'canvas'
                ? 'border-[#0052FF] text-[#0052FF]'
                : 'border-transparent text-[#526077]'
            }`}
          >
            Canvas
          </button>
        </div>
      )}

      {/* Main Split-Pane Studio */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Chat Column */}
        <div
          className={`${
            isCanvasOpen
              ? isCanvasExpanded
                ? 'hidden'
                : mobilePane === 'canvas'
                ? 'hidden lg:flex lg:w-[440px] xl:w-[480px] shrink-0'
                : 'flex flex-1 lg:flex-none lg:w-[440px] xl:w-[480px] shrink-0'
              : 'flex flex-1'
          } flex-col min-w-0 h-full min-h-0 bg-[#FAFBFD]`}
        >
          {isEmptyState ? (
            /* Centered Unhurried Opening (Claude × Gemini × v0) */
            <div className="flex flex-1 min-h-0 flex-col items-center justify-center overflow-y-auto px-5 py-10">
              <div className={`w-full ${isCanvasOpen ? 'max-w-md' : 'max-w-2xl'} space-y-6`}>
                <div className="space-y-2 text-center">
                  <h1 className="font-display text-balance text-2xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#091124]">
                    What should we build today?
                  </h1>
                  <p className="text-sm text-[#526077]">
                    Working on{' '}
                    <span className="font-mono text-[13px] text-[#0052FF]">{storeHost}</span> ·
                    0% platform commission
                  </p>
                </div>

                {composerBlock}

                {/* Quiet Single-Line Starter Pills (Anthropic restraint) */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={isLoading}
                      onClick={() => {
                        setMode(item.mode);
                        sendMessage(item.prompt, item.mode);
                      }}
                      className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E5EAF2] bg-white px-3.5 text-xs font-medium text-[#334155] hover:border-[#BFDBFE] hover:bg-[#EFF5FF] hover:text-[#0052FF] transition-colors disabled:opacity-50"
                    >
                      <span className="text-[#64748B]">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Active Editorial Conversation + Docked Composer */
            <>
              <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-7">
                <div className={`${isCanvasOpen ? 'w-full' : 'mx-auto max-w-3xl'} space-y-7`}>
                  {messages.map((msg) => (
                    <MessageTurn
                      key={msg.id}
                      message={msg}
                      onOpenCanvas={handleOpenCanvas}
                      onUndo={handleUndoCanvas}
                      onSpeak={speakText}
                      onApplyDesignPrompt={(prompt) => {
                        setMode('storefront');
                        setIsCanvasOpen(true);
                        sendMessage(prompt, 'storefront');
                      }}
                      onOpenSupport={() => navigate('/support')}
                      canUndo={canvasHistory.length > 0}
                      isBusy={isLoading}
                    />
                  ))}

                  {pendingApprovals.map((action) => (
                    <ApprovalBanner
                      key={action.id}
                      action={action}
                      onConfirm={() => handleApproval(action.id, true)}
                      onReject={() => handleApproval(action.id, false)}
                    />
                  ))}

                  {isLoading && (
                    <div className="flex items-center gap-2.5 text-sm text-[#526077]">
                      <Loader2 size={15} className="animate-spin text-[#0052FF]" />
                      <span>Thinking</span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              <div className="shrink-0 bg-[#FAFBFD] px-4 sm:px-6 pb-4 pt-2">
                <div className={isCanvasOpen ? 'w-full' : 'mx-auto max-w-3xl'}>
                  {composerBlock}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Pane: Live Storefront Canvas (v0 artifact surface) */}
        {isCanvasOpen && (
          <div
            className={`${
              mobilePane === 'canvas' ? 'flex flex-1' : 'hidden lg:flex lg:flex-1'
            } min-w-0 h-full min-h-0`}
          >
            <FeraStoreCanvas
              state={canvasState}
              products={products}
              storeHost={storeHost}
              liveStoreUrl={liveStoreUrl}
              isDirty={isDirty}
              isPublished={isPublished}
              canUndo={canvasHistory.length > 0}
              isSaving={isSaving}
              isPublishing={isPublishing}
              isExpanded={isCanvasExpanded}
              onChangeState={pushCanvasChange}
              onUndo={handleUndoCanvas}
              onSaveDraft={handleSaveDraft}
              onPublish={handlePublish}
              onToggleExpand={() => setIsCanvasExpanded((prev) => !prev)}
              onClose={handleCloseCanvas}
            />
          </div>
        )}
      </div>
    </div>
  );
}
