import mongoose from 'mongoose';
import { Router, type Response } from 'express';
import {
  authenticate,
  authorize,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { Intervention } from '../models/Intervention.ts';
import { Student } from '../models/Student.ts';

const router = Router();

const ALLOWED_TYPES = [
  'Academic Counselling',
  'Remedial Classes',
  'Attendance Recovery Plan',
  'Behavioral Mentoring',
  'Parent-Teacher Meeting',
  'Peer Study Group',
];

const ALLOWED_STATUSES = ['Planned', 'In Progress', 'Completed', 'Escalated'];

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const filter: Record<string, unknown> = {};

    if (typeof req.query.studentId === 'string' && req.query.studentId.trim()) {
      const raw = req.query.studentId.trim();
      if (mongoose.Types.ObjectId.isValid(raw)) {
        filter.student = new mongoose.Types.ObjectId(raw);
      } else {
        filter.studentId = raw.toUpperCase();
      }
    }

    if (typeof req.query.status === 'string' && ALLOWED_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const interventions = await Intervention.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ interventions });
  } catch (err) {
    console.error('List interventions error:', err);
    res.status(500).json({ error: 'Failed to retrieve intervention records.' });
  }
});

router.post('/', authenticate, authorize('Admin', 'Teacher'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { studentId, interventionType, description, status, assignedTo } = req.body ?? {};
    if (typeof studentId !== 'string' || !studentId.trim()) {
      res.status(400).json({ error: 'studentId is required.' });
      return;
    }

    const trimmed = studentId.trim();
    const student = mongoose.Types.ObjectId.isValid(trimmed)
      ? await Student.findById(trimmed)
      : await Student.findOne({ studentId: trimmed.toUpperCase() });

    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    if (typeof interventionType !== 'string' || !ALLOWED_TYPES.includes(interventionType)) {
      res.status(400).json({ error: 'Invalid interventionType selected.' });
      return;
    }

    if (typeof description !== 'string' || description.trim().length < 5) {
      res.status(400).json({ error: 'Intervention description must be at least 5 characters.' });
      return;
    }

    const validStatus =
      typeof status === 'string' && ALLOWED_STATUSES.includes(status) ? status : 'Planned';

    const created = await Intervention.create({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      interventionType,
      description: description.trim(),
      status: validStatus,
      assignedTo:
        typeof assignedTo === 'string' && assignedTo.trim()
          ? assignedTo.trim()
          : req.user?.name || 'Class Teacher',
      createdBy:
        req.user?.userId && mongoose.Types.ObjectId.isValid(req.user.userId)
          ? new mongoose.Types.ObjectId(req.user.userId)
          : undefined,
    });

    res.status(201).json({ intervention: created });
  } catch (err) {
    console.error('Create intervention error:', err);
    res.status(500).json({ error: 'Failed to create intervention record.' });
  }
});

router.patch('/:id', authenticate, authorize('Admin', 'Teacher'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid intervention ID.' });
      return;
    }

    const intervention = await Intervention.findById(id);
    if (!intervention) {
      res.status(404).json({ error: 'Intervention record not found.' });
      return;
    }

    const { status, description, interventionType, assignedTo } = req.body ?? {};
    if (status !== undefined) {
      if (typeof status !== 'string' || !ALLOWED_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid intervention status.' });
        return;
      }
      intervention.status = status as typeof intervention.status;
    }

    if (interventionType !== undefined) {
      if (typeof interventionType !== 'string' || !ALLOWED_TYPES.includes(interventionType)) {
        res.status(400).json({ error: 'Invalid interventionType.' });
        return;
      }
      intervention.interventionType = interventionType as typeof intervention.interventionType;
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length < 5) {
        res.status(400).json({ error: 'Description must be at least 5 characters.' });
        return;
      }
      intervention.description = description.trim();
    }

    if (assignedTo !== undefined && typeof assignedTo === 'string' && assignedTo.trim()) {
      intervention.assignedTo = assignedTo.trim();
    }

    await intervention.save();
    res.json({ intervention });
  } catch (err) {
    console.error('Update intervention error:', err);
    res.status(500).json({ error: 'Failed to update intervention record.' });
  }
});

export default router;
