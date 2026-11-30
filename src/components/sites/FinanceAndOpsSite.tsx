import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  Award,
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  FileCheck2,
  HeartHandshake,
  Landmark,
  Layers,
  Megaphone,
  Package,
  Scale,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  Zap,
} from 'lucide-react';
import type { CategoryDefinition, WebsiteManifest } from '../../../shared/types.ts';
import { api, ApiError, apiRequest } from '../../lib/api.ts';

interface WorkspaceRec {
  id: string;
  kind: string;
  title: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export function FinanceAndOpsSite({
  instance,
  category,
  activeSection,
}: {
  instance: WebsiteManifest;
  category: CategoryDefinition;
  activeSection: string;
}) {
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // FINANCE STATE
  const [finData, setFinData] = useState<{
    accounts: Array<{ id: string; accountNumber: string; label: string; type: string; balanceCents: number }>;
    ledger: Array<{ id: string; fromLabel: string; toLabel: string; amountCents: number; memo: string; createdAt: string }>;
    budgets: Array<{ id: string; category: string; limitCents: number; spentCents: number }>;
    claims: Array<{ id: string; policyNumber: string; claimantName: string; incidentType: string; amountCents: number; description: string; status: string }>;
    carbonRetirements: Array<{ id: string; serialCode: string; projectName: string; tonnesCo2e: number; beneficiaryName: string }>;
  } | null>(null);

  const [fromAcc, setFromAcc] = useState('');
  const [toAcc, setToAcc] = useState('');
  const [txAmount, setTxAmount] = useState('250');
  const [txMemo, setTxMemo] = useState('Reserve allocation');
  const [ledgerFilter, setLedgerFilter] = useState('');

  // Insurance state
  const [assetVal, setAssetVal] = useState('65000');
  const [riskTier, setRiskTier] = useState<'low' | 'standard' | 'elevated'>('standard');
  const [deductible, setDeductible] = useState('1000');
  const [quoteOut, setQuoteOut] = useState<{ annualPremiumUsd: number; monthlyPremiumUsd: number } | null>(null);
  const [claimIncident, setClaimIncident] = useState('');
  const [claimAmountUsd, setClaimAmountUsd] = useState('850');
  const [claimDesc, setClaimDesc] = useState('');

  // Carbon state
  const [kwh, setKwh] = useState('420');
  const [flightHrs, setFlightHrs] = useState('6');
  const [commuteKm, setCommuteKm] = useState('250');
  const [carbonOut, setCarbonOut] = useState<{
    totalTonnesCo2e: number;
    estimatedOffsetUsd: number;
    breakdown?: { electricityTonnes: number; flightTonnes: number; commuteTonnes: number };
  } | null>(null);

  // Nonprofit donor pledges (persisted in workspaceRecords)
  const [pledges, setPledges] = useState<WorkspaceRec[]>([]);
  const [donorName, setDonorName] = useState('');
  const [donorAmt, setDonorAmt] = useState('120');
  const [donorProgram, setDonorProgram] = useState('Clean Water Wells');
  const [donorNote, setDonorNote] = useState('');

  // Energy TOU state
  const [touOffPeak, setTouOffPeak] = useState('280');
  const [touMidPeak, setTouMidPeak] = useState('140');
  const [touPeak, setTouPeak] = useState('95');
  const [solarExportKwh, setSolarExportKwh] = useState('210');

  // OPERATIONS STATE
  const [opsData, setOpsData] = useState<{
    items: Array<{
      id: string;
      referenceCode: string;
      title: string;
      category: string;
      priority: 'low' | 'medium' | 'high' | 'urgent';
      requesterName: string;
      details: string;
      status: 'new' | 'in_review' | 'approved' | 'in_progress' | 'completed' | 'rejected';
    }>;
    waitlist: Array<{ id: string; name: string; email: string; referralCode: string; referralCount: number }>;
  } | null>(null);

  const [opsTitle, setOpsTitle] = useState('');
  const [opsCategory, setOpsCategory] = useState('Standard');
  const [opsPriority, setOpsPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [opsName, setOpsName] = useState('Taylor Morgan');
  const [opsEmail, setOpsEmail] = useState('taylor@example.org');
  const [opsDetails, setOpsDetails] = useState('');
  const [opsFilter, setOpsFilter] = useState('');

  // Jobs filter
  const [jobModeFilter, setJobModeFilter] = useState<'all' | 'remote' | 'hybrid' | 'urgent'>('all');

  // Logistics calculator
  const [freightMode, setFreightMode] = useState<'air' | 'ground' | 'sea'>('air');
  const [freightWeightKg, setFreightWeightKg] = useState('420');
  const [freightDistKm, setFreightDistKm] = useState('320');

  // Healthcare vitals triage helper
  const [tempF, setTempF] = useState('98.6');
  const [heartRate, setHeartRate] = useState('72');
  const [symptomDays, setSymptomDays] = useState('2');

  // Legal NDA builder
  const [ndaParty, setNdaParty] = useState('Northstar Robotics Inc.');
  const [ndaTermYears, setNdaTermYears] = useState('3');
  const [ndaVenue, setNdaVenue] = useState('Delaware');
  const [ndaIncludeIp, setNdaIncludeIp] = useState(true);
  const [ndaIncludeNonSolicit, setNdaIncludeNonSolicit] = useState(true);

  // HR PTO calculator
  const [hrTenureYears, setHrTenureYears] = useState('3');
  const [hrUsedDays, setHrUsedDays] = useState('6');
  const [hrRequestedDays, setHrRequestedDays] = useState('5');

  // Business consulting ROI
  const [bizSpendUsd, setBizSpendUsd] = useState('28000');
  const [bizGainPct, setBizGainPct] = useState('22');

  // Construction material estimator
  const [slabLengthM, setSlabLengthM] = useState('18');
  const [slabWidthM, setSlabWidthM] = useState('12');
  const [slabDepthMm, setSlabDepthMm] = useState('200');

  // Advertising ROAS simulator
  const [adSpendUsd, setAdSpendUsd] = useState('12000');
  const [adCpmUsd, setAdCpmUsd] = useState('18');
  const [adCtrPct, setAdCtrPct] = useState('2.8');
  const [adCvrPct, setAdCvrPct] = useState('3.4');
  const [adDealUsd, setAdDealUsd] = useState('480');
  const [abWinner, setAbWinner] = useState<'A' | 'B'>('B');

  // Landing microsite features & pricing & waitlist
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const [seatCount, setSeatCount] = useState(25);
  const [annualSeats, setAnnualSeats] = useState(true);
  const [wlName, setWlName] = useState('');
  const [wlEmail, setWlEmail] = useState('');
  const [wlRef, setWlRef] = useState('');

  const loadData = async () => {
    try {
      if (instance.engineMode === 'finance') {
        const res = await apiRequest<NonNullable<typeof finData>>(`/instances/${instance.slug}/finance/accounts`);
        setFinData(res);
        if (res.accounts[0]) setFromAcc((prev) => prev || res.accounts[0].id);
        if (res.accounts[1]) setToAcc((prev) => prev || res.accounts[1].id);
        if (category.slug === 'nonprofit-social-impact') {
          const recs = await api.getWorkspaceRecords(instance.slug, 'donor_pledge');
          setPledges(recs);
        }
      } else {
        const res = await apiRequest<NonNullable<typeof opsData>>(`/instances/${instance.slug}/ops/items`);
        setOpsData(res);
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to load domain workspace.' });
    }
  };

  useEffect(() => {
    setFromAcc('');
    setToAcc('');
    setNotice(null);
    setOpsFilter('');
    setLedgerFilter('');
    loadData();
  }, [instance.slug]);

  // FINANCE HANDLERS
  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest(`/instances/${instance.slug}/finance/transfer`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `trf_${Date.now()}` },
        body: JSON.stringify({
          fromAccountId: fromAcc,
          toAccountId: toAcc,
          amountCents: Math.round(Number(txAmount) * 100),
          memo: txMemo,
        }),
      });
      setNotice({ type: 'ok', text: `Transferred $${Number(txAmount).toFixed(2)} across double-entry ledger.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Transfer rejected.' });
    }
  };

  const handleQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ annualPremiumUsd: number; monthlyPremiumUsd: number }>(
        `/instances/${instance.slug}/finance/insurance/quote`,
        {
          method: 'POST',
          body: JSON.stringify({
            assetValueUsd: Number(assetVal),
            riskTier,
            deductibleUsd: Number(deductible),
          }),
        }
      );
      setQuoteOut(res);
      setNotice({ type: 'ok', text: `Calculated underwriting quote: $${res.monthlyPremiumUsd}/mo ($${res.annualPremiumUsd}/yr).` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Quote calculation failed.' });
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/finance/claims`, {
        method: 'POST',
        body: JSON.stringify({
          policyNumber: 'POL-SIM-90421',
          claimantName: 'Alex Mercer',
          incidentType: claimIncident,
          amountCents: Math.max(100, Math.round(Number(claimAmountUsd || '850') * 100)),
          description: claimDesc,
        }),
      });
      setClaimIncident('');
      setClaimDesc('');
      setNotice({ type: 'ok', text: 'FNOL claim submitted to claims desk.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Claim failed.' });
    }
  };

  const handleAdjudicateClaim = async (claimId: string, status: 'approved' | 'denied') => {
    await apiRequest(`/instances/${instance.slug}/finance/claims/${claimId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice({ type: 'ok', text: `Claim marked ${status}.` });
    await loadData();
  };

  const handleCarbonCalc = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<NonNullable<typeof carbonOut>>(
        `/instances/${instance.slug}/finance/carbon/calculate`,
        {
          method: 'POST',
          body: JSON.stringify({
            electricityKwh: Number(kwh),
            flightHours: Number(flightHrs),
            commuteKm: Number(commuteKm),
          }),
        }
      );
      setCarbonOut(res);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Carbon calculation failed.' });
    }
  };

  const handleRetireCarbon = async () => {
    if (!carbonOut || carbonOut.totalTonnesCo2e <= 0) return;
    const res = await apiRequest<{ serialCode: string }>(`/instances/${instance.slug}/finance/carbon/retire`, {
      method: 'POST',
      body: JSON.stringify({
        projectName: 'Pacific Coastal Kelp & Peatland Restoration',
        tonnesCo2e: carbonOut.totalTonnesCo2e,
        beneficiaryName: 'Webverse Studio Member',
      }),
    });
    setNotice({ type: 'ok', text: `Retired ${carbonOut.totalTonnesCo2e} tCO2e · Serial: ${res.serialCode}` });
    await loadData();
  };

  const handleDonorPledge = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountUsd = Math.max(5, Number(donorAmt || '50'));
    try {
      await api.createWorkspaceRecord(instance.slug, {
        kind: 'donor_pledge',
        title: donorName.trim() || 'Community Supporter',
        payload: {
          amountUsd,
          program: donorProgram,
          note: donorNote.trim() || 'Supporting transparent field impact.',
        },
      });
      setDonorName('');
      setDonorNote('');
      setNotice({ type: 'ok', text: `Recorded $${amountUsd} pledge toward ${donorProgram}.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Could not record pledge.' });
    }
  };

  // OPERATIONS HANDLERS
  const handleCreateOps = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/ops/items`, {
        method: 'POST',
        body: JSON.stringify({
          title: opsTitle,
          category: opsCategory,
          priority: opsPriority,
          requesterName: opsName,
          requesterEmail: opsEmail,
          details: opsDetails,
        }),
      });
      setOpsTitle('');
      setOpsDetails('');
      setNotice({ type: 'ok', text: 'Submitted to workflow pipeline.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Submission failed.' });
    }
  };

  const handleQuickCreateOps = async (title: string, catLabel: string, details: string, prio: 'low' | 'medium' | 'high' = 'medium') => {
    try {
      await apiRequest(`/instances/${instance.slug}/ops/items`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          category: catLabel,
          priority: prio,
          requesterName: opsName || 'Workspace Member',
          requesterEmail: opsEmail || 'member@example.org',
          details,
        }),
      });
      setNotice({ type: 'ok', text: `Submitted "${title}" to workflow queue.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Submission failed.' });
    }
  };

  const handleOpsStatus = async (itemId: string, status: 'in_review' | 'approved' | 'in_progress' | 'completed' | 'rejected') => {
    await apiRequest(`/instances/${instance.slug}/ops/items/${itemId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice({ type: 'ok', text: `Updated workflow stage to "${status.replace('_', ' ')}".` });
    await loadData();
  };

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ subscriber: { referralCode: string }; queuePosition: number }>(
        `/instances/${instance.slug}/ops/waitlist`,
        {
          method: 'POST',
          body: JSON.stringify({ name: wlName, email: wlEmail, referredByCode: wlRef || undefined }),
        }
      );
      setWlName('');
      setWlEmail('');
      setNotice({
        type: 'ok',
        text: `Joined waitlist at Position #${res.queuePosition}! Share referral code: ${res.subscriber.referralCode}`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Waitlist signup failed.' });
    }
  };

  // ============================================================================
  // RENDER: FINANCE ENGINE (Banking, Insurance, Carbon, Nonprofit, Energy)
  // ============================================================================
  if (instance.engineMode === 'finance') {
    if (!finData) return <div className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />;

    const isInsurance = category.slug === 'insurance';
    const isCarbon = category.slug === 'environment-sustainability';
    const isNonprofit = category.slug === 'nonprofit-social-impact';
    const isEnergy = category.slug === 'energy-utilities';

    // Energy telemetry calculations
    const offCost = Number(touOffPeak || 0) * 0.11;
    const midCost = Number(touMidPeak || 0) * 0.19;
    const peakCost = Number(touPeak || 0) * 0.34;
    const solarCredit = Number(solarExportKwh || 0) * 0.14;
    const estimatedMonthlyBill = Math.max(0, offCost + midCost + peakCost - solarCredit);
    const weeklyTelemetry = [
      { day: 'Mon', draw: 18, solar: 12 },
      { day: 'Tue', draw: 21, solar: 15 },
      { day: 'Wed', draw: 16, solar: 19 },
      { day: 'Thu', draw: 24, solar: 14 },
      { day: 'Fri', draw: 22, solar: 16 },
      { day: 'Sat', draw: 19, solar: 21 },
      { day: 'Sun', draw: 15, solar: 18 },
    ];

    // Nonprofit thermometer
    const campaignGoalUsd = 50000;
    const baseRaisedUsd = 28450;
    const pledgeSumUsd = pledges.reduce((s, p) => s + Number(p.payload.amountUsd || 0), 0);
    const totalRaisedUsd = baseRaisedUsd + pledgeSumUsd;
    const goalPct = Math.min(100, Math.round((totalRaisedUsd / campaignGoalUsd) * 100));

    // Insurance live preview estimate
    const multPreview = riskTier === 'low' ? 0.012 : riskTier === 'standard' ? 0.018 : 0.027;
    const dedCreditPreview = Math.min(0.35, Number(deductible || 0) / 20000);
    const liveAnnualPreview = Math.round(Number(assetVal || 0) * multPreview * (1 - dedCreditPreview));

    const filteredLedger = finData.ledger.filter(
      (l) =>
        !ledgerFilter.trim() ||
        l.memo.toLowerCase().includes(ledgerFilter.toLowerCase()) ||
        l.fromLabel.toLowerCase().includes(ledgerFilter.toLowerCase()) ||
        l.toLabel.toLowerCase().includes(ledgerFilter.toLowerCase())
    );

    return (
      <div className="space-y-8">
        {notice && (
          <div
            className={`p-3.5 rounded-lg border text-xs font-medium ${
              notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Domain Hero Module per Finance Category */}
        {isNonprofit && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
                    <HeartHandshake className="w-4 h-4" />
                    <span>2026 Clean Water & Microgrid Campaign</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    ${totalRaisedUsd.toLocaleString()} raised of ${campaignGoalUsd.toLocaleString()} goal
                  </h2>
                </div>
                <span className="font-mono text-lg font-bold text-emerald-700 tabular-nums">{goalPct}%</span>
              </div>

              <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-300 rounded-full"
                  style={{ width: `${goalPct}%`, backgroundColor: instance.branding.primaryColor }}
                />
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {Math.floor(totalRaisedUsd / 25).toLocaleString()}
                  </div>
                  <div className="text-slate-600 mt-0.5">Water filters funded ($25 ea)</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {Math.floor(totalRaisedUsd / 120)}
                  </div>
                  <div className="text-slate-600 mt-0.5">Solar nodes deployed ($120 ea)</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">{pledges.length + 142}</div>
                  <div className="text-slate-600 mt-0.5">Verified donor pledges</div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Recent Community Pledges</h3>
                {pledges.map((p) => (
                  <div key={p.id} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {p.title} · {String(p.payload.program || 'General Fund')}
                      </div>
                      <div className="text-slate-600">{String(p.payload.note || '')}</div>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums">
                      ${Number(p.payload.amountUsd || 0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleDonorPledge} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">Make a Transparent Pledge</h3>
              <div className="grid grid-cols-4 gap-2">
                {['25', '50', '120', '500'].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDonorAmt(amt)}
                    className={`py-2 rounded-lg border font-mono font-semibold cursor-pointer ${
                      donorAmt === amt ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="5"
                required
                value={donorAmt}
                onChange={(e) => setDonorAmt(e.target.value)}
                placeholder="Custom Amount ($)"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
              <select
                value={donorProgram}
                onChange={(e) => setDonorProgram(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Clean Water Wells">Clean Water Wells</option>
                <option value="Community Solar Microgrids">Community Solar Microgrids</option>
                <option value="Coastal Watershed Restoration">Coastal Watershed Restoration</option>
              </select>
              <input
                type="text"
                required
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Donor / Organization Name"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={donorNote}
                onChange={(e) => setDonorNote(e.target.value)}
                placeholder="Dedication or campaign note (optional)"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                style={{ backgroundColor: instance.branding.primaryColor }}
                className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer"
              >
                Record Pledge (${Number(donorAmt || 0).toLocaleString()})
              </button>
            </form>
          </section>
        )}

        {isEnergy && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-600" />
                    <span>Smart Meter Telemetry (Grid Draw vs Solar Export)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">7-day kWh net-metering telemetry · Meter #SM-9042-NW</p>
                </div>
                <div className="text-xs text-slate-600">
                  Grid kWh · Solar Feed-in
                </div>
              </div>

              <svg viewBox="0 0 420 150" className="w-full h-40 bg-slate-50 border border-slate-200 rounded-lg p-2">
                {weeklyTelemetry.map((d, i) => {
                  const xBase = 24 + i * 56;
                  const drawH = d.draw * 3.8;
                  const solarH = d.solar * 3.8;
                  return (
                    <g key={d.day}>
                      <rect x={xBase} y={115 - drawH} width="16" height={drawH} rx="3" fill="#0f172a" />
                      <rect x={xBase + 19} y={115 - solarH} width="16" height={solarH} rx="3" fill="#10b981" />
                      <text x={xBase + 17} y="135" textAnchor="middle" fontSize="10" fill="#475569">
                        {d.day}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Weekly Grid Draw</div>
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">135 kWh</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Solar Feed-In</div>
                  <div className="font-mono text-base font-bold text-emerald-700 tabular-nums mt-0.5">115 kWh</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Net Grid Ratio</div>
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">85% Offset</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">Time-of-Use (TOU) Bill Estimator</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1">Off-Peak ($0.11/kWh)</label>
                  <input type="number" min="0" value={touOffPeak} onChange={(e) => setTouOffPeak(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Mid-Peak ($0.19/kWh)</label>
                  <input type="number" min="0" value={touMidPeak} onChange={(e) => setTouMidPeak(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Peak 17–21h ($0.34/kWh)</label>
                  <input type="number" min="0" value={touPeak} onChange={(e) => setTouPeak(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Solar Export Credit ($0.14)</label>
                  <input type="number" min="0" value={solarExportKwh} onChange={(e) => setSolarExportKwh(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                <div>
                  <div className="text-slate-600">Estimated Net Monthly Statement</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Solar credit applied: -${solarCredit.toFixed(2)}</div>
                </div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  ${estimatedMonthlyBill.toFixed(2)}
                </div>
              </div>
            </div>
          </section>
        )}

        {isInsurance && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleQuote} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">Instant Underwriting Quote Simulator</h3>
                <span className="font-mono text-slate-600 tabular-nums">Est. ${liveAnnualPreview}/yr</span>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between mb-1 text-slate-600">
                    <span>Insured Asset Value</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">${Number(assetVal).toLocaleString()}</span>
                  </div>
                  <input type="range" min="5000" max="500000" step="5000" value={assetVal} onChange={(e) => setAssetVal(e.target.value)} className="w-full" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Risk Profile Tier</label>
                    <select value={riskTier} onChange={(e) => setRiskTier(e.target.value as typeof riskTier)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                      <option value="low">Low Risk (Safe Driver / Sprinklered)</option>
                      <option value="standard">Standard Profile</option>
                      <option value="elevated">Elevated Exposure</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Deductible ($)</label>
                    <select value={deductible} onChange={(e) => setDeductible(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono">
                      <option value="500">$500 Deductible</option>
                      <option value="1000">$1,000 Deductible</option>
                      <option value="2500">$2,500 Deductible</option>
                      <option value="5000">$5,000 Deductible</option>
                    </select>
                  </div>
                </div>
              </div>
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer">
                Lock Underwriting Quote
              </button>
              {quoteOut && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg font-mono text-emerald-900 flex justify-between">
                  <span>Annual: ${quoteOut.annualPremiumUsd}/yr</span>
                  <span className="font-bold">Monthly: ${quoteOut.monthlyPremiumUsd}/mo</span>
                </div>
              )}
            </form>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">FNOL Claims Desk & Adjudication</h3>
              <form onSubmit={handleSubmitClaim} className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <input type="text" required value={claimIncident} onChange={(e) => setClaimIncident(e.target.value)} placeholder="Incident (e.g. Water Leak)" className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg" />
                  <input type="number" min="50" required value={claimAmountUsd} onChange={(e) => setClaimAmountUsd(e.target.value)} placeholder="Claim $" className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div className="flex gap-2">
                  <input type="text" required value={claimDesc} onChange={(e) => setClaimDesc(e.target.value)} placeholder="Incident description & location..." className="flex-1 px-3 py-2 border border-slate-300 rounded-lg" />
                  <button type="submit" className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap">
                    File Claim
                  </button>
                </div>
              </form>
              <div className="space-y-2">
                {finData.claims.map((c) => (
                  <div key={c.id} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {c.incidentType} · <span className="font-mono">${(c.amountCents / 100).toLocaleString()}</span> · {c.status.toUpperCase()}
                      </div>
                      <div className="text-slate-600 mt-0.5">{c.description}</div>
                    </div>
                    {(c.status === 'submitted' || c.status === 'under_review') && (
                      <div className="flex gap-1.5 shrink-0">
                        <button type="button" onClick={() => handleAdjudicateClaim(c.id, 'approved')} className="px-2.5 py-1 bg-emerald-700 text-white rounded cursor-pointer">
                          Approve
                        </button>
                        <button type="button" onClick={() => handleAdjudicateClaim(c.id, 'denied')} className="px-2.5 py-1 bg-red-600 text-white rounded cursor-pointer">
                          Deny
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {isCarbon && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCarbonCalc} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">Scope 1–3 Carbon Footprint Calculator (CO2e)</h3>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-600 mb-1">Electricity (kWh)</label>
                  <input type="number" value={kwh} onChange={(e) => setKwh(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Flight Hours</label>
                  <input type="number" value={flightHrs} onChange={(e) => setFlightHrs(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Commute (km)</label>
                  <input type="number" value={commuteKm} onChange={(e) => setCommuteKm(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer">
                  Compute Emissions
                </button>
                {carbonOut && (
                  <button type="button" onClick={handleRetireCarbon} className="px-4 py-2 bg-emerald-700 text-white font-semibold rounded-lg cursor-pointer">
                    Retire {carbonOut.totalTonnesCo2e} tCO2e (${carbonOut.estimatedOffsetUsd})
                  </button>
                )}
              </div>
              {carbonOut?.breakdown && (
                <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">Grid: {carbonOut.breakdown.electricityTonnes} t</div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">Flights: {carbonOut.breakdown.flightTonnes} t</div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">Transit: {carbonOut.breakdown.commuteTonnes} t</div>
                </div>
              )}
            </form>

            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">Serialized Carbon Credit Retirement Registry</h3>
              {finData.carbonRetirements.map((r) => (
                <div key={r.id} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-slate-900">{r.serialCode}</div>
                    <div className="text-slate-600">
                      {r.projectName} · {r.beneficiaryName}
                    </div>
                  </div>
                  <span className="font-mono font-bold text-emerald-800 tabular-nums">{r.tonnesCo2e} tCO2e</span>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* Accounts & Budgets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {finData.accounts.map((acc) => (
            <div key={acc.id} className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-slate-500">
                  {acc.accountNumber} · {acc.type}
                </div>
                <div className="font-display text-base font-bold text-slate-900 mt-0.5">{acc.label}</div>
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                ${(acc.balanceCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
          ))}
        </div>

        {/* Budget Utilization Bars */}
        {finData.budgets.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">Allocated Budget Controls</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {finData.budgets.map((b) => {
                const pct = Math.min(100, Math.round((b.spentCents / Math.max(1, b.limitCents)) * 100));
                return (
                  <div key={b.id} className="space-y-1.5 text-xs">
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-900">{b.category}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        ${(b.spentCents / 100).toLocaleString()} / ${(b.limitCents / 100).toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct > 85 ? '#dc2626' : instance.branding.primaryColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Double-Entry Transfer & Immutable Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleTransfer} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <ArrowRightLeft className="w-4 h-4 text-blue-700" />
              <span>Double-Entry Transfer (Overdraft Guarded)</span>
            </div>
            <div className="space-y-3 text-xs">
              <select value={fromAcc} onChange={(e) => setFromAcc(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                {finData.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    From: {a.label} (${(a.balanceCents / 100).toLocaleString()})
                  </option>
                ))}
              </select>
              <select value={toAcc} onChange={(e) => setToAcc(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                {finData.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    To: {a.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="Amount ($)"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
              <input
                type="text"
                required
                value={txMemo}
                onChange={(e) => setTxMemo(e.target.value)}
                placeholder="Transfer memo"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                style={{ backgroundColor: instance.branding.primaryColor }}
                className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer"
              >
                Execute Atomic Transfer
              </button>
            </div>
          </form>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">Immutable Journal Ledger</h3>
              <input
                type="search"
                value={ledgerFilter}
                onChange={(e) => setLedgerFilter(e.target.value)}
                placeholder="Filter memo or account..."
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">From -&gt; To</th>
                    <th className="py-2 pr-3">Memo</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLedger.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-3 font-medium text-slate-900">
                        {l.fromLabel} -&gt; {l.toLabel}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{l.memo}</td>
                      <td className="py-2 text-right font-mono font-bold tabular-nums">${(l.amountCents / 100).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: OPERATIONS PIPELINE (11 Distinct Real-Life Category Modules)
  // ============================================================================
  if (!opsData) return <div className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />;

  const isJobs = category.slug === 'jobs-recruitment';
  const isLogistics = category.slug === 'logistics-transportation';
  const isHealthcare = category.slug === 'healthcare-medical';
  const isLegal = category.slug === 'legal-services';
  const isCivic = category.slug === 'government-civic';
  const isHr = category.slug === 'hr-workplace';
  const isCorporate = category.slug === 'business-corporate';
  const isConstruction = category.slug === 'construction-engineering';
  const isMarketing = category.slug === 'advertising-marketing';
  const isPersonal = category.slug === 'personal-professional';
  const isMicrosite = category.slug === 'landing-pages-microsites';

  // Logistics rate calculation
  const modeRate = freightMode === 'air' ? 2.4 : freightMode === 'ground' ? 0.55 : 0.22;
  const freightEstimateUsd = Math.round(45 + Number(freightWeightKg || 0) * modeRate + Number(freightDistKm || 0) * (freightMode === 'air' ? 0.35 : 0.18));
  const freightEta = freightMode === 'air' ? '18 hours (Next-Day Air)' : freightMode === 'ground' ? '2–3 business days' : '9–14 days (Port-to-Port)';

  // Healthcare triage score
  const tempVal = Number(tempF || 98.6);
  const hrVal = Number(heartRate || 72);
  const daysVal = Number(symptomDays || 1);
  const triageTier =
    tempVal >= 102 || hrVal >= 115
      ? { level: 'Prompt Clinical Evaluation Recommended (Sim)', color: 'bg-red-50 border-red-200 text-red-800', advice: 'Elevated temperature or resting heart rate in simulation. Seek prompt medical assessment.' }
      : tempVal >= 100 || daysVal >= 5
        ? { level: 'Same-Day Telehealth / Primary Care (Sim)', color: 'bg-amber-50 border-amber-200 text-amber-900', advice: 'Moderate duration or mild fever. Schedule a telehealth consult and monitor hydration.' }
        : { level: 'Routine Self-Care & Follow-Up (Sim)', color: 'bg-emerald-50 border-emerald-200 text-emerald-900', advice: 'Simulated vitals fall in standard baseline range. Routine outpatient scheduling available.' };

  // HR PTO balance
  const annualPtoDays = 15 + Math.min(10, Number(hrTenureYears || 0) * 2);
  const remainingPtoDays = Math.max(0, annualPtoDays - Number(hrUsedDays || 0));

  // Business ROI
  const annualSavingsUsd = Math.round(Number(bizSpendUsd || 0) * 12 * (Number(bizGainPct || 0) / 100));

  // Construction Concrete/Rebar calculation
  const slabVolumeM3 = Number(((Number(slabLengthM || 0) * Number(slabWidthM || 0) * Number(slabDepthMm || 0)) / 1000).toFixed(2));
  const mixerTrucks = Math.max(1, Math.ceil(slabVolumeM3 / 8));
  const rebarTonnes = Number((slabVolumeM3 * 0.11).toFixed(2));
  const estMaterialUsd = Math.round(slabVolumeM3 * 165 + rebarTonnes * 1150);

  // Marketing ROAS
  const impressions = Math.round((Number(adSpendUsd || 0) / Math.max(1, Number(adCpmUsd || 1))) * 1000);
  const clicks = Math.round(impressions * (Number(adCtrPct || 0) / 100));
  const conversions = Math.max(0, Math.round(clicks * (Number(adCvrPct || 0) / 100)));
  const revenueProj = conversions * Number(adDealUsd || 0);
  const roas = Number((revenueProj / Math.max(1, Number(adSpendUsd || 1))).toFixed(2));
  const cpa = conversions > 0 ? Math.round(Number(adSpendUsd || 0) / conversions) : 0;

  // Landing microsite pricing
  const seatMonthlyRate = annualSeats ? 24 : 29;
  const totalSeatMonthly = seatCount * seatMonthlyRate;

  const filteredOpsItems = opsData.items.filter((it) => {
    const q = opsFilter.trim().toLowerCase();
    const matchesSearch =
      !q ||
      it.title.toLowerCase().includes(q) ||
      it.referenceCode.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (isJobs && jobModeFilter !== 'all') {
      if (jobModeFilter === 'urgent') return it.priority === 'urgent';
      return it.category.toLowerCase().includes(jobModeFilter);
    }
    return true;
  });

  const formLabel = isJobs
    ? 'Post Role or Submit Application'
    : isLogistics
      ? 'Book Waybill Dispatch'
      : isHealthcare
        ? 'Request Outpatient Visit (Sim)'
        : isLegal
          ? 'Open Legal Matter & Conflict Intake'
          : isCivic
            ? 'Submit 311 Service Request'
            : isHr
              ? 'Submit Leave / Onboarding Request'
              : isConstruction
                ? 'Submit Field RFI / Inspection'
                : isMarketing
                  ? 'Launch Campaign Brief'
                  : isPersonal
                    ? 'Send Project Inquiry Brief'
                    : 'Submit New Workflow Item';

  return (
    <div className="space-y-8">
      {notice && (
        <div
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. JOBS & RECRUITMENT */}
      {isJobs && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Briefcase className="w-4 h-4 text-blue-700" />
            <span>Hiring Pipeline & Salary Transparency</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'remote', 'hybrid', 'urgent'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setJobModeFilter(mode)}
                className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer capitalize ${
                  jobModeFilter === mode ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {mode === 'all' ? 'All Roles' : mode}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 2. LOGISTICS & TRANSPORTATION */}
      {isLogistics && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-700" />
              <span>Freight Rate & Transit ETA Estimator</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(['air', 'ground', 'sea'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFreightMode(m)}
                  className={`py-2 rounded-lg border font-semibold uppercase cursor-pointer ${
                    freightMode === m ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 mb-1">Cargo Weight (kg)</label>
                <input type="number" min="1" value={freightWeightKg} onChange={(e) => setFreightWeightKg(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Route Distance (km)</label>
                <input type="number" min="10" value={freightDistKm} onChange={(e) => setFreightDistKm(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900">{freightEta}</div>
                <div className="text-slate-500 mt-0.5">{freightWeightKg} kg · {freightDistKm} km corridor</div>
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">${freightEstimateUsd.toLocaleString()}</div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-700" />
              <span>Live Waybill Checkpoint Timeline</span>
            </h3>
            {opsData.items.slice(0, 2).map((waybill) => {
              const stageIdx =
                waybill.status === 'completed'
                  ? 3
                  : waybill.status === 'in_progress'
                    ? 2
                    : waybill.status === 'approved' || waybill.status === 'in_review'
                      ? 1
                      : 0;
              return (
                <div key={waybill.id} className="p-3.5 border border-slate-200 rounded-lg space-y-3">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>{waybill.title}</span>
                    <span className="font-mono text-slate-500">{waybill.referenceCode}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                    {['Manifested', 'Hub Scan', 'In Transit', 'Delivered'].map((step, i) => (
                      <div
                        key={step}
                        className={`px-2 py-1.5 rounded text-center font-medium border ${
                          i <= stageIdx ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        {step}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. HEALTHCARE TRIAGE HELPER */}
      {isHealthcare && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center text-xs">
          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-700" />
              <span>Educational Vitals & Symptom Intake Check (Simulation)</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-slate-600 mb-1">Temp (°F)</label>
                <input type="number" step="0.1" value={tempF} onChange={(e) => setTempF(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Heart Rate (bpm)</label>
                <input type="number" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Duration (days)</label>
                <input type="number" value={symptomDays} onChange={(e) => setSymptomDays(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
          </div>
          <div className={`lg:col-span-6 p-4 rounded-xl border space-y-1.5 ${triageTier.color}`}>
            <div className="font-display text-sm font-bold">{triageTier.level}</div>
            <p className="leading-relaxed">{triageTier.advice}</p>
            <button
              type="button"
              onClick={() =>
                handleQuickCreateOps(
                  `Intake Check · ${tempF}°F / ${heartRate} bpm`,
                  'Clinical Triage Intake (Sim)',
                  `Reported ${symptomDays} day(s) symptoms. Guidance: ${triageTier.level}`
                )
              }
              className="mt-2 px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
            >
              Attach Vitals to Intake Queue
            </button>
          </div>
        </section>
      )}

      {/* 4. LEGAL CLAUSE BUILDER */}
      {isLegal && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Scale className="w-4 h-4 text-slate-800" />
              <span>Mutual NDA & Conflict-Check Builder (Sim)</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <input type="text" value={ndaParty} onChange={(e) => setNdaParty(e.target.value)} placeholder="Counterparty" className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg" />
              <select value={ndaTermYears} onChange={(e) => setNdaTermYears(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="2">2-Yr Term</option>
                <option value="3">3-Yr Term</option>
                <option value="5">5-Yr Term</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <select value={ndaVenue} onChange={(e) => setNdaVenue(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white">
                <option value="Delaware">Venue: Delaware</option>
                <option value="New York">Venue: New York</option>
                <option value="California">Venue: California</option>
              </select>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={ndaIncludeIp} onChange={(e) => setNdaIncludeIp(e.target.checked)} />
                <span>Include IP Residuals Clause</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={ndaIncludeNonSolicit} onChange={(e) => setNdaIncludeNonSolicit(e.target.checked)} />
                <span>12-Mo Non-Solicit</span>
              </label>
            </div>
          </div>
          <div className="lg:col-span-6 p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
            <div className="font-mono text-[11px] text-emerald-800 font-semibold inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>CONFLICT CHECK CLEARED · READY FOR DOCKET</span>
            </div>
            <p className="text-slate-700 leading-relaxed">
              Mutual Non-Disclosure Agreement with <strong>{ndaParty}</strong> governed by the laws of <strong>{ndaVenue}</strong> for a <strong>{ndaTermYears}-year</strong> confidentiality period
              {ndaIncludeIp ? ', including mutual IP ownership preservation' : ''}
              {ndaIncludeNonSolicit ? ' and a 12-month non-solicitation covenant' : ''}.
            </p>
            <button
              type="button"
              onClick={() =>
                handleQuickCreateOps(
                  `Mutual NDA · ${ndaParty}`,
                  `Commercial Contracts · ${ndaVenue}`,
                  `${ndaTermYears}-year Mutual NDA (${ndaIncludeIp ? 'IP clause included' : 'Standard'}; ${ndaIncludeNonSolicit ? 'Non-solicit included' : 'No non-solicit'}).`,
                  'high'
                )
              }
              className="px-3.5 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
            >
              Generate Matter & Send to Docket
            </button>
          </div>
        </section>
      )}

      {/* 5. GOVERNMENT 311 SLA DIRECTORY */}
      {isCivic && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="font-semibold text-slate-900">Public Works & Lighting</div>
            <div className="text-slate-600 mt-0.5">Target SLA: 48 Hours · Priority Dispatch</div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="font-semibold text-slate-900">City Clerk & Event Permits</div>
            <div className="text-slate-600 mt-0.5">Target SLA: 5 Business Days · Digital Seal</div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="font-semibold text-slate-900">Sanitation & Parks Maintenance</div>
            <div className="text-slate-600 mt-0.5">Target SLA: 72 Hours · District Routing</div>
          </div>
        </section>
      )}

      {/* 6. HR PTO ACCRUAL CALCULATOR */}
      {isHr && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center text-xs">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-700" />
              <span>Annual PTO & Leave Accrual Calculator</span>
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 mb-1">Tenure (Years)</label>
                <input type="number" min="0" max="20" value={hrTenureYears} onChange={(e) => setHrTenureYears(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Days Used YTD</label>
                <input type="number" min="0" max="35" value={hrUsedDays} onChange={(e) => setHrUsedDays(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Requesting (Days)</label>
                <input type="number" min="1" max="20" value={hrRequestedDays} onChange={(e) => setHrRequestedDays(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
            <div>
              <div className="text-slate-500">Available Balance ({annualPtoDays}d/yr tier)</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">{remainingPtoDays} Days</div>
            </div>
            <button
              type="button"
              disabled={Number(hrRequestedDays) > remainingPtoDays}
              onClick={() =>
                handleQuickCreateOps(
                  `PTO Request · ${hrRequestedDays} Days Annual Leave`,
                  `People Ops · ${remainingPtoDays}d Remaining`,
                  `Requested ${hrRequestedDays} days off. Verified accrued balance: ${remainingPtoDays} days.`
                )
              }
              className="px-3.5 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-40"
            >
              Submit PTO
            </button>
          </div>
        </section>
      )}

      {/* 7. BUSINESS CORPORATE ROI ESTIMATOR */}
      {isCorporate && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center text-xs">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-700" />
              <span>Advisory Engagement ROI & Cloud FinOps Estimator</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 mb-1">Monthly Cloud & Ops Spend ($)</label>
                <input type="number" min="1000" step="500" value={bizSpendUsd} onChange={(e) => setBizSpendUsd(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Target Efficiency Gain (%)</label>
                <input type="number" min="5" max="60" value={bizGainPct} onChange={(e) => setBizGainPct(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-slate-500">Projected Annual Cost Recovery</div>
              <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">${annualSavingsUsd.toLocaleString()}/yr</div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleQuickCreateOps(
                  `FinOps Advisory Brief · $${Number(bizSpendUsd).toLocaleString()}/mo`,
                  'Enterprise Strategy',
                  `Targeting ${bizGainPct}% optimization (${annualSavingsUsd.toLocaleString()} USD/yr projected savings).`,
                  'high'
                )
              }
              className="px-3.5 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
            >
              Request RFP
            </button>
          </div>
        </section>
      )}

      {/* 8. CONSTRUCTION & ENGINEERING MATERIAL ESTIMATOR */}
      {isConstruction && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center text-xs">
          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-700" />
              <span>Structural Concrete & Rebar Volume Calculator</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-slate-600 mb-1">Length (m)</label>
                <input type="number" min="1" value={slabLengthM} onChange={(e) => setSlabLengthM(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Width (m)</label>
                <input type="number" min="1" value={slabWidthM} onChange={(e) => setSlabWidthM(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Depth (mm)</label>
                <input type="number" min="50" step="10" value={slabDepthMm} onChange={(e) => setSlabDepthMm(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
          </div>
          <div className="lg:col-span-6 grid grid-cols-3 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-slate-500">Concrete Volume</div>
              <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">{slabVolumeM3} m³</div>
              <div className="text-[11px] text-slate-500">{mixerTrucks} mixer trucks</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-slate-500">Steel Rebar Est.</div>
              <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">{rebarTonnes} t</div>
              <div className="text-[11px] text-slate-500">#5 Grade 60 mesh</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-slate-500">Material Cost</div>
              <div className="font-mono text-base font-bold text-emerald-700 tabular-nums mt-0.5">${estMaterialUsd.toLocaleString()}</div>
              <div className="text-[11px] text-slate-500">Ready-mix + steel</div>
            </div>
          </div>
        </section>
      )}

      {/* 9. ADVERTISING & MARKETING ROAS FUNNEL SIMULATOR */}
      {isMarketing && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-rose-600" />
              <span>Live Ad Funnel & ROAS Calculator</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="block text-slate-600 mb-1">Spend ($)</label>
                <input type="number" value={adSpendUsd} onChange={(e) => setAdSpendUsd(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">CPM ($)</label>
                <input type="number" value={adCpmUsd} onChange={(e) => setAdCpmUsd(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">CTR (%)</label>
                <input type="number" step="0.1" value={adCtrPct} onChange={(e) => setAdCtrPct(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">CVR (%)</label>
                <input type="number" step="0.1" value={adCvrPct} onChange={(e) => setAdCvrPct(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Deal ($)</label>
                <input type="number" value={adDealUsd} onChange={(e) => setAdDealUsd(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-1">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Impressions</div>
                <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">{impressions.toLocaleString()}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Clicks / Conv.</div>
                <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">{clicks.toLocaleString()} / {conversions}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">CPA</div>
                <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">${cpa}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Proj. ROAS</div>
                <div className="font-mono font-bold text-emerald-700 tabular-nums mt-0.5">{roas}x (${revenueProj.toLocaleString()})</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">A/B Headline Copy Experiment</h3>
            <div className="space-y-2">
              {(
                [
                  ['A', 'Modernize Your Web Stack Today', '2.1% CTR · Control'],
                  ['B', 'Ship 60 Real Web Architectures in Days', '3.8% CTR · +81% Lift'],
                ] as const
              ).map(([variant, copy, stats]) => (
                <button
                  key={variant}
                  type="button"
                  onClick={() => setAbWinner(variant)}
                  className={`w-full text-left p-3 rounded-lg border cursor-pointer ${
                    abWinner === variant ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Variant {variant}</span>
                    <span className="font-mono text-emerald-700">{stats}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{copy}</div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. PERSONAL & PROFESSIONAL EXECUTIVE PORTFOLIO */}
      {isPersonal && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-700" />
              <span>Career Timeline & Systems Architecture Track Record</span>
            </h3>
            <div className="space-y-3">
              {[
                { yr: '2023–Present', role: 'Principal Systems Architect · Northstar Core', detail: 'Led multi-tenant ledger architecture processing $240M+ simulated annual volume with 99.99% consistency.' },
                { yr: '2020–2023', role: 'Staff Backend Engineer · Meridian Cloud', detail: 'Designed schema-driven API gateways, HMAC webhook dispatchers, and role-based security boundaries.' },
                { yr: '2017–2020', role: 'Senior Full-Stack Engineer · Atelier Studio', detail: 'Shipped collaborative design tools and real-time React + TypeScript workspaces.' },
              ].map((item) => (
                <div key={item.yr} className="p-3.5 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] text-slate-500">{item.yr}</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{item.role}</div>
                  <p className="text-slate-600 mt-1">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">Core Capabilities & Availability</h3>
            <div className="space-y-2.5">
              {[
                ['Distributed Ledger & FinTech Systems', 96],
                ['TypeScript, Node.js & React Architecture', 95],
                ['Zero-Trust Auth & RBAC Governance', 92],
                ['Executive Technical Advisory', 90],
              ].map(([skill, pct]) => (
                <div key={String(skill)} className="space-y-1">
                  <div className="flex justify-between font-medium text-slate-800">
                    <span>{skill}</span>
                    <span className="font-mono">{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-slate-900 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 11. LANDING PAGES & CAMPAIGN MICROSITES */}
      {isMicrosite && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  <span>Interactive Product Tour</span>
                </h3>
                <div className="flex gap-1.5">
                  {['Schema Engine', 'Zero-Trust Auth', 'Instant Deploy'].map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setActiveFeatureIdx(idx)}
                      className={`px-2.5 py-1 rounded-md border font-medium cursor-pointer ${
                        activeFeatureIdx === idx ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <div className="font-display text-sm font-bold text-slate-900">
                  {['Schema-Driven Multi-Tenant Manifests', 'Scoped API Keys, Idempotency & RBAC', 'One-Click Live Sandbox & Production Export'][activeFeatureIdx]}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {[
                    'Launch commerce, booking, finance, LMS, or developer workspaces from validated JSON manifests without writing boilerplate.',
                    'Every mutation runs through strict Zod validation, SHA-256 secret hashing, and cross-tenant isolation boundaries.',
                    'Preview responsive layouts, test endpoints in real time, and promote drafts to published sites seamlessly.',
                  ][activeFeatureIdx]}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">Seat Pricing Estimator</h3>
                <button
                  type="button"
                  onClick={() => setAnnualSeats((v) => !v)}
                  className="px-2.5 py-1 border border-slate-300 rounded-md font-medium cursor-pointer"
                >
                  {annualSeats ? 'Annual (Save 17%)' : 'Monthly'}
                </button>
              </div>
              <div>
                <div className="flex justify-between text-slate-600 mb-1">
                  <span>Team Seats</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{seatCount} seats</span>
                </div>
                <input type="range" min="5" max="200" step="5" value={seatCount} onChange={(e) => setSeatCount(Number(e.target.value))} className="w-full" />
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                <span className="text-slate-600">${seatMonthlyRate}/seat/mo</span>
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">${totalSeatMonthly.toLocaleString()}/mo</span>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleJoinWaitlist} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">Join Priority Launch Waitlist</h3>
              <input type="text" required value={wlName} onChange={(e) => setWlName(e.target.value)} placeholder="Your Name" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="email" required value={wlEmail} onChange={(e) => setWlEmail(e.target.value)} placeholder="Work Email" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="text" value={wlRef} onChange={(e) => setWlRef(e.target.value)} placeholder="Referral Code (optional, e.g. WV-ALEX01)" className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer">
                Reserve Early Access Spot
              </button>
            </form>
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs">
              <h3 className="font-display text-base font-bold text-slate-900">Live Referral Leaderboard</h3>
              {opsData.waitlist
                .slice()
                .sort((a, b) => b.referralCount - a.referralCount)
                .map((w, idx) => (
                  <div key={w.id} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-slate-900 mr-2">#{idx + 1}</span>
                      <span className="font-semibold text-slate-900">{w.name}</span> · <span className="font-mono text-slate-500">{w.referralCode}</span>
                    </div>
                    <span className="font-mono font-semibold text-blue-700 tabular-nums">{w.referralCount} referrals</span>
                  </div>
                ))}
            </section>
          </div>
        </div>
      )}

      {/* SHARED WORKFLOW SUBMISSION + ACTIVE QUEUE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleCreateOps} className={`lg:col-span-4 bg-white border rounded-xl p-6 space-y-3 text-xs ${activeSection === 'secondary' ? 'border-slate-900' : 'border-slate-200'}`}>
          <h3 className="font-display text-base font-bold text-slate-900">{formLabel}</h3>
          <input type="text" required value={opsTitle} onChange={(e) => setOpsTitle(e.target.value)} placeholder="Title / Subject" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" required value={opsCategory} onChange={(e) => setOpsCategory(e.target.value)} placeholder="Category / Dept" className="px-3 py-2 border border-slate-300 rounded-lg" />
            <select value={opsPriority} onChange={(e) => setOpsPriority(e.target.value as typeof opsPriority)} className="px-3 py-2 border border-slate-300 rounded-lg bg-white">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <input type="text" required value={opsName} onChange={(e) => setOpsName(e.target.value)} placeholder="Requester Name" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          <input type="email" required value={opsEmail} onChange={(e) => setOpsEmail(e.target.value)} placeholder="Requester Email" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          <textarea required rows={3} value={opsDetails} onChange={(e) => setOpsDetails(e.target.value)} placeholder="Details, scope, or notes..." className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          <button type="submit" style={{ backgroundColor: instance.branding.primaryColor }} className="w-full py-2.5 text-white font-semibold rounded-lg cursor-pointer">
            Submit to Pipeline
          </button>
        </form>

        <section className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Active Workflow Queue ({filteredOpsItems.length})
            </h3>
            <input
              type="search"
              value={opsFilter}
              onChange={(e) => setOpsFilter(e.target.value)}
              placeholder="Lookup reference code or keyword..."
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs w-64"
            />
          </div>
          {filteredOpsItems.map((item) => (
            <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <div className="font-mono text-slate-500">
                  {item.referenceCode} · {item.category} · Priority: {item.priority.toUpperCase()}
                </div>
                <div className="font-display text-base font-bold text-slate-900">{item.title}</div>
                <p className="text-slate-600">{item.details}</p>
                <div className="text-slate-500">
                  Requester: {item.requesterName} · Stage: <span className="font-semibold text-slate-900">{item.status}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 shrink-0">
                {(['in_review', 'approved', 'in_progress', 'completed', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={item.status === st}
                    onClick={() => handleOpsStatus(item.id, st)}
                    className={`px-2.5 py-1 rounded border cursor-pointer ${
                      item.status === st ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
