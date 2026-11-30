import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { CATEGORY_REGISTRY, getCategoryBySlug } from '../../shared/registry.ts';
import type { CategoryDefinition, SharedModuleId, WebsiteManifest } from '../../shared/types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../lib/api.ts';

interface WebsiteStudioProps {
  initialCategory: CategoryDefinition | null;
  onLaunchSite: (slug: string) => void;
}

const ALL_MODULES: SharedModuleId[] = [
  'identity',
  'commerce',
  'booking',
  'content',
  'community',
  'media',
  'search',
  'communication',
  'operations',
];

export function WebsiteStudio({ initialCategory, onLaunchSite }: WebsiteStudioProps) {
  const { user, openAuthModal } = useAuth();
  const [instances, setInstances] = useState<WebsiteManifest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllDemos, setShowAllDemos] = useState(false);

  // Builder form state
  const defaultCat = initialCategory || CATEGORY_REGISTRY[1]; // E-commerce default
  const [categorySlug, setCategorySlug] = useState(defaultCat.slug);
  const [subtypeSlug, setSubtypeSlug] = useState(defaultCat.subtypes[0]?.slug || '');
  const [siteName, setSiteName] = useState(`Studio ${defaultCat.name}`);
  const [siteSlug, setSiteSlug] = useState(`${defaultCat.slug.slice(0, 16)}-${Math.floor(100 + Math.random() * 899)}`);
  const [tagline, setTagline] = useState(defaultCat.subtypes[0]?.summary || defaultCat.description);
  const [primaryColor, setPrimaryColor] = useState(defaultCat.defaultTheme.primaryColor);
  const [fontFamily, setFontFamily] = useState<'Plus Jakarta Sans' | 'DM Sans' | 'JetBrains Mono'>('Plus Jakarta Sans');
  const [enabledModules, setEnabledModules] = useState<SharedModuleId[]>(defaultCat.sharedModulesRequired);
  const [navLabels, setNavLabels] = useState('Home, Workspace, Manage');
  const [publishNow, setPublishNow] = useState(true);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const selectedCat = getCategoryBySlug(categorySlug) || CATEGORY_REGISTRY[0];

  const loadInstances = async () => {
    setLoading(true);
    try {
      const list = await api.getInstances(false);
      setInstances(list);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstances();
  }, [user]);

  useEffect(() => {
    if (initialCategory) {
      applyCategoryDefaults(initialCategory);
    }
  }, [initialCategory]);

  const applyCategoryDefaults = (cat: CategoryDefinition) => {
    setEditingSlug(null);
    setCategorySlug(cat.slug);
    setSubtypeSlug(cat.subtypes[0]?.slug || cat.slug);
    setSiteName(`Custom ${cat.name}`);
    setSiteSlug(`${cat.slug.slice(0, 18)}-${Math.floor(100 + Math.random() * 899)}`);
    setTagline(cat.subtypes[0]?.summary || cat.description);
    setPrimaryColor(cat.defaultTheme.primaryColor);
    setEnabledModules([...cat.sharedModulesRequired]);
  };

  const handleCategoryChange = (slug: string) => {
    const cat = getCategoryBySlug(slug);
    if (cat) applyCategoryDefaults(cat);
  };

  const toggleModule = (mod: SharedModuleId) => {
    setEnabledModules((prev) =>
      prev.includes(mod) ? (prev.length > 1 ? prev.filter((m) => m !== mod) : prev) : [...prev, mod]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('register');
      return;
    }
    setSubmitting(true);
    setFeedback(null);

    const parsedNav = navLabels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5)
      .map((label, idx) => ({
        label,
        section: idx === 0 ? 'primary' : idx === 1 ? 'secondary' : 'manage',
      }));

    try {
      if (editingSlug) {
        const updated = await api.updateInstance(editingSlug, {
          name: siteName,
          tagline,
          subtypeSlug,
          branding: { primaryColor, fontFamily },
          navigation: parsedNav.length ? parsedNav : undefined,
          enabledModules,
          status: publishNow ? 'published' : 'draft',
        });
        setFeedback({ type: 'success', message: `Updated "${updated.name}" (${updated.status}).` });
        setEditingSlug(null);
      } else {
        const created = await api.createInstance({
          name: siteName,
          slug: siteSlug,
          tagline,
          categorySlug,
          subtypeSlug,
          branding: { primaryColor, fontFamily },
          navigation: parsedNav.length ? parsedNav : undefined,
          enabledModules,
          status: publishNow ? 'published' : 'draft',
        });
        setFeedback({ type: 'success', message: `Created live website "${created.name}" at /${created.slug}.` });
      }
      await loadInstances();
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof ApiError ? err.message : 'Failed to save website.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (inst: WebsiteManifest) => {
    setEditingSlug(inst.slug);
    setCategorySlug(inst.categorySlug);
    setSubtypeSlug(inst.subtypeSlug);
    setSiteName(inst.name);
    setSiteSlug(inst.slug);
    setTagline(inst.tagline);
    setPrimaryColor(inst.branding.primaryColor);
    setEnabledModules(inst.enabledModules);
    setNavLabels(inst.navigation.map((n) => n.label).join(', '));
    setPublishNow(inst.status === 'published');
    setFeedback(null);
  };

  const handleTogglePublish = async (inst: WebsiteManifest) => {
    if (!user) return openAuthModal('login');
    try {
      const nextStatus = inst.status === 'published' ? 'draft' : 'published';
      await api.updateInstance(inst.slug, { status: nextStatus });
      await loadInstances();
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof ApiError ? err.message : 'Action not permitted.' });
    }
  };

  const handleClone = async (inst: WebsiteManifest) => {
    if (!user) return openAuthModal('register');
    try {
      const cloned = await api.cloneInstance(inst.slug);
      setFeedback({ type: 'success', message: `Cloned "${inst.name}" as draft "${cloned.slug}".` });
      await loadInstances();
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof ApiError ? err.message : 'Clone failed.' });
    }
  };

  const handleDelete = async (inst: WebsiteManifest) => {
    if (!user) return openAuthModal('login');
    try {
      await api.deleteInstance(inst.slug);
      setFeedback({ type: 'success', message: `Deleted "${inst.name}".` });
      await loadInstances();
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  };

  const visibleInstances = showAllDemos ? instances : instances.filter((i) => !i.isDemo);

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Website Studio</h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure a schema-driven website from any of the 60 categories, customize branding and modules, preview, and publish live.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign In / Register to Save Websites
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Schema-Driven Configurator */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {editingSlug ? `Editing: ${editingSlug}` : 'Create New Website'}
            </h2>
            {editingSlug && (
              <button
                type="button"
                onClick={() => applyCategoryDefaults(selectedCat)}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                New Website Instead
              </button>
            )}
          </div>

          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-lg border text-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website Category (60)</label>
              <select
                value={categorySlug}
                disabled={Boolean(editingSlug)}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50"
              >
                {CATEGORY_REGISTRY.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.id.toUpperCase()} · {cat.name} ({cat.complexity})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subtype</label>
              <select
                value={subtypeSlug}
                onChange={(e) => setSubtypeSlug(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {selectedCat.subtypes.map((sub) => (
                  <option key={sub.slug} value={sub.slug}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Website Name</label>
                <input
                  type="text"
                  required
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">URL Slug</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingSlug)}
                  value={siteSlug}
                  onChange={(e) => setSiteSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tagline / Value Proposition</label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Primary Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-9 w-12 border border-slate-300 rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Typography</label>
                <select
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value as typeof fontFamily)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="DM Sans">DM Sans</option>
                  <option value="JetBrains Mono">JetBrains Mono</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Navigation Links (comma-separated)</label>
              <input
                type="text"
                value={navLabels}
                onChange={(e) => setNavLabels(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">Enabled Shared Business Modules</div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_MODULES.map((mod) => {
                  const active = enabledModules.includes(mod);
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => toggleModule(mod)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border capitalize cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {mod}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Publish immediately (uncheck to save as private Draft)</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Saving...' : editingSlug ? 'Save Website Changes' : 'Create & Launch Website'}</span>
            </button>
          </form>
        </section>

        {/* Right: Managed Website Instances */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {showAllDemos ? `All Website Instances (${instances.length})` : `Your Custom Websites (${visibleInstances.length})`}
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setShowAllDemos(false)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  !showAllDemos ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Custom Sites ({instances.filter((i) => !i.isDemo).length})
              </button>
              <button
                type="button"
                onClick={() => setShowAllDemos(true)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  showAllDemos ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                All 60+ Sites ({instances.length})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ) : visibleInstances.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">No custom website instances created yet</p>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Use the builder on the left to create your own customized website from any of the 60 categories, or toggle "All 60+ Sites" to clone and inspect any pre-seeded live site.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleInstances.map((inst) => (
                <div
                  key={inst.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: inst.branding.primaryColor }}
                      />
                      <span className="font-mono">{inst.slug}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inst.categorySlug}</span>
                      <span aria-hidden="true">·</span>
                      <span className={inst.status === 'published' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                        {inst.status}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 truncate">{inst.name}</h3>
                    <p className="text-xs text-slate-600 truncate">{inst.tagline}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleClone(inst)}
                      title="Clone as custom draft"
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Clone</span>
                    </button>
                    {(!inst.isDemo || user?.platformRole === 'admin') && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEdit(inst)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(inst)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                        >
                          {inst.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                        {!inst.isDemo && (
                          <button
                            type="button"
                            onClick={() => handleDelete(inst)}
                            aria-label={`Delete ${inst.name}`}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onLaunchSite(inst.slug)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
