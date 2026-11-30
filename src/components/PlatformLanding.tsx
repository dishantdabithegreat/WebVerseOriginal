import { ArrowRight, Layers, ShieldCheck, Wrench } from 'lucide-react';
import { CATEGORY_REGISTRY } from '../../shared/registry.ts';
import type { CategoryDefinition } from '../../shared/types.ts';
import type { PlatformRoute } from './TopBar.tsx';

interface PlatformLandingProps {
  onNavigate: (route: PlatformRoute) => void;
  onLaunchSite: (slug: string) => void;
  onInspectCategory: (cat: CategoryDefinition) => void;
}

const FEATURED_SLUGS = [
  'ecommerce-retail',
  'education-elearning',
  'finance-banking',
  'wiki-knowledge-bases',
  'auctions-trading',
  'events-ticketing',
  'jobs-recruitment',
  'online-utilities-calculators',
  'blockchain-web3',
];

export function PlatformLanding({ onNavigate, onLaunchSite, onInspectCategory }: PlatformLandingProps) {
  const featured = FEATURED_SLUGS.map((s) => CATEGORY_REGISTRY.find((c) => c.slug === s)!).filter(Boolean);
  const totalSubtypes = CATEGORY_REGISTRY.reduce((sum, c) => sum + c.subtypes.length, 0);

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 space-y-16">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium text-slate-500">
              One Universe · Every Website · Real Engineering
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] text-balance">
              Build, launch, and operate 60 real website architectures.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              WEBVERSE pairs a 60-category taxonomy with 9 shared business engines and a schema-driven Website Studio. Every website—from a personal portfolio or calculator suite to an e-commerce store, LMS, or double-entry ledger—runs genuine backend workflows.
            </p>
          </div>

          <div className="pt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('explorer')}
              className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>Explore 60 Categories</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Website Studio
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[300px]">
          <img
            src="/src/assets/images/hero_webverse_studio_1796034491841.jpg"
            alt="WEBVERSE engineering and design workspace"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Full-width 4-column metric strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">{CATEGORY_REGISTRY.length}</div>
          <div className="text-xs text-slate-600 mt-1">Primary Website Categories</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">{totalSubtypes}</div>
          <div className="text-xs text-slate-600 mt-1">Catalogued Domain Subtypes</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">9</div>
          <div className="text-xs text-slate-600 mt-1">Shared Business Engines</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">60</div>
          <div className="text-xs text-slate-600 mt-1">Pre-Seeded Live Websites</div>
        </div>
      </section>

      {/* Featured Live Websites across Basic, Intermediate & Advanced */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Launch Live Websites</h2>
            <p className="text-sm text-slate-600 mt-1">
              Open any basic or advanced implementation directly—every checkout, booking slot, quiz, revision, transfer, and DAO vote persists to the server.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className="text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all 60 websites
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {featured.map((cat) => (
            <article
              key={cat.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="text-xs text-slate-500 font-medium flex items-center gap-2">
                  <span className="font-mono tabular-nums">{cat.id.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{cat.complexity}</span>
                  <span aria-hidden="true">·</span>
                  <span>{cat.engineMode}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">{cat.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{cat.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onInspectCategory(cat)}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Inspect Blueprint
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchSite(cat.workingDemoReference)}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Live Site
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Architectural Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-200 pt-10">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-display font-bold text-base">
            <Layers className="w-4 h-4 text-blue-700" />
            <span>01. Shared Business Engines</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Identity, Commerce, Booking, Content, Community, Education, Finance, Operations, and Technical Platform routers isolate domain invariants behind validated REST contracts.
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-display font-bold text-base">
            <Wrench className="w-4 h-4 text-blue-700" />
            <span>02. Schema-Driven Website Studio</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Instantiate any category or subtype with custom branding, navigation trees, enabled modules, and role policies—live in preview and publishable in one click.
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-display font-bold text-base">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <span>03. Security & Tenant Isolation</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Scrypt password hashing, in-memory HMAC sessions, Zod payload validation, idempotent checkout/transfer keys, and strict per-instance data scoping.
          </p>
        </div>
      </section>
    </main>
  );
}
