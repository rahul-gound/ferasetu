import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Hash,
  HelpCircle,
  Languages,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Pin,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
  Globe,
  X,
  Trash2,
  Lightbulb,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  translateBatchAsync,
  getCachedTranslation,
  detectScriptLanguage,
} from '../services/translationPipeline';
import SEO from '../components/SEO';
import api from '../services/api';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../components/ui/dialog';
import { ConfirmDialog } from '../components/ui/confirm-dialog';

export interface CommunityReply {
  id?: string;
  author: string;
  storeName: string;
  text: string;
  time: string;
  sourceLang?: string;
  isVerified?: boolean;
  isAdmin?: boolean;
  adminBadge?: string;
}

export interface DiscussionItem {
  id: string;
  channel?: string;
  category: string;
  title: string;
  body: string;
  author: string;
  storeName: string;
  locality: string;
  sourceLang?: string;
  status?: 'open' | 'approved' | 'planned' | 'in_progress' | 'implemented' | 'under_review';
  adminNote?: string | null;
  createdAt: string;
  upvotes: number;
  replyCount: number;
  isStaffVerified?: boolean;
  isPinned?: boolean;
  hasUserUpvoted?: boolean;
  replies?: CommunityReply[];
}

interface ChannelDef {
  id: string;
  slug: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}

const CHANNELS: ChannelDef[] = [
  { id: 'all', slug: 'all', label: 'All posts', description: 'Every conversation across FeraSetu', icon: MessageSquare },
  { id: 'announcements', slug: 'announcements', label: 'Announcements', description: 'Updates from the FeraSetu team', icon: Megaphone },
  { id: 'feature-requests', slug: 'feature-requests', label: 'Feature requests', description: 'Suggest tools and vote on ideas', icon: Lightbulb },
  { id: 'questions-and-help', slug: 'questions-and-help', label: 'Questions & help', description: 'Setup help from fellow shopkeepers', icon: HelpCircle },
  { id: 'payments', slug: 'payments', label: 'Payments & UPI', description: 'Direct settlement, soundbox, and 0% fees', icon: Wallet },
  { id: 'domains', slug: 'domains', label: 'Domains & DNS', description: 'Custom URLs and routing help', icon: Globe },
  { id: 'hardware', slug: 'hardware', label: 'Printers & POS', description: 'Thermal printers, scanners, and counters', icon: Printer },
  { id: 'general', slug: 'general', label: 'General', description: 'Everyday shopkeeper chat', icon: Hash },
];

const STATUS_FILTERS: Array<{
  id: 'all' | NonNullable<DiscussionItem['status']>;
  label: string;
  dotClass: string;
}> = [
  { id: 'all', label: 'All statuses', dotClass: 'bg-[#94A3B8]' },
  { id: 'approved', label: 'Approved', dotClass: 'bg-[#059669]' },
  { id: 'planned', label: 'Planned', dotClass: 'bg-[#0052FF]' },
  { id: 'in_progress', label: 'In progress', dotClass: 'bg-[#0052FF]' },
  { id: 'implemented', label: 'Live', dotClass: 'bg-[#059669]' },
  { id: 'under_review', label: 'Under review', dotClass: 'bg-[#D97706]' },
];

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
  ta: 'Tamil',
  bn: 'Bengali',
  mr: 'Marathi',
  gu: 'Gujarati',
  kn: 'Kannada',
  ml: 'Malayalam',
  pa: 'Punjabi',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
};

function getLanguageName(code: string): string {
  const key = String(code || 'en').toLowerCase().split('-')[0];
  return LANGUAGE_LABELS[key] || key.toUpperCase();
}

function getInitials(name: string): string {
  const parts = String(name || 'S').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function formatAuthorLocation(storeName?: string, locality?: string): string {
  const s = (storeName || '').trim();
  const l = (locality || '').trim();
  if (s && l) return `${s} · ${l}`;
  return s || l || '';
}

function getChannelMeta(channelId?: string): ChannelDef {
  return CHANNELS.find((c) => c.id === channelId) || CHANNELS[CHANNELS.length - 1];
}

function parseRelativeRecency(value: string): number {
  const lower = String(value || '').toLowerCase().trim();
  if (!lower || lower === 'just now') return 0;
  const match = lower.match(/(\d+)\s*(min|minute|hour|hr|day|week|month)/);
  if (!match) return 999999;
  const n = Number(match[1]);
  const unit = match[2];
  if (unit.startsWith('min')) return n;
  if (unit.startsWith('hour') || unit.startsWith('hr')) return n * 60;
  if (unit.startsWith('day')) return n * 60 * 24;
  if (unit.startsWith('week')) return n * 60 * 24 * 7;
  if (unit.startsWith('month')) return n * 60 * 24 * 30;
  return 999999;
}

export const INITIAL_DISCUSSIONS: DiscussionItem[] = [
  {
    id: 'disc-1',
    channel: 'announcements',
    category: 'Announcements',
    title: '0% commission direct UPI settlement and multi-store stock sync',
    body: 'We launched the updated T+1 direct UPI bank settlement flow. Sales go straight to your linked bank account with zero FeraSetu platform commission.',
    author: 'FeraSetu Team',
    storeName: '',
    locality: 'Bengaluru / Mumbai',
    sourceLang: 'en',
    status: 'implemented',
    adminNote: 'Zero FeraSetu platform commission on orders.',
    createdAt: '2 days ago',
    upvotes: 84,
    replyCount: 16,
    isStaffVerified: true,
    isPinned: true,
    replies: [
      {
        id: 'rep-1',
        author: 'Ramesh Sundaram',
        storeName: 'Sundaram Provision Store',
        text: 'The instant QR auto-sweep worked smoothly during our morning rush. Zero deduction on ₹14,200.',
        time: '1 day ago',
        sourceLang: 'en',
        isVerified: true,
        isAdmin: false,
      },
    ],
  },
  {
    id: 'disc-2',
    channel: 'feature-requests',
    category: 'Feature Requests',
    title: 'Voice-assisted multi-item barcode lookup with Hindi & Telugu number pronunciation',
    body: 'నా షాపులో కౌంటర్ వద్ద ఐటెమ్ స్కాన్ చేసిన వెంటనే ధర మరియు పేరును తెలుగులో లేదా హిందీలో గట్టిగా వినిపించేలా సౌండ్‌బాక్స్ ఇంటిగ్రేషన్ కావాలి. దీనివల్ల కస్టమర్ కూడా నమ్మకంగా ఉంటారు.',
    author: 'K. Venkatesh Rao',
    storeName: 'Venkateshwara Super Bazaar',
    locality: 'Guntur, Andhra Pradesh',
    sourceLang: 'te',
    status: 'approved',
    adminNote: 'Approved by the product team. We are building low-latency Bluetooth soundbox and thermal printer sync for Telugu and Hindi announcements.',
    createdAt: '4 hours ago',
    upvotes: 62,
    replyCount: 5,
    isStaffVerified: true,
    isPinned: true,
    replies: [
      {
        id: 'rep-2-1',
        author: 'FeraSetu Team',
        storeName: '',
        text: 'This idea is approved. We are designing it to read out both the item name and total bill in Telugu and Hindi.',
        time: '2 hours ago',
        sourceLang: 'en',
        isVerified: true,
        isAdmin: true,
        adminBadge: 'FeraSetu Team',
      },
      {
        id: 'rep-2-2',
        author: 'John Miller',
        storeName: 'Miller Corner Goods (USA)',
        text: 'Very useful for busy retail counters. When cashiers scan items quickly, audio confirmation prevents missed items and speeds up checkout.',
        time: '1 hour ago',
        sourceLang: 'en',
        isVerified: true,
        isAdmin: false,
      },
    ],
  },
  {
    id: 'disc-3',
    channel: 'domains',
    category: 'Domains & DNS',
    title: 'How do I map my custom Namecheap or GoDaddy domain without breaking WhatsApp catalog links?',
    body: 'I bought my brand domain on Namecheap and want to point it to FeraSetu. Will existing customers who saved my .ferasetu.store link on WhatsApp hit 404 errors during DNS propagation?',
    author: 'Himmat Patel',
    storeName: 'Himmat General Store',
    locality: 'Vasai West, Mumbai',
    sourceLang: 'en',
    status: 'approved',
    adminNote: 'Dual wildcard DNS keeps your .ferasetu.store subdomain working alongside your custom domain.',
    createdAt: '3 hours ago',
    upvotes: 42,
    replyCount: 4,
    isStaffVerified: true,
    replies: [
      {
        id: 'rep-3-1',
        author: 'Suresh M.',
        storeName: 'Parel Grocers',
        text: 'No 404 at all. FeraSetu keeps your native subdomain active as a fallback. Point your CNAME to shops.ferasetu.store with TTL 300 and both links work together.',
        time: '2 hours ago',
        sourceLang: 'en',
        isVerified: true,
      },
    ],
  },
  {
    id: 'disc-4',
    channel: 'payments',
    category: 'Payments & UPI',
    title: 'Managing pay-later khata balances: weekly reminders or order-by-order nudges?',
    body: 'We have about 30 regulars who buy on weekly credit. What is the most polite way to ask for settlement without feeling pushy?',
    author: 'Sunita Verma',
    storeName: 'Verma Organics & Kirana',
    locality: 'Kothrud, Pune',
    sourceLang: 'en',
    status: 'open',
    createdAt: '5 hours ago',
    upvotes: 38,
    replyCount: 8,
    replies: [
      {
        id: 'rep-4-1',
        author: 'Aarav Sharma',
        storeName: 'Sharma Superstore',
        text: 'The Nudge on WhatsApp button in Orders works well for us. It sends a polite note with the itemized bill and a UPI link. Most regulars clear it within 15 minutes.',
        time: '3 hours ago',
        sourceLang: 'en',
        isVerified: false,
      },
    ],
  },
];

interface DiscussionTranslation {
  title: string;
  body: string;
  adminNote?: string;
  replies: Record<number, string>;
}

interface CommunityPageProps {
  isAdmin?: boolean;
}

type SortMode = 'popular' | 'newest' | 'discussed';

export default function CommunityPage({ isAdmin = false }: CommunityPageProps) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const isEffectiveAdmin = Boolean(
    isAdmin ||
      user?.role === 'admin' ||
      (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'))
  );

  const [discussions, setDiscussions] = useState<DiscussionItem[]>(() => {
    try {
      const saved = localStorage.getItem('fera_community_discussions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fall through to seed
    }
    return INITIAL_DISCUSSIONS;
  });

  const [selectedChannel, setSelectedChannel] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | NonNullable<DiscussionItem['status']>>('all');
  const [sortMode, setSortMode] = useState<SortMode>('popular');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => searchParams.get('thread'));

  // Translation pipeline state
  const [translatedMap, setTranslatedMap] = useState<Record<string, DiscussionTranslation>>({});
  const [originalOverrides, setOriginalOverrides] = useState<Set<string>>(new Set());
  const [isTranslatingCommunity, setIsTranslatingCommunity] = useState(false);

  // New post modal
  const [showNewPostModal, setShowNewPostModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newChannel, setNewChannel] = useState(isEffectiveAdmin ? 'announcements' : 'feature-requests');
  const [newCategory, setNewCategory] = useState(isEffectiveAdmin ? 'Announcements' : 'Feature requests');

  // Delete confirmation dialog (replaces native window.confirm)
  const [pendingDelete, setPendingDelete] = useState<
    | { type: 'discussion'; discId: string; title: string }
    | { type: 'reply'; discId: string; replyId: string; author: string }
    | null
  >(null);

  // Reply input state
  const [replyText, setReplyText] = useState('');

  const activeThread = useMemo(
    () => (activeThreadId ? discussions.find((d) => d.id === activeThreadId) || null : null),
    [activeThreadId, discussions]
  );

  // Sync deep-linked thread param
  const openThread = useCallback(
    (id: string | null) => {
      setActiveThreadId(id);
      setReplyText('');
      const next = new URLSearchParams(searchParams);
      if (id) {
        next.set('thread', id);
      } else {
        next.delete('thread');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  // Escape key returns to discussion list when no modal is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeThreadId && !showNewPostModal && !pendingDelete) {
        openThread(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeThreadId, showNewPostModal, pendingDelete, openThread]);

  // Persist locally
  useEffect(() => {
    try {
      localStorage.setItem('fera_community_discussions', JSON.stringify(discussions));
    } catch {
      // ignore storage quota errors
    }
  }, [discussions]);

  // Fetch discussions from backend when available
  useEffect(() => {
    api
      .get(`/community/discussions?targetLang=${language}`)
      .then((res) => {
        if (res.data?.discussions && Array.isArray(res.data.discussions) && res.data.discussions.length > 0) {
          setDiscussions(res.data.discussions);
        }
      })
      .catch(() => {
        // graceful fallback to cached local discussions
      });
  }, [language]);

  // Cross-language async translation pipeline
  useEffect(() => {
    let isMounted = true;
    const textsToTranslate: string[] = [];
    const mapping: Array<{
      discId: string;
      field: 'title' | 'body' | 'adminNote' | 'reply';
      replyIdx?: number;
      sourceLang: string;
    }> = [];

    discussions.forEach((disc) => {
      const existing = translatedMap[disc.id];
      const discSourceLang = disc.sourceLang || detectScriptLanguage(`${disc.title} ${disc.body}`, 'en');

      if (discSourceLang !== language) {
        if (!existing?.title) {
          textsToTranslate.push(disc.title);
          mapping.push({ discId: disc.id, field: 'title', sourceLang: discSourceLang });
        }
        if (!existing?.body) {
          textsToTranslate.push(disc.body);
          mapping.push({ discId: disc.id, field: 'body', sourceLang: discSourceLang });
        }
      }

      if (disc.adminNote) {
        const noteSourceLang = detectScriptLanguage(disc.adminNote, 'en');
        if (noteSourceLang !== language && !existing?.adminNote) {
          textsToTranslate.push(disc.adminNote);
          mapping.push({ discId: disc.id, field: 'adminNote', sourceLang: noteSourceLang });
        }
      }

      if (disc.replies) {
        disc.replies.forEach((rep, rIdx) => {
          const repSourceLang = rep.sourceLang || detectScriptLanguage(rep.text, 'en');
          if (repSourceLang !== language && !existing?.replies?.[rIdx]) {
            textsToTranslate.push(rep.text);
            mapping.push({ discId: disc.id, field: 'reply', replyIdx: rIdx, sourceLang: repSourceLang });
          }
        });
      }
    });

    if (textsToTranslate.length === 0) return;

    setIsTranslatingCommunity(true);

    translateBatchAsync(textsToTranslate, language, 'community')
      .then((translations) => {
        if (!isMounted) return;
        setTranslatedMap((prev) => {
          const next = { ...prev };
          mapping.forEach((mapItem, idx) => {
            const trans = translations[idx];
            if (!trans) return;
            if (!next[mapItem.discId]) {
              next[mapItem.discId] = { title: '', body: '', replies: {} };
            }
            if (mapItem.field === 'title') {
              next[mapItem.discId].title = trans;
            } else if (mapItem.field === 'body') {
              next[mapItem.discId].body = trans;
            } else if (mapItem.field === 'adminNote') {
              next[mapItem.discId].adminNote = trans;
            } else if (mapItem.field === 'reply' && mapItem.replyIdx !== undefined) {
              next[mapItem.discId].replies[mapItem.replyIdx] = trans;
            }
          });
          return next;
        });
      })
      .catch((err) => {
        console.warn('[FeraSetu Community] Cross-translation pipeline error:', err);
      })
      .finally(() => {
        if (isMounted) setIsTranslatingCommunity(false);
      });

    return () => {
      isMounted = false;
    };
  }, [discussions, language]);

  const toggleIndividualOverride = (key: string) => {
    setOriginalOverrides((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const getDisplayTitle = (item: DiscussionItem) => {
    const itemLang = item.sourceLang || detectScriptLanguage(item.title, 'en');
    if (itemLang === language) return item.title;
    if (!originalOverrides.has(`disc_${item.id}`)) {
      return (
        translatedMap[item.id]?.title ||
        getCachedTranslation(item.title, language, 'community', itemLang) ||
        item.title
      );
    }
    return item.title;
  };

  const getDisplayBody = (item: DiscussionItem) => {
    const itemLang = item.sourceLang || detectScriptLanguage(item.body, 'en');
    if (itemLang === language) return item.body;
    if (!originalOverrides.has(`disc_${item.id}`)) {
      return (
        translatedMap[item.id]?.body ||
        getCachedTranslation(item.body, language, 'community', itemLang) ||
        item.body
      );
    }
    return item.body;
  };

  const getDisplayAdminNote = (item: DiscussionItem) => {
    if (!item.adminNote) return null;
    const noteLang = detectScriptLanguage(item.adminNote, 'en');
    if (noteLang === language) return item.adminNote;
    if (!originalOverrides.has(`admin_note_${item.id}`)) {
      return (
        translatedMap[item.id]?.adminNote ||
        getCachedTranslation(item.adminNote, language, 'community', noteLang) ||
        item.adminNote
      );
    }
    return item.adminNote;
  };

  const getDisplayReply = (discId: string, replyIdx: number, rep: CommunityReply) => {
    const repLang = rep.sourceLang || detectScriptLanguage(rep.text, 'en');
    if (repLang === language) return rep.text;
    if (!originalOverrides.has(`reply_${discId}_${replyIdx}`)) {
      return (
        translatedMap[discId]?.replies?.[replyIdx] ||
        getCachedTranslation(rep.text, language, 'community', repLang) ||
        rep.text
      );
    }
    return rep.text;
  };

  const handleToggleUpvote = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDiscussions((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const upvoted = !d.hasUserUpvoted;
        return {
          ...d,
          hasUserUpvoted: upvoted,
          upvotes: Math.max(0, upvoted ? d.upvotes + 1 : d.upvotes - 1),
        };
      })
    );
  };

  const handleCopyThreadLink = (id: string) => {
    const url = `${window.location.origin}${window.location.pathname}?thread=${encodeURIComponent(id)}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => toast.success('Thread link copied'))
        .catch(() => toast.error('Could not copy link'));
    } else {
      toast.success('Thread link ready to share');
    }
  };

  // Admin actions
  const handleUpdateStatus = async (discId: string, newStatus: DiscussionItem['status']) => {
    if (!newStatus) return;
    setDiscussions((prev) =>
      prev.map((d) => (d.id === discId ? { ...d, status: newStatus, isStaffVerified: true } : d))
    );
    toast.success(`Status updated to ${newStatus.replace(/_/g, ' ')}`);
    try {
      await api.patch(`/community/discussions/${discId}`, { status: newStatus, isStaffVerified: true });
    } catch (err) {
      console.warn('Backend update notice:', err);
    }
  };

  const handleTogglePin = async (discId: string, nextPinned: boolean) => {
    setDiscussions((prev) => prev.map((d) => (d.id === discId ? { ...d, isPinned: nextPinned } : d)));
    toast.success(nextPinned ? 'Post pinned to top' : 'Post unpinned');
    try {
      await api.patch(`/community/discussions/${discId}`, { isPinned: nextPinned });
    } catch (err) {
      console.warn('Backend pin update notice:', err);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'discussion') {
      const { discId } = pendingDelete;
      setDiscussions((prev) => prev.filter((d) => d.id !== discId));
      if (activeThreadId === discId) openThread(null);
      toast.success('Post deleted');
      try {
        await api.delete(`/community/discussions/${discId}`);
      } catch (err) {
        console.warn('Backend delete notice:', err);
      }
    } else {
      const { discId, replyId } = pendingDelete;
      setDiscussions((prev) =>
        prev.map((d) => {
          if (d.id !== discId || !d.replies) return d;
          return {
            ...d,
            replies: d.replies.filter((r) => r.id !== replyId),
            replyCount: Math.max(0, (d.replyCount || 1) - 1),
          };
        })
      );
      toast.success('Reply deleted');
      try {
        await api.delete(`/community/discussions/${discId}/replies/${replyId}`);
      } catch (err) {
        console.warn('Backend delete reply notice:', err);
      }
    }
    setPendingDelete(null);
  };

  const handleAddReply = async (discussionId: string) => {
    if (!replyText.trim()) return;
    const userAuthor = isEffectiveAdmin ? 'FeraSetu Team' : user?.name || 'Shopkeeper';
    const userStore = isEffectiveAdmin ? '' : user?.business_name || 'My Store';
    const text = replyText.trim();
    const repLang = detectScriptLanguage(text, language);

    const newReply: CommunityReply = {
      id: `rep-${Date.now()}`,
      author: userAuthor,
      storeName: userStore,
      text,
      time: 'Just now',
      sourceLang: repLang,
      isVerified: Boolean(isEffectiveAdmin || user?.is_verified),
      isAdmin: Boolean(isEffectiveAdmin),
      adminBadge: isEffectiveAdmin ? 'FeraSetu Team' : undefined,
    };

    setDiscussions((prev) =>
      prev.map((d) => {
        if (d.id !== discussionId) return d;
        return {
          ...d,
          replyCount: (d.replyCount || 0) + 1,
          replies: [...(d.replies || []), newReply],
        };
      })
    );

    setReplyText('');
    toast.success(isEffectiveAdmin ? 'Official reply posted' : 'Reply posted');

    try {
      await api.post(`/community/discussions/${discussionId}/replies`, {
        text,
        author: userAuthor,
        storeName: userStore,
        userLang: repLang,
        isAdmin: Boolean(isEffectiveAdmin),
        adminBadge: isEffectiveAdmin ? 'FeraSetu Team' : undefined,
      });
    } catch (err) {
      console.warn('Failed to sync reply with backend', err);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) {
      toast.error('Add a title and details to post');
      return;
    }

    const title = newTitle.trim();
    const body = newBody.trim();
    const postLang = detectScriptLanguage(`${title} ${body}`, language);
    const authorName = isEffectiveAdmin ? 'FeraSetu Team' : user?.name || 'Local Retailer';
    const storeName = isEffectiveAdmin ? '' : user?.business_name || 'My Store';
    const locality = isEffectiveAdmin ? 'FeraSetu HQ' : user?.city || '';
    const isPinnedPost = Boolean(isEffectiveAdmin && newChannel === 'announcements');

    const newPost: DiscussionItem = {
      id: `disc-${Date.now()}`,
      channel: newChannel,
      category: newCategory,
      title,
      body,
      author: authorName,
      storeName,
      locality,
      sourceLang: postLang,
      status: isEffectiveAdmin && newChannel === 'announcements' ? 'implemented' : 'open',
      createdAt: 'Just now',
      upvotes: 1,
      replyCount: 0,
      isStaffVerified: Boolean(isEffectiveAdmin || user?.is_verified),
      isPinned: isPinnedPost,
      hasUserUpvoted: true,
      replies: [],
    };

    setDiscussions((prev) => [newPost, ...prev]);
    setShowNewPostModal(false);
    setNewTitle('');
    setNewBody('');
    setSelectedChannel('all');
    setSelectedStatus('all');
    openThread(newPost.id);
    toast.success(isEffectiveAdmin ? 'Announcement published' : 'Post published');

    try {
      await api.post('/community/discussions', {
        title,
        body,
        category: newCategory,
        channel: newChannel,
        author: authorName,
        storeName,
        locality,
        userLang: postLang,
        isAdmin: Boolean(isEffectiveAdmin),
        isStaffVerified: Boolean(isEffectiveAdmin),
        isPinned: isPinnedPost,
      });
    } catch (err) {
      console.warn('Failed to sync post with backend', err);
    }
  };

  // Real counts computed from current discussions
  const channelCounts = useMemo(() => {
    const counts: Record<string, number> = { all: discussions.length };
    discussions.forEach((d) => {
      const key = d.channel || 'general';
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [discussions]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: discussions.length };
    discussions.forEach((d) => {
      if (d.status) counts[d.status] = (counts[d.status] || 0) + 1;
    });
    return counts;
  }, [discussions]);

  const hasActiveFilters =
    selectedChannel !== 'all' || selectedStatus !== 'all' || searchQuery.trim().length > 0;

  const filteredDiscussions = useMemo(() => {
    let list = [...discussions];
    if (selectedChannel !== 'all') {
      list = list.filter((d) => d.channel === selectedChannel);
    }
    if (selectedStatus !== 'all') {
      list = list.filter((d) => d.status === selectedStatus);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((d) => {
        const displayTitle = getDisplayTitle(d).toLowerCase();
        const displayBody = getDisplayBody(d).toLowerCase();
        return (
          d.title.toLowerCase().includes(q) ||
          d.body.toLowerCase().includes(q) ||
          displayTitle.includes(q) ||
          displayBody.includes(q) ||
          d.author.toLowerCase().includes(q) ||
          d.storeName.toLowerCase().includes(q)
        );
      });
    }

    list.sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      if (sortMode === 'newest') return parseRelativeRecency(a.createdAt) - parseRelativeRecency(b.createdAt);
      if (sortMode === 'discussed') {
        return (b.replyCount || b.replies?.length || 0) - (a.replyCount || a.replies?.length || 0);
      }
      return b.upvotes - a.upvotes;
    });

    return list;
  }, [discussions, selectedChannel, selectedStatus, searchQuery, sortMode, translatedMap, originalOverrides, language]);

  const clearFilters = () => {
    setSelectedChannel('all');
    setSelectedStatus('all');
    setSearchQuery('');
  };

  const renderStatusBadge = (status?: DiscussionItem['status']) => {
    switch (status) {
      case 'approved':
        return (
          <Badge variant="success" className="px-2 py-0.5 font-medium">
            <CheckCircle2 size={12} strokeWidth={2} />
            Approved
          </Badge>
        );
      case 'planned':
        return (
          <Badge variant="blue" className="px-2 py-0.5 font-medium">
            <Clock size={12} strokeWidth={2} />
            Planned
          </Badge>
        );
      case 'in_progress':
        return (
          <Badge variant="blue" className="px-2 py-0.5 font-medium">
            <Sparkles size={12} strokeWidth={2} />
            In progress
          </Badge>
        );
      case 'implemented':
        return (
          <Badge variant="success" className="px-2 py-0.5 font-medium">
            <Check size={12} strokeWidth={2} />
            Live
          </Badge>
        );
      case 'under_review':
        return (
          <Badge variant="warning" className="px-2 py-0.5 font-medium">
            <HelpCircle size={12} strokeWidth={2} />
            Under review
          </Badge>
        );
      default:
        return null;
    }
  };

  const containerClass = isEffectiveAdmin
    ? 'mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8'
    : 'w-full';

  return (
    <>
      <SEO
        title="Shopkeeper Community & Updates | FeraSetu"
        description="Ask fellow shopkeepers, vote on feature ideas, share setup tips, and read FeraSetu product announcements in your preferred language."
        canonicalPath="/community"
      />

      <div className={`${containerClass} min-w-0 font-sans text-[#0F172A]`}>
        {/* Page Header — clean hierarchy, no eyebrow kicker */}
        <header className="flex flex-col gap-4 pb-6 border-b border-[#E5EAF2] sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold leading-8 tracking-tight text-[#0F172A]">
                {isEffectiveAdmin ? 'Community moderation' : 'Community'}
              </h1>
              {isEffectiveAdmin && (
                <Badge variant="brand" className="px-2.5 py-0.5 font-medium">
                  <ShieldCheck size={12} strokeWidth={2} />
                  Posting as FeraSetu Team
                </Badge>
              )}
            </div>
            <p className="max-w-xl text-sm leading-6 text-[#475569]">
              {isEffectiveAdmin
                ? 'Reply as FeraSetu Team, pin updates, and change request statuses.'
                : 'Ask shopkeepers, vote on features, and read updates in your own language.'}
            </p>
          </div>

          <Button
            type="button"
            variant="brand"
            size="default"
            onClick={() => {
              setNewChannel(isEffectiveAdmin ? 'announcements' : 'feature-requests');
              setNewCategory(isEffectiveAdmin ? 'Announcements' : 'Feature requests');
              setShowNewPostModal(true);
            }}
            className="w-full shrink-0 sm:w-auto"
          >
            <Plus size={16} strokeWidth={2} />
            <span>{isEffectiveAdmin ? 'Post update' : 'New post'}</span>
          </Button>
        </header>

        {/* Main 2-column layout: quiet flat rail + unified reading/feed column */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-8 items-start">
          {/* Mobile Channel Navigation Strip — flat tabs per nav-rule.md */}
          <div className="min-w-0 space-y-3 lg:hidden">
            <div
              role="tablist"
              aria-label="Community channels"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
            >
              {CHANNELS.map((ch) => {
                const isActive = selectedChannel === ch.id && !activeThread;
                const Icon = ch.icon;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedChannel(ch.id);
                      if (activeThreadId) openThread(null);
                    }}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF5FF] text-[#0052FF] font-semibold'
                        : 'text-[#475569] hover:bg-[#EFF3F8] hover:text-[#0F172A] font-medium'
                    }`}
                  >
                    <Icon size={15} strokeWidth={1.75} className="shrink-0" />
                    <span>{ch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Left Rail — clean flat spatial navigation on canvas (no card box soup) */}
          <aside className="hidden lg:flex lg:flex-col lg:gap-6 lg:sticky lg:top-4 self-start">
            <nav aria-label="Community channels" className="space-y-0.5">
              <div className="px-2.5 pb-2 text-xs font-semibold text-[#64748B]">Channels</div>
              {CHANNELS.map((ch) => {
                const isActive = selectedChannel === ch.id && !activeThread;
                const Icon = ch.icon;
                const count = channelCounts[ch.id] || 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setSelectedChannel(ch.id);
                      if (activeThreadId) openThread(null);
                    }}
                    className={`flex w-full min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF5FF] text-[#0052FF] font-semibold'
                        : 'text-[#334155] hover:bg-[#EFF3F8] hover:text-[#0F172A] font-medium'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        size={16}
                        strokeWidth={1.75}
                        className={isActive ? 'shrink-0 text-[#0052FF]' : 'shrink-0 text-[#64748B]'}
                      />
                      <span className="truncate">{ch.label}</span>
                    </span>
                    <span
                      className={`text-xs tabular-nums ${
                        isActive ? 'text-[#0052FF] font-semibold' : 'text-[#64748B]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#E5EAF2] pt-5 space-y-0.5">
              <div className="px-2.5 pb-2 text-xs font-semibold text-[#64748B]">Status</div>
              {STATUS_FILTERS.map((st) => {
                const isActive = selectedStatus === st.id;
                const count = statusCounts[st.id] || 0;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setSelectedStatus(st.id);
                      if (activeThreadId) openThread(null);
                    }}
                    className={`flex w-full min-h-[36px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF3F8] text-[#0F172A] font-semibold'
                        : 'text-[#475569] hover:bg-[#EFF3F8]/70 hover:text-[#0F172A] font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={`h-2 w-2 rounded-full ${st.dotClass}`} aria-hidden="true" />
                      <span>{st.label}</span>
                    </span>
                    <span className="text-xs text-[#64748B] tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[#E5EAF2] pt-5 px-2.5 space-y-1.5 text-xs leading-5 text-[#475569]">
              <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                <Languages size={14} strokeWidth={1.75} className="text-[#0052FF]" />
                <span>Reading in {getLanguageName(language)}</span>
              </div>
              <p>
                Posts written in another language translate automatically. Tap any translated post to view the original.
              </p>
            </div>
          </aside>

          {/* Main Column: Feed OR Focused Thread Reader */}
          <section className="min-w-0 space-y-4">
            {activeThread ? (
              /* ── FOCUSED THREAD DETAIL VIEW ──────────────────────────────── */
              (() => {
                const threadChannel = getChannelMeta(activeThread.channel);
                const ChannelIcon = threadChannel.icon;
                const itemLang = activeThread.sourceLang || detectScriptLanguage(activeThread.title, 'en');
                const isTranslated = itemLang !== language;
                const isOverridden = originalOverrides.has(`disc_${activeThread.id}`);
                const authorMeta = formatAuthorLocation(activeThread.storeName, activeThread.locality);
                const isTeamAuthor = activeThread.author === 'FeraSetu Team';

                return (
                  <div className="space-y-4">
                    {/* Back & utility bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openThread(null)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-[#334155] transition-colors hover:bg-[#EFF3F8] hover:text-[#0F172A] cursor-pointer"
                      >
                        <ArrowLeft size={16} strokeWidth={1.75} />
                        <span>All discussions</span>
                      </button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyThreadLink(activeThread.id)}
                        className="min-h-[38px]"
                      >
                        <Link2 size={14} strokeWidth={1.75} />
                        <span>Copy link</span>
                      </Button>
                    </div>

                    {/* Single clean thread sheet — no nested cards */}
                    <article className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white">
                      {/* Original Post */}
                      <div className="p-5 sm:p-8 space-y-5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#334155]">
                            <ChannelIcon size={13} strokeWidth={1.75} className="text-[#64748B]" />
                            {threadChannel.label}
                          </span>
                          {activeThread.isPinned && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF4ED] px-2 py-0.5 text-xs font-medium text-[#C2410C]">
                              <Pin size={11} strokeWidth={2} />
                              Pinned
                            </span>
                          )}
                          {renderStatusBadge(activeThread.status)}
                          {isTranslated && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF5FF] px-2 py-0.5 text-xs font-medium text-[#0033A8]">
                              <Languages size={11} strokeWidth={2} />
                              {isOverridden
                                ? `Original (${getLanguageName(itemLang)})`
                                : `Translated from ${getLanguageName(itemLang)}`}
                            </span>
                          )}
                        </div>

                        <h2 className="font-display text-xl sm:text-2xl font-bold leading-snug tracking-tight text-[#0F172A] max-w-[34ch]">
                          {getDisplayTitle(activeThread)}
                        </h2>

                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              isTeamAuthor
                                ? 'bg-[#EA580C] text-white'
                                : 'bg-[#EFF5FF] text-[#0052FF]'
                            }`}
                          >
                            {isTeamAuthor ? <ShieldCheck size={16} strokeWidth={2} /> : getInitials(activeThread.author)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#0F172A]">{activeThread.author}</span>
                              {isTeamAuthor && (
                                <Badge variant="brand" className="px-2 py-0 text-xs font-medium">
                                  Official
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-[#64748B]">
                              {authorMeta ? `${authorMeta} · ` : ''}
                              {activeThread.createdAt}
                            </p>
                          </div>
                        </div>

                        <p className="max-w-[68ch] whitespace-pre-wrap break-words text-sm sm:text-base leading-7 text-[#334155]">
                          {getDisplayBody(activeThread)}
                        </p>

                        {isTranslated && (
                          <div>
                            <button
                              type="button"
                              onClick={() => toggleIndividualOverride(`disc_${activeThread.id}`)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052FF] hover:underline cursor-pointer"
                            >
                              <RotateCcw size={13} strokeWidth={1.75} />
                              {isOverridden
                                ? `Show in ${getLanguageName(language)}`
                                : `Show original ${getLanguageName(itemLang)}`}
                            </button>
                          </div>
                        )}

                        {activeThread.adminNote && (
                          <div className="max-w-[68ch] rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                              <ShieldCheck size={14} strokeWidth={2} className="text-emerald-700" />
                              FeraSetu team note
                            </div>
                            <p className="text-sm leading-6 text-emerald-950">
                              {getDisplayAdminNote(activeThread)}
                            </p>
                          </div>
                        )}

                        {/* Actions row */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAF2]">
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant={activeThread.hasUserUpvoted ? 'secondary' : 'outline'}
                              size="sm"
                              onClick={(e) => handleToggleUpvote(activeThread.id, e)}
                              className="min-h-[40px] px-4 tabular-nums"
                            >
                              <ArrowUp size={15} strokeWidth={2.2} />
                              <span>{activeThread.hasUserUpvoted ? 'Upvoted' : 'Upvote'}</span>
                              <span className="font-bold">{activeThread.upvotes}</span>
                            </Button>

                            <span className="inline-flex items-center gap-1.5 px-2 text-sm text-[#475569] tabular-nums">
                              <MessageCircle size={15} strokeWidth={1.75} className="text-[#64748B]" />
                              {activeThread.replies?.length || 0} {(activeThread.replies?.length || 0) === 1 ? 'reply' : 'replies'}
                            </span>
                          </div>

                          {isEffectiveAdmin && (
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label="Post status"
                                value={activeThread.status || 'open'}
                                onChange={(e) =>
                                  handleUpdateStatus(activeThread.id, e.target.value as DiscussionItem['status'])
                                }
                                className="h-9 rounded-lg border border-[#D5DCE8] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 cursor-pointer"
                              >
                                <option value="open">Open</option>
                                <option value="approved">Approved</option>
                                <option value="planned">Planned</option>
                                <option value="in_progress">In progress</option>
                                <option value="implemented">Live</option>
                                <option value="under_review">Under review</option>
                              </select>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleTogglePin(activeThread.id, !activeThread.isPinned)}
                              >
                                <Pin size={13} strokeWidth={1.75} />
                                <span>{activeThread.isPinned ? 'Unpin' : 'Pin'}</span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setPendingDelete({
                                    type: 'discussion',
                                    discId: activeThread.id,
                                    title: getDisplayTitle(activeThread),
                                  })
                                }
                                className="text-[#DC2626] hover:bg-red-50 hover:text-[#B91C1C]"
                              >
                                <Trash2 size={13} strokeWidth={1.75} />
                                <span>Delete</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Replies Timeline — hairline dividers, no card-in-card borders */}
                      <div className="border-t border-[#E5EAF2] bg-[#F8FAFC]/60">
                        <div className="px-5 py-3.5 sm:px-8 border-b border-[#E5EAF2] text-xs font-semibold text-[#475569]">
                          Replies ({activeThread.replies?.length || 0})
                        </div>

                        {!activeThread.replies || activeThread.replies.length === 0 ? (
                          <div className="px-5 py-10 text-center sm:px-8">
                            <p className="text-sm text-[#475569]">No replies yet. Add the first reply below.</p>
                          </div>
                        ) : (
                          <ul className="divide-y divide-[#E5EAF2]">
                            {activeThread.replies.map((rep, rIdx) => {
                              const repLang = rep.sourceLang || detectScriptLanguage(rep.text, 'en');
                              const isRepTranslated = repLang !== language;
                              const isRepOverridden = originalOverrides.has(`reply_${activeThread.id}_${rIdx}`);
                              const isTeamReply = Boolean(
                                rep.isAdmin || rep.author === 'FeraSetu Team' || rep.adminBadge
                              );

                              return (
                                <li
                                  key={rep.id || rIdx}
                                  className={`px-5 py-5 sm:px-8 space-y-2.5 ${
                                    isTeamReply ? 'bg-[#FFF8F3]' : 'bg-white'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div
                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                          isTeamReply
                                            ? 'bg-[#EA580C] text-white'
                                            : 'bg-[#EFF3F8] text-[#334155]'
                                        }`}
                                      >
                                        {isTeamReply ? (
                                          <ShieldCheck size={14} strokeWidth={2} />
                                        ) : (
                                          getInitials(rep.author)
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm min-w-0">
                                        <span className="font-semibold text-[#0F172A]">{rep.author}</span>
                                        {isTeamReply && (
                                          <Badge variant="brand" className="px-2 py-0 text-xs font-medium">
                                            {rep.adminBadge || 'FeraSetu Team'}
                                          </Badge>
                                        )}
                                        {rep.storeName && (
                                          <span className="text-xs text-[#64748B] truncate">{rep.storeName}</span>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="text-xs text-[#64748B] whitespace-nowrap">{rep.time}</span>
                                      {isEffectiveAdmin && rep.id && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPendingDelete({
                                              type: 'reply',
                                              discId: activeThread.id,
                                              replyId: rep.id!,
                                              author: rep.author,
                                            })
                                          }
                                          aria-label={`Delete reply by ${rep.author}`}
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-[#DC2626] transition-colors cursor-pointer"
                                        >
                                          <Trash2 size={14} strokeWidth={1.75} />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <p className="max-w-[66ch] pl-9 whitespace-pre-wrap break-words text-sm leading-6 text-[#334155]">
                                    {getDisplayReply(activeThread.id, rIdx, rep)}
                                  </p>

                                  {isRepTranslated && (
                                    <div className="pl-9">
                                      <button
                                        type="button"
                                        onClick={() => toggleIndividualOverride(`reply_${activeThread.id}_${rIdx}`)}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052FF] hover:underline cursor-pointer"
                                      >
                                        <RotateCcw size={12} strokeWidth={1.75} />
                                        {isRepOverridden
                                          ? `Show in ${getLanguageName(language)}`
                                          : `Show original ${getLanguageName(repLang)}`}
                                      </button>
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}

                        {/* Reply Composer */}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleAddReply(activeThread.id);
                          }}
                          className="border-t border-[#E5EAF2] bg-white p-4 sm:px-8 sm:py-5 space-y-3"
                        >
                          <label htmlFor="community-reply-input" className="block text-xs font-medium text-[#475569]">
                            {isEffectiveAdmin
                              ? 'Reply as FeraSetu Team'
                              : `Write a reply in ${getLanguageName(language)} or any language`}
                          </label>
                          <textarea
                            id="community-reply-input"
                            rows={2}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onKeyDown={(e) => {
                              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                e.preventDefault();
                                handleAddReply(activeThread.id);
                              }
                            }}
                            placeholder="Share what worked for your shop..."
                            className="w-full rounded-xl border border-[#D5DCE8] bg-[#F8FAFC] px-3.5 py-2.5 text-sm leading-6 text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0052FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 resize-y"
                          />
                          <div className="flex items-center justify-between gap-3">
                            <span className="hidden text-xs text-[#64748B] sm:inline">
                              Ctrl + Enter to post
                            </span>
                            <Button
                              type="submit"
                              variant={isEffectiveAdmin ? 'brand' : 'default'}
                              size="default"
                              disabled={!replyText.trim()}
                              className="ml-auto"
                            >
                              <Send size={15} strokeWidth={1.75} />
                              <span>{isEffectiveAdmin ? 'Post official reply' : 'Post reply'}</span>
                            </Button>
                          </div>
                        </form>
                      </div>
                    </article>
                  </div>
                );
              })()
            ) : (
              /* ── CLEAN FEED LIST VIEW ────────────────────────────────────── */
              <>
                {/* Search, sort & language indicator toolbar */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      size={16}
                      strokeWidth={1.75}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search posts, features, DNS, or printers..."
                      aria-label="Search community discussions"
                      className="h-11 w-full rounded-xl border border-[#D5DCE8] bg-white pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#EFF3F8] hover:text-[#0F172A] cursor-pointer"
                      >
                        <X size={15} strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Mobile status select */}
                    <select
                      aria-label="Filter by status"
                      value={selectedStatus}
                      onChange={(e) =>
                        setSelectedStatus(e.target.value as 'all' | NonNullable<DiscussionItem['status']>)
                      }
                      className="lg:hidden h-11 flex-1 sm:flex-none rounded-xl border border-[#D5DCE8] bg-white px-3 text-sm font-medium text-[#334155] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 cursor-pointer"
                    >
                      {STATUS_FILTERS.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Sort discussions"
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as SortMode)}
                      className="h-11 flex-1 sm:flex-none rounded-xl border border-[#D5DCE8] bg-white px-3 text-sm font-medium text-[#334155] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 cursor-pointer"
                    >
                      <option value="popular">Top voted</option>
                      <option value="newest">Newest</option>
                      <option value="discussed">Most discussed</option>
                    </select>
                  </div>
                </div>

                {/* Quiet inline translation indicator when translating or on mobile */}
                {(isTranslatingCommunity || hasActiveFilters) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums font-medium text-[#334155]">
                        {filteredDiscussions.length}{' '}
                        {filteredDiscussions.length === 1 ? 'post' : 'posts'}
                      </span>
                      {selectedChannel !== 'all' && (
                        <span>in {getChannelMeta(selectedChannel).label}</span>
                      )}
                      {isTranslatingCommunity && (
                        <span className="inline-flex items-center gap-1.5 text-[#0052FF] font-medium">
                          <Loader2 size={13} className="animate-spin" />
                          Translating to {getLanguageName(language)}
                        </span>
                      )}
                    </div>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="font-semibold text-[#0052FF] hover:underline cursor-pointer"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                )}

                {/* Unified hairline-divided discussion list (ONE outer border, zero nesting) */}
                <div className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white">
                  {filteredDiscussions.length === 0 ? (
                    <div className="px-6 py-16 text-center space-y-4">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF5FF] text-[#0052FF]">
                        <MessageSquare size={22} strokeWidth={1.75} />
                      </div>
                      <div className="space-y-1">
                        <h2 className="font-display text-base font-semibold text-[#0F172A]">
                          No posts match these filters
                        </h2>
                        <p className="mx-auto max-w-sm text-sm text-[#475569]">
                          Try another channel or search term, or start a new conversation.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        {hasActiveFilters && (
                          <Button type="button" variant="outline" size="default" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="brand"
                          size="default"
                          onClick={() => setShowNewPostModal(true)}
                        >
                          <Plus size={16} strokeWidth={2} />
                          <span>New post</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E5EAF2]">
                      {filteredDiscussions.map((disc) => {
                        const channelMeta = getChannelMeta(disc.channel);
                        const itemLang = disc.sourceLang || detectScriptLanguage(disc.title, 'en');
                        const isTranslated = itemLang !== language;
                        const isTeamPost = disc.author === 'FeraSetu Team';
                        const replyCount = disc.replyCount || disc.replies?.length || 0;

                        return (
                          <li
                            key={disc.id}
                            className="group transition-colors hover:bg-[#F8FAFC]"
                          >
                            <div className="flex items-start gap-3.5 p-4 sm:gap-4 sm:p-5">
                              {/* Upvote Rail */}
                              <button
                                type="button"
                                onClick={(e) => handleToggleUpvote(disc.id, e)}
                                aria-pressed={Boolean(disc.hasUserUpvoted)}
                                aria-label={`Upvote ${getDisplayTitle(disc)}. Current votes: ${disc.upvotes}`}
                                className={`flex min-h-[52px] min-w-[50px] shrink-0 flex-col items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                                  disc.hasUserUpvoted
                                    ? 'border-[#BFDBFE] bg-[#EFF5FF] text-[#0052FF]'
                                    : 'border-[#E5EAF2] bg-white text-[#334155] hover:border-[#BFDBFE] hover:bg-[#EFF5FF]/60 hover:text-[#0052FF]'
                                }`}
                              >
                                <ArrowUp size={15} strokeWidth={2.2} />
                                <span className="mt-0.5 text-xs font-bold tabular-nums leading-4">
                                  {disc.upvotes}
                                </span>
                              </button>

                              {/* Clickable discussion summary */}
                              <button
                                type="button"
                                data-unstyled
                                onClick={() => openThread(disc.id)}
                                className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/40 rounded-lg cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  {disc.isPinned && (
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C]">
                                      <Pin size={12} strokeWidth={2} />
                                      Pinned
                                    </span>
                                  )}
                                  {renderStatusBadge(disc.status)}
                                  {isTranslated && (
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0052FF]">
                                      <Languages size={12} strokeWidth={1.75} />
                                      {getLanguageName(itemLang)}
                                    </span>
                                  )}
                                </div>

                                <h2 className="text-base font-semibold leading-snug text-[#0F172A] group-hover:text-[#0052FF] transition-colors">
                                  {getDisplayTitle(disc)}
                                </h2>

                                <p className="mt-1 line-clamp-2 max-w-[66ch] text-sm leading-5 text-[#475569]">
                                  {getDisplayBody(disc)}
                                </p>

                                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                                  <span className="font-medium text-[#334155]">
                                    {channelMeta.label}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1">
                                    {isTeamPost && (
                                      <ShieldCheck size={12} strokeWidth={2} className="text-[#EA580C]" />
                                    )}
                                    <span className={isTeamPost ? 'font-medium text-[#0F172A]' : ''}>
                                      {disc.author}
                                    </span>
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{disc.createdAt}</span>
                                  <span className="inline-flex items-center gap-1 text-[#475569] sm:hidden tabular-nums">
                                    <MessageCircle size={13} strokeWidth={1.75} />
                                    {replyCount}
                                  </span>
                                </div>
                              </button>

                              {/* Desktop replies count & affordance */}
                              <button
                                type="button"
                                data-unstyled
                                onClick={() => openThread(disc.id)}
                                aria-label={`Open ${replyCount} replies`}
                                className="hidden sm:flex shrink-0 items-center gap-2 self-center rounded-lg px-2 py-2 text-sm font-medium text-[#475569] group-hover:text-[#0F172A] cursor-pointer"
                              >
                                <MessageCircle size={16} strokeWidth={1.75} className="text-[#64748B]" />
                                <span className="tabular-nums min-w-[1.25rem] text-right">{replyCount}</span>
                                <ChevronRight
                                  size={16}
                                  strokeWidth={1.75}
                                  className="text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0052FF]"
                                />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Mobile translation note */}
                <p className="flex items-center gap-2 text-xs text-[#64748B] lg:hidden">
                  <Languages size={14} strokeWidth={1.75} className="shrink-0 text-[#0052FF]" />
                  <span>Reading in {getLanguageName(language)}. Posts translate automatically.</span>
                </p>
              </>
            )}
          </section>
        </div>

        {/* Accessible New Post Dialog */}
        <Dialog open={showNewPostModal} onOpenChange={setShowNewPostModal}>
          <DialogContent maxWidthClass="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {isEffectiveAdmin ? 'Post an update as FeraSetu Team' : 'Start a discussion'}
              </DialogTitle>
              <DialogDescription>
                Write in English, Telugu, Hindi, or any language you prefer. Readers see it translated automatically.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreatePost} className="space-y-4 px-6 pb-6 sm:px-8 sm:pb-8">
              <div className="space-y-1.5">
                <label htmlFor="community-channel-select" className="block text-sm font-medium text-[#0F172A]">
                  Channel
                </label>
                <select
                  id="community-channel-select"
                  value={newChannel}
                  onChange={(e) => {
                    const value = e.target.value;
                    setNewChannel(value);
                    const match = CHANNELS.find((c) => c.id === value);
                    if (match) setNewCategory(match.label);
                  }}
                  className="h-11 w-full rounded-xl border border-[#D5DCE8] bg-white px-3 text-sm text-[#0F172A] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 cursor-pointer"
                >
                  {CHANNELS.filter((c) => c.id !== 'all' && (isEffectiveAdmin || c.id !== 'announcements')).map(
                    (c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} — {c.description}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="community-post-title" className="block text-sm font-medium text-[#0F172A]">
                  Title
                </label>
                <input
                  id="community-post-title"
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    isEffectiveAdmin
                      ? 'Example: Thermal printer setup now supports 80mm bills'
                      : 'Example: Weekly WhatsApp reminder for credit customers'
                  }
                  className="h-11 w-full rounded-xl border border-[#D5DCE8] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="community-post-body" className="block text-sm font-medium text-[#0F172A]">
                  Details
                </label>
                <textarea
                  id="community-post-body"
                  required
                  rows={4}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder={
                    isEffectiveAdmin
                      ? 'Share the update and what shopkeepers should know.'
                      : 'Explain what you need or ask your question clearly.'
                  }
                  className="w-full rounded-xl border border-[#D5DCE8] bg-white px-3.5 py-2.5 text-sm leading-6 text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 resize-y"
                />
              </div>

              <DialogFooter className="px-0 pb-0 pt-2 sm:px-0 sm:pb-0">
                <Button type="button" variant="outline" onClick={() => setShowNewPostModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="brand">
                  {isEffectiveAdmin ? 'Publish update' : 'Publish post'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Accessible Delete Confirmation Dialog (Admin) */}
        <ConfirmDialog
          open={Boolean(pendingDelete)}
          onOpenChange={(open) => {
            if (!open) setPendingDelete(null);
          }}
          title={pendingDelete?.type === 'discussion' ? 'Delete this post?' : 'Delete this reply?'}
          description={
            pendingDelete?.type === 'discussion'
              ? `“${pendingDelete.title}” and its replies will be removed from the community.`
              : `The reply by ${pendingDelete?.author || 'this member'} will be removed.`
          }
          confirmLabel="Delete"
          cancelLabel="Keep"
          variant="destructive"
          onConfirm={executeConfirmedDelete}
        />
      </div>
    </>
  );
}
