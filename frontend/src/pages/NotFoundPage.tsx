import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Home, LayoutDashboard, Search } from 'lucide-react';
import PublicLayout from '../components/public/PublicLayout';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';

export default function NotFoundPage() {
  const location = useLocation();

  return (
    <PublicLayout>
      <SEO
        title="Page not found • FeraSetu"
        description="The page you requested could not be found."
        noindex
      />
      <section className="bg-[#F7F9FC] bg-grid-architect py-24 lg:py-32">
        <div className="mx-auto max-w-xl px-6 text-center space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EFF5FF] text-[#0052FF]">
            <Search className="h-8 w-8" strokeWidth={1.75} />
          </div>
          <p className="font-mono text-sm font-semibold text-[#EA580C]">404</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#091124]">
            That shelf is empty
          </h1>
          <p className="text-[16px] text-[#526077] leading-relaxed">
            No page exists at <span className="font-mono text-[#091124]">{location.pathname}</span>. Head back home or open your merchant dashboard.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button asChild size="lg" variant="default">
              <Link to="/">
                <Home className="h-4 w-4" strokeWidth={2} />
                <span>Back home</span>
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/dashboard">
                <LayoutDashboard className="h-4 w-4" strokeWidth={2} />
                <span>Open dashboard</span>
              </Link>
            </Button>
          </div>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526077] hover:text-[#0052FF] transition-colors pt-2"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            <span>Go to previous page</span>
          </button>
        </div>
      </section>
    </PublicLayout>
  );
}
