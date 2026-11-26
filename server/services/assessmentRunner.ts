import mongoose from 'mongoose';
import { Prediction, type IPrediction } from '../models/Prediction.ts';
import { Student, type IStudent } from '../models/Student.ts';
import {
  checkMlServiceHealth,
  extractOrderedFeatures,
  requestExplanation,
  requestPrediction,
} from './mlGateway.ts';
import { ensureLocalMlMicroservice } from './mlProcessManager.ts';

export interface BatchFailureItem {
  studentId: string;
  studentName: string;
  error: string;
}

export interface BatchAssessmentResult {
  totalRequested: number;
  totalProcessed: number;
  failedCount: number;
  failures: BatchFailureItem[];
  distribution: Record<'Low Risk' | 'Medium Risk' | 'High Risk', number>;
  predictions: IPrediction[];
}

let pendingAutoAssessment: Promise<BatchAssessmentResult | null> | null = null;

export async function ensureMlReady(): Promise<void> {
  const health = await checkMlServiceHealth();
  if (!health.reachable) {
    await ensureLocalMlMicroservice();
  }
  const verified = await checkMlServiceHealth();
  if (!verified.reachable) {
    throw new Error('FastAPI ML microservice is unavailable.');
  }
}

export function isStudentNeedingAssessment(student: {
  currentRiskLevel?: string | null;
  lastPredictedAt?: Date | string | null;
  updatedAt?: Date | string | null;
}): boolean {
  if (!student.currentRiskLevel || student.currentRiskLevel === 'Unassessed') {
    return true;
  }
  if (!student.lastPredictedAt) {
    return true;
  }
  const predictedMs = new Date(student.lastPredictedAt).getTime();
  if (!Number.isFinite(predictedMs)) {
    return true;
  }
  if (student.updatedAt) {
    const updatedMs = new Date(student.updatedAt).getTime();
    if (Number.isFinite(updatedMs) && updatedMs - predictedMs > 1000) {
      return true;
    }
  }
  return false;
}

export async function findStudentsNeedingAssessment(): Promise<IStudent[]> {
  const allStudents = await Student.find().sort({ studentId: 1 });
  return allStudents.filter((student) => isStudentNeedingAssessment(student));
}

export async function runAndPersistPrediction(
  student: IStudent,
  predictionType: 'single' | 'batch',
  userId?: string | mongoose.Types.ObjectId
): Promise<IPrediction> {
  const features = extractOrderedFeatures(student);
  const [pred, expl] = await Promise.all([
    requestPrediction(features),
    requestExplanation(features),
  ]);

  const predictedAt = new Date();
  const predictedBy =
    userId instanceof mongoose.Types.ObjectId
      ? userId
      : typeof userId === 'string' && mongoose.Types.ObjectId.isValid(userId)
        ? new mongoose.Types.ObjectId(userId)
        : undefined;

  const saved = await Prediction.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    riskLevel: pred.riskLevel,
    riskScore: pred.riskScore,
    confidence: pred.confidence,
    probabilities: pred.probabilities,
    featuresSnapshot: features,
    shapExplanation: {
      baseValue: expl.baseValue,
      summary: expl.summary,
      modelSource: expl.modelSource,
      contributions: expl.contributions,
    },
    predictionType,
    predictedBy,
    predictedAt,
  });

  // Update without bumping updatedAt so outdated-assessment detection remains accurate
  await Student.updateOne(
    { _id: student._id },
    {
      $set: {
        currentRiskLevel: pred.riskLevel,
        lastPredictedAt: predictedAt,
      },
    },
    { timestamps: false }
  );

  student.currentRiskLevel = pred.riskLevel;
  student.lastPredictedAt = predictedAt;

  return saved;
}

export async function runBatchAssessmentForStudents(
  students: IStudent[],
  predictionType: 'batch' | 'single' = 'batch',
  userId?: string | mongoose.Types.ObjectId
): Promise<BatchAssessmentResult> {
  const distribution: Record<'Low Risk' | 'Medium Risk' | 'High Risk', number> = {
    'Low Risk': 0,
    'Medium Risk': 0,
    'High Risk': 0,
  };
  const predictions: IPrediction[] = [];
  const failures: BatchFailureItem[] = [];

  if (students.length === 0) {
    return {
      totalRequested: 0,
      totalProcessed: 0,
      failedCount: 0,
      failures,
      distribution,
      predictions,
    };
  }

  await ensureMlReady();

  const chunkSize = 5;
  for (let i = 0; i < students.length; i += chunkSize) {
    const chunk = students.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (student) => {
        try {
          const saved = await runAndPersistPrediction(student, predictionType, userId);
          const level = saved.riskLevel as 'Low Risk' | 'Medium Risk' | 'High Risk';
          distribution[level] += 1;
          predictions.push(saved);
        } catch (err) {
          failures.push({
            studentId: student.studentId,
            studentName: student.name,
            error: err instanceof Error ? err.message : 'ML prediction request failed.',
          });
        }
      })
    );
  }

  return {
    totalRequested: students.length,
    totalProcessed: predictions.length,
    failedCount: failures.length,
    failures,
    distribution,
    predictions,
  };
}

export async function assessUnassessedOrOutdatedStudents(
  actorUserId?: string | mongoose.Types.ObjectId
): Promise<BatchAssessmentResult | null> {
  if (!pendingAutoAssessment) {
    pendingAutoAssessment = (async () => {
      const pending = await findStudentsNeedingAssessment();
      if (pending.length === 0) {
        return null;
      }
      return runBatchAssessmentForStudents(pending, 'batch', actorUserId);
    })().finally(() => {
      pendingAutoAssessment = null;
    });
  }
  return pendingAutoAssessment;
}
