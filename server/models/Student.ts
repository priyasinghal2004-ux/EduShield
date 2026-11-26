import mongoose, { Document, Schema } from 'mongoose';

export type RiskLevel = 'Low Risk' | 'Medium Risk' | 'High Risk' | 'Unassessed';

export interface IStudent extends Document {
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
  lastPredictedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 32,
    },
    rollNumber: {
      type: String,
      trim: true,
      default: '01',
      maxlength: 20,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    className: {
      type: String,
      trim: true,
      default: 'Class 10 - Section A',
      maxlength: 100,
    },
    academicYear: {
      type: String,
      trim: true,
      default: '2026-27',
      maxlength: 20,
    },
    attendanceRate: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    gpa: {
      type: Number,
      required: true,
      min: 0,
      max: 4,
    },
    failedCourses: {
      type: Number,
      required: true,
      min: 0,
      max: 30,
    },
    disciplinaryIncidents: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    consecutiveAbsences: {
      type: Number,
      required: true,
      min: 0,
      max: 180,
    },
    currentRiskLevel: {
      type: String,
      enum: ['Low Risk', 'Medium Risk', 'High Risk', 'Unassessed'],
      default: 'Unassessed',
    },
    lastPredictedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'students',
    timestamps: true,
  }
);

export const Student = mongoose.models.Student || mongoose.model<IStudent>('Student', studentSchema);
