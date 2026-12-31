import { createContext, useContext, type ReactNode } from 'react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import LanguageSuggestionBanner from '../LanguageSuggestionBanner';
import PublicSmoothScroll from './PublicSmoothScroll';

const PublicLayoutContext = createContext(false);

interface PublicLayoutProps {
  children: ReactNode;
}

export default function PublicLayout({ children }: PublicLayoutProps) {
  const isAlreadyInsidePublicLayout = useContext(PublicLayoutContext);

  if (isAlreadyInsidePublicLayout) {
    return <>{children}</>;
  }

  return (
    <PublicLayoutContext.Provider value={true}>
      <PublicSmoothScroll>
        <div className="min-h-screen flex flex-col bg-white text-[#0F172A] font-sans">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:bg-[#1D4ED8] focus:text-white focus:px-4 focus:py-2 focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-white"
          >
            Skip to main content
          </a>
          <PublicNavbar />
          <main id="main-content" tabIndex={-1} className="flex-grow focus:outline-none">
            {children}
          </main>
          <LanguageSuggestionBanner />
          <PublicFooter />
        </div>
      </PublicSmoothScroll>
    </PublicLayoutContext.Provider>
  );
}
