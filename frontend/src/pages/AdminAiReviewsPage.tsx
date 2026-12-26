import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Bot,
  Building2,
  Calendar,
  ChevronRight,
  Flag,
  Frown,
  Mail,
  Meh,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  TrendingDown,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../components/admin/AdminLayout';

const API = import.meta.env.VITE_API_URL || '/api';

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  flagged?: boolean;
}

interface AiReviewItem {
  id: string;
  user_id?: string | null;
  user_name?: string;
  email?: string;
  business_name?: string;
  user_phone?: string | null;
  rating?: number;
  category?: string;
  flag_type?: string;
  feedback_text?: string;
  ai_sentiment?: string;
  feeling?: string;
  feeling_score?: number;
  ai_summary?: string;
  churn_risk?: string;
  competitor?: string | null;
  going_to_competitor?: boolean;
  reason?: string | null;
  reported_by?: string;
  credits_charged?: number;
  zero_credit_report?: boolean;
  conversation_snippet?: ConversationMessage[];
  ai_reply?: string | null;
  source?: string;
  created_at?: string;
}

interface CustomerRollup {
  key: string;
  user_id: string | null;
  user_name: string;
  business_name: string;
  email: string;
  user_phone: string | null;
  total_reports: number;
  bad_count: number;
  happy_count: number;
  avg_score: number;
  latest_score: number;
  latest_feeling: string;
  latest_sentiment: string;
  latest_at?: string;
}

interface TrendPoint {
  id: string;
  created_at: string;
  score: number;
  feeling: string;
  sentiment: string;
  user_name: string;
  business_name: string;
  flag_type: string;
  excerpt: string;
}

type FilterTab = 'all' | 'bad' | 'churn' | 'neutral' | 'happy';

function getScoreFromItem(item: AiReviewItem): number {
  if (typeof item.feeling_score === 'number') return item.feeling_score;
  const s = (item.ai_sentiment || '').toLowerCase();
  if (item.going_to_competitor) return 15;
  if (s.includes('pos')) return item.rating && item.rating >= 5 ? 92 : 80;
  if (s.includes('neg')) return item.rating && item.rating <= 1 ? 15 : 28;
  if (typeof item.rating === 'number') return Math.max(10, Math.min(95, Math.round(item.rating * 20)));
  return 55;
}

function getFeelingBadgeClasses(score: number): string {
  if (score >= 65) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (score >= 40) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

function getFeelingLabel(item: AiReviewItem): string {
  if (item.feeling) return item.feeling;
  const score = getScoreFromItem(item);
  if (score >= 85) return 'Delighted';
  if (score >= 65) return 'Happy';
  if (score >= 40) return 'Neutral';
  if (score >= 22) return 'Unhappy';
  return 'Angry';
}

function getFlagLabel(item: AiReviewItem): { label: string; classes: string } | null {
  if (item.going_to_competitor && item.competitor) {
    return { label: `Switching to ${item.competitor}`, classes: 'bg-rose-600 text-white' };
  }
  const flag = (item.flag_type || item.category || '').toLowerCase();
  if (flag === 'churn_risk') {
    return { label: 'Churn Risk', classes: 'bg-rose-100 text-rose-800' };
  }
  if (flag === 'bad_chat' || flag === 'unsatisfied') {
    return { label: 'Bad Chat', classes: 'bg-rose-50 text-rose-700 border border-rose-200' };
  }
  if (flag === 'issue_report') {
    return { label: 'Issue Reported', classes: 'bg-orange-50 text-orange-800 border border-orange-200' };
  }
  if (flag === 'praise' || flag === 'satisfied') {
    return { label: 'Happy Feedback', classes: 'bg-emerald-50 text-emerald-700 border border-emerald-200' };
  }
  return null;
}

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function AdminAiReviewsPage() {
  const [items, setItems] = useState<AiReviewItem[]>([]);
  const [customers, setCustomers] = useState<CustomerRollup[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string>('all');
  const [selectedItem, setSelectedItem] = useState<AiReviewItem | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await axios.get(`${API}/admin/feedback?source=ferasetu_ai&limit=200`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data: AiReviewItem[] = Array.isArray(res.data?.feedback) ? res.data.feedback : [];
      setItems(data);

      // Use server-side rollups if present, otherwise derive cleanly from items
      if (Array.isArray(res.data?.summary?.customers)) {
        setCustomers(res.data.summary.customers);
      } else {
        const map = new Map<string, CustomerRollup & { score_sum: number }>();
        for (const item of data) {
          const key = item.user_id || item.email || item.id;
          const score = getScoreFromItem(item);
          const isBad = (item.ai_sentiment || '').toLowerCase().includes('neg') || score < 40 || Boolean(item.going_to_competitor);
          const isHappy = (item.ai_sentiment || '').toLowerCase().includes('pos') || score >= 65;
          const existing = map.get(key);
          if (!existing) {
            map.set(key, {
              key,
              user_id: item.user_id || null,
              user_name: item.user_name || 'Shopkeeper',
              business_name: item.business_name || 'Shop',
              email: item.email || 'No email',
              user_phone: item.user_phone || null,
              total_reports: 1,
              bad_count: isBad ? 1 : 0,
              happy_count: isHappy ? 1 : 0,
              score_sum: score,
              avg_score: score,
              latest_score: score,
              latest_feeling: getFeelingLabel(item),
              latest_sentiment: item.ai_sentiment || (score >= 65 ? 'positive' : score < 40 ? 'negative' : 'neutral'),
              latest_at: item.created_at,
            });
          } else {
            existing.total_reports += 1;
            if (isBad) existing.bad_count += 1;
            if (isHappy) existing.happy_count += 1;
            existing.score_sum += score;
            existing.avg_score = Math.round(existing.score_sum / existing.total_reports);
            if (item.created_at && (!existing.latest_at || item.created_at > existing.latest_at)) {
              existing.latest_at = item.created_at;
              existing.latest_score = score;
              existing.latest_feeling = getFeelingLabel(item);
              existing.latest_sentiment = item.ai_sentiment || (score >= 65 ? 'positive' : score < 40 ? 'negative' : 'neutral');
            }
          }
        }
        setCustomers(
          Array.from(map.values()).sort((a, b) => b.bad_count - a.bad_count || a.avg_score - b.avg_score)
        );
      }
    } catch {
      toast.error('Could not load AI reviews');
      setItems([]);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  useEffect(() => {
    if (!selectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem]);

  const customerScopedItems = useMemo(() => {
    if (selectedCustomerKey === 'all') return items;
    return items.filter((item) => (item.user_id || item.email || item.id) === selectedCustomerKey);
  }, [items, selectedCustomerKey]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.key === selectedCustomerKey) || null,
    [customers, selectedCustomerKey]
  );

  // Chronological trend series for the up/down mood graph (happy = up, unhappy = down)
  const trendData: (TrendPoint & { label: string })[] = useMemo(() => {
    return [...customerScopedItems]
      .filter((item) => item.created_at)
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((item) => {
        const score = getScoreFromItem(item);
        return {
          id: item.id,
          created_at: item.created_at || '',
          label: formatShortTime(item.created_at),
          score,
          feeling: getFeelingLabel(item),
          sentiment: item.ai_sentiment || (score >= 65 ? 'positive' : score < 40 ? 'negative' : 'neutral'),
          user_name: item.user_name || 'Shopkeeper',
          business_name: item.business_name || 'Shop',
          flag_type: item.flag_type || item.category || 'ai_review',
          excerpt: String(item.feedback_text || item.reason || '').slice(0, 100),
        };
      });
  }, [customerScopedItems]);

  const avgScore = useMemo(() => {
    if (customerScopedItems.length === 0) return null;
    const sum = customerScopedItems.reduce((acc, item) => acc + getScoreFromItem(item), 0);
    return Math.round(sum / customerScopedItems.length);
  }, [customerScopedItems]);

  const badCount = useMemo(
    () =>
      customerScopedItems.filter((i) => {
        const score = getScoreFromItem(i);
        return (
          (i.ai_sentiment || '').toLowerCase().includes('neg') ||
          score < 40 ||
          Boolean(i.going_to_competitor)
        );
      }).length,
    [customerScopedItems]
  );

  const churnCount = useMemo(
    () =>
      customerScopedItems.filter(
        (i) => i.going_to_competitor || i.churn_risk === 'high' || i.flag_type === 'churn_risk'
      ).length,
    [customerScopedItems]
  );

  const trendColor =
    avgScore === null ? '#0052FF' : avgScore >= 65 ? '#059669' : avgScore >= 40 ? '#D97706' : '#E11D48';

  const trendDelta = useMemo(() => {
    if (trendData.length < 2) return null;
    const first = trendData[0].score;
    const last = trendData[trendData.length - 1].score;
    return last - first;
  }, [trendData]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customerScopedItems.filter((item) => {
      const matchesSearch =
        !q ||
        (item.user_name || '').toLowerCase().includes(q) ||
        (item.business_name || '').toLowerCase().includes(q) ||
        (item.email || '').toLowerCase().includes(q) ||
        (item.feedback_text || '').toLowerCase().includes(q) ||
        (item.reason || '').toLowerCase().includes(q) ||
        (item.competitor || '').toLowerCase().includes(q) ||
        (item.feeling || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;
      const score = getScoreFromItem(item);
      const sent = (item.ai_sentiment || '').toLowerCase();

      if (filterTab === 'bad') {
        return sent.includes('neg') || score < 40 || Boolean(item.going_to_competitor);
      }
      if (filterTab === 'churn') {
        return Boolean(item.going_to_competitor || item.churn_risk === 'high' || item.flag_type === 'churn_risk');
      }
      if (filterTab === 'happy') {
        return sent.includes('pos') || score >= 65;
      }
      if (filterTab === 'neutral') {
        return score >= 40 && score < 65 && !sent.includes('neg') && !sent.includes('pos');
      }
      return true;
    });
  }, [customerScopedItems, search, filterTab]);

  const modalTranscript: ConversationMessage[] = useMemo(() => {
    if (!selectedItem) return [];
    if (Array.isArray(selectedItem.conversation_snippet) && selectedItem.conversation_snippet.length > 0) {
      return selectedItem.conversation_snippet;
    }
    const fallback: ConversationMessage[] = [];
    if (selectedItem.feedback_text) {
      fallback.push({
        role: 'user',
        content: selectedItem.feedback_text,
        flagged: getScoreFromItem(selectedItem) < 40,
      });
    }
    if (selectedItem.ai_reply) {
      fallback.push({ role: 'assistant', content: selectedItem.ai_reply });
    }
    return fallback;
  }, [selectedItem]);

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
              <Sparkles className="text-[#0052FF]" size={22} strokeWidth={1.75} />
              AI Reviews &amp; Customer Mood
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track customer feelings, read flagged bad chats and AI reports, and view mood trends over time.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 text-xs font-semibold text-emerald-800">
              <ShieldCheck size={14} strokeWidth={1.75} />
              0 customer AI credits used
            </span>
            <button
              type="button"
              onClick={fetchReviews}
              disabled={loading}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={14} strokeWidth={1.75} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Users size={14} strokeWidth={1.75} className="text-slate-500" />
              Customers Tracked
            </span>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {customers.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              {avgScore === null ? (
                <Meh size={14} strokeWidth={1.75} className="text-slate-500" />
              ) : avgScore >= 65 ? (
                <Smile size={14} strokeWidth={1.75} className="text-emerald-600" />
              ) : avgScore >= 40 ? (
                <Meh size={14} strokeWidth={1.75} className="text-amber-600" />
              ) : (
                <Frown size={14} strokeWidth={1.75} className="text-rose-600" />
              )}
              {selectedCustomer ? `${selectedCustomer.user_name}'s Feeling` : 'Average Feeling'}
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <p
                className={`text-2xl sm:text-3xl font-bold tabular-nums ${
                  avgScore === null
                    ? 'text-slate-400'
                    : avgScore >= 65
                    ? 'text-emerald-700'
                    : avgScore >= 40
                    ? 'text-amber-700'
                    : 'text-rose-700'
                }`}
              >
                {avgScore !== null ? `${avgScore}/100` : '—'}
              </p>
              {trendDelta !== null && trendDelta !== 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                    trendDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {trendDelta > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  {trendDelta > 0 ? `+${trendDelta}` : trendDelta}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Flag size={14} strokeWidth={1.75} className="text-rose-600" />
              Bad Chats &amp; Reports
            </span>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-rose-700 tabular-nums">
              {badCount}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <AlertTriangle size={14} strokeWidth={1.75} className="text-orange-600" />
              Churn Risk
            </span>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {churnCount}
            </p>
          </div>
        </div>

        {/* Customer Mood Trend Graph (UP = Happy, DOWN = Unhappy) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {selectedCustomer
                  ? `Mood trend for ${selectedCustomer.user_name} (${selectedCustomer.business_name})`
                  : 'Customer mood trend over time'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Line moves <strong className="text-emerald-700">up when happy</strong> and{' '}
                <strong className="text-rose-700">down when unhappy</strong>. Reported automatically without using customer AI credits.
              </p>
            </div>
            {selectedCustomer && (
              <button
                type="button"
                onClick={() => setSelectedCustomerKey('all')}
                className="text-xs font-semibold text-[#0052FF] hover:underline self-start sm:self-auto cursor-pointer"
              >
                Show all customers
              </button>
            )}
          </div>

          {trendData.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl bg-slate-50 text-center px-4">
              <TrendingUp size={24} strokeWidth={1.75} className="text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-700">No mood data recorded yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                As soon as customers talk with FeraSetu AI, their feeling score (0 unhappy to 100 happy) will plot here automatically.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                  <defs>
                    <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={trendColor} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={trendColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tickFormatter={(v) => (v === 100 ? 'Happy' : v === 50 ? 'Neutral' : v === 0 ? 'Unhappy' : `${v}`)}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <ReferenceLine
                    y={50}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    label={{ value: 'Neutral (50)', position: 'insideTopRight', fill: '#64748B', fontSize: 11 }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload as TrendPoint & { label: string };
                      return (
                        <div className="max-w-xs rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs space-y-1">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-semibold text-slate-900">{pt.user_name}</span>
                            <span
                              className={`font-bold tabular-nums ${
                                pt.score >= 65 ? 'text-emerald-700' : pt.score >= 40 ? 'text-amber-700' : 'text-rose-700'
                              }`}
                            >
                              {pt.feeling} · {pt.score}/100
                            </span>
                          </div>
                          <p className="text-slate-500">{pt.business_name} · {pt.label}</p>
                          {pt.excerpt && (
                            <p className="text-slate-700 pt-1 border-t border-slate-100 line-clamp-2">
                              &ldquo;{pt.excerpt}&rdquo;
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke={trendColor}
                    strokeWidth={2.5}
                    fill="url(#moodGradient)"
                    dot={{ r: 4, fill: '#FFFFFF', stroke: trendColor, strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: trendColor, stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Main 2-Column Workspace: Customers + Flagged Conversations */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* LEFT: Customer Directory */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Customers</h2>
              <span className="text-xs text-slate-500 tabular-nums">{customers.length}</span>
            </div>

            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => setSelectedCustomerKey('all')}
                className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  selectedCustomerKey === 'all' ? 'bg-[#EFF6FF] text-[#0052FF]' : 'hover:bg-slate-50 text-slate-800'
                }`}
              >
                <span className="text-sm font-medium">All customers</span>
                <span className="text-xs font-semibold tabular-nums">{items.length}</span>
              </button>

              {customers.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  No customers reported yet.
                </div>
              ) : (
                customers.map((c) => {
                  const active = selectedCustomerKey === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSelectedCustomerKey(c.key)}
                      className={`w-full px-4 py-3 text-left transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        active ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <User size={13} strokeWidth={1.75} className={active ? 'text-[#0052FF]' : 'text-slate-400'} />
                          <span className={`truncate text-sm font-semibold ${active ? 'text-[#0052FF]' : 'text-slate-900'}`}>
                            {c.user_name}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-600 mt-0.5">{c.business_name}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${getFeelingBadgeClasses(c.latest_score)}`}
                          >
                            {c.latest_feeling} · {c.avg_score}/100
                          </span>
                          {c.bad_count > 0 && (
                            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[11px] font-semibold text-rose-800 tabular-nums">
                              {c.bad_count} bad
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs text-slate-500 tabular-nums shrink-0 mt-0.5">
                        {c.total_reports}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT: Search, Filters & Chat Reports */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-72">
                <Search size={15} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search customer, chat, or issue..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-medium text-slate-900 focus:bg-white focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                />
              </div>

              <div role="tablist" aria-label="Filter reports by feeling" className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'bad', label: 'Bad / Unhappy' },
                    { id: 'churn', label: 'Churn Risk' },
                    { id: 'neutral', label: 'Neutral' },
                    { id: 'happy', label: 'Happy' },
                  ] as { id: FilterTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filterTab === tab.id}
                    onClick={() => setFilterTab(tab.id)}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      filterTab === tab.id
                        ? tab.id === 'bad' || tab.id === 'churn'
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#0052FF] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-100 bg-white" />
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
                <MessageSquare size={26} strokeWidth={1.75} className="mx-auto mb-3 text-slate-400" />
                <h3 className="text-base font-semibold text-slate-900">No chat reports match</h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                  When customers share feedback, complain, mention switching competitors, or have a bad chat with FeraSetu AI, the AI reports it here automatically at 0 credit cost to the customer.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item) => {
                  const score = getScoreFromItem(item);
                  const feeling = getFeelingLabel(item);
                  const flag = getFlagLabel(item);
                  const transcriptCount = item.conversation_snippet?.length || (item.ai_reply ? 2 : 1);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="w-full rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:bg-slate-50 hover:border-slate-300 cursor-pointer flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.user_name || 'Shopkeeper'}
                          </span>
                          {item.business_name && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                              <Building2 size={12} strokeWidth={1.75} />
                              {item.business_name}
                            </span>
                          )}
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${getFeelingBadgeClasses(score)}`}
                          >
                            {feeling} · {score}/100
                          </span>
                          {flag && (
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${flag.classes}`}>
                              {flag.label}
                            </span>
                          )}
                        </div>

                        {item.feedback_text && (
                          <p className="line-clamp-2 text-sm text-slate-800 leading-relaxed">
                            &ldquo;{item.feedback_text}&rdquo;
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Bot size={12} strokeWidth={1.75} className="text-[#0052FF]" />
                            Reported by {item.reported_by || 'FeraSetu AI'}
                          </span>
                          <span className="text-emerald-700 font-medium">0 credits charged</span>
                          <span className="tabular-nums">{transcriptCount} msg{transcriptCount === 1 ? '' : 's'}</span>
                          {item.created_at && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Calendar size={12} strokeWidth={1.75} />
                              {formatShortTime(item.created_at)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-semibold text-[#0052FF] shrink-0 self-end sm:self-center">
                        <span>Read chat</span>
                        <ChevronRight size={16} strokeWidth={1.75} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Full Chat Transcript & Report Modal */}
        {selectedItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
            onClick={() => setSelectedItem(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ai-review-modal-title"
              className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 id="ai-review-modal-title" className="text-base font-bold text-slate-900">
                    Chat Report · {selectedItem.user_name || 'Shopkeeper'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {formatShortTime(selectedItem.created_at)} · Reported by {selectedItem.reported_by || 'FeraSetu AI'} · 0 customer credits used
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  aria-label="Close chat report modal"
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>

              <div className="space-y-5 overflow-y-auto p-6">
                {/* Customer Info */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedItem.user_name || 'Shopkeeper'}
                    </p>
                    <p className="text-xs text-slate-600">{selectedItem.business_name || 'Store'}</p>
                    <p className="text-xs text-slate-500">{selectedItem.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedItem.email && selectedItem.email.includes('@') && (
                      <a
                        href={`mailto:${selectedItem.email}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Mail size={13} strokeWidth={1.75} /> Email
                      </a>
                    )}
                    {selectedItem.user_phone && (
                      <a
                        href={`tel:${selectedItem.user_phone}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Phone size={13} strokeWidth={1.75} /> Call
                      </a>
                    )}
                  </div>
                </div>

                {/* Feeling & AI Assessment */}
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${getFeelingBadgeClasses(getScoreFromItem(selectedItem))}`}
                  >
                    Feeling: {getFeelingLabel(selectedItem)} ({getScoreFromItem(selectedItem)}/100)
                  </span>
                  {selectedItem.going_to_competitor && selectedItem.competitor && (
                    <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white">
                      Switching to {selectedItem.competitor}
                    </span>
                  )}
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                    0 AI credits charged
                  </span>
                </div>

                {(selectedItem.ai_summary || selectedItem.reason) && (
                  <div className="rounded-2xl bg-blue-50/60 border border-blue-100 p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-[#0052FF]">AI Report Summary</p>
                    {selectedItem.ai_summary && (
                      <p className="text-sm text-slate-900">{selectedItem.ai_summary}</p>
                    )}
                    {selectedItem.reason && (
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Reason:</span> {selectedItem.reason}
                      </p>
                    )}
                  </div>
                )}

                {/* Conversation Transcript */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Conversation transcript
                  </h3>
                  {modalTranscript.length === 0 ? (
                    <p className="text-sm text-slate-500">No chat transcript was attached to this older report.</p>
                  ) : (
                    <div className="space-y-2.5 rounded-2xl bg-slate-50 p-4">
                      {modalTranscript.map((msg, idx) => {
                        const isUser = msg.role === 'user';
                        return (
                          <div
                            key={idx}
                            className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                                isUser
                                  ? msg.flagged
                                    ? 'bg-rose-50 text-rose-950 border border-rose-300'
                                    : 'bg-[#0052FF] text-white'
                                  : 'bg-white text-slate-800 border border-slate-200'
                              }`}
                            >
                              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-80">
                                {isUser ? (
                                  <>
                                    <User size={11} strokeWidth={2} />
                                    <span>{selectedItem.user_name || 'Customer'}</span>
                                    {msg.flagged && (
                                      <span className="ml-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                                        Flagged
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <Bot size={11} strokeWidth={2} />
                                    <span>FeraSetu AI</span>
                                  </>
                                )}
                              </div>
                              <p className="whitespace-pre-wrap">{msg.content}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="min-h-[40px] rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
