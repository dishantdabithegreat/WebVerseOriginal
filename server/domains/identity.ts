import { Router } from 'express';
import { z } from 'zod';
import {
  type AuthedRequest,
  hashPassword,
  rateLimit,
  requireAuth,
  signToken,
  verifyPassword,
} from '../security.ts';
import { makeId, store } from '../store.ts';

const registerSchema = z.object({
  email: z.string().trim().email().max(120),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

const claimAdminSchema = z.object({
  email: z.string().trim().email().max(120),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  passcode: z.string().optional(),
});

export function createIdentityRouter() {
  const router = Router();

  router.get('/auth/admin-status', (_req, res) => {
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const adminExists = store.state.users.some((u) => u.platformRole === 'admin');
    res.json({
      success: true,
      data: {
        adminClaimed: adminExists,
        requiresEnvPasscode: envPasscodeSet,
      },
    });
  });

  router.post('/auth/claim-admin', rateLimit(15, 60_000), (req: AuthedRequest, res) => {
    const parsed = claimAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid admin setup details.', details: parsed.error.issues, requestId: req.requestId },
      });
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const adminExists = store.state.users.some((u) => u.platformRole === 'admin');

    if (envPasscode) {
      if (parsed.data.passcode !== envPasscode) {
        return res.status(403).json({
          success: false,
          error: { code: 'INVALID_PASSCODE', message: 'Provided admin passcode does not match configured ADMIN_PASSCODE.', requestId: req.requestId },
        });
      }
    } else if (adminExists) {
      return res.status(409).json({
        success: false,
        error: { code: 'ADMIN_ALREADY_CLAIMED', message: 'An administrator account has already been claimed.', requestId: req.requestId },
      });
    }

    const email = parsed.data.email.toLowerCase();
    const existing = store.state.users.find((u) => u.email === email);
    if (existing) {
      existing.platformRole = 'admin';
      existing.passwordHash = hashPassword(parsed.data.password);
      existing.name = parsed.data.name;
      store.save();
      const token = signToken(existing);
      store.recordAudit({
        instanceId: 'platform',
        actorId: existing.id,
        actorEmail: existing.email,
        action: 'ADMIN_CLAIMED',
        resourceType: 'user',
        resourceId: existing.id,
        summary: `Promoted ${existing.email} to platform administrator.`,
        requestId: req.requestId,
      });
      return res.json({
        success: true,
        data: {
          token,
          user: { id: existing.id, email: existing.email, name: existing.name, platformRole: existing.platformRole, createdAt: existing.createdAt },
        },
      });
    }

    const adminUser = {
      id: makeId('usr'),
      email,
      name: parsed.data.name,
      passwordHash: hashPassword(parsed.data.password),
      platformRole: 'admin' as const,
      createdAt: new Date().toISOString(),
    };
    store.state.users.push(adminUser);
    store.save();

    store.recordAudit({
      instanceId: 'platform',
      actorId: adminUser.id,
      actorEmail: adminUser.email,
      action: 'ADMIN_CLAIMED',
      resourceType: 'user',
      resourceId: adminUser.id,
      summary: `Claimed initial platform administrator account (${adminUser.email}).`,
      requestId: req.requestId,
    });

    const token = signToken(adminUser);
    res.status(201).json({
      success: true,
      data: {
        token,
        user: { id: adminUser.id, email: adminUser.email, name: adminUser.name, platformRole: adminUser.platformRole, createdAt: adminUser.createdAt },
      },
    });
  });

  router.post('/auth/register', rateLimit(30, 60_000), (req: AuthedRequest, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Please provide a valid name, email, and 8+ character password.', details: parsed.error.issues, requestId: req.requestId },
      });
    }

    const email = parsed.data.email.toLowerCase();
    if (store.state.users.some((u) => u.email === email)) {
      return res.status(409).json({
        success: false,
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.', requestId: req.requestId },
      });
    }

    const user = {
      id: makeId('usr'),
      email,
      name: parsed.data.name,
      passwordHash: hashPassword(parsed.data.password),
      platformRole: 'user' as const,
      createdAt: new Date().toISOString(),
    };

    store.state.users.push(user);
    store.save();

    store.recordAudit({
      instanceId: 'platform',
      actorId: user.id,
      actorEmail: user.email,
      action: 'USER_REGISTERED',
      resourceType: 'user',
      resourceId: user.id,
      summary: `Registered account ${user.email}.`,
      requestId: req.requestId,
    });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      data: {
        token,
        user: { id: user.id, email: user.email, name: user.name, platformRole: user.platformRole, createdAt: user.createdAt },
      },
    });
  });

  router.post('/auth/login', rateLimit(40, 60_000), (req: AuthedRequest, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.', requestId: req.requestId },
      });
    }

    const email = parsed.data.email.toLowerCase();
    const user = store.state.users.find((u) => u.email === email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.', requestId: req.requestId },
      });
    }

    const token = signToken(user);
    res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, email: user.email, name: user.name, platformRole: user.platformRole, createdAt: user.createdAt },
      },
    });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = store.state.users.find((u) => u.id === req.user?.sub);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User account no longer exists.', requestId: req.requestId },
      });
    }
    res.json({
      success: true,
      data: { id: user.id, email: user.email, name: user.name, platformRole: user.platformRole, createdAt: user.createdAt },
    });
  });

  router.patch('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({ name: z.string().trim().min(2).max(80) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name must be 2–80 characters.', requestId: req.requestId },
      });
    }
    const user = store.state.users.find((u) => u.id === req.user?.sub);
    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } });
    }
    user.name = parsed.data.name;
    store.save();
    res.json({
      success: true,
      data: { id: user.id, email: user.email, name: user.name, platformRole: user.platformRole, createdAt: user.createdAt },
    });
  });

  return router;
}
