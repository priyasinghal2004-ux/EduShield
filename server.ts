import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase, getDatabaseMode } from './server/config/db.ts';
import { env } from './server/config/env.ts';
import assistantRouter from './server/routes/assistant.ts';
import authRouter, { ensureEnvSeededAdmin } from './server/routes/auth.ts';
import interventionsRouter from './server/routes/interventions.ts';
import predictionsRouter from './server/routes/predictions.ts';
import studentsRouter from './server/routes/students.ts';
import { assessUnassessedOrOutdatedStudents } from './server/services/assessmentRunner.ts';
import { checkMlServiceHealth } from './server/services/mlGateway.ts';
import { ensureLocalMlMicroservice, stopLocalMlMicroservice } from './server/services/mlProcessManager.ts';

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  if (env.appUrl) {
    origins.add(env.appUrl.replace(/\/+$/, ''));
  }
  if (env.corsOrigin) {
    for (const item of env.corsOrigin.split(',')) {
      const trimmed = item.trim().replace(/\/+$/, '');
      if (trimmed) origins.add(trimmed);
    }
  }
  return origins;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  let initError: Error | null = null;
  const initPromise = (async () => {
    await connectDatabase();
    await ensureEnvSeededAdmin();
    void ensureLocalMlMicroservice()
      .then(async () => {
        const res = await assessUnassessedOrOutdatedStudents();
        if (res && res.totalProcessed > 0) {
          console.log(
            `[FastAPI ML] Startup batch assessment completed for ${res.totalProcessed} pending student(s).`
          );
        }
      })
      .catch((err) => {
        console.warn('[FastAPI ML] Startup warning:', err instanceof Error ? err.message : err);
      });
  })().catch((err) => {
    initError = err instanceof Error ? err : new Error(String(err));
    console.error('Database initialization error:', initError);
  });

  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/+$/, '');
        if (allowedOrigins.has(normalized) || normalized.endsWith('.run.app')) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    const dbReady = mongoose.connection.readyState === 1;
    const ml = await checkMlServiceHealth();
    res.json({
      status: initError ? 'degraded' : 'ok',
      database: dbReady ? getDatabaseMode() : 'initializing',
      mlService: ml.reachable ? 'connected' : 'unreachable',
      mlDetails: ml.details || null,
      openRouterConfigured: Boolean(env.openRouterApiKey),
    });
  });

  const ensureDatabaseReady = async (_req: Request, res: Response, next: NextFunction) => {
    await initPromise;
    if (initError || mongoose.connection.readyState !== 1) {
      try {
        initError = null;
        await connectDatabase();
      } catch (err) {
        initError = err instanceof Error ? err : new Error(String(err));
        res.status(503).json({ error: 'Database is unavailable. Please retry shortly.' });
        return;
      }
    }
    next();
  };

  app.use('/api/auth', ensureDatabaseReady, authRouter);
  app.use('/api/students', ensureDatabaseReady, studentsRouter);
  app.use('/api/predictions', ensureDatabaseReady, predictionsRouter);
  app.use('/api/interventions', ensureDatabaseReady, interventionsRouter);
  app.use('/api/assistant', ensureDatabaseReady, assistantRouter);

  // Unknown API routes return clean JSON 404 instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProduction =
    env.nodeEnv === 'production' || (Boolean(process.env.K_SERVICE) && fs.existsSync(distDir));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`Express server running on http://0.0.0.0:${env.port} (${isProduction ? 'production' : env.nodeEnv})`);
  });

  const shutdown = async () => {
    console.log('Shutting down services...');
    server.close();
    stopLocalMlMicroservice();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
