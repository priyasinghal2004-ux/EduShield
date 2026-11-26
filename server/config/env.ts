import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

// Generate an ephemeral per-process fallback secret only if JWT_SECRET is not provided via environment.
const runtimeJwtFallback = crypto.randomBytes(32).toString('hex');

function normalizeUrl(raw: string | undefined, fallback: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function normalizeSecret(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 3000),
  mongodbUri: normalizeSecret(process.env.MONGODB_URI),
  jwtSecret: normalizeSecret(process.env.JWT_SECRET) || runtimeJwtFallback,
  mlServiceUrl: normalizeUrl(process.env.ML_SERVICE_URL, 'http://127.0.0.1:8001'),
  openRouterApiKey: normalizeSecret(process.env.OPENROUTER_API_KEY),
  openRouterModel: (process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini').trim(),
  corsOrigin: (process.env.CORS_ORIGIN || '').trim(),
  appUrl: (process.env.APP_URL || '').trim(),
  adminSeedEmail: (process.env.ADMIN_SEED_EMAIL || '').trim(),
  adminSeedPassword: normalizeSecret(process.env.ADMIN_SEED_PASSWORD),
  adminSeedName: (process.env.ADMIN_SEED_NAME || 'School Administrator').trim(),
  adminRecoveryKey: normalizeSecret(process.env.ADMIN_RECOVERY_KEY),
};
