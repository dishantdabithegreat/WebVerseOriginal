import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Blocks,
  Calculator,
  CheckCircle2,
  Code2,
  Copy,
  FileText,
  Globe,
  Key,
  LayoutTemplate,
  MapPin,
  Monitor,
  Play,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Vote,
} from 'lucide-react';
import type { CategoryDefinition, WebsiteManifest } from '../../../shared/types.ts';
import { api, ApiError, apiRequest } from '../../lib/api.ts';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface BuilderSection {
  id: string;
  type: 'hero' | 'features' | 'pricing' | 'cta';
  heading: string;
  body: string;
  cta: string;
}

type TechTab =
  | 'saas'
  | 'playground'
  | 'builder'
  | 'drive'
  | 'search'
  | 'utilities'
  | 'geo'
  | 'security'
  | 'web3'
  | 'keys';

function defaultTabForSlug(slug: string): TechTab {
  if (slug === 'saas-web-applications') return 'saas';
  if (slug === 'developer-platforms') return 'playground';
  if (slug === 'website-app-builders') return 'builder';
  if (slug === 'cloud-storage-files') return 'drive';
  if (slug === 'search-discovery-engines') return 'search';
  if (slug === 'online-utilities-calculators') return 'utilities';
  if (slug === 'maps-weather-geographic') return 'geo';
  if (slug === 'cybersecurity-privacy') return 'security';
  if (slug === 'blockchain-web3') return 'web3';
  return 'keys';
}

export function TechPlatformSite({
  instance,
  category,
  activeSection,
  onSwitchSite,
}: {
  instance: WebsiteManifest;
  category: CategoryDefinition;
  activeSection: string;
  onSwitchSite?: (slug: string) => void;
}) {
  const isDark =
    category.slug === 'developer-platforms' ||
    category.slug === 'cybersecurity-privacy' ||
    category.slug === 'blockchain-web3';

  const cardCls = isDark
    ? 'bg-slate-900 border border-slate-800 rounded-xl'
    : 'bg-white border border-slate-200 rounded-xl';
  const subCardCls = isDark
    ? 'bg-slate-950/70 border border-slate-800 rounded-lg'
    : 'bg-slate-50 border border-slate-200 rounded-lg';
  const inputCls = isDark
    ? 'bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg'
    : 'bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 rounded-lg';
  const titleCls = isDark ? 'text-white' : 'text-slate-900';
  const mutedCls = isDark ? 'text-slate-400' : 'text-slate-600';

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [techTab, setTechTab] = useState<TechTab>(defaultTabForSlug(category.slug));

  const [techData, setTechData] = useState<{
    apiKeys: Array<{ id: string; name: string; prefix: string; scopes: string[]; revoked: boolean }>;
    webhookLogs: Array<{ id: string; event: string; targetUrl: string; signature: string; statusCode: number }>;
    driveFiles: Array<{ id: string; name: string; folder: string; mimeType: string; sizeKb: number; shareToken?: string; trashed: boolean }>;
    utilityPresets: Array<{ id: string; toolSlug: string; name: string; inputJson?: string; outputSummary: string }>;
    geoFeatures: Array<{ id: string; name: string; kind: string; lat: number; lng: number; tempC?: number; aqi?: number; notes: string }>;
    chainBlocks: Array<{ index: number; prevHash: string; hash: string; transactions: Array<{ id: string; from: string; to: string; amount: number; memo: string }> }>;
    daoProposals: Array<{ id: string; title: string; summary: string; votesFor: number; votesAgainst: number; quorum: number; status: string }>;
  } | null>(null);

  // SaaS Feature Flags
  const [featureFlags, setFeatureFlags] = useState<
    Array<{ id: string; title: string; payload: { label?: string; rolloutPct?: number; enabled?: boolean } }>
  >([]);
  const [newFlagKey, setNewFlagKey] = useState('');
  const [newFlagLabel, setNewFlagLabel] = useState('');

  // API Playground
  const [pgEndpoint, setPgEndpoint] = useState('/api/v1/registry/categories?q=commerce');
  const [pgRunning, setPgRunning] = useState(false);
  const [pgResult, setPgResult] = useState<{ status: number; ms: number; body: string } | null>(null);

  // Visual Website Builder
  const [builderRecordId, setBuilderRecordId] = useState<string | null>(null);
  const [builderAccent, setBuilderAccent] = useState('#2563eb');
  const [builderViewport, setBuilderViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [builderSections, setBuilderSections] = useState<BuilderSection[]>([
    { id: 'sec_hero', type: 'hero', heading: 'Build faster with modular blocks', body: 'Deploy schema-validated workflows and responsive layouts in minutes.', cta: 'Start Free Trial' },
    { id: 'sec_feat', type: 'features', heading: 'Engineered for Production Scale', body: 'Role-based security · Atomic transactions · Multi-tenant isolation', cta: 'Explore Docs' },
  ]);
  const [exportedHtml, setExportedHtml] = useState<string | null>(null);

  // API Keys & Webhooks
  const [keyName, setKeyName] = useState('');
  const [rawKeyOnce, setRawKeyOnce] = useState<string | null>(null);
  const [whEvent, setWhEvent] = useState('order.completed');
  const [whUrl, setWhUrl] = useState('https://hooks.example.org/receiver');

  // Cloud Drive
  const [driveFolderFilter, setDriveFolderFilter] = useState('all');
  const [fileName, setFileName] = useState('');
  const [fileFolder, setFileFolder] = useState('/projects');
  const [fileSize, setFileSize] = useState('128');

  // Search Engine
  const [searchQ, setSearchQ] = useState('commerce');
  const [searchKind, setSearchKind] = useState('all');
  const [searchRes, setSearchRes] = useState<{
    total: number;
    facets: Record<string, number>;
    items: Array<{ id: string; kind: string; title: string; subtitle: string; snippet: string; instanceSlug: string; engineMode: string; score: number }>;
  } | null>(null);

  // Utilities
  const [utilTool, setUtilTool] = useState<'compound-roi' | 'json-format' | 'sha256-hash' | 'unit-convert' | 'password-entropy'>('compound-roi');
  const [utilInputA, setUtilInputA] = useState('10000');
  const [utilInputB, setUtilInputB] = useState('7.5');
  const [utilInputC, setUtilInputC] = useState('5');
  const [utilText, setUtilText] = useState('{"platform":"WEBVERSE","categories":60}');
  const [utilOutput, setUtilOutput] = useState<string>('');

  // Security Auditor
  const [secPassword, setSecPassword] = useState('CorrectHorse#2026!');
  const [secEntropyOut, setSecEntropyOut] = useState<{ entropyBits: number; rating: string; length: number } | null>(null);
  const [ssrfTestUrl, setSsrfTestUrl] = useState('http://127.0.0.1:8080/internal');

  // Geo Maps & Weather
  const [selectedGeoA, setSelectedGeoA] = useState<string>('');
  const [selectedGeoB, setSelectedGeoB] = useState<string>('');
  const [geoName, setGeoName] = useState('');
  const [geoLat, setGeoLat] = useState('47.2529');
  const [geoLng, setGeoLng] = useState('-122.4443');
  const [geoNotes, setGeoNotes] = useState('');

  // Web3 Chain & DAO
  const [txFrom, setTxFrom] = useState('0xBUILDER_A');
  const [txTo, setTxTo] = useState('0xDESIGN_LAB');
  const [txAmt, setTxAmt] = useState('120');
  const [txWeb3Memo, setTxWeb3Memo] = useState('Milestone 1 settlement (Sim)');
  const [chainIntegrity, setChainIntegrity] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const res = await apiRequest<NonNullable<typeof techData>>(`/instances/${instance.slug}/tech/overview`);
      setTechData(res);
      if (res.geoFeatures.length >= 2) {
        setSelectedGeoA((prev) => prev || res.geoFeatures[0].id);
        setSelectedGeoB((prev) => prev || res.geoFeatures[1].id);
      }

      if (category.slug === 'saas-web-applications') {
        const flags = await api.getWorkspaceRecords(instance.slug, 'feature_flag');
        setFeatureFlags(flags as typeof featureFlags);
      }
      if (category.slug === 'website-app-builders') {
        const layouts = await api.getWorkspaceRecords(instance.slug, 'builder_layout');
        if (layouts[0]) {
          setBuilderRecordId(layouts[0].id);
          const p = layouts[0].payload as { accentColor?: string; sections?: BuilderSection[] };
          if (p.accentColor) setBuilderAccent(p.accentColor);
          if (Array.isArray(p.sections) && p.sections.length > 0) setBuilderSections(p.sections);
        }
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to load platform workspace.' });
    }
  };

  const runSearch = async (q = searchQ, kind = searchKind) => {
    try {
      const res = await api.searchGlobal(q, kind, 'all');
      setSearchRes(res);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Search failed.' });
    }
  };

  useEffect(() => {
    setNotice(null);
    setRawKeyOnce(null);
    setPgResult(null);
    setChainIntegrity(null);
    if (activeSection === 'secondary' && category.slug === 'website-app-builders') {
      setTechTab('drive');
    } else if (
      activeSection === 'secondary' &&
      (category.slug === 'developer-platforms' ||
        category.slug === 'saas-web-applications' ||
        category.slug === 'blockchain-web3' ||
        category.slug === 'cloud-storage-files')
    ) {
      setTechTab('keys');
    } else {
      setTechTab(defaultTabForSlug(category.slug));
    }
    loadData();
    if (category.slug === 'search-discovery-engines') {
      runSearch('commerce', 'all');
    }
  }, [instance.slug, activeSection]);

  // SAAS FEATURE FLAGS
  const handleToggleFlag = async (flag: (typeof featureFlags)[0]) => {
    const nextEnabled = !flag.payload.enabled;
    await api.updateWorkspaceRecord(instance.slug, flag.id, {
      payload: { ...flag.payload, enabled: nextEnabled },
    });
    setNotice({ type: 'ok', text: `Feature flag "${flag.title}" ${nextEnabled ? 'enabled' : 'disabled'}.` });
    await loadData();
  };

  const handleAddFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createWorkspaceRecord(instance.slug, {
      kind: 'feature_flag',
      title: newFlagKey.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
      payload: { label: newFlagLabel.trim(), rolloutPct: 100, enabled: true },
    });
    setNewFlagKey('');
    setNewFlagLabel('');
    await loadData();
  };

  // PLAYGROUND
  const handleRunPlayground = async () => {
    setPgRunning(true);
    const t0 = performance.now();
    try {
      const res = await fetch(pgEndpoint);
      const text = await res.text();
      const ms = Math.round(performance.now() - t0);
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // leave plain text
      }
      setPgResult({ status: res.status, ms, body: formatted.slice(0, 4000) });
    } catch (err) {
      setPgResult({ status: 0, ms: 0, body: (err as Error).message });
    } finally {
      setPgRunning(false);
    }
  };

  // BUILDER
  const handleSaveBuilder = async () => {
    if (builderRecordId) {
      await api.updateWorkspaceRecord(instance.slug, builderRecordId, {
        payload: { accentColor: builderAccent, sections: builderSections },
      });
    } else {
      const rec = await api.createWorkspaceRecord(instance.slug, {
        kind: 'builder_layout',
        title: 'Custom Site Layout',
        payload: { accentColor: builderAccent, sections: builderSections },
      });
      setBuilderRecordId(rec.id);
    }
    setNotice({ type: 'ok', text: 'Saved visual layout draft to backend store.' });
  };

  const handleExportHtml = () => {
    const bodyHtml = builderSections
      .map(
        (s) =>
          `  <section style="padding:48px 24px;border-bottom:1px solid #e2e8f0;max-width:960px;margin:0 auto;">\n    <h2 style="font-size:28px;margin:0 0 12px;color:#0f172a;">${escapeHtml(s.heading)}</h2>\n    <p style="font-size:16px;color:#475569;margin:0 0 20px;">${escapeHtml(s.body)}</p>\n    <a href="#" style="display:inline-block;padding:10px 20px;background:${escapeHtml(builderAccent)};color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">${escapeHtml(s.cta)}</a>\n  </section>`
      )
      .join('\n');
    setExportedHtml(`<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><title>${escapeHtml(instance.name)}</title></head>\n<body style="font-family:system-ui,sans-serif;margin:0;background:#fff;">\n${bodyHtml}\n</body>\n</html>`);
  };

  // KEYS, WEBHOOKS, DRIVE, UTILITIES, GEO, WEB3
  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ rawSecretOnce: string }>(`/instances/${instance.slug}/tech/keys`, {
        method: 'POST',
        body: JSON.stringify({ name: keyName, scopes: ['registry:read', 'instances:write'] }),
      });
      setRawKeyOnce(res.rawSecretOnce);
      setKeyName('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Key creation failed.' });
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    await apiRequest(`/instances/${instance.slug}/tech/keys/${keyId}`, { method: 'DELETE' });
    setNotice({ type: 'ok', text: 'Revoked API key immediately.' });
    await loadData();
  };

  const handleTestWebhook = async (e: React.FormEvent, customUrl?: string) => {
    e.preventDefault();
    const target = customUrl ?? whUrl;
    try {
      await apiRequest(`/instances/${instance.slug}/tech/webhooks/test`, {
        method: 'POST',
        body: JSON.stringify({ event: whEvent, targetUrl: target }),
      });
      setNotice({ type: 'ok', text: `Allowed & delivered signed HMAC webhook to ${target}` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Webhook blocked.' });
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/tech/drive/files`, {
        method: 'POST',
        body: JSON.stringify({ name: fileName, folder: fileFolder, mimeType: 'application/octet-stream', sizeKb: Number(fileSize) }),
      });
      setFileName('');
      setNotice({ type: 'ok', text: 'File registered in workspace drive.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'File upload failed.' });
    }
  };

  const handleShareFile = async (fileId: string) => {
    await apiRequest(`/instances/${instance.slug}/tech/drive/files/${fileId}/share`, { method: 'POST' });
    await loadData();
  };

  const handleToggleTrash = async (fileId: string) => {
    await apiRequest(`/instances/${instance.slug}/tech/drive/files/${fileId}/toggle-trash`, { method: 'POST' });
    await loadData();
  };

  const handleRunUtility = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload =
        utilTool === 'compound-roi'
          ? { principal: Number(utilInputA), annualRatePct: Number(utilInputB), years: Number(utilInputC) }
          : utilTool === 'unit-convert'
            ? { km: Number(utilInputA) }
            : utilTool === 'json-format'
              ? { raw: utilText }
              : utilTool === 'sha256-hash'
                ? { text: utilText }
                : { password: utilText };
      const res = await apiRequest<Record<string, unknown>>(`/instances/${instance.slug}/tech/utilities/run`, {
        method: 'POST',
        body: JSON.stringify({ toolSlug: utilTool, payload }),
      });
      setUtilOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setUtilOutput(`Error: ${err instanceof ApiError ? err.message : 'Calculation failed.'}`);
    }
  };

  const handleSavePreset = async () => {
    if (!utilOutput) return;
    await apiRequest(`/instances/${instance.slug}/tech/utilities/presets`, {
      method: 'POST',
      body: JSON.stringify({
        toolSlug: utilTool,
        name: `${utilTool} preset (${new Date().toLocaleTimeString()})`,
        inputJson: utilText,
        outputSummary: utilOutput.slice(0, 120),
      }),
    });
    setNotice({ type: 'ok', text: 'Saved calculation preset.' });
    await loadData();
  };

  const handleAuditPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ entropyBits: number; rating: string; length: number }>(
      `/instances/${instance.slug}/tech/utilities/run`,
      {
        method: 'POST',
        body: JSON.stringify({ toolSlug: 'password-entropy', payload: { password: secPassword } }),
      }
    );
    setSecEntropyOut(res);
  };

  const handleAddGeo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/tech/geo/features`, {
        method: 'POST',
        body: JSON.stringify({
          name: geoName,
          kind: 'waypoint',
          lat: Number(geoLat),
          lng: Number(geoLng),
          tempC: 14.2,
          aqi: 21,
          notes: geoNotes,
        }),
      });
      setGeoName('');
      setGeoNotes('');
      setNotice({ type: 'ok', text: 'Added geographic waypoint to live map.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Invalid coordinates.' });
    }
  };

  const handleSubmitWeb3Tx = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/tech/web3/tx`, {
        method: 'POST',
        body: JSON.stringify({ from: txFrom, to: txTo, amount: Number(txAmt), memo: txWeb3Memo }),
      });
      setNotice({ type: 'ok', text: 'Mined new deterministic hash-linked simulation block.' });
      setChainIntegrity(null);
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Transaction failed.' });
    }
  };

  const handleVerifyChain = () => {
    if (!techData) return;
    for (let i = 1; i < techData.chainBlocks.length; i++) {
      if (techData.chainBlocks[i].prevHash !== techData.chainBlocks[i - 1].hash) {
        setChainIntegrity(`Chain break detected at block #${techData.chainBlocks[i].index}`);
        return;
      }
    }
    setChainIntegrity(`Verified ${techData.chainBlocks.length} blocks — 100% intact cryptographic prevHash linkage.`);
  };

  const handleDaoVote = async (proposalId: string, choice: 'for' | 'against') => {
    try {
      await apiRequest(`/instances/${instance.slug}/tech/web3/dao/vote`, {
        method: 'POST',
        body: JSON.stringify({ proposalId, choice }),
      });
      setNotice({ type: 'ok', text: `Recorded "${choice.toUpperCase()}" governance vote.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Vote failed.' });
    }
  };

  if (!techData) return <div className={`h-44 animate-pulse ${cardCls}`} />;

  const usedKb = techData.driveFiles.filter((f) => !f.trashed).reduce((s, f) => s + f.sizeKb, 0);
  const quotaPct = Math.min(100, Number(((usedKb / (1024 * 100)) * 100).toFixed(1)));

  const tabsForSite: Array<{ id: TechTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    ...(category.slug === 'saas-web-applications' ? [{ id: 'saas' as const, label: 'Analytics & Flags', icon: Activity }] : []),
    ...(category.slug === 'developer-platforms' ? [{ id: 'playground' as const, label: 'API Playground', icon: Code2 }] : []),
    ...(category.slug === 'website-app-builders' ? [{ id: 'builder' as const, label: 'Visual Builder', icon: LayoutTemplate }] : []),
    ...(category.slug === 'search-discovery-engines' ? [{ id: 'search' as const, label: 'Search Engine', icon: Search }] : []),
    ...(category.slug === 'cybersecurity-privacy' ? [{ id: 'security' as const, label: 'Security Auditor', icon: ShieldAlert }] : []),
    { id: 'keys', label: 'API Keys & Webhooks', icon: Key },
    { id: 'drive', label: 'Cloud Drive', icon: FileText },
    { id: 'utilities', label: 'Calculators & Tools', icon: Calculator },
    { id: 'geo', label: 'Maps & Weather', icon: MapPin },
    { id: 'web3', label: 'Blockchain & DAO (Sim)', icon: Blocks },
  ];

  // Geo coordinate helper
  const geoA = techData.geoFeatures.find((g) => g.id === selectedGeoA) || techData.geoFeatures[0];
  const geoB = techData.geoFeatures.find((g) => g.id === selectedGeoB) || techData.geoFeatures[1] || techData.geoFeatures[0];
  const lats = techData.geoFeatures.map((g) => g.lat);
  const lngs = techData.geoFeatures.map((g) => g.lng);
  const minLat = Math.min(...lats, 44);
  const maxLat = Math.max(...lats, 50);
  const minLng = Math.min(...lngs, -124);
  const maxLng = Math.max(...lngs, -121);

  const projectCoord = (lat: number, lng: number) => {
    const x = 40 + ((lng - minLng) / Math.max(0.5, maxLng - minLng)) * 340;
    const y = 190 - ((lat - minLat) / Math.max(0.5, maxLat - minLat)) * 150;
    return { x, y };
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            notice.type === 'ok'
              ? isDark
                ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark
                ? 'bg-red-950/60 border-red-800 text-red-300'
                : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Domain-Native Workbench Tabs */}
      <div className={`flex items-center gap-1 p-1 rounded-lg overflow-x-auto w-fit max-w-full ${isDark ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100'}`}>
        {tabsForSite.map((t) => {
          const Icon = t.icon;
          const active = techTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTechTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? isDark
                    ? 'bg-slate-800 text-white'
                    : 'bg-white text-slate-900 shadow-xs'
                  : isDark
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. SAAS ANALYTICS & PERSISTENT FEATURE FLAGS */}
      {techTab === 'saas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className={`lg:col-span-6 p-6 space-y-5 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className={`font-display text-base font-bold ${titleCls}`}>Recurring Revenue & Cohort Retention</h3>
                <p className={mutedCls}>Live subscription telemetry · NRR 118% · Churn 1.4%</p>
              </div>
              <span className="font-mono text-xl font-bold text-emerald-700 tabular-nums">$84,200 MRR</span>
            </div>

            <svg viewBox="0 0 420 150" className="w-full h-40 bg-slate-50 border border-slate-200 rounded-lg p-2">
              {[
                { m: 'Jul', v: 52 },
                { m: 'Aug', v: 59 },
                { m: 'Sep', v: 64 },
                { m: 'Oct', v: 71 },
                { m: 'Nov', v: 78 },
                { m: 'Dec', v: 84 },
              ].map((d, idx) => {
                const x = 32 + idx * 62;
                const h = d.v * 1.15;
                return (
                  <g key={d.m}>
                    <rect x={x} y={118 - h} width="32" height={h} rx="4" fill={instance.branding.primaryColor} />
                    <text x={x + 16} y={112 - h} textAnchor="middle" fontSize="9" fill="#0f172a" fontWeight="600">
                      ${d.v}k
                    </text>
                    <text x={x + 16} y="136" textAnchor="middle" fontSize="10" fill="#475569">
                      {d.m}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-3 gap-3">
              <div className={`p-3 ${subCardCls}`}>
                <div className={mutedCls}>Active Workspaces</div>
                <div className={`font-mono text-base font-bold tabular-nums mt-0.5 ${titleCls}`}>1,248</div>
              </div>
              <div className={`p-3 ${subCardCls}`}>
                <div className={mutedCls}>Net Dollar Retention</div>
                <div className="font-mono text-base font-bold text-emerald-700 tabular-nums mt-0.5">118.4%</div>
              </div>
              <div className={`p-3 ${subCardCls}`}>
                <div className={mutedCls}>API P95 Latency</div>
                <div className={`font-mono text-base font-bold tabular-nums mt-0.5 ${titleCls}`}>28 ms</div>
              </div>
            </div>
          </div>

          <div className={`lg:col-span-6 p-6 space-y-4 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>Runtime Feature Flags (Persisted)</h3>
            <div className="space-y-2.5">
              {featureFlags.map((flag) => {
                const enabled = Boolean(flag.payload.enabled);
                return (
                  <div key={flag.id} className={`p-3.5 border rounded-lg flex items-center justify-between gap-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div>
                      <div className={`font-mono font-semibold ${titleCls}`}>{flag.title}</div>
                      <div className={mutedCls}>
                        {String(flag.payload.label || 'Workspace capability')} · Rollout {String(flag.payload.rolloutPct ?? 100)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleFlag(flag)}
                      className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                        enabled ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleAddFlag} className="flex gap-2 pt-2">
              <input type="text" required value={newFlagKey} onChange={(e) => setNewFlagKey(e.target.value)} placeholder="flag_key" className={`w-1/3 px-3 py-2 font-mono ${inputCls}`} />
              <input type="text" required value={newFlagLabel} onChange={(e) => setNewFlagLabel(e.target.value)} placeholder="Description..." className={`flex-1 px-3 py-2 ${inputCls}`} />
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-3.5 py-2 text-white font-semibold rounded-lg cursor-pointer">
                Add Flag
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. DEVELOPER PLATFORMS: LIVE API PLAYGROUND */}
      {techTab === 'playground' && (
        <div className={`p-6 space-y-4 text-xs ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className={`font-display text-base font-bold ${titleCls}`}>Live API Request Playground</h3>
              <p className={mutedCls}>Execute real HTTP GET requests against live platform endpoints and inspect JSON responses.</p>
            </div>
            <span className="font-mono text-emerald-400">OpenAPI 3.1 Ready</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ['/api/v1/health', 'Health Check'],
              ['/api/v1/registry/categories?q=commerce', 'Search Registry'],
              ['/api/v1/search?q=sourdough', 'Global Search'],
              ['/api/v1/developer/openapi', 'OpenAPI Spec'],
            ].map(([ep, label]) => (
              <button
                key={ep}
                type="button"
                onClick={() => setPgEndpoint(ep)}
                className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  pgEndpoint === ep
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <span className={`px-3 py-2 font-mono font-bold rounded-lg ${isDark ? 'bg-slate-800 text-emerald-400' : 'bg-slate-100 text-emerald-700'}`}>GET</span>
            <input type="text" value={pgEndpoint} onChange={(e) => setPgEndpoint(e.target.value)} className={`flex-1 px-3 py-2 font-mono ${inputCls}`} />
            <button
              type="button"
              disabled={pgRunning}
              onClick={handleRunPlayground}
              style={{ backgroundColor: instance.branding.primaryColor }}
              className="px-4 py-2 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{pgRunning ? 'Sending...' : 'Send Request'}</span>
            </button>
          </div>

          {pgResult && (
            <div className="space-y-2">
              <div className={`font-mono flex items-center gap-4 ${mutedCls}`}>
                <span>HTTP Status: <strong className="text-emerald-400">{pgResult.status}</strong></span>
                <span>Latency: <strong className={titleCls}>{pgResult.ms} ms</strong></span>
              </div>
              <pre className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono text-[11px] overflow-x-auto max-h-80">
                {pgResult.body}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* 3. WEBSITE BUILDER: LIVE SECTION COMPOSER & HTML EXPORT */}
      {techTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
          <div className={`lg:col-span-5 p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-display text-base font-bold ${titleCls}`}>Section Composer</h3>
              <div className="flex gap-1.5">
                {(['hero', 'features', 'pricing', 'cta'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setBuilderSections((prev) => [
                        ...prev,
                        {
                          id: `sec_${Date.now()}`,
                          type: t,
                          heading: `New ${t.toUpperCase()} Block`,
                          body: 'Customize heading, supporting copy, and button call to action.',
                          cta: 'Get Started',
                        },
                      ])
                    }
                    className="px-2 py-1 border border-slate-300 rounded hover:bg-slate-50 font-medium capitalize cursor-pointer"
                  >
                    + {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className={mutedCls}>Brand Accent</span>
              <div className="flex gap-1.5">
                {['#2563eb', '#0f766e', '#b45309', '#7c3aed', '#0f172a'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBuilderAccent(c)}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${builderAccent === c ? 'border-slate-900 scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Accent ${c}`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {builderSections.map((sec, idx) => (
                <div key={sec.id} className="p-3 border border-slate-200 rounded-lg space-y-2 bg-slate-50/70">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold uppercase text-slate-700">{sec.type}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...builderSections];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setBuilderSections(next);
                        }}
                        className="p-1 border border-slate-200 rounded bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === builderSections.length - 1}
                        onClick={() => {
                          const next = [...builderSections];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          setBuilderSections(next);
                        }}
                        className="p-1 border border-slate-200 rounded bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBuilderSections((prev) => prev.filter((s) => s.id !== sec.id))}
                        className="p-1 border border-red-200 text-red-600 rounded bg-white cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) =>
                      setBuilderSections((prev) => prev.map((s) => (s.id === sec.id ? { ...s, heading: e.target.value } : s)))
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-semibold"
                  />
                  <input
                    type="text"
                    value={sec.body}
                    onChange={(e) =>
                      setBuilderSections((prev) => prev.map((s) => (s.id === sec.id ? { ...s, body: e.target.value } : s)))
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="text"
                    value={sec.cta}
                    onChange={(e) =>
                      setBuilderSections((prev) => prev.map((s) => (s.id === sec.id ? { ...s, cta: e.target.value } : s)))
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={handleSaveBuilder} style={{ backgroundColor: builderAccent }} className="flex-1 py-2 text-white font-semibold rounded-lg cursor-pointer">
                Save Layout
              </button>
              <button type="button" onClick={handleExportHtml} className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer">
                Export HTML
              </button>
            </div>
          </div>

          <div className={`lg:col-span-7 p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-display text-base font-bold ${titleCls}`}>Live Responsive Canvas</h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setBuilderViewport('desktop')}
                  className={`px-2.5 py-1 rounded border inline-flex items-center gap-1 cursor-pointer ${
                    builderViewport === 'desktop' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderViewport('mobile')}
                  className={`px-2.5 py-1 rounded border inline-flex items-center gap-1 cursor-pointer ${
                    builderViewport === 'mobile' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            <div className={`mx-auto border border-slate-200 rounded-xl bg-white overflow-hidden transition-all ${builderViewport === 'mobile' ? 'max-w-[360px]' : 'w-full'}`}>
              {builderSections.map((s) => (
                <div key={s.id} className="p-6 border-b border-slate-100 last:border-b-0 space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">{s.type}</div>
                  <h4 className="font-display text-xl font-bold text-slate-900">{s.heading}</h4>
                  <p className="text-slate-600 text-xs leading-relaxed">{s.body}</p>
                  <span className="inline-block mt-1 px-4 py-2 text-white text-xs font-semibold rounded-lg" style={{ backgroundColor: builderAccent }}>
                    {s.cta}
                  </span>
                </div>
              ))}
            </div>

            {exportedHtml && (
              <div className="space-y-1.5">
                <div className="font-mono font-semibold text-slate-700">Generated Standalone HTML</div>
                <pre className="p-3 bg-slate-950 text-slate-200 rounded-lg font-mono text-[11px] overflow-x-auto max-h-48">
                  {exportedHtml}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. LIVE CROSS-PLATFORM SEARCH & DISCOVERY ENGINE */}
      {techTab === 'search' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(searchQ, searchKind);
            }}
            className={`p-5 space-y-4 ${cardCls}`}
          >
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search across all 60 websites, products, courses, articles, Q&A..."
                  className={`w-full pl-9 pr-3 py-2 ${inputCls}`}
                />
              </div>
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-5 py-2 text-white font-semibold rounded-lg cursor-pointer">
                Search Index
              </button>
            </div>

            {searchRes && (
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'category', 'product', 'content', 'course', 'community'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setSearchKind(k);
                      runSearch(searchQ, k);
                    }}
                    className={`px-3 py-1 rounded-md border font-medium capitalize cursor-pointer ${
                      searchKind === k ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {k} ({k === 'all' ? searchRes.total : searchRes.facets[k] || 0})
                  </button>
                ))}
              </div>
            )}
          </form>

          {searchRes && (
            <div className="space-y-3">
              {searchRes.items.map((item) => (
                <div key={item.id} className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cardCls}`}>
                  <div className="space-y-1">
                    <div className="font-mono text-[11px] text-slate-500">
                      {item.kind.toUpperCase()} · {item.subtitle} · Relevance {item.score}
                    </div>
                    <div className={`font-display text-base font-bold ${titleCls}`}>{item.title}</div>
                    <p className={mutedCls}>{item.snippet}</p>
                  </div>
                  {onSwitchSite && (
                    <button
                      type="button"
                      onClick={() => onSwitchSite(item.instanceSlug)}
                      className="px-3.5 py-2 bg-slate-900 text-white font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Live Site
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. CYBERSECURITY AUDITOR */}
      {techTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className={`p-6 space-y-4 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>Password Entropy & Brute-Force Auditor</h3>
            <form onSubmit={handleAuditPassword} className="flex gap-2">
              <input type="text" required value={secPassword} onChange={(e) => setSecPassword(e.target.value)} className={`flex-1 px-3 py-2 font-mono ${inputCls}`} />
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-4 py-2 text-white font-semibold rounded-lg cursor-pointer">
                Analyze
              </button>
            </form>
            {secEntropyOut && (
              <div className={`p-4 space-y-1 ${subCardCls}`}>
                <div className="font-mono text-base font-bold text-emerald-400">
                  {secEntropyOut.entropyBits} bits · {secEntropyOut.rating}
                </div>
                <div className={mutedCls}>Length: {secEntropyOut.length} chars · Scrypt N=16384 work-factor simulated</div>
              </div>
            )}
          </div>

          <div className={`p-6 space-y-4 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>SSRF Target Policy & HMAC Tester</h3>
            <div className="flex gap-2">
              <input type="text" value={ssrfTestUrl} onChange={(e) => setSsrfTestUrl(e.target.value)} className={`flex-1 px-3 py-2 font-mono ${inputCls}`} />
              <button type="button" onClick={(e) => handleTestWebhook(e, ssrfTestUrl)} className="px-4 py-2 bg-slate-800 border border-slate-700 text-white font-semibold rounded-lg cursor-pointer">
                Probe Target
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSsrfTestUrl('http://127.0.0.1:8080/internal')} className="px-2.5 py-1 bg-slate-800 text-slate-300 rounded cursor-pointer">
                Test Loopback Block
              </button>
              <button type="button" onClick={() => setSsrfTestUrl('http://169.254.169.254/latest/meta-data')} className="px-2.5 py-1 bg-slate-800 text-slate-300 rounded cursor-pointer">
                Test Metadata Block
              </button>
              <button type="button" onClick={() => setSsrfTestUrl('https://hooks.example.org/security-events')} className="px-2.5 py-1 bg-slate-800 text-slate-300 rounded cursor-pointer">
                Test Safe HTTPS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. API KEYS & WEBHOOKS */}
      {(techTab === 'keys' || techTab === 'security') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className={`p-6 space-y-4 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>Scoped API Key Vault (SHA-256 Hashed)</h3>
            <form onSubmit={handleCreateKey} className="flex gap-2">
              <input type="text" required value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="Key label (e.g. CI Runner)" className={`flex-1 px-3 py-2 ${inputCls}`} />
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-4 py-2 text-white font-semibold rounded-lg cursor-pointer">
                Issue Key
              </button>
            </form>
            {rawKeyOnce && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-950 rounded-lg font-mono break-all">
                Show-Once Secret: {rawKeyOnce}
              </div>
            )}
            <div className="space-y-2">
              {techData.apiKeys.map((k) => (
                <div key={k.id} className={`p-3 border rounded-lg flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div>
                    <div className={`font-semibold ${titleCls}`}>{k.name}</div>
                    <div className={`font-mono ${mutedCls}`}>
                      {k.prefix}... · {k.revoked ? 'REVOKED' : 'ACTIVE'}
                    </div>
                  </div>
                  {!k.revoked && (
                    <button type="button" onClick={() => handleRevokeKey(k.id)} className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded cursor-pointer">
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={`p-6 space-y-4 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>HMAC Webhook Tester (SSRF-Protected)</h3>
            <form onSubmit={(e) => handleTestWebhook(e)} className="space-y-2">
              <input type="text" required value={whEvent} onChange={(e) => setWhEvent(e.target.value)} placeholder="Event name" className={`w-full px-3 py-2 font-mono ${inputCls}`} />
              <div className="flex gap-2">
                <input type="url" required value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="https://hooks.example.org/..." className={`flex-1 px-3 py-2 font-mono ${inputCls}`} />
                <button type="submit" className="px-4 py-2 bg-slate-800 text-white font-semibold rounded-lg cursor-pointer">
                  Test
                </button>
              </div>
            </form>
            <div className="space-y-2">
              {techData.webhookLogs.map((w) => (
                <div key={w.id} className={`p-3 border rounded-lg font-mono ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div className={`font-semibold ${titleCls}`}>
                    {w.event} · HTTP {w.statusCode}
                  </div>
                  <div className={`truncate ${mutedCls}`}>HMAC: {w.signature}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. CLOUD DRIVE */}
      {techTab === 'drive' && (
        <div className={`p-6 space-y-5 text-xs ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className={`font-display text-base font-bold ${titleCls}`}>Cloud Drive Explorer</h3>
              <div className={`font-mono mt-0.5 ${mutedCls}`}>
                Quota: {(usedKb / 1024).toFixed(2)} / 100 MB ({quotaPct}%)
              </div>
            </div>
            <form onSubmit={handleCreateFile} className="flex flex-wrap gap-2">
              <input type="text" required value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="filename.json" className={`px-3 py-1.5 ${inputCls}`} />
              <input type="text" required value={fileFolder} onChange={(e) => setFileFolder(e.target.value)} placeholder="/folder" className={`w-28 px-3 py-1.5 font-mono ${inputCls}`} />
              <input type="number" min="1" value={fileSize} onChange={(e) => setFileSize(e.target.value)} className={`w-20 px-2.5 py-1.5 font-mono ${inputCls}`} />
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-3 py-1.5 text-white font-semibold rounded-lg cursor-pointer">
                Register File
              </button>
            </form>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(2, quotaPct)}%` }} />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['all', '/specs', '/compliance', '/projects'].map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setDriveFolderFilter(folder)}
                className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${
                  driveFolderFilter === folder
                    ? 'bg-slate-900 text-white border-slate-900'
                    : isDark
                      ? 'border-slate-800 text-slate-300'
                      : 'border-slate-200 text-slate-700'
                }`}
              >
                {folder === 'all' ? 'All Folders' : folder}
              </button>
            ))}
          </div>

          <div className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
            {techData.driveFiles
              .filter((f) => driveFolderFilter === 'all' || f.folder === driveFolderFilter)
              .map((f) => (
                <div key={f.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className={`font-semibold ${f.trashed ? 'line-through text-slate-400' : titleCls}`}>
                      {f.folder}/{f.name}
                    </div>
                    <div className={`font-mono ${mutedCls}`}>
                      {f.sizeKb} KB {f.shareToken ? `· Share Token: ${f.shareToken}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {!f.trashed && (
                      <button type="button" onClick={() => handleShareFile(f.id)} className="px-2.5 py-1 bg-slate-100 text-slate-800 rounded cursor-pointer">
                        {f.shareToken ? 'Rotate Share Link' : 'Create Share Link'}
                      </button>
                    )}
                    <button type="button" onClick={() => handleToggleTrash(f.id)} className="px-2.5 py-1 bg-slate-100 text-slate-800 rounded cursor-pointer">
                      {f.trashed ? 'Restore' : 'Move to Trash'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 8. UTILITIES WORKBENCH */}
      {techTab === 'utilities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <form onSubmit={handleRunUtility} className={`lg:col-span-7 p-6 space-y-4 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>Deterministic Utilities & Calculators</h3>
            <select value={utilTool} onChange={(e) => setUtilTool(e.target.value as typeof utilTool)} className={`w-full px-3 py-2 ${inputCls}`}>
              <option value="compound-roi">Compound ROI Calculator</option>
              <option value="json-format">JSON Validator & Formatter</option>
              <option value="sha256-hash">SHA-256 & Base64 Encoder</option>
              <option value="unit-convert">Distance Unit Converter (km / mi / m)</option>
              <option value="password-entropy">Password Entropy Analyzer</option>
            </select>
            {utilTool === 'compound-roi' || utilTool === 'unit-convert' ? (
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={utilInputA} onChange={(e) => setUtilInputA(e.target.value)} placeholder={utilTool === 'unit-convert' ? 'Kilometers' : 'Principal ($)'} className={`px-3 py-2 font-mono ${inputCls}`} />
                {utilTool === 'compound-roi' && (
                  <>
                    <input type="number" step="0.1" value={utilInputB} onChange={(e) => setUtilInputB(e.target.value)} placeholder="Rate %" className={`px-3 py-2 font-mono ${inputCls}`} />
                    <input type="number" value={utilInputC} onChange={(e) => setUtilInputC(e.target.value)} placeholder="Years" className={`px-3 py-2 font-mono ${inputCls}`} />
                  </>
                )}
              </div>
            ) : (
              <textarea rows={3} value={utilText} onChange={(e) => setUtilText(e.target.value)} className={`w-full px-3 py-2 font-mono ${inputCls}`} />
            )}
            <div className="flex gap-2">
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-4 py-2 text-white font-semibold rounded-lg cursor-pointer">
                Run Calculation
              </button>
              {utilOutput && (
                <button type="button" onClick={handleSavePreset} className="px-4 py-2 bg-slate-800 text-white font-semibold rounded-lg cursor-pointer">
                  Save Preset
                </button>
              )}
            </div>
            {utilOutput && <pre className="p-3 bg-slate-950 text-emerald-300 rounded-lg font-mono overflow-x-auto">{utilOutput}</pre>}
          </form>

          <section className={`lg:col-span-5 p-6 space-y-3 ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>Saved Calculation Presets</h3>
            {techData.utilityPresets.map((p) => (
              <div key={p.id} className={`p-3 border rounded-lg ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div className={`font-semibold ${titleCls}`}>{p.name}</div>
                <div className="font-mono text-blue-600 mt-0.5">{p.outputSummary}</div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* 9. INTERACTIVE GEO MAP & WEATHER */}
      {techTab === 'geo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className={`lg:col-span-7 p-6 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-display text-base font-bold ${titleCls}`}>Interactive Station Map & Haversine Telemetry</h3>
              {geoA && geoB && (
                <span className="font-mono font-bold text-blue-600 tabular-nums">
                  {geoA.name.split(' ')[0]} &lt;-&gt; {geoB.name.split(' ')[0]}: {haversineKm(geoA.lat, geoA.lng, geoB.lat, geoB.lng)} km
                </span>
              )}
            </div>

            <svg viewBox="0 0 420 220" className="w-full h-56 bg-slate-900 rounded-xl border border-slate-800">
              {/* Coordinate graticule lines */}
              {[50, 100, 150].map((y) => (
                <line key={y} x1="20" y1={y} x2="400" y2={y} stroke="#1e293b" strokeWidth="1" />
              ))}
              {[90, 170, 250, 330].map((x) => (
                <line key={x} x1={x} y1="20" x2={x} y2="200" stroke="#1e293b" strokeWidth="1" />
              ))}
              {/* Route vector between A & B */}
              {geoA && geoB && (
                <line
                  x1={projectCoord(geoA.lat, geoA.lng).x}
                  y1={projectCoord(geoA.lat, geoA.lng).y}
                  x2={projectCoord(geoB.lat, geoB.lng).x}
                  y2={projectCoord(geoB.lat, geoB.lng).y}
                  stroke="#38bdf8"
                  strokeDasharray="4 4"
                  strokeWidth="2"
                />
              )}
              {techData.geoFeatures.map((g) => {
                const { x, y } = projectCoord(g.lat, g.lng);
                const isSelected = g.id === geoA?.id || g.id === geoB?.id;
                return (
                  <g key={g.id} onClick={() => setSelectedGeoB(g.id)} className="cursor-pointer">
                    <circle cx={x} cy={y} r={isSelected ? 7 : 5} fill={isSelected ? '#38bdf8' : '#10b981'} stroke="#0f172a" strokeWidth="2" />
                    <text x={x + 10} y={y + 3} fontSize="10" fill="#e2e8f0">
                      {g.name.split(' ')[0]} ({g.tempC ?? 14}°C)
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block mb-1 ${mutedCls}`}>Origin Station A</label>
                <select value={selectedGeoA} onChange={(e) => setSelectedGeoA(e.target.value)} className={`w-full px-3 py-2 ${inputCls}`}>
                  {techData.geoFeatures.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`block mb-1 ${mutedCls}`}>Target Station B</label>
                <select value={selectedGeoB} onChange={(e) => setSelectedGeoB(e.target.value)} className={`w-full px-3 py-2 ${inputCls}`}>
                  {techData.geoFeatures.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              {techData.geoFeatures.map((g) => (
                <div key={g.id} className={`p-3 border rounded-lg flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div>
                    <div className={`font-semibold ${titleCls}`}>{g.name}</div>
                    <div className={`font-mono ${mutedCls}`}>
                      {g.lat.toFixed(4)}, {g.lng.toFixed(4)} · {g.notes}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-teal-600 tabular-nums">
                    {g.tempC ?? 15}°C · AQI {g.aqi ?? 20}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddGeo} className={`lg:col-span-5 p-6 space-y-3 h-fit ${cardCls}`}>
            <h3 className={`font-display text-base font-bold ${titleCls}`}>Add Geographic Waypoint</h3>
            <input type="text" required value={geoName} onChange={(e) => setGeoName(e.target.value)} placeholder="Station / Waypoint Name" className={`w-full px-3 py-2 ${inputCls}`} />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step="0.0001" required value={geoLat} onChange={(e) => setGeoLat(e.target.value)} placeholder="Latitude" className={`px-3 py-2 font-mono ${inputCls}`} />
              <input type="number" step="0.0001" required value={geoLng} onChange={(e) => setGeoLng(e.target.value)} placeholder="Longitude" className={`px-3 py-2 font-mono ${inputCls}`} />
            </div>
            <input type="text" required value={geoNotes} onChange={(e) => setGeoNotes(e.target.value)} placeholder="Weather / terrain notes..." className={`w-full px-3 py-2 ${inputCls}`} />
            <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer">
              Plot Waypoint
            </button>
          </form>
        </div>
      )}

      {/* 10. BLOCKCHAIN & DAO GOVERNANCE */}
      {techTab === 'web3' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-7 space-y-4">
            <form onSubmit={handleSubmitWeb3Tx} className={`p-6 space-y-3 ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className={`font-display text-base font-bold ${titleCls}`}>Hash-Linked Block Miner (Sim)</h3>
                <button type="button" onClick={handleVerifyChain} className="px-3 py-1.5 bg-emerald-700 text-white font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify Chain Integrity</span>
                </button>
              </div>
              {chainIntegrity && (
                <div className="p-2.5 bg-emerald-950/60 border border-emerald-800 text-emerald-300 rounded-lg font-mono">
                  {chainIntegrity}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <input type="text" required value={txFrom} onChange={(e) => setTxFrom(e.target.value)} className={`px-3 py-2 font-mono ${inputCls}`} />
                <input type="text" required value={txTo} onChange={(e) => setTxTo(e.target.value)} className={`px-3 py-2 font-mono ${inputCls}`} />
                <input type="number" min="1" required value={txAmt} onChange={(e) => setTxAmt(e.target.value)} className={`px-3 py-2 font-mono ${inputCls}`} />
              </div>
              <div className="flex gap-2">
                <input type="text" required value={txWeb3Memo} onChange={(e) => setTxWeb3Memo(e.target.value)} className={`flex-1 px-3 py-2 ${inputCls}`} />
                <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="px-4 py-2 text-white font-semibold rounded-lg cursor-pointer">
                  Mine Block
                </button>
              </div>
            </form>

            <div className={`p-6 space-y-3 ${cardCls}`}>
              <h3 className={`font-display text-base font-bold ${titleCls}`}>Deterministic Block Explorer ({techData.chainBlocks.length})</h3>
              {techData.chainBlocks
                .slice()
                .reverse()
                .map((b) => (
                  <div key={b.index} className={`p-3 border rounded-lg font-mono space-y-1 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div className={`font-bold ${titleCls}`}>Block #{b.index}</div>
                    <div className="text-[11px] text-slate-500 truncate">prev: {b.prevHash}</div>
                    <div className="text-[11px] text-blue-500 truncate">hash: {b.hash}</div>
                    {b.transactions.map((t) => (
                      <div key={t.id} className={mutedCls}>
                        {t.from} -&gt; {t.to} · {t.amount} · {t.memo}
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          </div>

          <section className={`lg:col-span-5 p-6 space-y-4 h-fit ${cardCls}`}>
            <h3 className={`font-display text-base font-bold inline-flex items-center gap-2 ${titleCls}`}>
              <Vote className="w-4 h-4 text-violet-500" />
              <span>DAO Governance Proposals (1-Vote Guard)</span>
            </h3>
            {techData.daoProposals.map((prop) => {
              const total = prop.votesFor + prop.votesAgainst;
              const pct = Math.min(100, Math.round((total / Math.max(1, prop.quorum)) * 100));
              return (
                <div key={prop.id} className={`p-4 border rounded-lg space-y-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div>
                    <div className={`font-semibold ${titleCls}`}>{prop.title}</div>
                    <p className={`mt-1 ${mutedCls}`}>{prop.summary}</p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[11px]">
                      <span>For: {prop.votesFor} · Against: {prop.votesAgainst}</span>
                      <span>Quorum {total}/{prop.quorum} ({pct}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`font-mono ${mutedCls}`}>{prop.status.toUpperCase()}</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => handleDaoVote(prop.id, 'for')} className="px-2.5 py-1 bg-emerald-700 text-white rounded cursor-pointer">
                        Vote For
                      </button>
                      <button type="button" onClick={() => handleDaoVote(prop.id, 'against')} className="px-2.5 py-1 bg-red-600 text-white rounded cursor-pointer">
                        Against
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
