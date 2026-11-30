import type { AuthUser, CategoryDefinition, WebsiteManifest } from '../../shared/types.ts';

let authTokenInMemory: string | null = null;
const guestSessionId = `gs_${Math.random().toString(36).slice(2, 12)}`;

export function setInMemoryAuthToken(token: string | null) {
  authTokenInMemory = token;
}

export function getInMemoryAuthToken(): string | null {
  return authTokenInMemory;
}

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, code = 'API_ERROR', status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authTokenInMemory) {
    headers.set('Authorization', `Bearer ${authTokenInMemory}`);
  }
  headers.set('X-Guest-Session', guestSessionId);

  const res = await fetch(`/api/v1${path}`, {
    ...init,
    headers,
  });
  const json = await res.json().catch(() => ({
    success: false,
    error: { code: 'PARSE_ERROR', message: 'Invalid server response.' },
  }));

  if (!res.ok || !json.success) {
    throw new ApiError(
      json?.error?.message || `Request failed (${res.status})`,
      json?.error?.code || 'REQUEST_FAILED',
      res.status
    );
  }
  return json.data as T;
}

export const api = {
  health: () => apiRequest<{ status: string; categoriesCount: number; instancesCount: number }>('/health'),

  // Auth
  adminStatus: () => apiRequest<{ adminClaimed: boolean; requiresEnvPasscode: boolean }>('/auth/admin-status'),
  claimAdmin: (body: { email: string; name: string; password: string; passcode?: string }) =>
    apiRequest<{ token: string; user: AuthUser }>('/auth/claim-admin', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: { email: string; name: string; password: string }) =>
    apiRequest<{ token: string; user: AuthUser }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    apiRequest<{ token: string; user: AuthUser }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => apiRequest<AuthUser>('/auth/me'),

  // Registry & Studio
  getCategories: (params?: { q?: string; group?: string; complexity?: string; module?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.group && params.group !== 'all') qs.set('group', params.group);
    if (params?.complexity && params.complexity !== 'all') qs.set('complexity', params.complexity);
    if (params?.module && params.module !== 'all') qs.set('module', params.module);
    const qStr = qs.toString();
    return apiRequest<CategoryDefinition[]>(`/registry/categories${qStr ? `?${qStr}` : ''}`);
  },
  getInstances: (customOnly = false) =>
    apiRequest<WebsiteManifest[]>(`/studio/instances${customOnly ? '?customOnly=true' : ''}`),
  getInstance: (slug: string) =>
    apiRequest<{ instance: WebsiteManifest; category: CategoryDefinition }>(`/studio/instances/${slug}`),
  createInstance: (body: Record<string, unknown>) =>
    apiRequest<WebsiteManifest>('/studio/instances', { method: 'POST', body: JSON.stringify(body) }),
  updateInstance: (slug: string, body: Record<string, unknown>) =>
    apiRequest<WebsiteManifest>(`/studio/instances/${slug}`, { method: 'PATCH', body: JSON.stringify(body) }),
  cloneInstance: (slug: string) =>
    apiRequest<WebsiteManifest>(`/studio/instances/${slug}/clone`, { method: 'POST' }),
  deleteInstance: (slug: string) =>
    apiRequest<{ deletedSlug: string }>(`/studio/instances/${slug}`, { method: 'DELETE' }),

  // Admin & Developer
  getAdminOverview: () =>
    apiRequest<{
      metrics: Record<string, number>;
      instances: WebsiteManifest[];
      moderationReports: Array<{
        id: string;
        instanceId: string;
        postId: string;
        postTitle: string;
        reporterName: string;
        reason: string;
        status: 'open' | 'resolved' | 'dismissed';
        createdAt: string;
      }>;
      auditLogs: Array<{
        id: string;
        actorEmail: string;
        action: string;
        resourceType: string;
        resourceId: string;
        summary: string;
        createdAt: string;
      }>;
      progressTracker: Array<{
        id: string;
        slug: string;
        name: string;
        group: string;
        complexity: string;
        engineMode: string;
        subtypesCount: number;
        status: string;
        demoSlug: string;
      }>;
    }>('/admin/overview'),
  triageModeration: (reportId: string, status: 'resolved' | 'dismissed') =>
    apiRequest(`/admin/moderation/${reportId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  getOpenApi: () => apiRequest<Record<string, unknown>>('/developer/openapi'),
  validateManifest: (body: unknown) =>
    apiRequest<{ valid: boolean; category: string; engineMode: string }>('/developer/validate-manifest', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  searchGlobal: (q: string, kind = 'all', engine = 'all') =>
    apiRequest<{
      query: string;
      total: number;
      facets: Record<string, number>;
      items: Array<{
        id: string;
        kind: string;
        title: string;
        subtitle: string;
        snippet: string;
        instanceSlug: string;
        engineMode: string;
        score: number;
      }>;
    }>(`/search?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(kind)}&engine=${encodeURIComponent(engine)}`),
  getWorkspaceRecords: (slug: string, kind?: string) =>
    apiRequest<
      Array<{
        id: string;
        kind: string;
        title: string;
        payload: Record<string, unknown>;
        createdAt: string;
        updatedAt: string;
      }>
    >(`/instances/${slug}/workspace/records${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`),
  createWorkspaceRecord: (slug: string, body: { kind: string; title: string; payload: Record<string, unknown> }) =>
    apiRequest<{
      id: string;
      kind: string;
      title: string;
      payload: Record<string, unknown>;
      createdAt: string;
      updatedAt: string;
    }>(`/instances/${slug}/workspace/records`, { method: 'POST', body: JSON.stringify(body) }),
  updateWorkspaceRecord: (slug: string, recordId: string, body: { title?: string; payload?: Record<string, unknown> }) =>
    apiRequest(`/instances/${slug}/workspace/records/${recordId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteWorkspaceRecord: (slug: string, recordId: string) =>
    apiRequest(`/instances/${slug}/workspace/records/${recordId}`, { method: 'DELETE' }),
};
