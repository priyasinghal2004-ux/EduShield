export type UserRole = 'Admin' | 'Teacher';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export type RiskLevel = 'Low Risk' | 'Medium Risk' | 'High Risk' | 'Unassessed';

export interface StudentRecord {
  _id: string;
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
  currentRiskLevel: RiskLevel;
  lastPredictedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShapContribution {
  feature: string;
  label: string;
  value: number;
  scaledValue: number;
  shapValue: number;
  predictedClassShapValue: number;
  absImpact: number;
  direction: 'increases_risk' | 'decreases_risk';
}

export interface PredictionRecord {
  _id: string;
  student: string;
  studentId: string;
  studentName: string;
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  riskScore: number;
  confidence: number;
  probabilities: {
    'Low Risk': number;
    'Medium Risk': number;
    'High Risk': number;
  };
  featuresSnapshot: {
    attendance_rate: number;
    gpa: number;
    failed_courses: number;
    disciplinary_incidents: number;
    consecutive_absences: number;
  };
  shapExplanation: {
    baseValue: number;
    summary: string;
    modelSource: string;
    contributions: ShapContribution[];
  };
  predictionType: 'single' | 'batch';
  predictedAt: string;
}

export type InterventionType =
  | 'Academic Counselling'
  | 'Remedial Classes'
  | 'Attendance Recovery Plan'
  | 'Behavioral Mentoring'
  | 'Parent-Teacher Meeting'
  | 'Peer Study Group';

export type InterventionStatus = 'Planned' | 'In Progress' | 'Completed' | 'Escalated';

export interface InterventionRecord {
  _id: string;
  student: string;
  studentId: string;
  studentName: string;
  interventionType: InterventionType;
  description: string;
  status: InterventionStatus;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
}

export interface SystemHealth {
  status: string;
  database: string;
  mlService: string;
  openRouterConfigured: boolean;
}
