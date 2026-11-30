import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Crown,
  Flag,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Send,
  Trophy,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import type { CategoryDefinition, WebsiteManifest } from '../../../shared/types.ts';
import { api, ApiError, apiRequest } from '../../lib/api.ts';

interface CommunityPost {
  id: string;
  authorName: string;
  title: string;
  body: string;
  topic: string;
  ratingScore?: number;
  metadata?: Record<string, string | number>;
  upvotes: number;
  acceptedReplyId?: string;
  replies: Array<{ id: string; authorName: string; body: string; upvotes: number; isAccepted?: boolean; createdAt: string }>;
  createdAt: string;
}

interface WorkspaceRec {
  id: string;
  kind: string;
  title: string;
  payload: Record<string, unknown>;
}

export function CommunityMediaSite({
  instance,
  category,
}: {
  instance: WebsiteManifest;
  category: CategoryDefinition;
  activeSection: string;
}) {
  const isVideo = category.slug === 'video-streaming';
  const isMusic = category.slug === 'music-audio';
  const isDating = category.slug === 'dating-relationships';
  const isEsports = category.slug === 'gaming-esports';
  const isMembership = category.slug === 'membership-subscription';
  const isCollab = category.slug === 'communication-collaboration';
  const isReviews = category.slug === 'reviews-comparisons';
  const isForum = category.slug === 'forums-communities';
  const isDirectory = category.slug === 'local-discovery-directories';

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [workspaceRecs, setWorkspaceRecs] = useState<WorkspaceRec[]>([]);

  // Composer
  const [postTitle, setPostTitle] = useState('');
  const [postTopic, setPostTopic] = useState(isForum ? 'Architecture Q&A' : isCollab ? '#engineering' : 'General');
  const [postBody, setPostBody] = useState('');
  const [postScore, setPostScore] = useState('9.0');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  // Video & Music player state
  const [activeMediaId, setActiveMediaId] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(42);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  // Membership state
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [activeTier, setActiveTier] = useState<'free' | 'insider' | 'patron'>('free');

  // Collab channel & task state
  const [activeChannel, setActiveChannel] = useState('#engineering');
  const [channelInput, setChannelInput] = useState('');

  // Directory filters
  const [openOnly, setOpenOnly] = useState(false);
  const [priceFilter, setPriceFilter] = useState('all');

  // Forum filter
  const [forumFilter, setForumFilter] = useState<'all' | 'solved' | 'unanswered'>('all');

  // Dating chat input
  const [matchChatInput, setMatchChatInput] = useState('');

  const loadData = async () => {
    try {
      const res = await apiRequest<{ posts: CommunityPost[] }>(`/instances/${instance.slug}/community/posts`);
      setPosts(res.posts);
      if (res.posts[0] && !activeMediaId) {
        setActiveMediaId(res.posts[0].id);
      }
      if (isDating || isEsports || isCollab) {
        const recs = await api.getWorkspaceRecords(instance.slug);
        setWorkspaceRecs(recs);
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to load community.' });
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      try {
        oscRef.current?.stop();
        audioCtxRef.current?.close();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [instance.slug]);

  useEffect(() => {
    if (!isPlaying) return;
    const t = setInterval(() => {
      setProgressSec((p) => (p >= 240 ? 0 : p + playbackSpeed));
    }, 1000);
    return () => clearInterval(t);
  }, [isPlaying, playbackSpeed]);

  const togglePlayMedia = (trackFreq = 220) => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (isMusic) {
      try {
        if (next) {
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = audioCtxRef.current || new Ctx();
          audioCtxRef.current = ctx;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = trackFreq;
          gain.gain.value = 0.03; // gentle, low-volume ambient tone
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          oscRef.current = osc;
        } else {
          oscRef.current?.stop();
          oscRef.current = null;
        }
      } catch {
        // fallback cleanly if Web Audio blocked
      }
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/community/posts`, {
        method: 'POST',
        body: JSON.stringify({
          title: postTitle,
          topic: postTopic,
          body: postBody,
          ratingScore: isReviews || isDirectory ? Number(postScore) : undefined,
        }),
      });
      setPostTitle('');
      setPostBody('');
      setNotice({ type: 'ok', text: 'Published to live feed.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Post failed.' });
    }
  };

  const handleVote = async (postId: string) => {
    await apiRequest(`/instances/${instance.slug}/community/posts/${postId}/vote`, { method: 'POST' });
    await loadData();
  };

  const handleReply = async (postId: string) => {
    const body = (replyDrafts[postId] || '').trim();
    if (!body) return;
    await apiRequest(`/instances/${instance.slug}/community/posts/${postId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    await loadData();
  };

  const handleAcceptReply = async (postId: string, replyId: string) => {
    await apiRequest(`/instances/${instance.slug}/community/posts/${postId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ replyId }),
    });
    setNotice({ type: 'ok', text: 'Marked accepted solution.' });
    await loadData();
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetId) return;
    await apiRequest(`/instances/${instance.slug}/community/reports`, {
      method: 'POST',
      body: JSON.stringify({ postId: reportTargetId, reason: reportReason }),
    });
    setReportTargetId(null);
    setReportReason('');
    setNotice({ type: 'ok', text: 'Report sent to moderation queue.' });
  };

  const handleDatingSwipe = async (rec: WorkspaceRec, decision: 'liked' | 'passed') => {
    await api.updateWorkspaceRecord(instance.slug, rec.id, { payload: { status: decision } });
    setNotice({
      type: 'ok',
      text: decision === 'liked' ? `Matched with ${rec.title}! Say hello in Matches.` : `Skipped ${rec.title}.`,
    });
    await loadData();
  };

  const handleSendMatchMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchChatInput.trim()) return;
    await api.createWorkspaceRecord(instance.slug, {
      kind: 'dating_chat',
      title: 'You',
      payload: { text: matchChatInput },
    });
    setMatchChatInput('');
    await loadData();
  };

  const handleEsportsPoint = async (match: WorkspaceRec, side: 'A' | 'B') => {
    const scoreA = Number(match.payload.scoreA || 0) + (side === 'A' ? 1 : 0);
    const scoreB = Number(match.payload.scoreB || 0) + (side === 'B' ? 1 : 0);
    const winner = scoreA >= 3 ? String(match.payload.teamA) : scoreB >= 3 ? String(match.payload.teamB) : 'Live';
    await api.updateWorkspaceRecord(instance.slug, match.id, {
      payload: { scoreA, scoreB, winner },
    });
    await loadData();
  };

  const handleSendChannelMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelInput.trim()) return;
    await api.createWorkspaceRecord(instance.slug, {
      kind: 'channel_msg',
      title: 'You',
      payload: { channel: activeChannel, text: channelInput },
    });
    setChannelInput('');
    await loadData();
  };

  const handleCycleTask = async (task: WorkspaceRec) => {
    const cur = String(task.payload.status || 'todo');
    const next = cur === 'todo' ? 'in_progress' : cur === 'in_progress' ? 'done' : 'todo';
    await api.updateWorkspaceRecord(instance.slug, task.id, { payload: { status: next } });
    await loadData();
  };

  const activeMedia = posts.find((p) => p.id === activeMediaId) || posts[0];
  const isDarkTheme = isVideo || isMusic || isEsports;

  const filteredPosts = posts.filter((p) => {
    if (isForum) {
      if (forumFilter === 'solved' && !p.acceptedReplyId) return false;
      if (forumFilter === 'unanswered' && p.replies.length > 0) return false;
    }
    if (isDirectory) {
      if (openOnly && p.metadata?.openNow !== 'true') return false;
      if (priceFilter !== 'all' && p.metadata?.priceTier !== priceFilter) return false;
    }
    return true;
  });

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

      {/* VIDEO STREAMING THEATER PLAYER */}
      {isVideo && activeMedia && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="aspect-video bg-gradient-to-br from-slate-950 via-slate-900 to-rose-950/50 p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-300 font-mono">
                <span>{activeMedia.metadata?.channel || 'CineStream'} · {activeMedia.metadata?.quality || '4K HDR'}</span>
                <span>{isPlaying ? 'PLAYING' : 'PAUSED'}</span>
              </div>
              <div className="text-center space-y-2 my-auto">
                <div className="font-display text-xl sm:text-2xl font-bold text-white">{activeMedia.title}</div>
                <p className="text-xs text-slate-300 max-w-lg mx-auto">{activeMedia.body}</p>
              </div>
              <div className="space-y-2">
                <input
                  type="range"
                  min={0}
                  max={240}
                  value={progressSec}
                  onChange={(e) => setProgressSec(Number(e.target.value))}
                  className="w-full"
                />
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => togglePlayMedia()}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <span className="font-mono tabular-nums">
                      {String(Math.floor(progressSec / 60)).padStart(2, '0')}:{String(Math.floor(progressSec % 60)).padStart(2, '0')} / {activeMedia.metadata?.duration || '04:00'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {[1, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setPlaybackSpeed(spd)}
                        className={`px-2 py-1 rounded font-mono cursor-pointer ${playbackSpeed === spd ? 'bg-white text-slate-900' : 'bg-slate-800 text-slate-300'}`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-white">Up Next Queue ({posts.length})</h3>
            <div className="space-y-2">
              {posts.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => { setActiveMediaId(ep.id); setProgressSec(0); }}
                  className={`w-full text-left p-3 rounded-lg border text-xs cursor-pointer ${
                    activeMedia.id === ep.id ? 'bg-slate-800 border-rose-500 text-white' : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold truncate">{ep.title}</div>
                  <div className="text-slate-400 font-mono mt-0.5">{ep.metadata?.duration || '12:00'} · {ep.topic}</div>
                </button>
              ))}
            </div>
          </aside>
        </section>
      )}

      {/* MUSIC & AUDIO LIVE WEB AUDIO DECK */}
      {isMusic && activeMedia && (
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => togglePlayMedia(Number(activeMedia.metadata?.freqBase || 220))}
                className="w-12 h-12 rounded-full bg-teal-600 hover:bg-teal-500 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <div>
                <div className="font-mono text-xs text-teal-400">
                  {activeMedia.metadata?.artist || activeMedia.authorName} · {activeMedia.metadata?.bpm || 96} BPM · {activeMedia.metadata?.key || 'A Minor'}
                </div>
                <h2 className="font-display text-xl font-bold text-white">{activeMedia.title}</h2>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              <Volume2 className="w-4 h-4 text-teal-400" />
              <span>{isPlaying ? 'Web Audio Tone Active' : 'Ready to Stream'}</span>
            </div>
          </div>

          <div className="flex items-end gap-1.5 h-12 px-2">
            {Array.from({ length: 32 }, (_, i) => {
              const h = isPlaying ? 25 + ((i * 19 + progressSec * 7) % 75) : 20 + ((i * 13) % 45);
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm transition-all"
                  style={{ height: `${h}%`, backgroundColor: i / 32 < progressSec / 240 ? '#14b8a6' : '#334155' }}
                />
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {posts.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  if (isPlaying) togglePlayMedia(Number(tr.metadata?.freqBase || 220));
                  setActiveMediaId(tr.id);
                  setProgressSec(0);
                }}
                className={`p-3 rounded-lg border text-left text-xs cursor-pointer ${
                  activeMedia.id === tr.id ? 'bg-slate-800 border-teal-500 text-white' : 'bg-slate-950/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="font-semibold truncate">{tr.title}</div>
                <div className="text-slate-400 font-mono mt-0.5">{tr.metadata?.duration || '03:45'} · {tr.topic}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* DATING DISCOVERY DECK & MATCHES */}
      {isDating && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">Recommended Profiles</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {workspaceRecs
                .filter((r) => r.kind === 'dating_profile')
                .map((prof) => (
                  <article key={prof.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">{String(prof.payload.city || '')}</span>
                        <span className="font-mono font-bold text-rose-700">{String(prof.payload.compatibility || 90)}% Match</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900">{prof.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{String(prof.payload.bio || '')}</p>
                      <div className="text-xs text-slate-500">
                        {Array.isArray(prof.payload.interests) ? (prof.payload.interests as string[]).join(' · ') : ''}
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleDatingSwipe(prof, 'passed')}
                        className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Pass</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDatingSwipe(prof, 'liked')}
                        className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span>{prof.payload.status === 'liked' ? 'Matched' : 'Connect'}</span>
                      </button>
                    </div>
                  </article>
                ))}
            </div>
          </div>

          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <h3 className="font-display text-base font-bold text-slate-900">
              Mutual Matches &amp; Icebreaker Chat ({workspaceRecs.filter((r) => r.kind === 'dating_profile' && r.payload.status === 'liked').length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {workspaceRecs
                .filter((r) => r.kind === 'dating_profile' && r.payload.status === 'liked')
                .map((m) => (
                  <span key={m.id} className="px-2.5 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg font-semibold">
                    {m.title}
                  </span>
                ))}
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto border-t border-slate-100 pt-3">
              {workspaceRecs
                .filter((r) => r.kind === 'dating_chat')
                .map((c) => (
                  <div key={c.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="font-semibold text-slate-900">{c.title}: </span>
                    <span className="text-slate-700">{String(c.payload.text || '')}</span>
                  </div>
                ))}
            </div>
            <form onSubmit={handleSendMatchMessage} className="flex gap-2">
              <input type="text" value={matchChatInput} onChange={(e) => setMatchChatInput(e.target.value)} placeholder="Send an icebreaker..." className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg" />
              <button type="submit" className="px-3 py-1.5 bg-rose-600 text-white font-semibold rounded-lg cursor-pointer">Send</button>
            </form>
          </aside>
        </section>
      )}

      {/* ESPORTS TOURNAMENT BRACKET */}
      {isEsports && (
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 font-display text-base font-bold text-white">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>Live Championship Bracket (Best-of-5)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {workspaceRecs
              .filter((r) => r.kind === 'esports_match')
              .map((m) => (
                <div key={m.id} className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between text-slate-400 font-mono">
                    <span>{String(m.payload.round)}</span>
                    <span className="text-amber-400">{String(m.payload.winner)}</span>
                  </div>
                  <div className="flex items-center justify-between text-white font-semibold">
                    <span>{String(m.payload.teamA)}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-base">{String(m.payload.scoreA)}</span>
                      <button type="button" onClick={() => handleEsportsPoint(m, 'A')} className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer">+1</button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-white font-semibold">
                    <span>{String(m.payload.teamB)}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-base">{String(m.payload.scoreB)}</span>
                      <button type="button" onClick={() => handleEsportsPoint(m, 'B')} className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer">+1</button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* MEMBERSHIP TIER COMPARISON & GATED CONTENT */}
      {isMembership && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Crown className="w-4 h-4 text-amber-600" />
              <span>Membership Tiers (Active: <span className="uppercase">{activeTier}</span>)</span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button type="button" onClick={() => setBillingCycle('monthly')} className={`px-3 py-1 rounded cursor-pointer ${billingCycle === 'monthly' ? 'bg-white font-semibold shadow-xs' : 'text-slate-600'}`}>Monthly</button>
              <button type="button" onClick={() => setBillingCycle('annual')} className={`px-3 py-1 rounded cursor-pointer ${billingCycle === 'annual' ? 'bg-white font-semibold shadow-xs' : 'text-slate-600'}`}>Annual (-20%)</button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {(
              [
                ['free', 'Free Reader', 0, 'Open digests & public threads'],
                ['insider', 'Insider Member', billingCycle === 'annual' ? 12 : 15, 'Unlocks deep-dive workshops & replays'],
                ['patron', 'Patron Circle', billingCycle === 'annual' ? 28 : 35, 'Unlocks architecture blueprints & office hours'],
              ] as const
            ).map(([id, label, price, desc]) => (
              <div key={id} className={`p-4 rounded-xl border space-y-3 ${activeTier === id ? 'border-slate-900 bg-slate-50' : 'border-slate-200'}`}>
                <div className="font-display text-sm font-bold text-slate-900">{label}</div>
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">${price}/mo</div>
                <p className="text-slate-600">{desc}</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTier(id);
                    setNotice({ type: 'ok', text: `Switched active membership tier to ${label}.` });
                  }}
                  className={`w-full py-2 rounded-lg font-semibold cursor-pointer ${activeTier === id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-800'}`}
                >
                  {activeTier === id ? 'Current Plan' : 'Activate Tier'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* COMMUNICATION WORKSPACE CHANNELS + SPRINT TASKS */}
      {isCollab && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">Team Channels</h3>
              <div className="flex gap-1.5">
                {['#engineering', '#design', '#releases'].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setActiveChannel(ch)}
                    className={`px-2.5 py-1 rounded-lg font-mono cursor-pointer ${activeChannel === ch ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {workspaceRecs
                .filter((r) => r.kind === 'channel_msg' && r.payload.channel === activeChannel)
                .map((m) => (
                  <div key={m.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="font-semibold text-slate-900">{m.title}: </span>
                    <span className="text-slate-700">{String(m.payload.text || '')}</span>
                  </div>
                ))}
            </div>
            <form onSubmit={handleSendChannelMsg} className="flex gap-2">
              <input type="text" value={channelInput} onChange={(e) => setChannelInput(e.target.value)} placeholder={`Message ${activeChannel}...`} className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg" />
              <button type="submit" className="px-3 py-1.5 bg-blue-700 text-white font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h3 className="font-display text-base font-bold text-slate-900">Sprint Task Board</h3>
            {workspaceRecs
              .filter((r) => r.kind === 'sprint_task')
              .map((t) => (
                <div key={t.id} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">{t.title}</div>
                    <div className="text-slate-500">{String(t.payload.assignee)} · {String(t.payload.priority)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCycleTask(t)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 font-mono font-semibold text-slate-900 rounded cursor-pointer"
                  >
                    {String(t.payload.status)}
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* DIRECTORY FILTERS / FORUM FILTERS */}
      {isDirectory && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <MapPin className="w-4 h-4 text-blue-700" />
            <label className="flex items-center gap-1.5 font-medium text-slate-800 cursor-pointer">
              <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
              <span>Open Now Only</span>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            {['all', '$', '$$', '$$$'].map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setPriceFilter(tier)}
                className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${priceFilter === tier ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
              >
                {tier === 'all' ? 'All Prices' : tier}
              </button>
            ))}
          </div>
        </div>
      )}

      {isForum && (
        <div className="flex items-center gap-2 text-xs">
          {(['all', 'solved', 'unanswered'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setForumFilter(f)}
              className={`px-3 py-1.5 rounded-lg border capitalize cursor-pointer ${
                forumFilter === f ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {f === 'all' ? 'All Questions' : f}
            </button>
          ))}
        </div>
      )}

      {/* FEED / REVIEWS / Q&A */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-5">
          {isReviews && posts.length >= 2 && (
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900">Side-by-Side Comparison Matrix</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4">Subject</th>
                      <th className="py-2 pr-4">Category</th>
                      <th className="py-2 pr-4 text-right">Score</th>
                      <th className="py-2 text-right">Votes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {posts.slice(0, 5).map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-4 font-semibold text-slate-900">{p.title}</td>
                        <td className="py-2 pr-4 text-slate-600">{p.topic}</td>
                        <td className="py-2 pr-4 text-right font-mono font-bold tabular-nums">{p.ratingScore?.toFixed(1) || '—'}</td>
                        <td className="py-2 text-right font-mono tabular-nums">{p.upvotes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {filteredPosts.map((post) => {
            const reqTier = String(post.metadata?.tierRequired || 'free');
            const locked =
              isMembership &&
              ((reqTier === 'patron' && activeTier !== 'patron') || (reqTier === 'insider' && activeTier === 'free'));

            return (
              <article
                key={post.id}
                className={`border rounded-xl p-6 space-y-4 ${
                  isDarkTheme ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className={`text-xs flex items-center gap-2 ${isDarkTheme ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span className={`font-semibold ${isDarkTheme ? 'text-slate-200' : 'text-slate-800'}`}>{post.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.topic}</span>
                      {post.ratingScore !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-bold">Score {post.ratingScore}/10</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold">{post.title}</h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleVote(post.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold inline-flex items-center gap-1 cursor-pointer tabular-nums ${
                        isDarkTheme ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                      }`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>{post.upvotes}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTargetId(post.id)}
                      title="Report to moderation"
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {locked ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>Gated for <strong className="uppercase">{reqTier}</strong> members. Activate the tier above to unlock.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTier(reqTier as 'insider' | 'patron')}
                      className="px-3 py-1 bg-slate-900 text-white font-semibold rounded cursor-pointer shrink-0"
                    >
                      Unlock Now
                    </button>
                  </div>
                ) : (
                  <>
                    {isMembership && reqTier !== 'free' && (
                      <div className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Unlocked via {activeTier.toUpperCase()} tier</span>
                      </div>
                    )}
                    <p className={`text-sm leading-relaxed whitespace-pre-line ${isDarkTheme ? 'text-slate-300' : 'text-slate-700'}`}>{post.body}</p>
                  </>
                )}

                <div className={`pt-4 border-t space-y-3 ${isDarkTheme ? 'border-slate-800' : 'border-slate-100'}`}>
                  {post.replies.map((r) => (
                    <div
                      key={r.id}
                      className={`p-3 rounded-lg text-xs border ${
                        r.isAccepted
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                          : isDarkTheme
                            ? 'bg-slate-950 border-slate-800 text-slate-300'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold">
                          {r.authorName} {r.isAccepted ? '· Accepted Solution' : ''}
                        </span>
                        {isForum && !r.isAccepted && (
                          <button
                            type="button"
                            onClick={() => handleAcceptReply(post.id, r.id)}
                            className="text-emerald-700 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Mark Accepted</span>
                          </button>
                        )}
                      </div>
                      <p className="leading-relaxed">{r.body}</p>
                    </div>
                  ))}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyDrafts[post.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      placeholder={isForum ? 'Write an answer...' : 'Add a comment...'}
                      className={`flex-1 px-3 py-1.5 text-xs border rounded-lg ${
                        isDarkTheme ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => handleReply(post.id)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Composer */}
        <aside
          className={`lg:col-span-4 border rounded-xl p-6 space-y-4 ${
            isDarkTheme ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <MessageSquare className="w-4 h-4" />
            <span>{isForum ? 'Ask a Question' : isReviews ? 'Submit Review' : 'Publish New Post'}</span>
          </div>
          <form onSubmit={handleCreatePost} className="space-y-3 text-xs">
            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder={isForum ? 'Question headline...' : 'Title...'}
              className={`w-full px-3 py-2 border rounded-lg ${isDarkTheme ? 'bg-slate-950 border-slate-700 text-white' : 'border-slate-300'}`}
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={postTopic}
                onChange={(e) => setPostTopic(e.target.value)}
                placeholder="Topic / Tag"
                className={`flex-1 px-3 py-2 border rounded-lg ${isDarkTheme ? 'bg-slate-950 border-slate-700 text-white' : 'border-slate-300'}`}
              />
              {(isReviews || isDirectory) && (
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="10"
                  value={postScore}
                  onChange={(e) => setPostScore(e.target.value)}
                  className={`w-20 px-2.5 py-2 font-mono border rounded-lg ${isDarkTheme ? 'bg-slate-950 border-slate-700 text-white' : 'border-slate-300'}`}
                />
              )}
            </div>
            <textarea
              required
              rows={4}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Write details..."
              className={`w-full px-3 py-2 border rounded-lg ${isDarkTheme ? 'bg-slate-950 border-slate-700 text-white' : 'border-slate-300'}`}
            />
            <button
              type="submit"
              style={{ backgroundColor: instance.branding.primaryColor }}
              className="w-full py-2.5 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Publish</span>
            </button>
          </form>
        </aside>
      </div>

      {/* Report Modal */}
      {reportTargetId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReportSubmit} className="bg-white text-slate-900 border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h4 className="font-display text-base font-bold">Report Content to Moderation</h4>
            <textarea required minLength={4} rows={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="Reason..." className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportTargetId(null)} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg cursor-pointer">
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
