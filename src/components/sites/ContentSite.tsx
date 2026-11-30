import React, { useEffect, useState } from 'react';
import { Bookmark, Camera, Clock, Eye, Heart, History, MessageSquare, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { CategoryDefinition, WebsiteManifest } from '../../../shared/types.ts';
import { api, ApiError, apiRequest } from '../../lib/api.ts';

interface ContentItem {
  id: string;
  title: string;
  category: string;
  tags: string[];
  body: string;
  status: 'draft' | 'published';
  authorName: string;
  metadata?: Record<string, string | number>;
  revisions: Array<{ version: number; title: string; body: string; editorName: string; summary: string; createdAt: string }>;
  comments: Array<{ id: string; authorName: string; body: string; createdAt: string }>;
  updatedAt: string;
}

export function ContentSite({
  instance,
  category,
  activeSection,
}: {
  instance: WebsiteManifest;
  category: CategoryDefinition;
  activeSection: string;
}) {
  const isNews = category.slug === 'news-journalism';
  const isBook = category.slug === 'books-reading';
  const isPhoto = category.slug === 'photography-creative-media';
  const isArch = category.slug === 'design-architecture';
  const isWedding = category.slug === 'weddings-personal-events';
  const isHobby = category.slug === 'hobbies-lifestyle';

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [showDrafts, setShowDrafts] = useState(true);
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  // Book eReader controls
  const [readerTheme, setReaderTheme] = useState<'paper' | 'sepia' | 'night'>('sepia');
  const [readerSize, setReaderSize] = useState<'sm' | 'md' | 'lg'>('md');

  // Photo lightbox & filter
  const [photoFilter, setPhotoFilter] = useState('All');
  const [lightboxItem, setLightboxItem] = useState<ContentItem | null>(null);

  // Hobby scaler & kitchen timer
  const [scaleFactor, setScaleFactor] = useState(1);
  const [timerSeconds, setTimerSeconds] = useState(600);
  const [timerRunning, setTimerRunning] = useState(false);

  // Wedding RSVP persisted via workspaceRecords
  const [rsvps, setRsvps] = useState<Array<{ id: string; title: string; payload: Record<string, unknown> }>>([]);
  const [rsvpName, setRsvpName] = useState('');
  const [rsvpGuests, setRsvpGuests] = useState(2);
  const [rsvpMeal, setRsvpMeal] = useState('Herb-Roasted Salmon');
  const [rsvpNote, setRsvpNote] = useState('');

  // Editor & Comments
  const [commentText, setCommentText] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Guides');
  const [newBody, setNewBody] = useState('');
  const [newStatus, setNewStatus] = useState<'published' | 'draft'>('published');

  useEffect(() => {
    if (!timerRunning) return;
    const t = setInterval(() => setTimerSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [timerRunning]);

  const loadData = async () => {
    try {
      const list = await apiRequest<ContentItem[]>(
        `/instances/${instance.slug}/content/items?includeDrafts=${showDrafts ? 'true' : 'false'}`
      );
      setItems(list);
      const current = list.find((i) => i.id === selectedItemId) || list[0];
      if (current) {
        setSelectedItemId(current.id);
        setEditTitle(current.title);
        setEditBody(current.body);
      }
      if (isWedding) {
        const recs = await api.getWorkspaceRecords(instance.slug, 'rsvp');
        setRsvps(recs);
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to load content.' });
    }
  };

  useEffect(() => {
    loadData();
  }, [instance.slug, showDrafts]);

  const activeItem = items.find((i) => i.id === selectedItemId) || items[0];

  const handleSelectContent = (item: ContentItem) => {
    setSelectedItemId(item.id);
    setEditTitle(item.title);
    setEditBody(item.body);
    setEditSummary('');
  };

  const handleCreateContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiRequest<ContentItem>(`/instances/${instance.slug}/content/items`, {
        method: 'POST',
        body: JSON.stringify({ title: newTitle, category: newCategory, body: newBody, status: newStatus }),
      });
      setNewTitle('');
      setNewBody('');
      setSelectedItemId(created.id);
      setNotice({ type: 'ok', text: `Saved "${created.title}" (${created.status}).` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Could not publish.' });
    }
  };

  const handleSaveRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    try {
      await apiRequest(`/instances/${instance.slug}/content/items/${activeItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: editTitle, body: editBody, summary: editSummary || 'Updated revision' }),
      });
      setEditSummary('');
      setNotice({ type: 'ok', text: 'Saved new immutable revision.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Update failed.' });
    }
  };

  const handleRollback = async (version: number) => {
    if (!activeItem) return;
    try {
      await apiRequest(`/instances/${instance.slug}/content/items/${activeItem.id}/rollback`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      });
      setNotice({ type: 'ok', text: `Rolled back to revision v${version}.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Rollback failed.' });
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || !commentText.trim()) return;
    try {
      await apiRequest(`/instances/${instance.slug}/content/items/${activeItem.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentText }),
      });
      setCommentText('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Comment failed.' });
    }
  };

  const handleSubmitRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createWorkspaceRecord(instance.slug, {
        kind: 'rsvp',
        title: rsvpName,
        payload: { guests: rsvpGuests, meal: rsvpMeal, attending: true, note: rsvpNote },
      });
      setRsvpName('');
      setRsvpNote('');
      setNotice({ type: 'ok', text: 'RSVP confirmed and added to guest list.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'RSVP failed.' });
    }
  };

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-8">
      {notice && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* PHOTOGRAPHY CURATED LIGHTBOX GALLERY */}
      {isPhoto && activeSection === 'primary' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              {['All', ...Array.from(new Set(items.map((i) => i.category)))].map((catName) => (
                <button
                  key={catName}
                  type="button"
                  onClick={() => setPhotoFilter(catName)}
                  className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                    photoFilter === catName ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  {catName}
                </button>
              ))}
            </div>
            <span className="text-xs text-stone-500">Click any plate for fullscreen proof &amp; EXIF telemetry</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {items
              .filter((i) => photoFilter === 'All' || i.category === photoFilter)
              .map((plate, idx) => (
                <article
                  key={plate.id}
                  onClick={() => {
                    handleSelectContent(plate);
                    setLightboxItem(plate);
                  }}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden cursor-pointer hover:border-stone-400 transition-colors"
                >
                  <div
                    className={`h-48 p-5 flex flex-col justify-between text-white ${
                      idx % 3 === 0
                        ? 'bg-gradient-to-br from-stone-900 via-stone-700 to-stone-800'
                        : idx % 3 === 1
                          ? 'bg-gradient-to-br from-slate-800 via-slate-700 to-stone-600'
                          : 'bg-gradient-to-br from-zinc-900 via-neutral-800 to-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-stone-300 font-mono">
                      <span>PLATE 0{idx + 1}</span>
                      <Eye className="w-4 h-4" />
                    </div>
                    <div className="font-mono text-xs text-stone-200">
                      {plate.metadata?.camera || '35mm Prime'} · {plate.metadata?.aperture || 'f/2.8'} · ISO {plate.metadata?.iso || 100}
                    </div>
                  </div>
                  <div className="p-4 space-y-1">
                    <div className="text-xs text-stone-500">{plate.category}</div>
                    <h3 className="font-display text-sm font-bold text-stone-900">{plate.title}</h3>
                  </div>
                </article>
              ))}
          </div>
        </section>
      )}

      {/* WEDDING INTERACTIVE RSVP & GUESTBOOK */}
      {isWedding && activeSection === 'primary' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmitRsvp} className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-display text-base font-bold text-stone-900">
              <Heart className="w-4 h-4 text-rose-600" />
              <span>Interactive Guest RSVP</span>
            </div>
            <input type="text" required value={rsvpName} onChange={(e) => setRsvpName(e.target.value)} placeholder="Guest Full Name(s)" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={1} max={6} value={rsvpGuests} onChange={(e) => setRsvpGuests(Number(e.target.value))} className="px-3 py-2 border border-stone-300 rounded-lg font-mono" />
              <select value={rsvpMeal} onChange={(e) => setRsvpMeal(e.target.value)} className="px-3 py-2 border border-stone-300 rounded-lg bg-white">
                <option value="Herb-Roasted Salmon">Herb-Roasted Salmon</option>
                <option value="Braised Short Rib">Braised Short Rib</option>
                <option value="Wild Mushroom Risotto (Vegan)">Wild Mushroom Risotto (Vegan)</option>
              </select>
            </div>
            <input type="text" value={rsvpNote} onChange={(e) => setRsvpNote(e.target.value)} placeholder="Dietary allergies or song request..." className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
            <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer">
              Confirm Attendance
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-3 text-xs">
            <h3 className="font-display text-base font-bold text-stone-900">Confirmed Guest List ({rsvps.length})</h3>
            <div className="divide-y divide-stone-100">
              {rsvps.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-stone-900">{r.title} · {String(r.payload.guests)} guest(s)</div>
                    <div className="text-stone-500">{String(r.payload.meal)} {r.payload.note ? `· "${String(r.payload.note)}"` : ''}</div>
                  </div>
                  <span className="font-mono text-emerald-700 font-semibold">Attending</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* MAIN CONTENT READER + SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                {isBook ? 'Chapters & Shelf' : isNews ? 'Top Dispatches' : isArch ? 'Project Index' : 'Entries'} ({items.length})
              </h2>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input type="checkbox" checked={showDrafts} onChange={(e) => setShowDrafts(e.target.checked)} />
                <span>Show Drafts</span>
              </label>
            </div>
            <div className="space-y-2">
              {items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => handleSelectContent(it)}
                  className={`w-full text-left p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                    activeItem?.id === it.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="font-semibold truncate">{it.title}</div>
                  <div className={`mt-0.5 ${activeItem?.id === it.id ? 'text-slate-300' : 'text-slate-500'}`}>
                    {it.category} · v{it.revisions[0]?.version || 1}
                    {bookmarks.includes(it.id) ? ' · Saved' : ''}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateContent} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900">Publish New {isBook ? 'Chapter' : 'Entry'}</h3>
            <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Title" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <div className="flex gap-2">
              <input type="text" required value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Category" className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value as 'published' | 'draft')} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <textarea required minLength={10} rows={3} value={newBody} onChange={(e) => setNewBody(e.target.value)} placeholder="Body content..." className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="w-full py-2 text-white text-xs font-semibold rounded-lg cursor-pointer">
              Save Page
            </button>
          </form>
        </aside>

        <div className="lg:col-span-8 space-y-6">
          {activeItem && (
            <>
              {/* Book eReader Controls */}
              {isBook && (
                <div className="bg-white border border-stone-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-stone-500 mr-1">Paper:</span>
                    {(['paper', 'sepia', 'night'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setReaderTheme(t)}
                        className={`px-2.5 py-1 rounded border capitalize cursor-pointer ${
                          readerTheme === t ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-stone-500 mr-1">Size:</span>
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setReaderSize(sz)}
                        className={`px-2.5 py-1 rounded border uppercase font-mono cursor-pointer ${
                          readerSize === sz ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <article
                className={`border rounded-xl p-6 sm:p-8 space-y-4 ${
                  isBook && readerTheme === 'night'
                    ? 'bg-slate-900 border-slate-800 text-slate-100'
                    : isBook && readerTheme === 'sepia'
                      ? 'bg-[#F8F1E3] border-amber-200/80 text-stone-900'
                      : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className={`text-xs flex flex-wrap items-center gap-2 ${isBook && readerTheme === 'night' ? 'text-slate-400' : 'text-slate-500'}`}>
                    <span>{activeItem.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>By {activeItem.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">v{activeItem.revisions[0]?.version || 1}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(activeItem.id)}
                    className="px-2.5 py-1 text-xs border border-current/20 rounded-lg inline-flex items-center gap-1 cursor-pointer opacity-80 hover:opacity-100"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{bookmarks.includes(activeItem.id) ? 'Saved' : 'Save'}</span>
                  </button>
                </div>

                <h2 className="font-display text-2xl font-bold text-balance">{activeItem.title}</h2>

                {isArch && activeItem.metadata?.areaSqFt && (
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-stone-200 text-xs">
                    <div><dt className="text-stone-500">Location</dt><dd className="font-semibold">{String(activeItem.metadata.location || 'Pacific NW')}</dd></div>
                    <div><dt className="text-stone-500">Gross Area</dt><dd className="font-mono font-semibold">{activeItem.metadata.areaSqFt} sq ft</dd></div>
                    <div><dt className="text-stone-500">Completed</dt><dd className="font-mono font-semibold">{activeItem.metadata.year}</dd></div>
                    <div><dt className="text-stone-500">Primary Material</dt><dd className="font-semibold">{String(activeItem.metadata.material || 'Concrete & Timber')}</dd></div>
                  </dl>
                )}

                <p
                  className={`leading-relaxed whitespace-pre-line ${
                    isNews ? 'first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5' : ''
                  } ${
                    isBook && readerSize === 'lg' ? 'text-lg leading-loose' : isBook && readerSize === 'sm' ? 'text-xs' : 'text-sm'
                  }`}
                >
                  {activeItem.body}
                </p>

                {/* Hobby Recipe Scaler + Live Kitchen/Workshop Timer */}
                {isHobby && activeItem.metadata?.flourGrams && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">Batch &amp; Unit Ratio Scaler</span>
                      <div className="flex items-center gap-1">
                        {[0.5, 1, 2, 3, 4].map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setScaleFactor(f)}
                            className={`px-2 py-1 text-xs font-mono rounded border cursor-pointer ${
                              scaleFactor === f ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {f}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                      <div className="p-2.5 bg-white border border-slate-200 rounded">Primary: {Number(activeItem.metadata.flourGrams) * scaleFactor}</div>
                      <div className="p-2.5 bg-white border border-slate-200 rounded">Water/Span: {Number(activeItem.metadata.waterGrams) * scaleFactor}</div>
                      <div className="p-2.5 bg-white border border-slate-200 rounded">Salt/Dowels: {Number(activeItem.metadata.saltGrams) * scaleFactor}</div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 font-mono font-bold text-slate-900 tabular-nums">
                        <Clock className="w-4 h-4 text-blue-700" />
                        <span>Step Timer: {String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:{String(timerSeconds % 60).padStart(2, '0')}</span>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setTimerRunning((r) => !r)} className="px-3 py-1 bg-slate-900 text-white rounded inline-flex items-center gap-1 cursor-pointer">
                          {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>{timerRunning ? 'Pause' : 'Start'}</span>
                        </button>
                        <button type="button" onClick={() => { setTimerRunning(false); setTimerSeconds(600); }} className="px-3 py-1 bg-white border border-slate-300 text-slate-700 rounded cursor-pointer">
                          Reset 10m
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>

              {/* Edit & Immutable Revision History */}
              {(activeSection === 'manage' || activeSection === 'secondary' || category.slug === 'wiki-knowledge-bases') && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                    <History className="w-4 h-4 text-blue-700" />
                    <span>Edit &amp; Immutable Revision History</span>
                  </div>
                  <form onSubmit={handleSaveRevision} className="space-y-3">
                    <input type="text" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg" />
                    <textarea required rows={4} value={editBody} onChange={(e) => setEditBody(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                    <div className="flex gap-2">
                      <input type="text" value={editSummary} onChange={(e) => setEditSummary(e.target.value)} placeholder="Revision note (e.g., Updated section 2)" className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                      <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-4 py-1.5 text-white text-xs font-semibold rounded-lg cursor-pointer">
                        Save New Revision
                      </button>
                    </div>
                  </form>

                  <div className="divide-y divide-slate-100 border-t border-slate-200 pt-3">
                    {activeItem.revisions.map((rev) => (
                      <div key={rev.version} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-mono font-bold text-slate-900">v{rev.version}</span> · {rev.summary} ·{' '}
                          <span className="text-slate-500">{rev.editorName}</span>
                        </div>
                        <button type="button" onClick={() => handleRollback(rev.version)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded inline-flex items-center gap-1 cursor-pointer">
                          <RotateCcw className="w-3 h-3" />
                          <span>Rollback</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Reader Comments */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                  <MessageSquare className="w-4 h-4 text-slate-600" />
                  <span>Comments &amp; Notes ({activeItem.comments.length})</span>
                </div>
                <div className="space-y-2.5">
                  {activeItem.comments.map((c) => (
                    <div key={c.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                      <div className="font-semibold text-slate-900">{c.authorName}</div>
                      <p className="text-slate-700 mt-0.5">{c.body}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input type="text" required value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add a reader note or comment..." className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  <button type="submit" className="px-4 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
                    Post
                  </button>
                </form>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Photography Lightbox Modal */}
      {lightboxItem && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-stone-950 text-white border border-stone-800 rounded-xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-stone-300 font-mono">
                <Camera className="w-4 h-4" />
                <span>{lightboxItem.metadata?.camera || '35mm Studio Plate'}</span>
              </div>
              <button type="button" onClick={() => setLightboxItem(null)} className="p-1 text-stone-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-64 rounded-lg bg-gradient-to-br from-stone-800 via-stone-700 to-stone-900 flex items-center justify-center p-6 text-center">
              <div className="space-y-2">
                <div className="font-display text-2xl font-bold">{lightboxItem.title}</div>
                <p className="text-xs text-stone-300 max-w-md">{lightboxItem.body}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-6 text-xs font-mono text-stone-300">
              <span>Aperture: {lightboxItem.metadata?.aperture || 'f/2.0'}</span>
              <span>Shutter: {lightboxItem.metadata?.shutter || '1/500s'}</span>
              <span>ISO: {lightboxItem.metadata?.iso || 100}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
