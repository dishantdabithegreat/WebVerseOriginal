import { useState } from 'react';
import type { CategoryDefinition } from '../shared/types.ts';
import { AuthProvider } from './context/AuthContext.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CategoryExplorer } from './components/CategoryExplorer.tsx';
import { DeveloperPortal } from './components/DeveloperPortal.tsx';
import { LiveSiteRunner } from './components/LiveSiteRunner.tsx';
import { PlatformLanding } from './components/PlatformLanding.tsx';
import { type PlatformRoute, TopBar } from './components/TopBar.tsx';
import { WebsiteStudio } from './components/WebsiteStudio.tsx';

function WebverseAppShell() {
  const [route, setRoute] = useState<PlatformRoute>('home');
  const [activeSiteSlug, setActiveSiteSlug] = useState<string>('demo-ecommerce-retail');
  const [inspectedCategory, setInspectedCategory] = useState<CategoryDefinition | null>(null);
  const [studioSeedCategory, setStudioSeedCategory] = useState<CategoryDefinition | null>(null);

  const handleLaunchSite = (slug: string) => {
    setActiveSiteSlug(slug);
    setRoute('site');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCustomizeInStudio = (cat: CategoryDefinition) => {
    setStudioSeedCategory(cat);
    setRoute('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectCategory = (cat: CategoryDefinition) => {
    setInspectedCategory(cat);
    setRoute('explorer');
  };

  if (route === 'site') {
    return (
      <>
        <LiveSiteRunner
          slug={activeSiteSlug}
          onBack={() => setRoute('explorer')}
          onSwitchSite={handleLaunchSite}
          onCustomizeInStudio={handleCustomizeInStudio}
        />
        <AuthModal />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar activeRoute={route} onNavigate={setRoute} />

      <div className="flex-1">
        {route === 'home' && (
          <PlatformLanding
            onNavigate={setRoute}
            onLaunchSite={handleLaunchSite}
            onInspectCategory={handleInspectCategory}
          />
        )}
        {route === 'explorer' && (
          <CategoryExplorer
            selectedCategory={inspectedCategory}
            onSelectCategory={setInspectedCategory}
            onLaunchSite={handleLaunchSite}
            onCustomizeInStudio={handleCustomizeInStudio}
          />
        )}
        {route === 'studio' && (
          <WebsiteStudio initialCategory={studioSeedCategory} onLaunchSite={handleLaunchSite} />
        )}
        {route === 'admin' && <AdminDashboard onLaunchSite={handleLaunchSite} />}
        {route === 'developer' && <DeveloperPortal />}
      </div>

      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>WEBVERSE — One Universe. Every Website. Real Engineering.</div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setRoute('explorer')} className="hover:text-slate-900 cursor-pointer">
              60 Categories
            </button>
            <button type="button" onClick={() => setRoute('studio')} className="hover:text-slate-900 cursor-pointer">
              Website Studio
            </button>
            <button type="button" onClick={() => setRoute('developer')} className="hover:text-slate-900 cursor-pointer">
              API Explorer
            </button>
          </div>
        </div>
      </footer>

      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WebverseAppShell />
    </AuthProvider>
  );
}
