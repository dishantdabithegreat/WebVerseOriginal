import { Router } from 'express';
import { z } from 'zod';
import { CATEGORY_GROUPS, CATEGORY_REGISTRY, getCategoryBySlug } from '../../shared/registry.ts';
import type { SharedModuleId, WebsiteManifest } from '../../shared/types.ts';
import {
  type AuthedRequest,
  isSafeHttpOrRelativeUrl,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from '../security.ts';
import { seedInstanceData } from '../seed.ts';
import { makeId, store } from '../store.ts';

const sharedModuleEnum = z.enum([
  'identity',
  'commerce',
  'booking',
  'content',
  'community',
  'media',
  'search',
  'communication',
  'operations',
]);

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code.');

const createInstanceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,48}$/, 'Slug must be 3–48 lowercase letters, numbers, or hyphens.'),
  tagline: z.string().trim().min(3).max(180),
  categorySlug: z.string().trim().min(1),
  subtypeSlug: z.string().trim().min(1),
  branding: z
    .object({
      primaryColor: hexColorSchema.optional(),
      surfaceColor: hexColorSchema.optional(),
      fontFamily: z.enum(['Plus Jakarta Sans', 'DM Sans', 'JetBrains Mono']).optional(),
      heroImage: z.string().optional(),
    })
    .optional(),
  navigation: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(24),
        section: z.string().trim().min(1).max(32),
      })
    )
    .min(1)
    .max(6)
    .optional(),
  enabledModules: z.array(sharedModuleEnum).min(1).optional(),
  roles: z
    .array(
      z.object({
        role: z.string().trim().min(2).max(32),
        permissions: z.array(z.string().trim().min(1).max(40)),
      })
    )
    .optional(),
  settings: z
    .object({
      allowGuestActions: z.boolean().optional(),
      simulationNotice: z.boolean().optional(),
      currency: z.string().trim().min(3).max(3).optional(),
      timezone: z.string().trim().min(2).max(50).optional(),
      locale: z.string().trim().min(2).max(16).optional(),
    })
    .optional(),
  status: z.enum(['draft', 'published']).optional(),
});

const updateInstanceSchema = createInstanceSchema.partial().extend({
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

export function createStudioRouter() {
  const router = Router();

  // Registry Explorer Endpoints
  router.get('/registry/categories', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const group = String(req.query.group || '').trim();
    const complexity = String(req.query.complexity || '').trim();
    const moduleFilter = String(req.query.module || '').trim();

    const filtered = CATEGORY_REGISTRY.filter((cat) => {
      if (group && group !== 'all' && cat.group !== group) return false;
      if (complexity && complexity !== 'all' && cat.complexity !== complexity) return false;
      if (moduleFilter && moduleFilter !== 'all' && !cat.sharedModulesRequired.includes(moduleFilter as SharedModuleId)) {
        return false;
      }
      if (q) {
        const hay = [
          cat.id,
          cat.name,
          cat.slug,
          cat.description,
          ...cat.subtypes.map((s) => `${s.name} ${s.summary}`),
          ...cat.primaryFeatures,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({
      success: true,
      data: filtered,
      meta: {
        totalCategories: CATEGORY_REGISTRY.length,
        totalSubtypes: CATEGORY_REGISTRY.reduce((sum, c) => sum + c.subtypes.length, 0),
        groups: CATEGORY_GROUPS,
      },
    });
  });

  router.get('/registry/categories/:slug', (req, res) => {
    const cat = getCategoryBySlug(req.params.slug);
    if (!cat) {
      return res.status(404).json({
        success: false,
        error: { code: 'CATEGORY_NOT_FOUND', message: 'Category blueprint not found.' },
      });
    }
    res.json({ success: true, data: cat });
  });

  // Global Cross-Platform Search Engine (powers OmniIndex Search & site-wide search)
  router.get('/search', optionalAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const kind = String(req.query.kind || 'all').trim().toLowerCase();
    const engine = String(req.query.engine || 'all').trim().toLowerCase();
    const results: Array<{
      id: string;
      kind: 'category' | 'product' | 'content' | 'course' | 'community';
      title: string;
      subtitle: string;
      snippet: string;
      instanceSlug: string;
      engineMode: string;
      score: number;
    }> = [];

    const matchScore = (text: string) => {
      if (!q) return 10;
      const lower = text.toLowerCase();
      if (lower.startsWith(q)) return 100;
      if (lower.includes(q)) return 70;
      const terms = q.split(/\s+/).filter(Boolean);
      const hits = terms.filter((t) => lower.includes(t)).length;
      return hits > 0 ? hits * 25 : 0;
    };

    if (kind === 'all' || kind === 'category') {
      for (const c of CATEGORY_REGISTRY) {
        if (engine !== 'all' && c.engineMode !== engine) continue;
        const text = `${c.name} ${c.description} ${c.group} ${c.subtypes.map((s) => s.name).join(' ')}`;
        const score = matchScore(text);
        if (score > 0) {
          results.push({
            id: c.id,
            kind: 'category',
            title: c.name,
            subtitle: `${c.group} · ${c.subtypes.length} subtypes`,
            snippet: c.description,
            instanceSlug: `demo-${c.slug}`,
            engineMode: c.engineMode,
            score: score + 5,
          });
        }
      }
    }

    const publishedInstById = new Map(
      store.state.instances.filter((i) => i.status === 'published').map((i) => [i.id, i])
    );

    if (kind === 'all' || kind === 'product') {
      for (const p of store.state.products) {
        const inst = publishedInstById.get(p.instanceId);
        if (!inst || (engine !== 'all' && inst.engineMode !== engine)) continue;
        const score = matchScore(`${p.title} ${p.category} ${p.description} ${p.sku}`);
        if (score > 0) {
          results.push({
            id: p.id,
            kind: 'product',
            title: p.title,
            subtitle: `${inst.name} · $${(p.priceCents / 100).toFixed(2)}`,
            snippet: p.description,
            instanceSlug: inst.slug,
            engineMode: inst.engineMode,
            score,
          });
        }
      }
    }

    if (kind === 'all' || kind === 'content') {
      for (const c of store.state.contentItems) {
        if (c.status !== 'published') continue;
        const inst = publishedInstById.get(c.instanceId);
        if (!inst || (engine !== 'all' && inst.engineMode !== engine)) continue;
        const score = matchScore(`${c.title} ${c.category} ${c.body} ${c.tags.join(' ')}`);
        if (score > 0) {
          results.push({
            id: c.id,
            kind: 'content',
            title: c.title,
            subtitle: `${inst.name} · ${c.category}`,
            snippet: c.body.slice(0, 140),
            instanceSlug: inst.slug,
            engineMode: inst.engineMode,
            score,
          });
        }
      }
    }

    if (kind === 'all' || kind === 'course') {
      for (const crs of store.state.courses) {
        const inst = publishedInstById.get(crs.instanceId);
        if (!inst || (engine !== 'all' && inst.engineMode !== engine)) continue;
        const score = matchScore(`${crs.title} ${crs.instructor} ${crs.description}`);
        if (score > 0) {
          results.push({
            id: crs.id,
            kind: 'course',
            title: crs.title,
            subtitle: `${inst.name} · ${crs.instructor}`,
            snippet: crs.description,
            instanceSlug: inst.slug,
            engineMode: inst.engineMode,
            score,
          });
        }
      }
    }

    if (kind === 'all' || kind === 'community') {
      for (const pst of store.state.communityPosts) {
        const inst = publishedInstById.get(pst.instanceId);
        if (!inst || (engine !== 'all' && inst.engineMode !== engine)) continue;
        const score = matchScore(`${pst.title} ${pst.topic} ${pst.body}`);
        if (score > 0) {
          results.push({
            id: pst.id,
            kind: 'community',
            title: pst.title,
            subtitle: `${inst.name} · ${pst.topic}`,
            snippet: pst.body.slice(0, 140),
            instanceSlug: inst.slug,
            engineMode: inst.engineMode,
            score,
          });
        }
      }
    }

    results.sort((a, b) => b.score - a.score);
    const limited = results.slice(0, 40);
    const facets = {
      category: results.filter((r) => r.kind === 'category').length,
      product: results.filter((r) => r.kind === 'product').length,
      content: results.filter((r) => r.kind === 'content').length,
      course: results.filter((r) => r.kind === 'course').length,
      community: results.filter((r) => r.kind === 'community').length,
    };

    res.json({
      success: true,
      data: { query: q, total: results.length, facets, items: limited },
    });
  });

  // Studio Instance Directory
  router.get('/studio/instances', optionalAuth, (req: AuthedRequest, res) => {
    const userId = req.user?.sub;
    const isAdmin = req.user?.platformRole === 'admin';
    const categorySlug = String(req.query.categorySlug || '').trim();
    const onlyCustom = req.query.customOnly === 'true';

    const list = store.state.instances.filter((inst) => {
      if (categorySlug && inst.categorySlug !== categorySlug) return false;
      if (onlyCustom && inst.isDemo) return false;
      if (inst.status === 'published') return true;
      if (isAdmin) return true;
      return Boolean(userId && inst.ownerId === userId);
    });

    res.json({ success: true, data: list });
  });

  router.get('/studio/instances/:slug', optionalAuth, (req: AuthedRequest, res) => {
    const inst = store.findInstanceBySlug(req.params.slug);
    if (!inst) {
      return res.status(404).json({
        success: false,
        error: { code: 'INSTANCE_NOT_FOUND', message: 'Website instance not found.', requestId: req.requestId },
      });
    }
    const isOwnerOrAdmin = req.user && (req.user.platformRole === 'admin' || inst.ownerId === req.user.sub);
    if (inst.status !== 'published' && !isOwnerOrAdmin) {
      return res.status(403).json({
        success: false,
        error: { code: 'INSTANCE_PRIVATE', message: 'This draft website is only accessible to its owner.', requestId: req.requestId },
      });
    }
    const category = getCategoryBySlug(inst.categorySlug);
    res.json({ success: true, data: { instance: inst, category } });
  });

  router.post('/studio/instances', requireAuth, (req: AuthedRequest, res) => {
    const parsed = createInstanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid website studio configuration.', details: parsed.error.issues, requestId: req.requestId },
      });
    }

    const cat = getCategoryBySlug(parsed.data.categorySlug);
    if (!cat) {
      return res.status(404).json({
        success: false,
        error: { code: 'CATEGORY_NOT_FOUND', message: 'Selected category does not exist.', requestId: req.requestId },
      });
    }

    if (store.findInstanceBySlug(parsed.data.slug)) {
      return res.status(409).json({
        success: false,
        error: { code: 'SLUG_TAKEN', message: 'That website slug is already in use. Choose another.', requestId: req.requestId },
      });
    }

    const heroImage = parsed.data.branding?.heroImage;
    if (heroImage && !isSafeHttpOrRelativeUrl(heroImage)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_URL', message: 'Hero image URL must be an https/http or relative path.', requestId: req.requestId },
      });
    }

    const demoTemplate = store.findInstanceBySlug(`demo-${cat.slug}`);
    const now = new Date().toISOString();
    const manifest: WebsiteManifest = {
      id: makeId('inst'),
      slug: parsed.data.slug,
      name: parsed.data.name,
      tagline: parsed.data.tagline,
      categoryId: cat.id,
      categorySlug: cat.slug,
      subtypeSlug: parsed.data.subtypeSlug,
      engineMode: cat.engineMode,
      status: parsed.data.status || 'published',
      ownerId: req.user!.sub,
      isDemo: false,
      branding: {
        primaryColor: parsed.data.branding?.primaryColor || cat.defaultTheme.primaryColor,
        surfaceColor: parsed.data.branding?.surfaceColor || '#ffffff',
        fontFamily: parsed.data.branding?.fontFamily || cat.defaultTheme.fontFamily,
        heroImage: heroImage || cat.defaultTheme.heroImage,
      },
      navigation: parsed.data.navigation || demoTemplate?.navigation || [
        { label: 'Home', section: 'primary' },
        { label: 'Workspace', section: 'secondary' },
        { label: 'Manage', section: 'manage' },
      ],
      enabledModules: parsed.data.enabledModules || [...cat.sharedModulesRequired],
      roles:
        parsed.data.roles ||
        cat.coreUserRoles.map((r) => ({
          role: r,
          permissions: r.includes('admin') || r === 'owner' ? ['*'] : ['read', 'create_own'],
        })),
      settings: {
        allowGuestActions: parsed.data.settings?.allowGuestActions ?? true,
        simulationNotice: parsed.data.settings?.simulationNotice ?? cat.regulatedSimulation,
        currency: parsed.data.settings?.currency || 'USD',
        timezone: parsed.data.settings?.timezone || 'America/Los_Angeles',
        locale: parsed.data.settings?.locale || 'en-US',
      },
      createdAt: now,
      updatedAt: now,
    };

    store.state.instances.unshift(manifest);
    seedInstanceData(store.state, manifest, cat);
    store.save();

    store.recordAudit({
      instanceId: manifest.id,
      actorId: req.user!.sub,
      actorEmail: req.user!.email,
      action: 'INSTANCE_CREATED',
      resourceType: 'website_instance',
      resourceId: manifest.slug,
      summary: `Created ${cat.name} (${manifest.subtypeSlug}) website "${manifest.name}".`,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: manifest });
  });

  router.patch('/studio/instances/:slug', requireAuth, (req: AuthedRequest, res) => {
    const inst = store.findInstanceBySlug(req.params.slug);
    if (!inst) {
      return res.status(404).json({
        success: false,
        error: { code: 'INSTANCE_NOT_FOUND', message: 'Website instance not found.', requestId: req.requestId },
      });
    }

    const canEdit = req.user!.platformRole === 'admin' || inst.ownerId === req.user!.sub;
    if (!canEdit) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the website owner or platform admin can modify this configuration.', requestId: req.requestId },
      });
    }

    const parsed = updateInstanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid configuration update.', details: parsed.error.issues, requestId: req.requestId },
      });
    }

    const d = parsed.data;
    if (d.name) inst.name = d.name;
    if (d.tagline) inst.tagline = d.tagline;
    if (d.subtypeSlug) inst.subtypeSlug = d.subtypeSlug;
    if (d.status) inst.status = d.status;
    if (d.branding) {
      if (d.branding.heroImage && !isSafeHttpOrRelativeUrl(d.branding.heroImage)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_URL', message: 'Hero image URL must use https/http or a relative path.', requestId: req.requestId },
        });
      }
      inst.branding = { ...inst.branding, ...d.branding };
    }
    if (d.navigation) inst.navigation = d.navigation;
    if (d.enabledModules) inst.enabledModules = d.enabledModules;
    if (d.roles) inst.roles = d.roles;
    if (d.settings) inst.settings = { ...inst.settings, ...d.settings };
    inst.updatedAt = new Date().toISOString();

    store.save();
    store.recordAudit({
      instanceId: inst.id,
      actorId: req.user!.sub,
      actorEmail: req.user!.email,
      action: 'INSTANCE_UPDATED',
      resourceType: 'website_instance',
      resourceId: inst.slug,
      summary: `Updated configuration/status (${inst.status}) for "${inst.name}".`,
      requestId: req.requestId,
    });

    res.json({ success: true, data: inst });
  });

  router.post('/studio/instances/:slug/clone', requireAuth, (req: AuthedRequest, res) => {
    const source = store.findInstanceBySlug(req.params.slug);
    if (!source) {
      return res.status(404).json({
        success: false,
        error: { code: 'INSTANCE_NOT_FOUND', message: 'Source website not found.', requestId: req.requestId },
      });
    }
    const cat = getCategoryBySlug(source.categorySlug);
    if (!cat) {
      return res.status(404).json({ success: false, error: { code: 'CATEGORY_NOT_FOUND', message: 'Category missing.' } });
    }

    const uniqueSuffix = Math.random().toString(36).slice(2, 6);
    const cloneSlug = `${source.categorySlug.slice(0, 24)}-${uniqueSuffix}`;
    const now = new Date().toISOString();

    const cloned: WebsiteManifest = {
      ...structuredClone(source),
      id: makeId('inst'),
      slug: cloneSlug,
      name: `${source.name} Copy`,
      ownerId: req.user!.sub,
      isDemo: false,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };

    store.state.instances.unshift(cloned);
    seedInstanceData(store.state, cloned, cat);
    store.save();

    store.recordAudit({
      instanceId: cloned.id,
      actorId: req.user!.sub,
      actorEmail: req.user!.email,
      action: 'INSTANCE_CLONED',
      resourceType: 'website_instance',
      resourceId: cloned.slug,
      summary: `Cloned "${source.slug}" to "${cloned.slug}".`,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: cloned });
  });

  router.delete('/studio/instances/:slug', requireAuth, (req: AuthedRequest, res) => {
    const idx = store.state.instances.findIndex((i) => i.slug === req.params.slug);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Website instance not found.' } });
    }
    const inst = store.state.instances[idx];
    if (inst.isDemo && req.user!.platformRole !== 'admin') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Built-in category demos can only be removed by platform admins.' } });
    }
    if (!inst.isDemo && inst.ownerId !== req.user!.sub && req.user!.platformRole !== 'admin') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only the owner can delete this website.' } });
    }
    store.state.instances.splice(idx, 1);
    store.save();
    store.recordAudit({
      instanceId: inst.id,
      actorId: req.user!.sub,
      actorEmail: req.user!.email,
      action: 'INSTANCE_DELETED',
      resourceType: 'website_instance',
      resourceId: inst.slug,
      summary: `Deleted website "${inst.name}" (${inst.slug}).`,
      requestId: req.requestId,
    });
    res.json({ success: true, data: { deletedSlug: inst.slug } });
  });

  // Centralized Admin & Operations Console
  router.get('/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const s = store.state;
    res.json({
      success: true,
      data: {
        metrics: {
          totalCategories: CATEGORY_REGISTRY.length,
          totalSubtypes: CATEGORY_REGISTRY.reduce((sum, c) => sum + c.subtypes.length, 0),
          totalInstances: s.instances.length,
          customInstances: s.instances.filter((i) => !i.isDemo).length,
          publishedInstances: s.instances.filter((i) => i.status === 'published').length,
          registeredUsers: s.users.length,
          ordersProcessed: s.orders.length,
          bookingsConfirmed: s.reservations.length,
          openModerationReports: s.moderationReports.filter((r) => r.status === 'open').length,
        },
        instances: s.instances,
        moderationReports: s.moderationReports,
        auditLogs: s.auditLogs.slice(0, 80),
        progressTracker: CATEGORY_REGISTRY.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          group: c.group,
          complexity: c.complexity,
          engineMode: c.engineMode,
          subtypesCount: c.subtypes.length,
          status: c.implementationStatus,
          demoSlug: c.workingDemoReference,
        })),
      },
    });
  });

  router.patch('/admin/moderation/:reportId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const schema = z.object({ status: z.enum(['resolved', 'dismissed']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid moderation status.' } });
    }
    const report = store.state.moderationReports.find((r) => r.id === req.params.reportId);
    if (!report) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Moderation report not found.' } });
    }
    report.status = parsed.data.status;
    store.save();
    store.recordAudit({
      instanceId: report.instanceId,
      actorId: req.user!.sub,
      actorEmail: req.user!.email,
      action: 'MODERATION_TRIAGED',
      resourceType: 'moderation_report',
      resourceId: report.id,
      summary: `Marked report on "${report.postTitle}" as ${report.status}.`,
      requestId: req.requestId,
    });
    res.json({ success: true, data: report });
  });

  // Developer Portal: OpenAPI 3.1 Spec & Manifest Validator
  router.get('/developer/openapi', (_req, res) => {
    res.json({
      success: true,
      data: {
        openapi: '3.1.0',
        info: {
          title: 'WEBVERSE Universal Platform API',
          version: '1.0.0',
          description: 'Multi-tenant modular monolith REST API powering Website Studio, 60 website categories, and 9 shared business engines.',
        },
        servers: [{ url: '/api/v1' }],
        paths: {
          '/health': { get: { summary: 'Health & readiness probe', tags: ['Platform'] } },
          '/registry/categories': { get: { summary: 'List & filter all 60 category blueprints', tags: ['Registry'] } },
          '/studio/instances': {
            get: { summary: 'List website instances', tags: ['Studio'] },
            post: { summary: 'Create new schema-driven website instance', tags: ['Studio'] },
          },
          '/studio/instances/{slug}': {
            get: { summary: 'Retrieve manifest & category metadata', tags: ['Studio'] },
            patch: { summary: 'Update branding, modules, nav, or publish state', tags: ['Studio'] },
          },
          '/instances/{slug}/commerce/products': { get: { summary: 'List catalog or auction lots', tags: ['Commerce'] } },
          '/instances/{slug}/commerce/checkout': { post: { summary: 'Idempotent order checkout & stock reservation', tags: ['Commerce'] } },
          '/instances/{slug}/booking/reservations': { post: { summary: 'Conflict-checked slot/capacity reservation', tags: ['Booking'] } },
          '/instances/{slug}/content/items': { get: { summary: 'List CMS/Wiki/Recipe pages with revisions', tags: ['Content'] } },
          '/instances/{slug}/community/posts': { get: { summary: 'List community feed, Q&A threads, or reviews', tags: ['Community'] } },
          '/instances/{slug}/education/quiz/submit': { post: { summary: 'Server-side quiz grading & certificate issuance', tags: ['Education'] } },
          '/instances/{slug}/finance/transfer': { post: { summary: 'Atomic double-entry transfer (Simulation)', tags: ['Finance'] } },
          '/instances/{slug}/ops/items': { post: { summary: 'Create RFP, ATS application, 311, or workflow item', tags: ['Operations'] } },
          '/instances/{slug}/tech/web3/dao/vote': { post: { summary: 'Cast duplicate-guarded DAO governance vote (Sim)', tags: ['Platform'] } },
        },
      },
    });
  });

  router.post('/developer/validate-manifest', (req, res) => {
    const parsed = createInstanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'MANIFEST_INVALID', message: 'Manifest failed schema validation.', details: parsed.error.issues },
      });
    }
    const cat = getCategoryBySlug(parsed.data.categorySlug);
    if (!cat) {
      return res.status(400).json({
        success: false,
        error: { code: 'UNKNOWN_CATEGORY', message: `Category "${parsed.data.categorySlug}" is not in the 60-category registry.` },
      });
    }
    res.json({
      success: true,
      data: { valid: true, category: cat.name, engineMode: cat.engineMode, normalized: parsed.data },
    });
  });

  return router;
}
