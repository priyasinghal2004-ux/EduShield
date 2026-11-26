import mongoose from 'mongoose';
import { Router, type Response } from 'express';
import {
  authenticate,
  authorize,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { Prediction } from '../models/Prediction.ts';
import { Student, type IStudent } from '../models/Student.ts';
import {
  ensureMlReady,
  findStudentsNeedingAssessment,
  runAndPersistPrediction,
  runBatchAssessmentForStudents,
} from '../services/assessmentRunner.ts';

const router = Router();

async function resolveStudent(identifier: string): Promise<IStudent | null> {
  const trimmed = identifier.trim();
  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    const byId = await Student.findById(trimmed);
    if (byId) return byId;
  }
  return Student.findOne({ studentId: trimmed.toUpperCase() });
}

// Recent cohort predictions for dashboard & prediction history
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limitParam = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const predictions = await Prediction.find()
      .sort({ predictedAt: -1 })
      .limit(limitParam)
      .lean();
    res.json({ predictions });
  } catch (err) {
    console.error('List predictions error:', err);
    res.status(500).json({ error: 'Failed to load recent predictions.' });
  }
});

// List students whose risk assessment is missing or outdated (must precede /:studentId)
router.get('/pending', authenticate, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [totalStudents, pendingStudents] = await Promise.all([
      Student.countDocuments(),
      findStudentsNeedingAssessment(),
    ]);
    res.json({
      totalStudents,
      pendingCount: pendingStudents.length,
      students: pendingStudents,
    });
  } catch (err) {
    console.error('Pending assessment lookup error:', err);
    res.status(500).json({ error: 'Failed to inspect pending student assessments.' });
  }
});

// IMPORTANT: Register /batch before /:studentId so Express routes /batch properly
router.post(
  '/batch',
  authenticate,
  authorize('Admin', 'Teacher'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { studentIds, onlyNeedingAssessment } = req.body ?? {};
      let students: IStudent[];

      if (Array.isArray(studentIds) && studentIds.length > 0) {
        const normalized = studentIds
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim().toUpperCase());
        students = await Student.find({ studentId: { $in: normalized } }).sort({ studentId: 1 });
      } else if (onlyNeedingAssessment) {
        students = await findStudentsNeedingAssessment();
      } else {
        students = await Student.find().sort({ studentId: 1 });
      }

      if (students.length === 0) {
        res.json({
          totalRequested: 0,
          totalProcessed: 0,
          failedCount: 0,
          failures: [],
          distribution: { 'Low Risk': 0, 'Medium Risk': 0, 'High Risk': 0 },
          predictions: [],
        });
        return;
      }

      const result = await runBatchAssessmentForStudents(students, 'batch', req.user?.userId);

      if (result.totalProcessed === 0 && result.failedCount > 0) {
        res.status(502).json({
          error:
            result.failures[0]?.error ||
            'Batch prediction failed while communicating with the FastAPI ML microservice.',
          ...result,
        });
        return;
      }

      res.status(201).json(result);
    } catch (err) {
      console.error('Batch prediction error:', err);
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Batch prediction failed while communicating with the FastAPI ML microservice.',
      });
    }
  }
);

router.post(
  '/:studentId',
  authenticate,
  authorize('Admin', 'Teacher'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const student = await resolveStudent(String(req.params.studentId));
      if (!student) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }

      await ensureMlReady();

      const prediction = await runAndPersistPrediction(student, 'single', req.user?.userId);
      res.status(201).json({ prediction, student });
    } catch (err) {
      console.error('Single prediction error:', err);
      res.status(502).json({
        error: 'Prediction failed while communicating with the FastAPI ML microservice.',
      });
    }
  }
);

router.get('/:studentId', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const student = await resolveStudent(String(req.params.studentId));
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const history = await Prediction.find({ student: student._id })
      .sort({ predictedAt: -1 })
      .lean();
    res.json({ studentId: student.studentId, predictions: history });
  } catch (err) {
    console.error('Prediction history error:', err);
    res.status(500).json({ error: 'Failed to retrieve prediction history.' });
  }
});

export default router;
