import mongoose, { Document, Schema, Types } from 'mongoose';

export type InterventionType =
  | 'Academic Counselling'
  | 'Remedial Classes'
  | 'Attendance Recovery Plan'
  | 'Behavioral Mentoring'
  | 'Parent-Teacher Meeting'
  | 'Peer Study Group';

export type InterventionStatus = 'Planned' | 'In Progress' | 'Completed' | 'Escalated';

export interface IIntervention extends Document {
  student: Types.ObjectId;
  studentId: string;
  studentName: string;
  interventionType: InterventionType;
  description: string;
  status: InterventionStatus;
  assignedTo: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const interventionSchema = new Schema<IIntervention>(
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
    interventionType: {
      type: String,
      enum: [
        'Academic Counselling',
        'Remedial Classes',
        'Attendance Recovery Plan',
        'Behavioral Mentoring',
        'Parent-Teacher Meeting',
        'Peer Study Group',
      ],
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ['Planned', 'In Progress', 'Completed', 'Escalated'],
      default: 'Planned',
      required: true,
    },
    assignedTo: {
      type: String,
      trim: true,
      default: 'Class Teacher',
      maxlength: 120,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    collection: 'interventions',
    timestamps: true,
  }
);

export const Intervention =
  mongoose.models.Intervention || mongoose.model<IIntervention>('Intervention', interventionSchema);
