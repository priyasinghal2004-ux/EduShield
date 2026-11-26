import axios from 'axios';
import type {
  AuthUser,
  InterventionRecord,
  InterventionStatus,
  InterventionType,
  PredictionRecord,
  StudentRecord,
  SystemHealth,
  UserRole,
} from '../types/index.ts';

function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw;
    }
    return '';
  } catch {
    return '';
  }
}

const baseURL = resolveApiBaseUrl();

const AUTH_TOKEN_STORAGE_KEY = 'edudshield_auth_token';

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

let inMemoryToken: string | null = typeof window !== 'undefined' ? readStoredToken() : null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Request failed.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = err.response?.data?.error;
    if (typeof serverMsg === 'string' && serverMsg.trim()) {
      return serverMsg;
    }
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export async function fetchHealth(): Promise<SystemHealth> {
  const res = await api.get<SystemHealth>('/api/health');
  return res.data;
}

export async function fetchAuthStatus(): Promise<{
  initialized: boolean;
  adminExists?: boolean;
  userCount: number;
  recoveryKeyRequired?: boolean;
}> {
  const res = await api.get<{
    initialized: boolean;
    adminExists?: boolean;
    userCount: number;
    recoveryKeyRequired?: boolean;
  }>('/api/auth/status');
  return res.data;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await api.get<{ user: AuthUser }>('/api/auth/me');
  return res.data.user;
}

export async function bootstrapAdmin(payload: {
  name: string;
  email: string;
  password: string;
  seedDemo: boolean;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await api.post<{ token: string; user: AuthUser }>('/api/auth/bootstrap', payload);
  return res.data;
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await api.post<{ token: string; user: AuthUser }>('/api/auth/login', payload);
  return res.data;
}

export async function resetAdminPassword(payload: {
  name: string;
  email: string;
  newPassword: string;
  recoverySecret?: string;
}): Promise<{ message: string; email: string }> {
  const res = await api.post<{ message: string; email: string }>('/api/auth/reset-password', payload);
  return res.data;
}

export async function fetchUsers(): Promise<AuthUser[]> {
  const res = await api.get<{ users: AuthUser[] }>('/api/auth/users');
  return res.data.users;
}

export async function createUserAccount(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<AuthUser> {
  const res = await api.post<{ user: AuthUser }>('/api/auth/users', payload);
  return res.data.user;
}

export async function fetchStudents(params?: {
  search?: string;
  riskLevel?: string;
  className?: string;
}): Promise<StudentRecord[]> {
  const res = await api.get<{ students: StudentRecord[] }>('/api/students', { params });
  return res.data.students;
}

export async function fetchStudentById(id: string): Promise<StudentRecord> {
  const res = await api.get<{ student: StudentRecord }>(`/api/students/${encodeURIComponent(id)}`);
  return res.data.student;
}

export async function createStudent(payload: {
  studentId: string;
  rollNumber: string;
  name: string;
  className: string;
  academicYear: string;
  attendanceRate: number;
  gpa: number;
  failedCourses: number;
  disciplinaryIncidents: number;
  consecutiveAbsences: number;
}): Promise<StudentRecord> {
  const res = await api.post<{ student: StudentRecord }>('/api/students', payload);
  return res.data.student;
}

export async function updateStudent(
  id: string,
  payload: Partial<{
    studentId: string;
    rollNumber: string;
    name: string;
    className: string;
    academicYear: string;
    attendanceRate: number;
    gpa: number;
    failedCourses: number;
    disciplinaryIncidents: number;
    consecutiveAbsences: number;
  }>
): Promise<StudentRecord> {
  const res = await api.put<{ student: StudentRecord }>(
    `/api/students/${encodeURIComponent(id)}`,
    payload
  );
  return res.data.student;
}

export async function deleteStudent(id: string): Promise<void> {
  await api.delete(`/api/students/${encodeURIComponent(id)}`);
}

export async function seedDemoCohort(): Promise<{
  seededStudents: number;
  seededPredictions: number;
  seededInterventions: number;
}> {
  const res = await api.post<{
    seeded: {
      seededStudents: number;
      seededPredictions: number;
      seededInterventions: number;
    };
  }>('/api/students/seed-demo');
  return res.data.seeded;
}

export async function fetchRecentPredictions(limit = 25): Promise<PredictionRecord[]> {
  const res = await api.get<{ predictions: PredictionRecord[] }>('/api/predictions', {
    params: { limit },
  });
  return res.data.predictions;
}

export async function fetchStudentPredictions(studentId: string): Promise<PredictionRecord[]> {
  const res = await api.get<{ predictions: PredictionRecord[] }>(
    `/api/predictions/${encodeURIComponent(studentId)}`
  );
  return res.data.predictions;
}

export async function runSinglePrediction(
  studentId: string
): Promise<{ prediction: PredictionRecord; student: StudentRecord }> {
  const res = await api.post<{ prediction: PredictionRecord; student: StudentRecord }>(
    `/api/predictions/${encodeURIComponent(studentId)}`
  );
  return res.data;
}

export interface PendingAssessmentsResponse {
  totalStudents: number;
  pendingCount: number;
  students: StudentRecord[];
}

export interface BatchFailureItem {
  studentId: string;
  studentName: string;
  error: string;
}

export interface BatchPredictionResponse {
  totalRequested: number;
  totalProcessed: number;
  failedCount: number;
  failures: BatchFailureItem[];
  distribution: {
    'Low Risk': number;
    'Medium Risk': number;
    'High Risk': number;
  };
  predictions: PredictionRecord[];
}

export async function fetchPendingAssessmentStudents(): Promise<PendingAssessmentsResponse> {
  const res = await api.get<PendingAssessmentsResponse>('/api/predictions/pending');
  return res.data;
}

export async function runBatchPrediction(
  input?:
    | string[]
    | {
        studentIds?: string[];
        onlyNeedingAssessment?: boolean;
      }
): Promise<BatchPredictionResponse> {
  const payload = Array.isArray(input) ? { studentIds: input } : (input ?? {});
  const res = await api.post<BatchPredictionResponse>('/api/predictions/batch', payload, {
    timeout: 120000,
  });
  return res.data;
}

export async function fetchInterventions(params?: {
  studentId?: string;
  status?: string;
}): Promise<InterventionRecord[]> {
  const res = await api.get<{ interventions: InterventionRecord[] }>('/api/interventions', {
    params,
  });
  return res.data.interventions;
}

export async function createIntervention(payload: {
  studentId: string;
  interventionType: InterventionType;
  description: string;
  status: InterventionStatus;
  assignedTo?: string;
}): Promise<InterventionRecord> {
  const res = await api.post<{ intervention: InterventionRecord }>('/api/interventions', payload);
  return res.data.intervention;
}

export async function updateIntervention(
  id: string,
  payload: Partial<{
    status: InterventionStatus;
    description: string;
    interventionType: InterventionType;
    assignedTo: string;
  }>
): Promise<InterventionRecord> {
  const res = await api.patch<{ intervention: InterventionRecord }>(
    `/api/interventions/${encodeURIComponent(id)}`,
    payload
  );
  return res.data.intervention;
}

export async function fetchAssistantStatus(): Promise<{ configured: boolean; model: string }> {
  const res = await api.get<{ configured: boolean; model: string }>('/api/assistant/status');
  return res.data;
}

export async function sendAssistantMessage(payload: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  studentId?: string;
}): Promise<{ reply: string; model: string; configured: boolean }> {
  const res = await api.post<{ reply: string; model: string; configured: boolean }>(
    '/api/assistant/chat',
    payload
  );
  return res.data;
}
