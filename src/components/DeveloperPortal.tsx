import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { api, apiRequest } from '../lib/api.ts';

const SAMPLE_MANIFEST = JSON.stringify(
  {
    name: 'Nordic Roastery Store',
    slug: 'nordic-roastery-demo',
    tagline: 'Single-origin architectural coffee & brewing tools.',
    categorySlug: 'ecommerce-retail',
    subtypeSlug: 'd2c-brand-store',
    branding: { primaryColor: '#0f172a', fontFamily: 'Plus Jakarta Sans' },
    enabledModules: ['identity', 'commerce', 'search'],
    status: 'published',
  },
  null,
  2
);

export function DeveloperPortal() {
  const [spec, setSpec] = useState<Record<string, unknown> | null>(null);
  const [endpointPath, setEndpointPath] = useState('/health');
  const [apiResponse, setApiResponse] = useState<string>('');
  const [runningApi, setRunningApi] = useState(false);

  const [manifestText, setManifestText] = useState(SAMPLE_MANIFEST);
  const [validationResult, setValidationResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api.getOpenApi().then(setSpec).catch(() => {});
  }, []);

  const runProbe = async () => {
    setRunningApi(true);
    try {
      const normalized = endpointPath.startsWith('/api/v1') ? endpointPath.slice(7) : endpointPath;
      const data = await apiRequest(normalized.startsWith('/') ? normalized : `/${normalized}`);
      setApiResponse(JSON.stringify({ success: true, data }, null, 2));
    } catch (err) {
      setApiResponse(JSON.stringify({ success: false, error: (err as Error).message }, null, 2));
    } finally {
      setRunningApi(false);
    }
  };

  const handleValidateManifest = async () => {
    try {
      const parsed = JSON.parse(manifestText);
      const res = await api.validateManifest(parsed);
      setValidationResult({
        ok: true,
        text: `Valid Manifest · Category: ${res.category} · Engine: ${res.engineMode}`,
      });
    } catch (err) {
      setValidationResult({
        ok: false,
        text: (err as Error).message || 'Manifest validation failed.',
      });
    }
  };

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Developer Portal & API Explorer</h1>
        <p className="text-sm text-slate-600 mt-1">
          Inspect live OpenAPI 3.1 contracts, run requests against the Express backend, and validate WebsiteManifest JSON schemas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Live API Runner */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900">Live Endpoint Explorer</h2>

          <div className="flex flex-wrap gap-2">
            {[
              '/health',
              '/registry/categories?complexity=basic',
              '/studio/instances/demo-ecommerce-retail',
              '/instances/demo-ecommerce-retail/commerce/products',
              '/instances/demo-education-elearning/education/courses',
              '/instances/demo-blockchain-web3/tech/overview',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setEndpointPath(preset)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border cursor-pointer ${
                  endpointPath === preset
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <span className="px-3 py-2 text-xs font-mono font-semibold bg-slate-100 border border-slate-300 rounded-lg text-slate-700">
              GET /api/v1
            </span>
            <input
              type="text"
              value={endpointPath}
              onChange={(e) => setEndpointPath(e.target.value)}
              className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={runProbe}
              disabled={runningApi}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningApi ? 'Running...' : 'Send'}</span>
            </button>
          </div>

          <pre className="bg-slate-950 text-slate-100 p-4 rounded-lg text-xs font-mono overflow-x-auto max-h-96">
            {apiResponse || '// Select an endpoint preset and click Send to inspect the live JSON response.'}
          </pre>

          {spec && (
            <details className="border-t border-slate-200 pt-4">
              <summary className="text-xs font-semibold text-slate-700 cursor-pointer">
                View OpenAPI 3.1 Specification JSON
              </summary>
              <pre className="mt-3 bg-slate-50 border border-slate-200 p-4 rounded-lg text-xs font-mono overflow-x-auto max-h-80 text-slate-800">
                {JSON.stringify(spec, null, 2)}
              </pre>
            </details>
          )}
        </section>

        {/* Manifest Schema Validator */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Manifest Schema Validator</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Test any <span className="font-mono">WebsiteManifest</span> JSON payload against server-side Zod constraints and the 60-category registry.
          </p>
          <textarea
            rows={14}
            value={manifestText}
            onChange={(e) => setManifestText(e.target.value)}
            className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-2 focus:outline-blue-700"
          />
          <button
            type="button"
            onClick={handleValidateManifest}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Validate Manifest JSON
          </button>
          {validationResult && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                validationResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {validationResult.text}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
