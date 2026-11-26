import mongoose from 'mongoose';
import { Router, type Response } from 'express';
import {
  authenticate,
  authorize,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { Intervention } from '../models/Intervention.ts';
import { Prediction } from '../models/Prediction.ts';
import { Student } from '../models/Student.ts';
import { seedInitialCohortIfEmpty } from '../services/seedCohort.ts';

const router = Router();

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseStudentPayload(body: Record<string, unknown>, isUpdate = false) {
  const errors: string[] = [];
  const data: Record<string, unknown> = {};

  if (!isUpdate || body.studentId !== undefined) {
    if (typeof body.studentId !== 'string' || !body.studentId.trim()) {
      errors.push('Student / Admission ID is required.');
    } else {
      data.studentId = body.studentId.trim().toUpperCase();
    }
  }

  if (body.rollNumber !== undefined) {
    if (typeof body.rollNumber !== 'string' || !body.rollNumber.trim()) {
      errors.push('Roll Number must be a non-empty string.');
    } else {
      data.rollNumber = body.rollNumber.trim();
    }
  }

  if (!isUpdate || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2) {
      errors.push('Student name must be at least 2 characters.');
    } else {
      data.name = body.name.trim();
    }
  }

  if (body.className !== undefined) {
    if (typeof body.className !== 'string' || !body.className.trim()) {
      errors.push('Class & Section must be a non-empty string.');
    } else {
      data.className = body.className.trim();
    }
  }

  if (body.academicYear !== undefined) {
    if (typeof body.academicYear !== 'string' || !body.academicYear.trim()) {
      errors.push('Academic Year must be a non-empty string.');
    } else {
      data.academicYear = body.academicYear.trim();
    }
  }

  const numericBounds: Array<{
    key: string;
    label: string;
    min: number;
    max: number;
    integer?: boolean;
  }> = [
    { key: 'attendanceRate', label: 'Attendance rate', min: 0, max: 100 },
    { key: 'gpa', label: 'Academic performance index', min: 0, max: 4 },
    { key: 'failedCourses', label: 'Failed subjects', min: 0, max: 30, integer: true },
    { key: 'disciplinaryIncidents', label: 'Disciplinary incidents', min: 0, max: 100, integer: true },
    { key: 'consecutiveAbsences', label: 'Consecutive absences', min: 0, max: 180, integer: true },
  ];

  for (const field of numericBounds) {
    if (!isUpdate || body[field.key] !== undefined) {
      const val = Number(body[field.key]);
      if (body[field.key] === undefined || body[field.key] === '' || !Number.isFinite(val)) {
        errors.push(`${field.label} must be a valid number.`);
      } else if (val < field.min || val > field.max) {
        errors.push(`${field.label} must be between ${field.min} and ${field.max}.`);
      } else {
        data[field.key] = field.integer ? Math.round(val) : Number(val.toFixed(2));
      }
    }
  }

  return { errors, data };
}

async function findStudentByIdentifier(idParam: string) {
  const trimmed = idParam.trim();
  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    const byObjectId = await Student.findById(trimmed);
    if (byObjectId) return byObjectId;
  }
  return Student.findOne({ studentId: trimmed.toUpperCase() });
}

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const filter: Record<string, unknown> = {};

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ name: rx }, { studentId: rx }, { className: rx }, { rollNumber: rx }];
    }

    if (
      typeof req.query.riskLevel === 'string' &&
      ['Low Risk', 'Medium Risk', 'High Risk', 'Unassessed'].includes(req.query.riskLevel)
    ) {
      filter.currentRiskLevel = req.query.riskLevel;
    }

    if (
      typeof req.query.className === 'string' &&
      req.query.className.trim() &&
      req.query.className !== 'All'
    ) {
      filter.className = req.query.className.trim();
    }

    const students = await Student.find(filter).sort({ updatedAt: -1 }).lean();
    res.json({ students });
  } catch (err) {
    console.error('List students error:', err);
    res.status(500).json({ error: 'Failed to retrieve student records.' });
  }
});

router.post('/', authenticate, authorize('Admin', 'Teacher'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { errors, data } = parseStudentPayload(req.body ?? {}, false);
    if (errors.length > 0) {
      res.status(400).json({ error: errors.join(' ') });
      return;
    }

    const existing = await Student.findOne({ studentId: data.studentId });
    if (existing) {
      res.status(409).json({ error: `Student ID ${data.studentId} already exists.` });
      return;
    }

    const created = await Student.create(data);
    res.status(201).json({ student: created });
  } catch (err) {
    console.error('Create student error:', err);
    res.status(500).json({ error: 'Failed to create student record.' });
  }
});

router.post('/seed-demo', authenticate, authorize('Admin', 'Teacher'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actorId = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined;
    const seeded = await seedInitialCohortIfEmpty(actorId);
    res.json({ seeded });
  } catch (err) {
    console.error('Seed cohort error:', err);
    res.status(500).json({ error: 'Failed to seed demonstration school cohort.' });
  }
});

router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const student = await findStudentByIdentifier(String(req.params.id));
    if (!student) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    res.json({ student });
  } catch (err) {
    console.error('Get student error:', err);
    res.status(500).json({ error: 'Failed to fetch student profile.' });
  }
});

router.put('/:id', authenticate, authorize('Admin', 'Teacher'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const student = await findStudentByIdentifier(String(req.params.id));
    if (!student) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }

    const { errors, data } = parseStudentPayload(req.body ?? {}, true);
    if (errors.length > 0) {
      res.status(400).json({ error: errors.join(' ') });
      return;
    }

    if (data.studentId && data.studentId !== student.studentId) {
      const duplicate = await Student.findOne({
        studentId: data.studentId,
        _id: { $ne: student._id },
      });
      if (duplicate) {
        res.status(409).json({ error: `Student ID ${data.studentId} is already assigned.` });
        return;
      }
    }

    Object.assign(student, data);
    await student.save();

    res.json({ student });
  } catch (err) {
    console.error('Update student error:', err);
    res.status(500).json({ error: 'Failed to update student record.' });
  }
});

router.delete('/:id', authenticate, authorize('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const student = await findStudentByIdentifier(String(req.params.id));
    if (!student) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }

    await Promise.all([
      Prediction.deleteMany({ student: student._id }),
      Intervention.deleteMany({ student: student._id }),
      Student.deleteOne({ _id: student._id }),
    ]);

    res.json({ deleted: true, studentId: student.studentId });
  } catch (err) {
    console.error('Delete student error:', err);
    res.status(500).json({ error: 'Failed to delete student record.' });
  }
});

export default router;
