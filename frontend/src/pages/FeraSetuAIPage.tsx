// =============================================================================
// FeraSetu AI — Conversational Store Assistant & Live Website Canvas Studio
// Split-pane v0 × Linear × Claude architecture:
//   - Left pane: Calm conversational prompt thread with real store context
//   - Right pane: Interactive live storefront Canvas (TemplateRenderer)
// =============================================================================

import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  BrainCircuit,
  Check,
  CheckCircle,
  ChevronDown,
  Coins,
  Copy,
  FileText,
  Globe,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PanelRightOpen,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Store,
  TrendingUp,
  User,
  X,
  XCircle,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { Button } from '../components/ui/button';
import FeroMascot from '../components/ui/FeroMascot';
import FeraStoreCanvas from '../components/ai/FeraStoreCanvas';
import {
  applyPromptPatchToStore,
  type StoreCanvasState,
} from '../components/ai/storePromptPatcher';
import { THEME_REGISTRY } from '../storefront/theme/themeDefinitions';
import { normalizeLegacySections } from '../storefront/compatibility/legacySectionAdapter';
import type { ThemeId } from '../storefront/theme/themeTypes';
import type { ShopProduct } from '../types/template';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CanvasPatchSummary {
  changes: string[];
  themeName: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  model?: string;
  canvasPatch?: CanvasPatchSummary;
  proposedActions?: ProposedAction[];
  image?: string;
}

interface ProposedAction {
  id: string;
  toolName: string;
  riskLevel: 'read_only' | 'reversible_write' | 'sensitive';
  preview: string;
  requiresApproval: boolean;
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

// ---------------------------------------------------------------------------
// Starter Prompts (flat, direct, zero fluff)
// ---------------------------------------------------------------------------

const STARTER_CARDS = [
  {
    title: 'Build my online storefront',
    desc: 'Open the live Canvas and customize your shop layout, colors, and sections.',
    prompt: 'Build my online store website with a clean retail layout',
    icon: <LayoutTemplate size={18} strokeWidth={1.75} className="text-[#0052FF]" />,
  },
  {
    title: 'Style it as a boutique',
    desc: 'Switch to Atelier editorial typography and adjust your brand accent live.',
    prompt: 'Switch my storefront to a minimal boutique theme with deep navy accents',
    icon: <Sparkles size={18} strokeWidth={1.75} className="text-[#EA580C]" />,
  },
  {
    title: 'Audit low stock items',
    desc: 'Spot products running low and calculate restock counts before you sell out.',
    prompt: 'Which of my products are running low on stock and need restocking?',
    icon: <AlertTriangle size={18} strokeWidth={1.75} className="text-[#D97706]" />,
  },
  {
    title: 'Draft a WhatsApp promo',
    desc: 'Write a short, clear message to share your store link with repeat buyers.',
    prompt: 'Write a friendly WhatsApp promotional message to share my store link with customers',
    icon: <MessageSquare size={18} strokeWidth={1.75} className="text-[#059669]" />,
  },
];

const QUICK_CHIPS = [
  { label: 'Build website', msg: 'Build my online store website', icon: <Store size={14} className="text-[#0052FF]" /> },
  { label: 'Orange theme', msg: 'Change primary brand color to saffron orange', icon: <Sparkles size={14} className="text-[#EA580C]" /> },
  { label: 'Blue theme', msg: 'Change primary brand color to sovereign blue', icon: <Globe size={14} className="text-[#0052FF]" /> },
  { label: 'Low stock', msg: 'Which of my products are running low on stock?', icon: <AlertTriangle size={14} className="text-[#D97706]" /> },
  { label: "Today's sales", msg: "What is today's sales revenue and how does it compare to yesterday?", icon: <TrendingUp size={14} className="text-[#059669]" /> },
  { label: 'Product copy', msg: 'Write a clear product description for my best-selling product', icon: <FileText size={14} className="text-[#334155]" /> },
];

const WELCOME_MESSAGE: Message = {
  id: 'ferasetu-welcome',
  role: 'assistant',
  content:
    '**Welcome to FeraSetu AI.** Ask me to design or update your online store and watch the live UI render right in the Canvas beside this chat. You can also check low stock, review orders, and draft WhatsApp messages from here.',
  timestamp: new Date(),
  model: 'FeraSetu AI',
};

// ---------------------------------------------------------------------------
// Formatting Helper
// ---------------------------------------------------------------------------

function formatMessage(text: string): ReactNode {
  const clean = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const lines = clean.split('\n');

  return (
    <>
      {lines.map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <span key={i}>
            {parts.map((part, j) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={j} className="font-semibold text-[#091124]">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={j}>{part}</span>
              )
            )}
            {i < lines.length - 1 && <br />}
          </span>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------------------
// Message Subcomponents
// ---------------------------------------------------------------------------

function ChatBubble({
  message,
  onOpenCanvas,
  onUndo,
  canUndo,
}: {
  message: Message;
  onOpenCanvas: () => void;
  onUndo: () => void;
  canUndo: boolean;
}) {
  const isUser = message.role === 'user';
  const [showThoughts, setShowThoughts] = useState(false);
  const [copied, setCopied] = useState(false);

  const contentStr = typeof message?.content === 'string' ? message.content : '';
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

  return (
    <div className={`flex gap-3 items-start ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`h-8 w-8 rounded-xl shrink-0 flex items-center justify-center ${
          isUser ? 'bg-[#091124] text-white' : 'bg-[#EFF5FF] text-[#0052FF] border border-[#BFDBFE]'
        }`}
      >
        {isUser ? <User size={15} strokeWidth={2} /> : <Bot size={16} strokeWidth={2} />}
      </div>

      <div className={`max-w-[88%] flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}>
        {!isUser && (
          <div className="flex items-center gap-2 px-0.5">
            <span className="text-xs font-semibold text-[#334155]">FeraSetu AI</span>
            {thoughts && (
              <button
                type="button"
                onClick={() => setShowThoughts((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0052FF] hover:underline"
              >
                <BrainCircuit size={12} />
                <span>{showThoughts ? 'Hide reasoning' : 'Reasoning'}</span>
              </button>
            )}
          </div>
        )}

        {showThoughts && thoughts && (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF5FF]/60 p-3 text-xs font-mono text-[#334155] leading-relaxed">
            {thoughts}
          </div>
        )}

        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed break-words ${
            isUser
              ? 'bg-[#0052FF] text-white rounded-tr-sm'
              : 'bg-white border border-[#E5EAF2] text-[#334155] rounded-tl-sm'
          }`}
        >
          {message.image && (
            <img
              src={message.image}
              alt="Uploaded product"
              className="mb-2.5 max-h-48 w-auto rounded-xl object-cover border border-white/20"
            />
          )}

          <div className={isUser ? 'text-white' : 'text-[#334155]'}>
            {formatMessage(message.content)}
          </div>

          {/* Inline Live Canvas Patch Card */}
          {!isUser && message.canvasPatch && (
            <div className="mt-3 rounded-xl border border-[#BFDBFE] bg-[#F7F9FC] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#091124]">
                  <LayoutTemplate size={14} className="text-[#0052FF]" />
                  <span>Canvas updated ({message.canvasPatch.themeName})</span>
                </span>
              </div>
              <ul className="space-y-1 text-xs text-[#334155]">
                {message.canvasPatch.changes.map((c) => (
                  <li key={c} className="flex items-start gap-1.5">
                    <Check size={13} className="text-[#059669] shrink-0 mt-0.5" strokeWidth={2.5} />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onOpenCanvas}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0052FF] px-3 text-xs font-semibold text-white hover:bg-[#0042D6]"
                >
                  <span>View in Canvas</span>
                  <ArrowRight size={12} />
                </button>
                {canUndo && (
                  <button
                    type="button"
                    onClick={onUndo}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D5DCE8] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#EFF3F8]"
                  >
                    <RotateCcw size={12} />
                    <span>Undo</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {!isUser && (
            <div className="mt-2.5 pt-2 border-t border-[#F1F5F9] flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#526077] hover:text-[#091124]"
              >
                {copied ? <Check size={12} className="text-[#059669]" /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>

        <span className="text-[11px] text-[#64748B] px-0.5 tabular-nums">
          {new Date(message.timestamp).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      </div>
    </div>
  );
}

function ApprovalCard({
  action,
  onConfirm,
  onReject,
}: {
  action: ProposedAction;
  onConfirm: () => void;
  onReject: () => void;
}) {
  return (
    <div className="ml-11 rounded-2xl border border-[#FED7AA] bg-[#FFF4ED] p-4 max-w-lg space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold text-[#9A3412]">
        <AlertTriangle size={14} />
        <span>Review suggested action</span>
      </div>
      <p className="text-sm text-[#091124] leading-relaxed">{action.preview}</p>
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
// Main Studio Page
// ---------------------------------------------------------------------------

export default function FeraSetuAIPage() {
  const { user, updateUser } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Chat state
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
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
  const conversationIdRef = useRef(crypto.randomUUID());

  const storeSlug = user?.subdomain || user?.organization?.store_slug || 'yourshop';
  const storeHost = user?.custom_domain || `${storeSlug}.ferasetu.store`;
  const liveStoreUrl = storeHost ? `https://${storeHost}` : '';

  // Load real storefront record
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

  // Load real merchant products for live Canvas preview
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

  // Hydrate Canvas from backend website record once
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

  // Open canvas if URL ?canvas=1 changes
  useEffect(() => {
    if (searchParams.get('canvas') === '1') {
      setIsCanvasOpen(true);
      setMobilePane('canvas');
    }
  }, [searchParams]);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Close language popover on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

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
      toast.success('Storefront draft saved');
      return true;
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Could not save draft. Please try again.');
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
      toast.error(err?.response?.data?.error || 'Could not publish right now.');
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

  // Optional TTS
  const speakText = async (text: string, lang: string) => {
    if (!text) return;
    try {
      const res = await api.post('/voice/text-to-speech', { text, language: lang });
      const data = res.data as { audio: string | null };
      if (data.audio) {
        if (audioRef.current) audioRef.current.pause();
        const audio = new Audio(`data:audio/wav;base64,${data.audio}`);
        audioRef.current = audio;
        audio.play().catch(() => {});
      }
    } catch {}
  };

  // AI chat mutation — communicates solely with FeraSetu backend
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
          conversationId: conversationIdRef.current,
          conversationHistory: payload.conversationHistory,
        });
        return res.data as {
          content: string;
          model: string;
          proposedActions?: ProposedAction[];
          aiCreditsBalance?: number;
        };
      } catch {
        const res = await api.post('/ai/chat', {
          message: payload.message,
          language: lang,
          conversationId: conversationIdRef.current,
        });
        return res.data as {
          content: string;
          model: string;
          proposedActions?: ProposedAction[];
          aiCreditsBalance?: number;
        };
      }
    },
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please pick a PNG, JPG, or WEBP image.');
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
    (text: string) => {
      const trimmed = text.trim();
      if ((!trimmed && !selectedImage) || sendMutation.isPending) return;

      const messageContent =
        trimmed ||
        'Review this uploaded product image, suggest a clear title and price, and show it inside my storefront Canvas.';

      const userMsg: Message = {
        id: `${Date.now()}-u`,
        role: 'user',
        content: messageContent,
        timestamp: new Date(),
        image: selectedImage?.previewUrl,
      };

      const nextMessages = [...messages, userMsg];
      setMessages(nextMessages);
      setInput('');
      clearSelectedImage();

      // Immediate live Canvas patching when user asks to build/edit their storefront
      const patch = applyPromptPatchToStore(messageContent, canvasState);
      let patchSummary: CanvasPatchSummary | undefined;

      if (patch.shouldOpenCanvas) {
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
        .filter((m) => m.id !== 'ferasetu-welcome')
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
              timestamp: new Date(),
              model: data.model || 'FeraSetu AI',
              canvasPatch: patchSummary,
              proposedActions: data.proposedActions,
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
              speakText(clean, language || 'en');
            }
          },
          onError: (err: any) => {
            // If we already updated the Canvas live, still confirm the local preview update honestly
            if (patchSummary) {
              setMessages((prev) => [
                ...prev,
                {
                  id: `${Date.now()}-local`,
                  role: 'assistant',
                  content:
                    'I updated your live storefront Canvas preview. Click **Save** or **Publish** in the Canvas header when you are ready to push it live.',
                  timestamp: new Date(),
                  model: 'FeraSetu Canvas',
                  canvasPatch: patchSummary,
                },
              ]);
              return;
            }
            const status = err?.response?.status;
            if (status === 402) {
              toast.error('AI credits exhausted. Add credits to keep chatting.');
            } else if (status === 429) {
              toast.error('Please wait a moment before sending another message.');
            } else if (status === 401) {
              toast.error('Session expired. Please sign in again.');
            } else {
              toast.error('Could not reach FeraSetu AI. Please try again.');
            }
          },
        }
      );
    },
    [messages, selectedImage, sendMutation, canvasState, pushCanvasChange, autoPlay, language, updateUser]
  );

  // Handle ?q= param
  useEffect(() => {
    const q = searchParams.get('q');
    if (q && !hasInitializedQuery.current) {
      hasInitializedQuery.current = true;
      sendMessage(q);
    }
  }, [searchParams, sendMessage]);

  const startVoice = () => {
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      toast.error('Voice input is not supported in this browser.');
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
      toast.error('Voice input unavailable. Please type instead.');
    };
    recognition.start();
  };

  const handleApproval = (actionId: string, confirmed: boolean) => {
    const action = pendingApprovals.find((a) => a.id === actionId);
    setPendingApprovals((prev) => prev.filter((a) => a.id !== actionId));
    if (!action) return;
    if (confirmed) {
      if (action.toolName.includes('website')) {
        handleOpenCanvas();
        toast.success('Opened storefront in Live Canvas');
      } else {
        toast.success('Action confirmed');
      }
    } else {
      toast('Action cancelled');
    }
  };

  const handleResetChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setPendingApprovals([]);
    conversationIdRef.current = crypto.randomUUID();
    toast.success('New conversation started');
  };

  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const credits = user?.ai_credits_balance ?? 20;
  const isLoading = sendMutation.isPending;

  return (
    <div id="ferasetu-ai-page" className="flex flex-col h-full min-h-0 w-full bg-white overflow-hidden">
      {/* Studio Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 h-16 shrink-0 border-b border-[#E5EAF2] bg-white z-10">
        <div className="flex items-center gap-3 min-w-0">
          <FeroMascot size={32} showBadge={false} />
          <div className="min-w-0">
            <h1 className="font-display text-base font-bold text-[#091124] leading-tight truncate">
              FeraSetu AI
            </h1>
            <p className="text-xs text-[#526077] truncate">
              Chat &amp; build your live storefront on{' '}
              <span className="font-mono text-[#0052FF]">ferasetu.store</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Open / Show Canvas Toggle */}
          {!isCanvasOpen && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleOpenCanvas}
              className="h-9 rounded-xl px-3"
            >
              <PanelRightOpen size={14} strokeWidth={2} />
              <span>Open Canvas</span>
            </Button>
          )}

          <button
            type="button"
            onClick={() => navigate('/ai-credits')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] px-3 text-xs font-semibold text-[#091124] hover:bg-[#EFF3F8] tabular-nums"
          >
            <Coins size={14} className="text-[#EA580C]" strokeWidth={1.75} />
            <span>{credits}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoPlay((prev) => !prev)}
            aria-label={autoPlay ? 'Mute voice replies' : 'Enable voice replies'}
            className={`hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
              autoPlay
                ? 'border-[#BFDBFE] bg-[#EFF5FF] text-[#0052FF]'
                : 'border-[#E5EAF2] bg-white text-[#526077] hover:bg-[#F7F9FC]'
            }`}
          >
            {autoPlay ? <Mic size={14} /> : <MicOff size={14} />}
            <span className="hidden md:inline">{autoPlay ? 'Voice On' : 'Voice Off'}</span>
          </button>

          <div className="relative hidden sm:block" ref={langDropdownRef}>
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5EAF2] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#F7F9FC]"
            >
              <Globe size={14} className="text-[#0052FF]" strokeWidth={1.75} />
              <span className="hidden md:inline">{currentLang?.nativeName || 'English'}</span>
              <ChevronDown size={12} className="text-[#64748B]" />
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
                    className={`flex w-full items-center justify-between px-3 py-2 text-xs font-semibold ${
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
            onClick={handleResetChat}
            aria-label="New conversation"
            title="New conversation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EAF2] bg-white text-[#526077] hover:bg-[#F7F9FC] hover:text-[#091124]"
          >
            <RotateCcw size={14} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Mobile Chat / Canvas Switcher */}
      {isCanvasOpen && (
        <div
          role="tablist"
          aria-label="Studio view"
          className="flex lg:hidden shrink-0 border-b border-[#E5EAF2] bg-white px-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'chat'}
            onClick={() => setMobilePane('chat')}
            className={`flex-1 min-h-[44px] text-sm font-semibold border-b-2 transition-colors ${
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
            className={`flex-1 min-h-[44px] text-sm font-semibold border-b-2 transition-colors ${
              mobilePane === 'canvas'
                ? 'border-[#0052FF] text-[#0052FF]'
                : 'border-transparent text-[#526077]'
            }`}
          >
            Live Canvas
          </button>
        </div>
      )}

      {/* Split-Pane Studio Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Chat Pane */}
        <div
          className={`${
            isCanvasOpen
              ? isCanvasExpanded
                ? 'hidden'
                : mobilePane === 'canvas'
                ? 'hidden lg:flex lg:w-[430px] xl:w-[470px] shrink-0'
                : 'flex flex-1 lg:flex-none lg:w-[430px] xl:w-[470px] shrink-0'
              : 'flex flex-1'
          } flex-col min-w-0 h-full min-h-0 bg-[#F7F9FC]`}
        >
          {/* Thread */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-6">
            <div className={`${isCanvasOpen ? 'w-full' : 'max-w-3xl mx-auto'} space-y-5`}>
              {messages.map((msg) => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  onOpenCanvas={handleOpenCanvas}
                  onUndo={handleUndoCanvas}
                  canUndo={canvasHistory.length > 0}
                />
              ))}

              {pendingApprovals.map((action) => (
                <ApprovalCard
                  key={action.id}
                  action={action}
                  onConfirm={() => handleApproval(action.id, true)}
                  onReject={() => handleApproval(action.id, false)}
                />
              ))}

              {isLoading && (
                <div className="flex gap-3 items-start">
                  <div className="h-8 w-8 rounded-xl shrink-0 flex items-center justify-center bg-[#EFF5FF] text-[#0052FF] border border-[#BFDBFE]">
                    <Loader2 size={15} className="animate-spin" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm border border-[#E5EAF2] bg-white px-4 py-3 text-xs font-semibold text-[#334155]">
                    Working on your request...
                  </div>
                </div>
              )}

              {/* Starter Grid before first user turn */}
              {messages.length <= 1 && (
                <div className={`grid gap-3 pt-2 ${isCanvasOpen ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                  {STARTER_CARDS.map((card) => (
                    <button
                      key={card.title}
                      type="button"
                      onClick={() => sendMessage(card.prompt)}
                      disabled={isLoading}
                      className="text-left rounded-2xl border border-[#E5EAF2] bg-white p-4 hover:border-[#0052FF]/45 hover:shadow-ambient transition-all space-y-2 disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-[#091124]">
                          {card.icon}
                          <span>{card.title}</span>
                        </span>
                        <ArrowRight size={14} className="text-[#64748B] shrink-0" />
                      </div>
                      <p className="text-xs text-[#526077] leading-relaxed">{card.desc}</p>
                    </button>
                  ))}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Prompt Composer */}
          <div className="shrink-0 border-t border-[#E5EAF2] bg-white px-4 sm:px-5 py-3">
            <div className={`${isCanvasOpen ? 'w-full' : 'max-w-3xl mx-auto'} space-y-2.5`}>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={isLoading}
                    onClick={() => sendMessage(chip.msg)}
                    className="whitespace-nowrap inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#E5EAF2] bg-[#F7F9FC] px-3 text-xs font-medium text-[#334155] hover:border-[#BFDBFE] hover:bg-[#EFF5FF] hover:text-[#0052FF] transition-colors disabled:opacity-50"
                  >
                    {chip.icon}
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
              />

              <div className="rounded-2xl border border-[#D5DCE8] bg-white p-2.5 focus-within:border-[#0052FF] focus-within:ring-2 focus-within:ring-[#0052FF]/15 transition-all">
                {selectedImage && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF5FF] px-2.5 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={selectedImage.previewUrl}
                        alt="Attached upload"
                        className="h-9 w-9 rounded-lg object-cover shrink-0"
                      />
                      <span className="truncate text-xs font-semibold text-[#091124]">
                        {selectedImage.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedImage}
                      aria-label="Remove attached image"
                      className="p-1 text-[#526077] hover:text-[#091124]"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(input);
                    }
                  }}
                  disabled={isLoading}
                  placeholder="Describe your store, change colors/headlines, or ask about orders..."
                  className="w-full resize-none bg-transparent px-1 py-0.5 text-sm text-[#091124] placeholder:text-[#64748B] focus:outline-none min-h-[42px] max-h-[120px]"
                />

                <div className="mt-1.5 flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isLoading}
                      aria-label="Attach product image"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#EFF3F8]"
                    >
                      <Plus size={14} strokeWidth={2} />
                      <span className="hidden sm:inline">Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={startVoice}
                      disabled={isLoading}
                      aria-label="Voice input"
                      className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                        isListening
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#E5EAF2] bg-[#F7F9FC] text-[#334155] hover:bg-[#EFF3F8]'
                      }`}
                    >
                      <Mic size={14} strokeWidth={1.75} />
                      <span className="hidden sm:inline">{isListening ? 'Listening' : 'Voice'}</span>
                    </button>
                  </div>

                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    disabled={(!input.trim() && !selectedImage) || isLoading}
                    onClick={() => sendMessage(input)}
                    className="h-9 rounded-xl px-4"
                  >
                    <span>Send</span>
                    <Send size={13} strokeWidth={2} />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Interactive Storefront Canvas */}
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
