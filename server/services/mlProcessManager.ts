import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.ts';
import { checkMlServiceHealth } from './mlGateway.ts';

let mlChildProcess: ChildProcess | null = null;
let pendingEnsure: Promise<void> | null = null;

function isLocalMlUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

function getLocalMlCodeHash(mlDir: string): string | null {
  try {
    const mainPy = fs.readFileSync(path.join(mlDir, 'main.py'));
    return crypto.createHash('sha256').update(mainPy).digest('hex').slice(0, 16);
  } catch {
    return null;
  }
}

function resolvePythonBinary(mlDir: string): string {
  const candidates = [
    process.env.ML_PYTHON_BIN?.trim() || '',
    path.join(mlDir, '.venv', 'bin', 'python'),
    path.join(mlDir, '.venv', 'bin', 'python3'),
    path.join(mlDir, '.venv', 'Scripts', 'python.exe'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'python3';
}

function findStaleUvicornPids(port: string): number[] {
  try {
    const output = execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf-8' });
    const pids: number[] = [];
    for (const line of output.split('\n')) {
      const match = line.trim().match(/^(\d+)\s+(.+)$/);
      if (!match) continue;
      const pid = Number(match[1]);
      const args = match[2];
      if (
        Number.isInteger(pid) &&
        pid !== process.pid &&
        args.includes('uvicorn') &&
        args.includes('main:app') &&
        args.includes(`--port ${port}`)
      ) {
        pids.push(pid);
      }
    }
    return pids;
  } catch {
    return [];
  }
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function stopStaleLocalMlProcesses(port: string): Promise<void> {
  const pids = new Set<number>(findStaleUvicornPids(port));
  if (mlChildProcess?.pid) {
    pids.add(mlChildProcess.pid);
  }

  for (const pid of pids) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // Ignore already-exited processes
    }
  }

  // Wait up to 5 seconds for graceful shutdown
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const anyAlive = Array.from(pids).some((pid) => isPidAlive(pid));
    if (!anyAlive) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  for (const pid of pids) {
    if (isPidAlive(pid)) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // Ignore if exited
      }
    }
  }

  mlChildProcess = null;
}

export async function ensureLocalMlMicroservice(): Promise<void> {
  if (!pendingEnsure) {
    pendingEnsure = ensureLocalMlMicroserviceInternal().finally(() => {
      pendingEnsure = null;
    });
  }
  return pendingEnsure;
}

async function ensureLocalMlMicroserviceInternal(): Promise<void> {
  const isLocal = isLocalMlUrl(env.mlServiceUrl);
  const mlDir = path.resolve(process.cwd(), 'ml-service');
  const expectedHash = isLocal ? getLocalMlCodeHash(mlDir) : null;

  const existing = await checkMlServiceHealth();
  if (existing.reachable) {
    if (!isLocal) {
      return;
    }

    const runningHash =
      typeof existing.details?.code_hash === 'string' ? existing.details.code_hash : null;
    const hasFeatureLabels = Boolean(existing.details?.feature_labels);

    if (expectedHash && runningHash === expectedHash && hasFeatureLabels) {
      return;
    }

    const parsed = new URL(env.mlServiceUrl);
    const mlPort = parsed.port || '8001';
    console.warn(
      `[FastAPI ML] Stale process detected on port ${mlPort} (running=${runningHash ?? 'legacy'}, disk=${expectedHash ?? 'unknown'}). Restarting...`
    );
    await stopStaleLocalMlProcesses(mlPort);
  }

  if (!isLocal) {
    console.warn(`Remote ML_SERVICE_URL (${env.mlServiceUrl}) is currently unreachable.`);
    return;
  }

  const parsed = new URL(env.mlServiceUrl);
  const mlPort = parsed.port || '8001';

  // Ensure any stale/half-dead local uvicorn on this port is cleared before spawning
  await stopStaleLocalMlProcesses(mlPort);

  let spawnFailed = false;
  const pythonBin = resolvePythonBinary(mlDir);

  try {
    mlChildProcess = spawn(
      pythonBin,
      ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', mlPort],
      {
        cwd: mlDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, PYTHONUNBUFFERED: '1' },
      }
    );
  } catch (err) {
    console.warn(
      `[FastAPI ML] Unable to spawn ${pythonBin} process: ${err instanceof Error ? err.message : String(err)}`
    );
    mlChildProcess = null;
    return;
  }

  mlChildProcess.on('error', (err) => {
    spawnFailed = true;
    console.warn(`[FastAPI ML] Process spawn error: ${err.message}`);
    mlChildProcess = null;
  });

  mlChildProcess.stdout?.on('data', (chunk: Buffer) => {
    const line = chunk.toString().trim();
    if (line) console.log(`[FastAPI ML] ${line}`);
  });

  mlChildProcess.stderr?.on('data', (chunk: Buffer) => {
    const line = chunk.toString().trim();
    if (line) console.log(`[FastAPI ML] ${line}`);
  });

  mlChildProcess.on('exit', (code) => {
    if (code !== 0) {
      spawnFailed = true;
    }
    console.warn(`[FastAPI ML] process exited with code ${code ?? 'unknown'}`);
    mlChildProcess = null;
  });

  // Wait up to 20 seconds for FastAPI uvicorn + SHAP explainer initialization
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (spawnFailed) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (spawnFailed) {
      break;
    }
    const health = await checkMlServiceHealth();
    if (health.reachable) {
      console.log(`FastAPI ML microservice ready at ${env.mlServiceUrl}`);
      return;
    }
  }

  console.warn(`Local FastAPI ML microservice unavailable at ${env.mlServiceUrl}`);
}

export function stopLocalMlMicroservice(): void {
  if (mlChildProcess && !mlChildProcess.killed) {
    mlChildProcess.kill('SIGTERM');
    mlChildProcess = null;
  }
}
