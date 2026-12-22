import { useState, useEffect, useRef, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LifeBuoy,
  Mail,
  MessageSquare,
  Plus,
  Send,
  User,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';

interface Ticket {
  id: string;
  subject: string;
  description: string;
  status: string;
  created_at: string;
}

interface Reply {
  id?: string;
  sender_role?: string;
  content: string;
  created_at?: string;
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  open: { label: 'Open', className: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' },
  in_progress: { label: 'In progress', className: 'bg-[#FFF4ED] text-[#C2410C] border-[#FED7AA]' },
  resolved: { label: 'Resolved', className: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]' },
};

function getStatusMeta(status: string) {
  const key = String(status || 'open').toLowerCase();
  return STATUS_BADGE[key] || { label: key.replace(/_/g, ' '), className: 'bg-[#EFF5FF] text-[#0052FF] border-[#BFDBFE]' };
}

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [replyText, setReplyText] = useState('');
  const [formData, setFormData] = useState({ subject: 'setup', description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  const fetchTickets = async () => {
    try {
      const res = await api.get('/tickets');
      setTickets(res.data?.tickets || res.data || []);
    } catch {
      toast.error('Failed to load support tickets');
    } finally {
      setLoading(false);
    }
  };

  const fetchReplies = async (ticketId: string) => {
    try {
      const res = await api.get(`/tickets/${ticketId}/replies`);
      setReplies(res.data?.replies || res.data || []);
      setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } catch {
      toast.error('Failed to load conversation');
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  useEffect(() => {
    if (!selectedTicket) return;
    const interval = setInterval(() => {
      fetchReplies(selectedTicket.id);
      fetchTickets();
    }, 7000);
    return () => clearInterval(interval);
  }, [selectedTicket]);

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/tickets', formData);
      toast.success('Support ticket created');
      setShowNewModal(false);
      setFormData({ subject: 'setup', description: '' });
      fetchTickets();
    } catch {
      toast.error('Could not create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicket || sendingReply) return;
    setSendingReply(true);
    try {
      await api.post(`/tickets/${selectedTicket.id}/replies`, { content: replyText });
      setReplyText('');
      fetchReplies(selectedTicket.id);
    } catch {
      toast.error('Could not send reply');
    } finally {
      setSendingReply(false);
    }
  };

  if (selectedTicket) {
    const status = getStatusMeta(selectedTicket.status);
    return (
      <div className="mx-auto flex h-[calc(100vh-136px)] min-h-0 max-w-5xl flex-col gap-4">
        <button
          type="button"
          onClick={() => setSelectedTicket(null)}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-[#334155] hover:bg-[#EFF3F8] hover:text-[#091124]"
        >
          <ChevronLeft size={16} strokeWidth={1.75} />
          <span>Back to Support</span>
        </button>

        <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] bg-white px-6 py-4">
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[#091124] truncate capitalize">
                {selectedTicket.subject}
              </h1>
              <p className="mt-0.5 text-xs text-[#526077] tabular-nums">
                Ticket #{String(selectedTicket.id).slice(0, 8)} · Created{' '}
                {new Date(selectedTicket.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </div>
            <Badge className={`border ${status.className}`}>{status.label}</Badge>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto bg-[#F7F9FC] p-6 space-y-4">
            {/* Initial merchant message */}
            <div className="max-w-[82%] rounded-2xl rounded-tl-sm border border-[#E5EAF2] bg-white p-4">
              <div className="mb-2 flex items-center justify-between gap-4 text-xs text-[#526077]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#091124]">
                  <User size={13} strokeWidth={1.75} />
                  <span>You</span>
                </span>
                <span className="tabular-nums">
                  {new Date(selectedTicket.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#334155]">
                {selectedTicket.description}
              </p>
            </div>

            {replies.map((reply, index) => {
              const isTeam = ['admin', 'team', 'support', 'agent'].includes(
                String(reply.sender_role || '').toLowerCase()
              );
              return (
                <div
                  key={reply.id || index}
                  className={`max-w-[82%] rounded-2xl p-4 ${
                    isTeam
                      ? 'ml-auto rounded-tr-sm bg-[#EA580C] text-white'
                      : 'rounded-tl-sm border border-[#E5EAF2] bg-white text-[#334155]'
                  }`}
                >
                  <div
                    className={`mb-2 flex items-center justify-between gap-4 text-xs ${
                      isTeam ? 'text-[#FFEDD5]' : 'text-[#526077]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {isTeam ? <LifeBuoy size={13} strokeWidth={1.75} /> : <User size={13} strokeWidth={1.75} />}
                      <span>{isTeam ? 'FeraSetu Support' : 'You'}</span>
                    </span>
                    {reply.created_at && (
                      <span className="tabular-nums">
                        {new Date(reply.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {reply.content}
                  </p>
                </div>
              );
            })}
            <div ref={scrollRef} />
          </div>

          {selectedTicket.status !== 'resolved' ? (
            <form
              onSubmit={handleSendReply}
              className="flex items-center gap-3 border-t border-[#E5EAF2] bg-white px-5 py-3.5"
            >
              <input
                type="text"
                placeholder="Write a reply"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="h-11 flex-1 rounded-xl border border-[#D5DCE8] bg-[#F7F9FC] px-4 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
              />
              <Button
                type="submit"
                variant="brand"
                disabled={!replyText.trim() || sendingReply}
                className="h-11 px-5"
              >
                <Send size={15} strokeWidth={2} />
                <span>Send</span>
              </Button>
            </form>
          ) : (
            <div className="border-t border-[#A7F3D0] bg-[#ECFDF5] py-3.5 text-center text-sm font-semibold text-[#047857]">
              This ticket is resolved
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5EAF2] pb-5">
        <div>
          <h1 className="font-display text-xl leading-7 sm:text-2xl sm:leading-8 font-bold tracking-[-0.025em] text-[#091124]">
            Support
          </h1>
          <p className="mt-1 text-sm text-[#526077]">
            Message our support team directly or email{' '}
            <a href="mailto:support@ferasetu.com" className="font-medium text-[#0052FF] hover:underline">
              support@ferasetu.com
            </a>
          </p>
        </div>
        <Button type="button" onClick={() => setShowNewModal(true)} size="lg">
          <Plus size={18} strokeWidth={2} />
          <span>New ticket</span>
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 rounded-2xl border border-[#E5EAF2] bg-white animate-pulse" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-2xl border border-[#E5EAF2] bg-white px-6 py-16 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF5FF] text-[#0052FF]">
            <LifeBuoy size={24} strokeWidth={1.75} />
          </div>
          <h2 className="font-display text-lg font-semibold text-[#091124]">No open tickets</h2>
          <p className="mx-auto max-w-sm text-sm text-[#526077]">
            Need help with setup, domains, or payments? Raise a ticket and track replies here.
          </p>
          <div className="pt-2">
            <Button type="button" variant="outline" onClick={() => setShowNewModal(true)}>
              Open a ticket
            </Button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#E5EAF2] overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white">
          {tickets.map((ticket) => {
            const status = getStatusMeta(ticket.status);
            return (
              <button
                key={ticket.id}
                type="button"
                onClick={() => {
                  setSelectedTicket(ticket);
                  fetchReplies(ticket.id);
                }}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#F7F9FC]"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge className={`border ${status.className}`}>{status.label}</Badge>
                    <span className="text-xs text-[#526077] tabular-nums">
                      {new Date(ticket.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-[#091124] truncate capitalize">
                    {ticket.subject}
                  </h2>
                  <p className="flex items-center gap-1.5 text-xs text-[#526077]">
                    <MessageSquare size={13} strokeWidth={1.75} />
                    <span>Open conversation</span>
                  </p>
                </div>
                <ChevronRight size={18} className="shrink-0 text-[#64748B]" />
              </button>
            );
          })}
        </div>
      )}

      {showNewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091124]/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5EAF2] bg-white p-6 shadow-ambient-lg">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="support-modal-title" className="font-display text-xl font-bold text-[#091124]">
                Open support ticket
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EAF2] text-[#526077] hover:bg-[#F7F9FC] hover:text-[#091124]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div>
                <label htmlFor="support-subject" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Topic
                </label>
                <select
                  id="support-subject"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="h-11 w-full rounded-xl border border-[#D5DCE8] bg-white px-3 text-sm text-[#091124] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                >
                  <option value="setup">Store setup help</option>
                  <option value="domains">Custom domain &amp; DNS</option>
                  <option value="payments">Payments &amp; payouts</option>
                  <option value="bug">Report a bug</option>
                  <option value="feature">Feature request</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="support-desc" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Details
                </label>
                <textarea
                  id="support-desc"
                  required
                  rows={4}
                  placeholder="Describe what happened or what you need help with"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full resize-none rounded-xl border border-[#D5DCE8] bg-white px-3.5 py-2.5 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                />
              </div>

              <div className="flex gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowNewModal(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="flex-1">
                  <Send size={15} strokeWidth={2} />
                  <span>{submitting ? 'Submitting' : 'Submit ticket'}</span>
                </Button>
              </div>

              <div className="border-t border-[#E5EAF2] pt-4 text-center">
                <a
                  href="mailto:support@ferasetu.com?subject=FeraSetu%20Store%20Support"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#0052FF] hover:underline"
                >
                  <Mail size={14} strokeWidth={1.75} />
                  <span>Or email support@ferasetu.com</span>
                </a>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
