import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  AlertTriangle,
  Building2,
  Calendar,
  ChevronRight,
  Mail,
  MessageSquareHeart,
  Phone,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../components/admin/AdminLayout';

const API = import.meta.env.VITE_API_URL || '/api';

interface AiReviewItem {
  id: string;
  user_id?: string;
  user_name?: string;
  email?: string;
  business_name?: string;
  user_phone?: string;
  rating?: number;
  category?: string;
  feedback_text?: string;
  ai_sentiment?: string;
  ai_summary?: string;
  churn_risk?: string;
  competitor?: string;
  going_to_competitor?: boolean;
  reason?: string;
  source?: string;
  created_at?: string;
}

type FilterTab = 'all' | 'churn' | 'unhappy' | 'neutral' | 'positive';

export default function AdminAiReviewsPage() {
  const [items, setItems] = useState<AiReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [selectedItem, setSelectedItem] = useState<AiReviewItem | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await axios.get(`${API}/admin/feedback?source=ferasetu_ai`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = res.data?.feedback || [];
      setItems(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load AI reviews');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const totalReviews = items.length;
  const churnRiskCount = items.filter(
    (i) => i.going_to_competitor || i.churn_risk === 'high' || i.category === 'churn_risk'
  ).length;
  const unhappyCount = items.filter(
    (i) => (i.ai_sentiment || '').toLowerCase().includes('neg') || (i.rating !== undefined && i.rating <= 2)
  ).length;
  const positiveCount = items.filter(
    (i) => (i.ai_sentiment || '').toLowerCase().includes('pos') || (i.rating !== undefined && i.rating >= 4)
  ).length;

  const filteredItems = items.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (item.user_name || '').toLowerCase().includes(q) ||
      (item.business_name || '').toLowerCase().includes(q) ||
      (item.email || '').toLowerCase().includes(q) ||
      (item.feedback_text || '').toLowerCase().includes(q) ||
      (item.reason || '').toLowerCase().includes(q) ||
      (item.competitor || '').toLowerCase().includes(q);

    if (!matchesSearch) return false;
    const sentiment = (item.ai_sentiment || '').toLowerCase();

    if (filterTab === 'churn') {
      return Boolean(item.going_to_competitor || item.churn_risk === 'high' || item.category === 'churn_risk');
    }
    if (filterTab === 'unhappy') {
      return sentiment.includes('neg') || (item.rating !== undefined && item.rating <= 2);
    }
    if (filterTab === 'positive') {
      return sentiment.includes('pos') || (item.rating !== undefined && item.rating >= 4);
    }
    if (filterTab === 'neutral') {
      return sentiment.includes('neu') || item.rating === 3;
    }
    return true;
  });

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
              <Sparkles className="text-[#0052FF]" size={24} strokeWidth={1.75} />
              AI Reviews &amp; Churn Feedback
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Reviews captured automatically from FeraSetu AI chats — unhappy shops, competitor switches, and why.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchReviews}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 md:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total AI Reviews
            </span>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">{totalReviews}</p>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700">
              <AlertTriangle size={13} />
              Churn Risk
            </span>
            <p className="mt-2 text-3xl font-bold text-rose-700 tabular-nums">{churnRiskCount}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <ThumbsDown size={13} className="text-orange-600" />
              Unhappy
            </span>
            <p className="mt-2 text-3xl font-bold text-orange-700 tabular-nums">{unhappyCount}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <ThumbsUp size={13} className="text-emerald-600" />
              Positive
            </span>
            <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">{positiveCount}</p>
          </div>
        </div>

        {/* Search & Filter Tabs */}
        <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:flex-row md:items-center">
          <div className="relative w-full md:w-96">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, Shopify, reason, or keyword..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs font-medium text-slate-900 focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'churn', label: 'Going to Competitor' },
                { id: 'unhappy', label: 'Unhappy' },
                { id: 'neutral', label: 'Neutral' },
                { id: 'positive', label: 'Positive' },
              ] as { id: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  filterTab === tab.id
                    ? tab.id === 'churn'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#0052FF] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Review List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-100 bg-white" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
            <MessageSquareHeart size={28} className="mx-auto mb-3 text-slate-400" strokeWidth={1.75} />
            <h2 className="text-base font-semibold text-slate-900">No AI reviews yet</h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              When merchants share how they feel about FeraSetu or mention switching to Shopify or another platform inside FeraSetu AI, their review and reason show up here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const name = item.user_name || 'Shopkeeper';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="flex w-full flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:bg-slate-50 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{name}</span>
                      {item.business_name && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Building2 size={12} /> {item.business_name}
                        </span>
                      )}
                      {item.going_to_competitor && item.competitor && (
                        <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Going to {item.competitor}
                        </span>
                      )}
                      {!item.going_to_competitor && item.churn_risk === 'high' && (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                          High Churn Risk
                        </span>
                      )}
                      {item.ai_sentiment && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            item.ai_sentiment.toLowerCase().includes('pos')
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.ai_sentiment.toLowerCase().includes('neg')
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.ai_sentiment}
                        </span>
                      )}
                      {item.rating !== undefined && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums">
                          <Star size={12} fill="currentColor" /> {item.rating}/5
                        </span>
                      )}
                    </div>

                    {item.reason && (
                      <p className="text-xs font-medium text-slate-800">
                        <span className="text-slate-500">Why: </span>
                        {item.reason}
                      </p>
                    )}

                    {item.ai_summary && (
                      <p className="line-clamp-2 text-xs text-slate-600">{item.ai_summary}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-3 self-end md:self-center">
                    {item.created_at && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 tabular-nums">
                        <Calendar size={12} />
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    )}
                    <ChevronRight size={18} className="text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Detail Modal */}
        {selectedItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
            onClick={() => setSelectedItem(null)}
          >
            <div
              className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    AI Review #{selectedItem.id.slice(0, 10)}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedItem.created_at
                      ? new Date(selectedItem.created_at).toLocaleString()
                      : 'Recent chat'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  aria-label="Close review modal"
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-5 overflow-y-auto p-6">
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
                        <Mail size={13} /> Email
                      </a>
                    )}
                    {selectedItem.user_phone && (
                      <a
                        href={`tel:${selectedItem.user_phone}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Phone size={13} /> Call
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedItem.going_to_competitor && selectedItem.competitor && (
                    <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white">
                      Going to {selectedItem.competitor}
                    </span>
                  )}
                  {selectedItem.churn_risk && selectedItem.churn_risk !== 'none' && (
                    <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold capitalize text-rose-700">
                      Churn risk: {selectedItem.churn_risk}
                    </span>
                  )}
                  {selectedItem.ai_sentiment && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">
                      Sentiment: {selectedItem.ai_sentiment}
                    </span>
                  )}
                </div>

                {selectedItem.reason && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                      Why / Customer Reason
                    </p>
                    <p className="mt-1 text-sm text-rose-950">{selectedItem.reason}</p>
                  </div>
                )}

                {selectedItem.ai_summary && (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0052FF]">
                      AI Summary
                    </p>
                    <p className="mt-1 text-sm text-slate-900">{selectedItem.ai_summary}</p>
                  </div>
                )}

                {selectedItem.feedback_text && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      What the merchant wrote in chat
                    </p>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                      {selectedItem.feedback_text}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end border-t border-slate-100 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="min-h-[40px] rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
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
