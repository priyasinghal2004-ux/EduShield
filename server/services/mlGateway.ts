import axios from 'axios';
import { env } from '../config/env.ts';
import type { IShapContribution } from '../models/Prediction.ts';

export interface StudentFeatureVector {
  attendance_rate: number;
  gpa: number;
  failed_courses: number;
  disciplinary_incidents: number;
  consecutive_absences: number;
}

export interface MlPredictResponse {
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  riskScore: number;
  confidence: number;
  probabilities: {
    'Low Risk': number;
    'Medium Risk': number;
    'High Risk': number;
  };
  featureOrder: string[];
  modelSource: string;
}

export interface MlExplainResponse {
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  probabilities: {
    'Low Risk': number;
    'Medium Risk': number;
    'High Risk': number;
  };
  baseValue: number;
  predictedClassBaseValue: number;
  contributions: IShapContribution[];
  summary: string;
  featureOrder: string[];
  modelSource: string;
}

const mlClient = axios.create({
  baseURL: env.mlServiceUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractOrderedFeatures(student: {
  attendanceRate: number;
  gpa: number;
  failedCourses: number;
  disciplinaryIncidents: number;
  consecutiveAbsences: number;
}): StudentFeatureVector {
  return {
    attendance_rate: Number(student.attendanceRate),
    gpa: Number(student.gpa),
    failed_courses: Math.round(Number(student.failedCourses)),
    disciplinary_incidents: Math.round(Number(student.disciplinaryIncidents)),
    consecutive_absences: Math.round(Number(student.consecutiveAbsences)),
  };
}

export async function checkMlServiceHealth(): Promise<{
  reachable: boolean;
  details?: Record<string, unknown>;
}> {
  try {
    const res = await mlClient.get('/health', { timeout: 3000 });
    return { reachable: true, details: res.data };
  } catch {
    return { reachable: false };
  }
}

export async function requestPrediction(features: StudentFeatureVector): Promise<MlPredictResponse> {
  const res = await mlClient.post<MlPredictResponse>('/predict', features);
  return res.data;
}

export async function requestExplanation(features: StudentFeatureVector): Promise<MlExplainResponse> {
  const res = await mlClient.post<MlExplainResponse>('/explain', features);
  return res.data;
}
