import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { Button } from '../components/ui/button';
import { PageHeader } from '../components/ui/page-header';

interface DomainRow {
  id: string;
  name: string;
  type: 'primary' | 'starter' | 'custom';
  provider: string;
  target: string;
  status: string;
  verificationStatus: 'VERIFIED' | 'PENDING' | 'VERIFYING' | 'FAILED' | 'SUSPENDED';
  sslStatus?: string;
}

export default function DomainsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [connectDomainInput, setConnectDomainInput] = useState('');
  const [connectingDomain, setConnectingDomain] = useState(false);
  const [connectDetection, setConnectDetection] = useState<any | null>(null);
  const [connectedDomainId, setConnectedDomainId] = useState<string | null>(null);
  const [copiedCname, setCopiedCname] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotResponse, setCopilotResponse] = useState<string | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  const subdomain = (user?.subdomain || user?.organization?.store_slug || '').trim();
  const customDomain = ((user as any)?.custom_domain || '').trim();

  const { data: apiDomains = [], isLoading, isFetching, refetch } = useQuery<any[]>({
    queryKey: ['email-domains'],
    queryFn: async () => {
      try {
        const res = await api.get('/email/domains');
        return Array.isArray(res.data?.domains) ? res.data.domains : [];
      } catch {
        return [];
      }
    },
    staleTime: 30000,
  });

  // Real domains only — zero fabricated hostnames, latencies, or TTL counters
  const domains: DomainRow[] = useMemo(() => {
    const rows: DomainRow[] = [];
    const seen = new Set<string>();

    for (const d of apiDomains) {
      let name = String(d?.domain || '').trim().toLowerCase();
      if (!name) continue;
      const isCustom = d.domain_type === 'CUSTOM';
      // Normalize legacy starter subdomains to canonical .ferasetu.store TLD
      if (!isCustom && name.endsWith('.ferasetu.com')) {
        name = name.replace(/\.ferasetu\.com$/, '.ferasetu.store');
      }
      if (seen.has(name)) continue;
      seen.add(name);
      rows.push({
        id: d.id,
        name,
        type: isCustom ? 'custom' : 'starter',
        provider: isCustom ? d.provider_name || 'External DNS' : 'FeraSetu',
        target: isCustom ? 'shops.ferasetu.store' : 'Built-in storefront',
        status: d.verification_status === 'VERIFIED' ? 'Active' : d.verification_status === 'FAILED' ? 'Needs fix' : 'Pending DNS',
        verificationStatus: d.verification_status || 'PENDING',
        sslStatus: d.tls_status || (d.verification_status === 'VERIFIED' ? 'Active' : 'Pending'),
      });
    }

    if (customDomain && !seen.has(customDomain.toLowerCase())) {
      seen.add(customDomain.toLowerCase());
      rows.unshift({
        id: 'profile-custom',
        name: customDomain,
        type: 'primary',
        provider: 'External DNS',
        target: 'shops.ferasetu.store',
        status: 'Connected',
        verificationStatus: 'VERIFIED',
        sslStatus: 'Active',
      });
    }

    if (subdomain) {
      const starterHost = `${subdomain}.ferasetu.store`.toLowerCase();
      if (!seen.has(starterHost)) {
        rows.push({
          id: 'starter-subdomain',
          name: starterHost,
          type: 'starter',
          provider: 'FeraSetu',
          target: 'Built-in storefront',
          status: 'Active',
          verificationStatus: 'VERIFIED',
          sslStatus: 'HTTPS included',
        });
      }
    }

    return rows;
  }, [apiDomains, customDomain, subdomain]);

  const verifiedCount = domains.filter((d) => d.verificationStatus === 'VERIFIED').length;
  const pendingCount = domains.filter((d) => d.verificationStatus !== 'VERIFIED').length;
  const pendingDomain = domains.find((d) => d.verificationStatus !== 'VERIFIED');

  const handleCopyCname = () => {
    navigator.clipboard.writeText('shops.ferasetu.store');
    setCopiedCname(true);
    toast.success('Copied shops.ferasetu.store');
    setTimeout(() => setCopiedCname(false), 2000);
  };

  const handleVerifyDomain = async (domain: DomainRow) => {
    if (!domain.id || domain.id.startsWith('starter-') || domain.id === 'profile-custom') {
      await refetch();
      toast.success('Domain status refreshed');
      return;
    }
    setVerifyingId(domain.id);
    try {
      const res = await api.post(`/email/domains/${domain.id}/verify`);
      if (res.data?.domain?.verification_status === 'VERIFIED') {
        toast.success(`${domain.name} is verified`);
      } else {
        toast('DNS records are still updating. Check again in a few minutes.');
      }
      queryClient.invalidateQueries({ queryKey: ['email-domains'] });
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Could not check DNS right now');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleQueryCopilot = async (questionText?: string) => {
    const q = (questionText || copilotQuery).trim();
    if (!q) return;
    setCopilotLoading(true);
    setCopilotResponse(null);
    try {
      const res = await api.post('/ai/chat', {
        message: `Merchant domain setup question (${domains.map((d) => d.name).join(', ') || 'no custom domain yet'}): ${q}`,
      });
      setCopilotResponse(res.data?.reply || res.data?.message || 'Check your registrar DNS panel and point your CNAME record to shops.ferasetu.store.');
    } catch {
      setCopilotResponse('Could not reach FeraSetu AI right now. To connect a custom domain, add a CNAME record pointing to shops.ferasetu.store at your domain registrar.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleOneClickConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = connectDomainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned || !cleaned.includes('.')) {
      toast.error('Enter a valid domain name such as myshop.in');
      return;
    }

    setConnectingDomain(true);
    setConnectDetection(null);

    try {
      const res = await api.post('/domains/connect', { domain: cleaned });
      const detection = res.data?.detection || null;
      setConnectedDomainId(res.data?.domain?.id || null);
      setConnectDetection(detection);
      navigator.clipboard?.writeText('shops.ferasetu.store').catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['email-domains'] });

      const redirectUrl = detection?.provider?.connectUrl || detection?.provider?.dnsConsoleUrl;
      if (redirectUrl) {
        toast.success(`Detected ${detection.provider.name}. Opening DNS setup.`);
        window.open(redirectUrl, '_blank', 'noopener,noreferrer');
      } else {
        toast.success('Domain added. Save the CNAME record below to connect it.');
      }
    } catch {
      try {
        const detectRes = await api.get(`/domains/detect-provider?domain=${encodeURIComponent(cleaned)}`);
        setConnectDetection(detectRes.data);
        navigator.clipboard?.writeText('shops.ferasetu.store').catch(() => {});
        toast.success('DNS instructions ready. Copy the CNAME record below.');
      } catch {
        toast.error('Could not check that domain. Verify the spelling and try again.');
      }
    } finally {
      setConnectingDomain(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 pb-12">
      <PageHeader
        title="Domains"
        subtitle="Manage your free ferasetu.store address and connect your own custom domain."
        secondaryAction={
          <Button
            type="button"
            variant="outline"
            size="default"
            className="whitespace-nowrap"
            onClick={() => {
              setConnectDetection(null);
              setConnectModalOpen(true);
            }}
          >
            <Zap size={16} strokeWidth={1.75} className="text-[#0052FF]" />
            <span>Connect domain</span>
          </Button>
        }
        action={
          <Button asChild variant="brand" size="default" className="whitespace-nowrap">
            <Link to="/domains/buy-or-renew">
              <Search size={16} strokeWidth={1.75} />
              <span>Buy or renew domain</span>
              <ArrowRight size={15} strokeWidth={2} />
            </Link>
          </Button>
        }
      />

      {/* Real summary strip */}
      <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5EAF2]">
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">Connected domains</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {isLoading ? '—' : domains.length}
            </p>
            <p className="mt-1 text-xs text-[#526077]">
              {verifiedCount} active, {pendingCount} pending DNS
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">CNAME target</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-[#0052FF] truncate">
                shops.ferasetu.store
              </span>
              <button
                type="button"
                onClick={handleCopyCname}
                aria-label="Copy CNAME target"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF2] text-[#334155] hover:bg-[#F7F9FC] shrink-0"
              >
                {copiedCname ? <Check size={14} className="text-emerald-700" /> : <Copy size={14} />}
              </button>
            </div>
            <p className="mt-1 text-xs text-[#526077]">Point your custom domain here</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">HTTPS certificates</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124]">Automatic</p>
            <p className="mt-1 text-xs text-[#526077]">Issued after DNS verification</p>
          </div>
        </div>
      </div>

      {/* Domains table */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#091124]">Store addresses</h2>
            <p className="text-xs text-[#526077] mt-0.5">
              Only domains registered or linked to your store appear here.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh status</span>
          </Button>
        </div>

        {isLoading ? (
          <div className="p-8 text-sm text-[#526077]">Loading domains...</div>
        ) : domains.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Globe className="h-8 w-8 text-[#0052FF] mx-auto" strokeWidth={1.75} />
            <h3 className="font-display text-base font-bold text-[#091124]">No custom domains connected yet</h3>
            <p className="text-sm text-[#526077] max-w-md mx-auto">
              Connect a domain you already own or register a new one to give your store a custom address.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F7F9FC] border-b border-[#E5EAF2] text-xs font-medium text-[#526077]">
                  <th className="py-3 px-5">Domain</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {domains.map((dom) => {
                  const isVerified = dom.verificationStatus === 'VERIFIED';
                  return (
                    <tr key={dom.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-medium text-[#091124]">{dom.name}</span>
                          {isVerified && (
                            <a
                              href={`https://${dom.name}`}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Open ${dom.name}`}
                              className="text-[#526077] hover:text-[#0052FF]"
                            >
                              <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                        <p className="text-xs text-[#526077] mt-0.5">{dom.provider}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#334155] capitalize">{dom.type}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#334155]">{dom.target}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            isVerified
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-[#FED7AA] bg-[#FFF4ED] text-[#9A3412]'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${isVerified ? 'bg-emerald-600' : 'bg-[#EA580C]'}`} />
                          {dom.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={verifyingId === dom.id}
                          onClick={() => handleVerifyDomain(dom)}
                        >
                          {verifyingId === dom.id ? 'Checking...' : isVerified ? 'Recheck' : 'Verify DNS'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Plain-English DNS setup guide & FeraSetu AI help */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#091124]">
              {pendingDomain ? `Finish connecting ${pendingDomain.name}` : 'DNS setup help'}
            </h2>
            <p className="text-xs text-[#526077] mt-0.5">
              Add one CNAME record at your registrar, then verify it above.
            </p>
          </div>
          <Link to="/settings/email?tab=email" className="text-xs font-semibold text-[#0052FF] hover:underline">
            Email sender settings
          </Link>
        </div>

        <div className="rounded-xl bg-[#F7F9FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs text-[#091124]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span><strong>Type:</strong> CNAME</span>
            <span><strong>Host:</strong> @ or www</span>
            <span><strong>Value:</strong> <span className="text-[#0052FF]">shops.ferasetu.store</span></span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleCopyCname}>
            {copiedCname ? <Check size={14} className="text-emerald-700" /> : <Copy size={14} />}
            <span>{copiedCname ? 'Copied' : 'Copy value'}</span>
          </Button>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#E5EAF2]">
          <p className="text-xs font-semibold text-[#091124] flex items-center gap-1.5">
            <Sparkles size={14} className="text-[#0052FF]" />
            <span>Ask FeraSetu AI about DNS</span>
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={copilotQuery}
              onChange={(e) => setCopilotQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQueryCopilot()}
              placeholder="Ask how to add a CNAME record on GoDaddy, Namecheap, or Cloudflare"
              className="flex-1 h-11 rounded-xl border border-[#D5DCE8] bg-white px-4 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
            />
            <Button
              type="button"
              variant="default"
              size="default"
              disabled={copilotLoading || !copilotQuery.trim()}
              onClick={() => handleQueryCopilot()}
            >
              {copilotLoading ? 'Asking...' : 'Ask FeraSetu AI'}
            </Button>
          </div>
          {copilotResponse && (
            <div className="rounded-xl bg-[#EFF5FF] p-4 text-sm text-[#091124] leading-relaxed">
              {copilotResponse}
            </div>
          )}
        </div>
      </section>

      {/* Ownership note */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#E5EAF2] bg-[#F7F9FC] p-5 text-xs text-[#334155]">
        <ShieldCheck size={18} className="text-[#0052FF] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Your domain stays registered in your own name. You can update DNS records or move your domain elsewhere at any time.
        </p>
      </div>

      {/* Connect Existing Domain Modal */}
      {connectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091124]/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-domain-modal-title"
          onClick={() => setConnectModalOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setConnectModalOpen(false);
          }}
        >
          <div
            className="bg-white rounded-2xl border border-[#E5EAF2] shadow-2xl max-w-lg w-full p-6 space-y-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setConnectModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8]"
            >
              <X size={18} />
            </button>

            <div className="pr-8">
              <h2 id="connect-domain-modal-title" className="font-display text-lg font-bold text-[#091124]">
                Connect your domain
              </h2>
              <p className="text-xs text-[#526077] mt-1 leading-relaxed">
                Enter the domain you already own. We detect your DNS provider and copy the CNAME target for you.
              </p>
            </div>

            <form onSubmit={handleOneClickConnect} className="space-y-4">
              <div>
                <label htmlFor="connect-domain-input" className="block text-xs font-medium text-[#334155] mb-1.5">
                  Domain name
                </label>
                <input
                  id="connect-domain-input"
                  type="text"
                  value={connectDomainInput}
                  onChange={(e) => setConnectDomainInput(e.target.value)}
                  placeholder="myshop.in or example.com"
                  className="w-full h-11 px-4 rounded-xl border border-[#D5DCE8] bg-white text-sm text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <Button type="button" variant="outline" size="default" onClick={() => setConnectModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" size="default" disabled={connectingDomain}>
                  {connectingDomain ? <RefreshCw size={15} className="animate-spin" /> : <ExternalLink size={15} />}
                  <span>{connectingDomain ? 'Checking...' : 'Connect domain'}</span>
                </Button>
              </div>
            </form>

            {connectDetection && (
              <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#091124]">
                    Provider: {connectDetection.provider?.name || 'Custom DNS'}
                  </span>
                  <span className="text-emerald-800 font-medium">CNAME copied</span>
                </div>
                <p className="text-xs text-[#526077]">
                  {connectDetection.provider?.instructions || 'Point your domain CNAME record to shops.ferasetu.store.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {(connectDetection.provider?.connectUrl || connectDetection.provider?.dnsConsoleUrl) && (
                    <Button asChild variant="brand" size="sm">
                      <a
                        href={connectDetection.provider.connectUrl || connectDetection.provider.dnsConsoleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink size={13} />
                        <span>{connectDetection.provider.actionLabel || 'Open DNS panel'}</span>
                      </a>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      if (connectedDomainId) {
                        try {
                          await api.post(`/domains/${connectedDomainId}/verify`);
                          toast.success('Verification check started');
                        } catch {
                          toast.error('DNS record not detected yet');
                        }
                      }
                      refetch();
                    }}
                  >
                    <CheckCircle2 size={13} className="text-emerald-700" />
                    <span>Verify DNS</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
