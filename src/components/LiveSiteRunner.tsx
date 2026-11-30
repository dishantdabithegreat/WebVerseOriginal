import { useEffect, useState } from 'react';
import { ArrowLeft, Sliders } from 'lucide-react';
import { CATEGORY_REGISTRY } from '../../shared/registry.ts';
import type { CategoryDefinition, WebsiteManifest } from '../../shared/types.ts';
import { api, ApiError } from '../lib/api.ts';
import { BookingAndEducationSite } from './sites/BookingAndEducationSite.tsx';
import { CommerceAndAuctionSite } from './sites/CommerceAndAuctionSite.tsx';
import { CommunityMediaSite } from './sites/CommunityMediaSite.tsx';
import { ContentSite } from './sites/ContentSite.tsx';
import { FinanceAndOpsSite } from './sites/FinanceAndOpsSite.tsx';
import { TechPlatformSite } from './sites/TechPlatformSite.tsx';

interface LiveSiteRunnerProps {
  slug: string;
  onBack: () => void;
  onSwitchSite: (slug: string) => void;
  onCustomizeInStudio: (cat: CategoryDefinition) => void;
}

const DARK_THEME_SLUGS = new Set([
  'video-streaming',
  'music-audio',
  'gaming-esports',
  'developer-platforms',
  'cybersecurity-privacy',
  'blockchain-web3',
]);

const WARM_EDITORIAL_SLUGS = new Set([
  'news-journalism',
  'books-reading',
  'design-architecture',
  'photography-creative-media',
  'religious-cultural',
  'weddings-personal-events',
]);

export function LiveSiteRunner({ slug, onBack, onSwitchSite, onCustomizeInStudio }: LiveSiteRunnerProps) {
  const [instance, setInstance] = useState<WebsiteManifest | null>(null);
  const [category, setCategory] = useState<CategoryDefinition | null>(null);
  const [activeSection, setActiveSection] = useState('primary');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getInstance(slug);
        if (active) {
          setInstance(res.instance);
          setCategory(res.category);
          setActiveSection(res.instance.navigation[0]?.section || 'primary');
        }
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.message : 'Unable to load website.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10">
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </main>
    );
  }

  if (error || !instance || !category) {
    return (
      <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 space-y-4">
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error || 'Website instance could not be loaded.'}
        </div>
        <button type="button" onClick={onBack} className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
          Return to Explorer
        </button>
      </main>
    );
  }

  const isDark = DARK_THEME_SLUGS.has(category.slug);
  const isWarm = WARM_EDITORIAL_SLUGS.has(category.slug);
  const isNews = category.slug === 'news-journalism';

  const fontStyle =
    instance.branding.fontFamily === 'JetBrains Mono'
      ? 'var(--font-mono)'
      : instance.branding.fontFamily === 'DM Sans'
        ? 'var(--font-sans)'
        : 'var(--font-display)';

  const primaryCtaLabel =
    instance.engineMode === 'commerce'
      ? 'View Bag'
      : instance.engineMode === 'auction'
        ? 'Bid Floor'
        : instance.engineMode === 'booking'
          ? 'Book Slot'
          : instance.engineMode === 'education'
            ? 'My Progress'
            : instance.engineMode === 'finance'
              ? 'New Transfer'
              : instance.engineMode === 'operations'
                ? 'Submit Request'
                : instance.engineMode === 'platform'
                  ? 'API & Keys'
                  : 'Create New';

  const primaryCtaSection =
    instance.engineMode === 'commerce' || instance.engineMode === 'education' || instance.engineMode === 'operations' || instance.engineMode === 'platform'
      ? 'secondary'
      : instance.engineMode === 'content' || instance.engineMode === 'community'
        ? 'manage'
        : 'primary';

  return (
    <div
      className={`min-h-screen ${
        isDark ? 'bg-slate-950 text-slate-100' : isWarm ? 'bg-[#FBF9F5] text-stone-900' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Compact WEBVERSE Studio Switcher Bar */}
      <div className="bg-slate-900 text-slate-200 border-b border-slate-800">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Explorer</span>
            </button>
            <span className="text-slate-600" aria-hidden="true">/</span>
            <span className="text-slate-400 truncate hidden sm:inline">
              {category.id.toUpperCase()} · {category.name}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Switch live website category"
              value={category.slug}
              onChange={(e) => onSwitchSite(`demo-${e.target.value}`)}
              className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white max-w-[210px]"
            >
              {CATEGORY_REGISTRY.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.id.toUpperCase()} · {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onCustomizeInStudio(category)}
              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3 h-3" />
              <span>Customize</span>
            </button>
          </div>
        </div>
      </div>

      {/* Authentic Brand Header (Strict 3-Zone Contract) */}
      <header
        className={`border-b ${
          isDark
            ? 'bg-slate-900/90 border-slate-800'
            : isWarm
              ? 'bg-[#FBF9F5] border-stone-200'
              : 'bg-white border-slate-200'
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveSection('primary')}
            className={`text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer ${
              isDark ? 'text-white' : isWarm ? 'text-stone-900' : 'text-slate-900'
            }`}
            style={{ fontFamily: fontStyle }}
          >
            {instance.name}
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {instance.navigation.map((nav) => (
              <button
                key={nav.label}
                type="button"
                onClick={() => setActiveSection(nav.section)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeSection === nav.section
                    ? isDark
                      ? 'text-white'
                      : 'text-slate-900'
                    : isDark
                      ? 'text-slate-400 border-transparent hover:text-white'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
                style={{ borderColor: activeSection === nav.section ? instance.branding.primaryColor : 'transparent' }}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setActiveSection(primaryCtaSection)}
            style={{ backgroundColor: instance.branding.primaryColor }}
            className="hidden sm:inline-flex px-3.5 py-2 text-xs font-semibold text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
          >
            {primaryCtaLabel}
          </button>
        </div>
      </header>

      <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-7 space-y-7">
        {instance.settings.simulationNotice && (
          <div
            className={`p-3 rounded-xl border text-xs ${
              isDark
                ? 'bg-amber-950/40 border-amber-800/60 text-amber-200'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            Educational Engineering Simulation: Demonstrates real domain workflows, state validation, and audit rules without real financial, clinical, or legal execution.
          </div>
        )}

        {/* Domain-Tailored Masthead / Hero Banner */}
        {isNews ? (
          <section className="border-y border-stone-300 py-5 text-center space-y-1.5">
            <div className="text-xs tracking-widest uppercase text-stone-500">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · Digital Broadsheet Edition
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 text-balance" style={{ fontFamily: fontStyle }}>
              {instance.name}
            </h1>
            <p className="text-sm text-stone-600 max-w-2xl mx-auto">{instance.tagline}</p>
          </section>
        ) : (
          <section
            className={`rounded-xl border p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
              isDark
                ? 'bg-slate-900 border-slate-800'
                : isWarm
                  ? 'bg-[#F5F1E9] border-stone-200'
                  : 'bg-white border-slate-200'
            }`}
          >
            <div className="space-y-1.5 max-w-3xl">
              <div className={`text-xs font-medium ${isDark ? 'text-slate-400' : isWarm ? 'text-stone-500' : 'text-slate-500'}`}>
                {category.name} · {instance.subtypeSlug.replace(/-/g, ' ')}
              </div>
              <h1
                className={`text-2xl sm:text-3xl font-bold tracking-tight text-balance ${
                  isDark ? 'text-white' : isWarm ? 'text-stone-900' : 'text-slate-900'
                }`}
                style={{ fontFamily: fontStyle }}
              >
                {instance.name}
              </h1>
              <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : isWarm ? 'text-stone-600' : 'text-slate-600'}`}>
                {instance.tagline}
              </p>
            </div>

            {instance.branding.heroImage && (
              <div className="w-full lg:w-72 h-32 rounded-lg overflow-hidden border border-black/10 shrink-0">
                <img
                  src={instance.branding.heroImage}
                  alt={`${instance.name} preview`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </section>
        )}

        {/* Domain-Authentic Interactive Website Engines */}
        {(instance.engineMode === 'commerce' || instance.engineMode === 'auction') && (
          <CommerceAndAuctionSite instance={instance} category={category} activeSection={activeSection} />
        )}
        {(instance.engineMode === 'booking' || instance.engineMode === 'education') && (
          <BookingAndEducationSite instance={instance} category={category} activeSection={activeSection} />
        )}
        {instance.engineMode === 'content' && (
          <ContentSite instance={instance} category={category} activeSection={activeSection} />
        )}
        {instance.engineMode === 'community' && (
          <CommunityMediaSite instance={instance} category={category} activeSection={activeSection} />
        )}
        {(instance.engineMode === 'finance' || instance.engineMode === 'operations') && (
          <FinanceAndOpsSite instance={instance} category={category} activeSection={activeSection} />
        )}
        {instance.engineMode === 'platform' && (
          <TechPlatformSite
            instance={instance}
            category={category}
            activeSection={activeSection}
            onSwitchSite={onSwitchSite}
          />
        )}
      </main>
    </div>
  );
}
