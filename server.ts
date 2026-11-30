import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { attachRequestContext } from './server/security.ts';
import { seedAllCategories } from './server/seed.ts';
import { store } from './server/store.ts';
import { createIdentityRouter } from './server/domains/identity.ts';
import { createStudioRouter } from './server/domains/studio.ts';
import { createEnginesRouter } from './server/domains/engines.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(options?: { forTest?: boolean }) {
  if (options?.forTest) {
    store.resetForTests(seedAllCategories);
  } else {
    store.init(seedAllCategories);
  }

  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(attachRequestContext);

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        platform: 'WEBVERSE',
        categoriesCount: 60,
        instancesCount: store.state.instances.length,
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/v1', createIdentityRouter());
  app.use('/api/v1', createStudioRouter());
  app.use('/api/v1', createEnginesRouter());

  // Standardized JSON 404 for unknown API paths
  app.use('/api', (req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'ENDPOINT_NOT_FOUND', message: `No API handler for ${req.method} ${req.originalUrl}` },
    });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`WEBVERSE server listening on http://0.0.0.0:${port}`);
  });
}

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  startServer().catch((err) => {
    console.error('Failed to start WEBVERSE server:', err);
    process.exit(1);
  });
}
