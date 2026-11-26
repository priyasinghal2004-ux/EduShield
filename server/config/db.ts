import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.ts';

let memoryServer: MongoMemoryServer | null = null;
let databaseMode: 'atlas' | 'local-mongod' = 'atlas';
let pendingConnect: Promise<void> | null = null;

export function getDatabaseMode(): string {
  return databaseMode;
}

function isValidMongoScheme(uri: string): boolean {
  return /^mongodb(\+srv)?:\/\/.+/i.test(uri.trim());
}

function findCachedMongodBinary(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'node_modules/.cache/mongodb-memory-server/mongod-x64-debian-8.2.6'),
    '/root/.cache/mongodb-binaries/mongod-x64-debian-8.2.6',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  const cacheDir = path.resolve(process.cwd(), 'node_modules/.cache/mongodb-memory-server');
  if (fs.existsSync(cacheDir)) {
    const entry = fs.readdirSync(cacheDir).find((name) => name.startsWith('mongod-'));
    if (entry) {
      return path.join(cacheDir, entry);
    }
  }
  return null;
}

async function isConnectionAlive(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  try {
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}

async function connectDatabaseInternal(): Promise<void> {
  if (await isConnectionAlive()) {
    return;
  }

  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch {
      // Ignore disconnect errors during recovery
    }
  }
  if (memoryServer) {
    try {
      await memoryServer.stop();
    } catch {
      // Ignore stop errors during recovery
    }
    memoryServer = null;
  }

  let uri = env.mongodbUri;

  if (!uri || !isValidMongoScheme(uri)) {
    if (uri && !isValidMongoScheme(uri)) {
      console.warn(
        'MONGODB_URI does not start with "mongodb://" or "mongodb+srv://". Falling back to managed local MongoDB.'
      );
    }
    databaseMode = 'local-mongod';
    const dbPath = path.resolve(process.cwd(), '.mongodb-data');
    fs.mkdirSync(dbPath, { recursive: true });

    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbPath,
          storageEngine: 'wiredTiger',
        },
      });
    } catch (err) {
      const lockFile = path.join(dbPath, 'mongod.lock');
      console.warn(
        'Local MongoDB did not resume cleanly; clearing stale lock file and retrying while preserving data.',
        err instanceof Error ? err.message : ''
      );
      if (fs.existsSync(lockFile)) {
        fs.rmSync(lockFile, { force: true });
      }
      try {
        memoryServer = await MongoMemoryServer.create({
          instance: {
            dbPath,
            storageEngine: 'wiredTiger',
          },
        });
      } catch {
        const mongodBin = findCachedMongodBinary();
        let repaired = false;
        if (mongodBin) {
          try {
            if (fs.existsSync(lockFile)) {
              fs.rmSync(lockFile, { force: true });
            }
            console.warn('Attempting MongoDB WiredTiger --repair while preserving data directory.');
            execFileSync(mongodBin, ['--dbpath', dbPath, '--repair'], {
              stdio: 'ignore',
              timeout: 20000,
            });
            repaired = true;
          } catch (repairErr) {
            console.warn(
              'MongoDB --repair did not succeed:',
              repairErr instanceof Error ? repairErr.message : String(repairErr)
            );
          }
        }

        if (repaired) {
          try {
            memoryServer = await MongoMemoryServer.create({
              instance: {
                dbPath,
                storageEngine: 'wiredTiger',
              },
            });
          } catch {
            memoryServer = null;
          }
        }

        if (!memoryServer) {
          // Last-resort recovery only if WiredTiger storage files are completely unrecoverable
          console.warn('Reinitializing unreadable local MongoDB storage directory.');
          fs.rmSync(dbPath, { recursive: true, force: true });
          fs.mkdirSync(dbPath, { recursive: true });
          memoryServer = await MongoMemoryServer.create({
            instance: {
              dbPath,
              storageEngine: 'wiredTiger',
            },
          });
        }
      }
    }
    uri = memoryServer.getUri('student_retention_db');
  } else {
    databaseMode = 'atlas';
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
}

export async function connectDatabase(): Promise<void> {
  if (!pendingConnect) {
    pendingConnect = connectDatabaseInternal().finally(() => {
      pendingConnect = null;
    });
  }
  return pendingConnect;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
