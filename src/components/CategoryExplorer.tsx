import { useEffect, useState } from 'react';
import { ExternalLink, Search, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORY_GROUPS, CATEGORY_REGISTRY } from '../../shared/registry.ts';
import type { CategoryDefinition } from '../../shared/types.ts';
import { api } from '../lib/api.ts';

interface CategoryExplorerProps {
  selectedCategory: CategoryDefinition | null;
  onSelectCategory: (cat: CategoryDefinition | null) => void;
  onLaunchSite: (slug: string) => void;
  onCustomizeInStudio: (cat: CategoryDefinition) => void;
}

const COMPLEXITY_OPTIONS = ['all', 'basic', 'intermediate', 'advanced'] as const;
const MODULE_OPTIONS = ['all', 'identity', 'commerce', 'booking', 'content', 'community', 'media', 'search', 'communication', 'operations'] as const;

export function CategoryExplorer({
  selectedCategory,
  onSelectCategory,
  onLaunchSite,
  onCustomizeInStudio,
}: CategoryExplorerProps) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [complexity, setComplexity] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [categories, setCategories] = useState<CategoryDefinition[]>(CATEGORY_REGISTRY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getCategories({ q: query, group, complexity, module: moduleFilter });
        if (active) setCategories(res);
      } catch (err) {
        if (active) setError((err as Error).message || 'Failed to load categories.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [query, group, complexity, moduleFilter]);

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Website Category Registry</h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse all 60 website categories and {CATEGORY_REGISTRY.reduce((s, c) => s + c.subtypes.length, 0)} subtypes—from basic portfolios and calculators to full multi-engine platforms.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search categories, subtypes, features..."
            aria-label="Search website categories"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-blue-700"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setGroup('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              group === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Groups (60)
          </button>
          {CATEGORY_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                group === g ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span className="font-medium text-slate-600">Complexity:</span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {COMPLEXITY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setComplexity(opt)}
                  className={`px-2.5 py-1 rounded text-xs font-medium capitalize cursor-pointer whitespace-nowrap ${
                    complexity === opt ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="module-filter" className="font-medium text-slate-600">
              Shared Engine:
            </label>
            <select
              id="module-filter"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 capitalize"
            >
              {MODULE_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m === 'all' ? 'All Engines' : m}
                </option>
              ))}
            </select>
          </div>

          <span className="ml-auto font-mono text-xs text-slate-500 tabular-nums">
            Showing {categories.length} of 60 categories
          </span>
        </div>
      </div>

      {/* States */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-52 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">No categories match your filters</p>
          <p className="text-sm text-slate-600">Clear your search query or reset filters to view all 60 website blueprints.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setGroup('all');
              setComplexity('all');
              setModuleFilter('all');
            }}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <article
              key={cat.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div className="space-y-2">
                <div className="text-xs text-slate-500 font-medium flex items-center gap-2">
                  <span className="font-mono tabular-nums">{cat.id.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{cat.complexity}</span>
                  <span aria-hidden="true">·</span>
                  <span>{cat.subtypes.length} subtypes</span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900">{cat.name}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{cat.description}</p>
                <div className="pt-1 text-xs text-slate-500">
                  Engines: {cat.sharedModulesRequired.join(' · ')}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Blueprint & Subtypes
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCustomizeInStudio(cat)}
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchSite(cat.workingDemoReference)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Live Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Blueprint Inspector Modal */}
      {selectedCategory && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs text-slate-500 font-medium flex items-center gap-2">
                  <span className="font-mono tabular-nums">{selectedCategory.id.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedCategory.group}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{selectedCategory.complexity}</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">{selectedCategory.name}</h2>
                <p className="text-sm text-slate-600 mt-1">{selectedCategory.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                aria-label="Close blueprint modal"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedCategory.regulatedSimulation && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                Educational Engineering Simulation: Designed for realistic workflow and architecture demonstration. Does not store real financial credentials, PHI, or certified legal records.
              </div>
            )}

            {/* Subtypes */}
            <div className="space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900">Catalogued Subtypes</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {selectedCategory.subtypes.map((sub) => (
                  <div key={sub.slug} className="p-4 border border-slate-200 rounded-lg space-y-1.5">
                    <div className="text-xs font-mono text-slate-500">{sub.slug} · {sub.complexity}</div>
                    <div className="text-sm font-semibold text-slate-900">{sub.name}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{sub.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Specification Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Target Users & Core Roles</h4>
                  <p className="text-xs text-slate-600">Users: {selectedCategory.targetUsers.join(', ')}</p>
                  <p className="text-xs font-mono text-slate-700 mt-1">Roles: {selectedCategory.coreUserRoles.join(' · ')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Primary Business Workflows</h4>
                  <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                    {selectedCategory.businessWorkflows.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Database Entities</h4>
                  <p className="text-xs font-mono text-slate-700">{selectedCategory.databaseEntities.join(' · ')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">API Endpoints</h4>
                  <ul className="text-xs font-mono text-slate-700 space-y-0.5">
                    {selectedCategory.apiRequirements.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Frontend Pages</h4>
                  <p className="text-xs text-slate-600">{selectedCategory.frontendPageRequirements.join(' · ')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Shared & Domain Modules</h4>
                  <p className="text-xs text-slate-600">Shared: {selectedCategory.sharedModulesRequired.join(', ')}</p>
                  <p className="text-xs font-mono text-slate-700 mt-1">Domain: {selectedCategory.domainSpecificModules.join(', ')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Security Controls</h4>
                  <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                    {selectedCategory.securityConsiderations.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs mb-1">Testing & Verification</h4>
                  <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                    {selectedCategory.testingRequirements.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-slate-500">
                Doc: {selectedCategory.documentation} · Demo: {selectedCategory.workingDemoReference}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const c = selectedCategory;
                    onSelectCategory(null);
                    onCustomizeInStudio(c);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Customize in Studio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const slug = selectedCategory.workingDemoReference;
                    onSelectCategory(null);
                    onLaunchSite(slug);
                  }}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Launch Working Website
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
