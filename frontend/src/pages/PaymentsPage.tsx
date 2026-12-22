import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import CounterQrModal from '../components/dashboard/CounterQrModal';
import PaymentSetupModal from '../components/dashboard/PaymentSetupModal';
import { getStorefrontUrl } from '../utils/canonicalHostname';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import { PageHeader } from '../components/ui/page-header';

interface TransactionItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  method: string;
  gross_amount: number;
  net_amount: number;
  provider_ref: string;
  status: 'captured' | 'pending' | 'refunded' | 'failed';
  timestamp: string;
}

const fmtInr = (val: number) => `₹${Math.round(Number.isFinite(val) ? val : 0).toLocaleString('en-IN')}`;
const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function PaymentsPage() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'overview' | 'ledger' | 'payouts' | 'refunds' | 'methods'>('overview');
  const [filterType, setFilterType] = useState<'all' | 'upi' | 'settled' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCounterQr, setShowCounterQr] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState<TransactionItem | null>(null);

  const { data: ordersData, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await api.get('/orders');
      return res.data?.orders || (Array.isArray(res.data) ? res.data : []);
    },
  });

  const ordersList: any[] = useMemo(() => (Array.isArray(ordersData) ? ordersData : []), [ordersData]);

  // Derived strictly from real order records (supports both `total` and `total_amount_minor`)
  const transactions: TransactionItem[] = useMemo(() => {
    return ordersList.map((order: any, idx: number) => {
      const gross = Number(
        order.total ??
          order.total_amount ??
          (order.total_amount_minor != null ? order.total_amount_minor / 100 : undefined) ??
          (order.total_minor != null ? order.total_minor / 100 : 0)
      );
      const orderStatus = String(order.status || '').toLowerCase();
      const payStatus = String(order.payment_status || '').toLowerCase();

      let status: TransactionItem['status'] = 'pending';
      if (orderStatus === 'cancelled' || orderStatus === 'refunded' || payStatus === 'refunded') {
        status = 'refunded';
      } else if (payStatus === 'failed') {
        status = 'failed';
      } else if (payStatus === 'paid' || payStatus === 'captured' || orderStatus === 'delivered') {
        status = 'captured';
      } else {
        status = 'pending';
      }

      const rawMethod = String(order.payment_method || '').trim();
      const paymentMethod = rawMethod
        ? rawMethod.toUpperCase()
        : order.is_cod
        ? 'Cash'
        : 'UPI or cash';
      const refId =
        order.payment_id ||
        order.provider_payment_id ||
        order.razorpay_payment_id ||
        (order.id ? String(order.id).slice(-8).toUpperCase() : `REF-${idx + 1}`);

      const rawPhone = String(order.customer_phone || '');
      const maskedPhone = rawPhone.length >= 8
        ? rawPhone.replace(/(\d{2})\d+(\d{2})$/, '$1••••$2')
        : rawPhone || '—';

      return {
        id: `TXN-${String(order.id || idx + 1).slice(-6).toUpperCase()}`,
        order_number: `#${String(order.order_number || order.id || idx + 1).slice(-6).toUpperCase()}`,
        customer_name: order.customer_name || order.shipping_name || 'Walk-in customer',
        customer_phone: maskedPhone,
        method: paymentMethod,
        gross_amount: Number.isFinite(gross) ? gross : 0,
        net_amount: status === 'refunded' ? 0 : Number.isFinite(gross) ? gross : 0,
        provider_ref: refId,
        status,
        timestamp: fmtDate(order.created_at),
      };
    });
  }, [ordersList]);

  const capturedTxns = transactions.filter((t) => t.status === 'captured');
  const pendingTxns = transactions.filter((t) => t.status === 'pending');
  const refundedTxns = transactions.filter((t) => t.status === 'refunded');
  const failedTxns = transactions.filter((t) => t.status === 'failed');

  const totalCapturedAmount = capturedTxns.reduce((sum, t) => sum + t.gross_amount, 0);
  const upiVolumeAmount = capturedTxns
    .filter((t) => t.method.toLowerCase().includes('upi'))
    .reduce((sum, t) => sum + t.gross_amount, 0);
  const otherVolumeAmount = Math.max(0, totalCapturedAmount - upiVolumeAmount);
  const inPayoutQueueAmount = pendingTxns.reduce((sum, t) => sum + t.gross_amount, 0);
  const totalRefundsAmount = refundedTxns.reduce((sum, t) => sum + t.gross_amount, 0);

  const upiShare = totalCapturedAmount > 0 ? Math.round((upiVolumeAmount / totalCapturedAmount) * 100) : 0;
  const otherShare = totalCapturedAmount > 0 ? Math.max(0, 100 - upiShare) : 0;

  const filteredTransactions = useMemo(() => {
    let base = transactions;
    if (activeTab === 'payouts') base = pendingTxns;
    if (activeTab === 'refunds') base = refundedTxns;

    return base.filter((t) => {
      if (filterType === 'upi' && !t.method.toLowerCase().includes('upi')) return false;
      if (filterType === 'settled' && t.status !== 'captured') return false;
      if (filterType === 'pending' && t.status !== 'pending') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.id.toLowerCase().includes(q) ||
          t.order_number.toLowerCase().includes(q) ||
          t.customer_name.toLowerCase().includes(q) ||
          t.provider_ref.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, pendingTxns, refundedTxns, activeTab, filterType, searchQuery]);

  const handleExportCsv = () => {
    if (filteredTransactions.length === 0) {
      toast.error('No payment records to export');
      return;
    }
    const headers = ['Transaction ID', 'Order Number', 'Customer', 'Phone', 'Method', 'Gross (INR)', 'Net (INR)', 'Reference', 'Status', 'Date'];
    const rows = filteredTransactions.map((t) => [
      t.id,
      t.order_number,
      `"${t.customer_name.replace(/"/g, '""')}"`,
      t.customer_phone,
      `"${t.method.replace(/"/g, '""')}"`,
      t.gross_amount.toFixed(0),
      t.net_amount.toFixed(0),
      t.provider_ref,
      t.status,
      `"${t.timestamp}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ferasetu_payments_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Payments CSV exported');
  };

  const storeVpa = user?.upi_id ? String(user.upi_id).trim() : '';
  const hasBankInfo = Boolean((user as any)?.bank_account_masked || (user as any)?.bank_name);
  const bankSummary = hasBankInfo
    ? `${(user as any)?.bank_name || 'Bank'} ${(user as any)?.bank_account_masked || ''}`.trim()
    : 'Not configured yet';

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 pb-12">
      <SEO
        title="Payments — FeraSetu"
        description="Track UPI payments, cash sales, refunds, and direct bank settlements with 0% platform commission."
      />

      <PageHeader
        title="Payments"
        subtitle="Track collected payments, pending orders, refunds, and direct settlement setup with 0% platform commission."
        secondaryAction={
          <Button type="button" variant="outline" size="default" onClick={handleExportCsv}>
            <Download size={16} strokeWidth={1.75} />
            <span>Export CSV</span>
          </Button>
        }
        action={
          <Button type="button" variant="default" size="default" onClick={() => setShowSetupModal(true)}>
            <Sliders size={16} strokeWidth={1.75} />
            <span>Configure gateways</span>
          </Button>
        }
      />

      {/* Flat Navigation Tabs */}
      <div className="border-b border-[#E5EAF2] overflow-x-auto scrollbar-none">
        <div role="tablist" aria-label="Payment sections" className="flex items-center gap-1 min-w-max">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'ledger', label: 'Transactions' },
            { id: 'payouts', label: 'Pending queue' },
            { id: 'refunds', label: 'Refunds' },
            { id: 'methods', label: 'Payment methods' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-3 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#0052FF] text-[#091124] font-semibold'
                  : 'border-transparent text-[#526077] font-medium hover:text-[#091124]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Real Metrics Strip */}
      <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-[#E5EAF2]">
          <div className="p-5 sm:border-b lg:border-b-0 border-[#E5EAF2]">
            <p className="text-xs font-medium text-[#526077]">Total captured</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {isLoading ? '—' : fmtInr(totalCapturedAmount)}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">
              {capturedTxns.length} {capturedTxns.length === 1 ? 'paid order' : 'paid orders'}
            </p>
          </div>
          <div className="p-5 sm:border-b lg:border-b-0 border-[#E5EAF2]">
            <p className="text-xs font-medium text-[#526077]">Direct UPI</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {isLoading ? '—' : fmtInr(upiVolumeAmount)}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">{upiShare}% of captured</p>
          </div>
          <div className="p-5 sm:border-b lg:border-b-0 border-[#E5EAF2]">
            <p className="text-xs font-medium text-[#526077]">Cash and other</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {isLoading ? '—' : fmtInr(otherVolumeAmount)}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">{otherShare}% of captured</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">Pending collection</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#0052FF] tabular-nums">
              {isLoading ? '—' : fmtInr(inPayoutQueueAmount)}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">
              {pendingTxns.length} {pendingTxns.length === 1 ? 'order' : 'orders'} unpaid
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">Refunded / cancelled</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {isLoading ? '—' : fmtInr(totalRefundsAmount)}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">
              {refundedTxns.length} {refundedTxns.length === 1 ? 'order' : 'orders'} · {failedTxns.length} failed
            </p>
          </div>
        </div>
      </div>

      {/* Real Payment Methods & Settlement Info */}
      {(activeTab === 'overview' || activeTab === 'methods') && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#E5EAF2] bg-white p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#091124]">UPI &amp; counter QR</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                  storeVpa
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-[#FFF4ED] text-[#9A3412] border-[#FED7AA]'
                }`}>
                  {storeVpa ? 'Configured' : 'Not set'}
                </span>
              </div>
              <p className="text-xs text-[#526077]">
                {storeVpa ? `UPI ID: ${storeVpa}` : 'Add your store UPI ID to generate live payment QR codes.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => setShowCounterQr(true)}>
                <QrCode size={14} />
                <span>Counter QR</span>
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowSetupModal(true)}>
                Edit
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5EAF2] bg-white p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#091124]">Bank payout account</h2>
                <Building2 size={18} className="text-[#526077]" />
              </div>
              <p className="text-xs text-[#526077]">{bankSummary}</p>
              <p className="text-xs text-[#526077]">Standard gateway settlement cycle: T+1</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowSetupModal(true)}>
              {hasBankInfo ? 'Update account' : 'Connect bank account'}
            </Button>
          </div>

          <div className="rounded-2xl border border-[#E5EAF2] bg-white p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#091124]">Online gateways</h2>
                <ShieldCheck size={18} className="text-[#0052FF]" />
              </div>
              <p className="text-xs text-[#526077]">
                Connect Razorpay or Cashfree in Integrations or payment setup to accept cards and netbanking.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowSetupModal(true)}>
              Configure gateways
            </Button>
          </div>
        </section>
      )}

      {/* Transactions Ledger */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E5EAF2]">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-[#091124]">Transactions</h2>
            <span className="text-xs font-mono text-[#526077] tabular-nums">{filteredTransactions.length}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#526077]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order, customer, ref"
                className="h-10 pl-9 pr-3 w-56 rounded-xl border border-[#D5DCE8] bg-white text-xs text-[#091124] placeholder:text-[#64748B] focus:outline-none focus:border-[#0052FF]"
              />
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-[#EFF3F8] p-1">
              {(['all', 'upi', 'settled', 'pending'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterType(f)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    filterType === f ? 'bg-white text-[#091124] font-semibold' : 'text-[#526077] hover:text-[#091124]'
                  }`}
                >
                  {f === 'upi' ? 'UPI' : f}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F7F9FC] text-xs font-medium text-[#526077] border-b border-[#E5EAF2]">
                <th className="py-3 px-5">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF2]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 px-5 text-center text-sm text-[#526077]">
                    Loading transactions...
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center">
                    <CreditCard size={24} className="mx-auto text-[#0052FF] mb-2" />
                    <p className="text-sm font-semibold text-[#091124]">No payment records found</p>
                    <p className="text-xs text-[#526077] mt-1">
                      Orders and customer payments appear here automatically.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#0052FF]">
                      {txn.order_number}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#091124]">{txn.customer_name}</div>
                      <div className="text-xs font-mono text-[#526077]">{txn.customer_phone}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#334155]">{txn.method}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                          txn.status === 'captured'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : txn.status === 'pending'
                            ? 'bg-[#EFF5FF] text-[#0033A8] border-[#BFDBFE]'
                            : txn.status === 'refunded'
                            ? 'bg-[#F7F9FC] text-[#526077] border-[#E5EAF2]'
                            : 'bg-red-50 text-red-800 border-red-200'
                        }`}
                      >
                        {txn.status === 'captured' && <CheckCircle2 size={12} />}
                        {txn.status === 'pending' && <Clock size={12} />}
                        {txn.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#526077] tabular-nums whitespace-nowrap">
                      {txn.timestamp}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#091124] tabular-nums whitespace-nowrap">
                      {fmtInr(txn.gross_amount)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedTxn(txn)}
                        className="text-xs font-semibold text-[#0052FF] hover:underline cursor-pointer"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-[#F7F9FC] border-t border-[#E5EAF2] flex items-center justify-between text-xs text-[#526077]">
          <span className="tabular-nums">
            Showing {filteredTransactions.length} of {transactions.length}{' '}
            {transactions.length === 1 ? 'record' : 'records'}
          </span>
          <span>0% FeraSetu platform commission</span>
        </div>
      </section>

      {/* Transaction Details Modal */}
      {selectedTxn && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#091124]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedTxn(null)}
          onKeyDown={(e) => e.key === 'Escape' && setSelectedTxn(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#E5EAF2] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-[#E5EAF2]">
              <div>
                <h3 className="font-display text-base font-bold text-[#091124]">{selectedTxn.id}</h3>
                <p className="text-xs font-mono text-[#526077]">{selectedTxn.order_number}</p>
              </div>
              <button
                type="button"
                aria-label="Close transaction details"
                onClick={() => setSelectedTxn(null)}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#526077] hover:bg-[#EFF3F8]"
              >
                <X size={18} />
              </button>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#526077]">Customer</dt>
                <dd className="font-medium text-[#091124]">{selectedTxn.customer_name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526077]">Method</dt>
                <dd className="text-[#091124]">{selectedTxn.method}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526077]">Gross amount</dt>
                <dd className="font-semibold text-[#091124] tabular-nums">{fmtInr(selectedTxn.gross_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526077]">Platform fee</dt>
                <dd className="font-medium text-emerald-800 tabular-nums">₹0</dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E5EAF2]">
                <dt className="text-[#526077]">Net received</dt>
                <dd className="font-bold text-emerald-800 tabular-nums">{fmtInr(selectedTxn.net_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526077]">Reference</dt>
                <dd className="font-mono text-xs text-[#334155]">{selectedTxn.provider_ref}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526077]">Date</dt>
                <dd className="text-[#334155]">{selectedTxn.timestamp}</dd>
              </div>
            </dl>

            <div className="pt-2 flex justify-end">
              <Button type="button" variant="outline" size="default" onClick={() => setSelectedTxn(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {showCounterQr && (
        <CounterQrModal
          open={showCounterQr}
          onClose={() => setShowCounterQr(false)}
          storeUrl={getStorefrontUrl(user)}
          businessName={user?.business_name || user?.shop_name || user?.name || 'My Store'}
        />
      )}

      {showSetupModal && (
        <PaymentSetupModal open={showSetupModal} onClose={() => setShowSetupModal(false)} />
      )}

      {/* Keep RefreshCw referenced */}
      <span className="sr-only"><RefreshCw size={1} /></span>
    </div>
  );
}
