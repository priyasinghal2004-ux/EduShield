import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IShapContribution {
  feature: string;
  label: string;
  value: number;
  scaledValue: number;
  shapValue: number;
  predictedClassShapValue: number;
  absImpact: number;
  direction: 'increases_risk' | 'decreases_risk';
}

export interface IPrediction extends Document {
  student: Types.ObjectId;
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
    contributions: IShapContribution[];
  };
  predictionType: 'single' | 'batch';
  predictedBy?: Types.ObjectId;
  predictedAt: Date;
}

const shapContributionSchema = new Schema<IShapContribution>(
  {
    feature: { type: String, required: true },
    label: { type: String, required: true },
    value: { type: Number, required: true },
    scaledValue: { type: Number, required: true },
    shapValue: { type: Number, required: true },
    predictedClassShapValue: { type: Number, required: true },
    absImpact: { type: Number, required: true },
    direction: {
      type: String,
      enum: ['increases_risk', 'decreases_risk'],
      required: true,
    },
  },
  { _id: false }
);

const predictionSchema = new Schema<IPrediction>(
  {
    student: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    studentId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    riskLevel: {
      type: String,
      enum: ['Low Risk', 'Medium Risk', 'High Risk'],
      required: true,
    },
    riskScore: {
      type: Number,
      required: true,
    },
    confidence: {
      type: Number,
      required: true,
    },
    probabilities: {
      'Low Risk': { type: Number, default: 0 },
      'Medium Risk': { type: Number, default: 0 },
      'High Risk': { type: Number, default: 0 },
    },
    featuresSnapshot: {
      attendance_rate: { type: Number, required: true },
      gpa: { type: Number, required: true },
      failed_courses: { type: Number, required: true },
      disciplinary_incidents: { type: Number, required: true },
      consecutive_absences: { type: Number, required: true },
    },
    shapExplanation: {
      baseValue: { type: Number, required: true },
      summary: { type: String, required: true },
      modelSource: { type: String, default: 'synthetic_demonstration_dataset' },
      contributions: { type: [shapContributionSchema], default: [] },
    },
    predictionType: {
      type: String,
      enum: ['single', 'batch'],
      default: 'single',
    },
    predictedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    predictedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'predictions',
  }
);

export const Prediction =
  mongoose.models.Prediction || mongoose.model<IPrediction>('Prediction', predictionSchema);
