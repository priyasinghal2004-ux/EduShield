import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import { env } from '../config/env.ts';
import {
  authenticate,
  authorize,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { User, type UserRole } from '../models/User.ts';
import { seedInitialCohortIfEmpty } from '../services/seedCohort.ts';

const router = Router();

export async function ensureEnvSeededAdmin(): Promise<void> {
  if (!env.adminSeedEmail || !env.adminSeedPassword) {
    return;
  }
  const existingAdmin = await User.findOne({ email: env.adminSeedEmail.toLowerCase() });
  if (existingAdmin) {
    return;
  }
  const passwordHash = await bcrypt.hash(env.adminSeedPassword, 10);
  const admin = await User.create({
    name: env.adminSeedName,
    email: env.adminSeedEmail.toLowerCase(),
    passwordHash,
    role: 'Admin',
  });
  await seedInitialCohortIfEmpty(admin._id);
}

router.get('/status', async (_req, res: Response) => {
  try {
    const [adminCount, userCount] = await Promise.all([
      User.countDocuments({ role: 'Admin' }),
      User.countDocuments(),
    ]);
    const initialized = adminCount > 0;
    const recoveryKeyRequired = Boolean(env.adminRecoveryKey || env.adminSeedPassword);
    res.json({
      initialized,
      adminExists: initialized,
      userCount,
      recoveryKeyRequired,
    });
  } catch (err) {
    console.error('Auth status error:', err);
    res.status(500).json({ error: 'Unable to check authentication status.' });
  }
});

router.post('/bootstrap', async (req, res: Response) => {
  try {
    const [existingAdmin, existingCount] = await Promise.all([
      User.exists({ role: 'Admin' }),
      User.countDocuments(),
    ]);
    if (existingAdmin || existingCount > 0) {
      res.status(409).json({
        error: 'Administrator account already exists. Please sign in with your existing credentials.',
      });
      return;
    }

    const { name, email, password, seedDemo = true } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Administrator name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'Admin',
    });

    const seeded = seedDemo ? await seedInitialCohortIfEmpty(admin._id) : null;

    const token = signAuthToken({
      userId: String(admin._id),
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    res.status(201).json({
      token,
      user: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
      seeded,
    });
  } catch (err) {
    console.error('Bootstrap error:', err);
    res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
});

async function handleAdminPasswordReset(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { name, email, newPassword, recoverySecret } = req.body ?? {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid registered school email address.' });
      return;
    }
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter the registered administrator full name.' });
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const configuredRecoveryKey = env.adminRecoveryKey || env.adminSeedPassword;
    if (configuredRecoveryKey) {
      if (typeof recoverySecret !== 'string' || recoverySecret.trim() !== configuredRecoveryKey) {
        res.status(403).json({ error: 'Invalid administrator recovery key.' });
        return;
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const adminUser = await User.findOne({ email: normalizedEmail, role: 'Admin' });
    if (!adminUser) {
      res.status(404).json({ error: 'No administrator account found with that email address.' });
      return;
    }

    if (adminUser.name.trim().toLowerCase() !== name.trim().toLowerCase()) {
      res.status(403).json({
        error: 'Administrator name does not match our records for this email address.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    adminUser.passwordHash = passwordHash;
    await adminUser.save();

    res.json({
      message: 'Administrator password updated successfully. Sign in with your new password.',
      email: adminUser.email,
    });
  } catch (err) {
    console.error('Reset admin password error:', err);
    res.status(500).json({ error: 'Failed to reset administrator password.' });
  }
}

router.post('/reset-password', handleAdminPasswordReset);
router.post('/reset-admin', handleAdminPasswordReset);

router.post('/login', async (req, res: Response) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user || typeof user.passwordHash !== 'string' || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.userId) {
      res.status(401).json({ error: 'Invalid authentication session.' });
      return;
    }
    const dbUser = await User.findById(req.user.userId, { passwordHash: 0 }).lean();
    if (!dbUser) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }
    res.json({
      user: {
        id: String(dbUser._id),
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role,
        createdAt: dbUser.createdAt,
      },
    });
  } catch (err) {
    console.error('Auth session verification error:', err);
    res.status(500).json({ error: 'Unable to verify active session.' });
  }
});

router.get('/users', authenticate, authorize('Admin'), async (_req, res: Response) => {
  try {
    const users = await User.find({}, { passwordHash: 0 }).sort({ createdAt: -1 }).lean();
    res.json({
      users: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Failed to load user directory.' });
  }
});

router.post('/users', authenticate, authorize('Admin'), async (req, res: Response) => {
  try {
    const { name, email, password, role } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const validRole: UserRole = role === 'Admin' ? 'Admin' : 'Teacher';

    const existing = await User.findOne({ email: email.trim().toLowerCase() });
    if (existing) {
      res.status(409).json({ error: 'A user with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: validRole,
    });

    res.status(201).json({
      user: {
        id: String(created._id),
        name: created.name,
        email: created.email,
        role: created.role,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Failed to create user account.' });
  }
});

export default router;
