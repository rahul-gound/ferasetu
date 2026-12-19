import { type ReactNode } from 'react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import LanguageSuggestionBanner from '../LanguageSuggestionBanner';
import PublicSmoothScroll from './PublicSmoothScroll';

interface PublicLayoutProps {
  children: ReactNode;
}

export default function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <PublicSmoothScroll>
      <div className="min-h-screen flex flex-col bg-white text-[#091124] font-sans">
        <PublicNavbar />
        <main className="flex-grow">{children}</main>
        <LanguageSuggestionBanner />
        <PublicFooter />
      </div>
    </PublicSmoothScroll>
  );
}
