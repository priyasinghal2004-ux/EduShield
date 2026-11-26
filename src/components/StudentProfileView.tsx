import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Cpu, Plus } from 'lucide-react';
import {
  createIntervention,
  extractErrorMessage,
  fetchInterventions,
  fetchStudentById,
  fetchStudentPredictions,
  runSinglePrediction,
  updateIntervention,
} from '../lib/api.ts';
import type {
  InterventionRecord,
  InterventionStatus,
  InterventionType,
  PredictionRecord,
  StudentRecord,
} from '../types/index.ts';
import { InterventionStatusText, RiskIndicator } from './RiskBadge.tsx';
import { ShapChart } from './ShapChart.tsx';

interface StudentProfileViewProps {
  studentId: string;
  onBack: () => void;
  onGlobalRefresh: () => Promise<void>;
}

const INTERVENTION_TYPES: InterventionType[] = [
  'Academic Counselling',
  'Remedial Classes',
  'Attendance Recovery Plan',
  'Behavioral Mentoring',
  'Parent-Teacher Meeting',
  'Peer Study Group',
];

const INTERVENTION_STATUSES: InterventionStatus[] = [
  'Planned',
  'In Progress',
  'Completed',
  'Escalated',
];

export function StudentProfileView({
  studentId,
  onBack,
  onGlobalRefresh,
}: StudentProfileViewProps) {
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [selectedPredictionId, setSelectedPredictionId] = useState<string | null>(null);
  const [interventions, setInterventions] = useState<InterventionRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [ivType, setIvType] = useState<InterventionType>('Academic Counselling');
  const [ivStatus, setIvStatus] = useState<InterventionStatus>('Planned');
  const [ivAssignedTo, setIvAssignedTo] = useState('');
  const [ivDescription, setIvDescription] = useState('');
  const [savingIv, setSavingIv] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, preds, ivs] = await Promise.all([
        fetchStudentById(studentId),
        fetchStudentPredictions(studentId),
        fetchInterventions({ studentId }),
      ]);
      setStudent(s);
      setPredictions(preds);
      setSelectedPredictionId(preds[0]?._id ?? null);
      setInterventions(ivs);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load student profile.'));
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleRunPrediction() {
    if (!student) return;
    setPredicting(true);
    setError(null);
    try {
      const res = await runSinglePrediction(student.studentId);
      setStudent(res.student);
      setPredictions((prev) => [res.prediction, ...prev]);
      setSelectedPredictionId(res.prediction._id);
      await onGlobalRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Prediction request failed.'));
    } finally {
      setPredicting(false);
    }
  }

  async function handleCreateIntervention(e: FormEvent) {
    e.preventDefault();
    if (!student) return;
    setSavingIv(true);
    setError(null);
    try {
      const created = await createIntervention({
        studentId: student.studentId,
        interventionType: ivType,
        status: ivStatus,
        assignedTo: ivAssignedTo.trim() || undefined,
        description: ivDescription.trim(),
      });
      setInterventions((prev) => [created, ...prev]);
      setIvDescription('');
      setIvAssignedTo('');
      await onGlobalRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save intervention record.'));
    } finally {
      setSavingIv(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: InterventionStatus) {
    try {
      const updated = await updateIntervention(id, { status: nextStatus });
      setInterventions((prev) => prev.map((item) => (item._id === id ? updated : item)));
      await onGlobalRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update intervention status.'));
    }
  }

  const activePrediction =
    predictions.find((p) => p._id === selectedPredictionId) || predictions[0] || null;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 bg-[#E5ECF8] rounded animate-pulse" />
        <div className="h-40 w-full bg-white border border-[#E5ECF8] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="bg-white border border-[#E5ECF8] rounded-2xl p-8 text-center space-y-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
        <p className="text-sm text-[#0F2454]">{error || 'Student record not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#1D6FF2] rounded-xl hover:bg-[#145AE8] cursor-pointer"
        >
          Back to Students
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F2454] bg-white border border-[#DCE6F7] rounded-xl hover:bg-[#F8FAFF] cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1D6FF2]" />
            <span>Back</span>
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-[#0F2454]">{student.name}</h1>
              <RiskIndicator level={student.currentRiskLevel} />
            </div>
            <p className="text-xs text-[#4B638E] font-mono-tabular mt-0.5">
              {student.studentId} · Roll No. {student.rollNumber} · {student.className} · Academic
              Year {student.academicYear}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRunPrediction}
          disabled={predicting}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <Cpu className="w-4 h-4" />
          <span>{predicting ? 'Assessing Risk...' : 'Run Risk Prediction'}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
        >
          {error}
        </div>
      )}

      {/* Five ML Feature Profile Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <p className="text-xs text-[#64789C]">Attendance (%)</p>
          <p className="text-xl font-bold text-[#0F2454] font-mono-tabular mt-1">
            {student.attendanceRate.toFixed(1)}%
          </p>
        </div>
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <p className="text-xs text-[#64789C]">Performance Index</p>
          <p className="text-xl font-bold text-[#0F2454] font-mono-tabular mt-1">
            {student.gpa.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <p className="text-xs text-[#64789C]">Failed Subjects</p>
          <p className="text-xl font-bold text-[#0F2454] font-mono-tabular mt-1">
            {student.failedCourses}
          </p>
        </div>
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <p className="text-xs text-[#64789C]">Disciplinary Incidents</p>
          <p className="text-xl font-bold text-[#0F2454] font-mono-tabular mt-1">
            {student.disciplinaryIncidents}
          </p>
        </div>
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <p className="text-xs text-[#64789C]">Consecutive Absences</p>
          <p className="text-xl font-bold text-[#0F2454] font-mono-tabular mt-1">
            {student.consecutiveAbsences}
          </p>
        </div>
      </div>

      {/* SHAP Explanation + Prediction History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E5ECF8] rounded-2xl p-6 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          {activePrediction ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <RiskIndicator level={activePrediction.riskLevel} />
                  <span className="text-xs text-[#4B638E] font-mono-tabular">
                    Confidence {(activePrediction.confidence * 100).toFixed(1)}% · Risk Score{' '}
                    {activePrediction.riskScore.toFixed(1)}/100
                  </span>
                </div>
                <span className="text-xs text-[#64789C] font-mono-tabular">
                  Assessed {new Date(activePrediction.predictedAt).toLocaleString()}
                </span>
              </div>

              <ShapChart prediction={activePrediction} />
            </div>
          ) : (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-medium text-[#0F2454]">
                No risk prediction recorded for this student yet.
              </p>
              <button
                type="button"
                onClick={handleRunPrediction}
                disabled={predicting}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D6FF2] hover:bg-[#145AE8] rounded-xl cursor-pointer"
              >
                Run Initial Risk &amp; SHAP Assessment
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E5ECF8] rounded-2xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="px-5 py-4 border-b border-[#EEF3FB]">
            <h2 className="text-base font-bold text-[#0F2454]">Prediction History</h2>
            <p className="text-xs text-[#64789C] mt-0.5">
              Click any snapshot to view its SHAP explanation
            </p>
          </div>
          {predictions.length === 0 ? (
            <div className="p-6 text-xs text-[#64789C]">No prediction snapshots stored yet.</div>
          ) : (
            <ul className="divide-y divide-[#EEF3FB] max-h-[480px] overflow-y-auto">
              {predictions.map((p) => {
                const isActive = activePrediction?._id === p._id;
                return (
                  <li key={p._id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPredictionId(p._id)}
                      className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                        isActive ? 'bg-[#EFF6FF]' : 'hover:bg-[#F7FAFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <RiskIndicator level={p.riskLevel} />
                        <span className="text-xs font-mono-tabular text-[#4B638E]">
                          {(p.confidence * 100).toFixed(0)}% conf
                        </span>
                      </div>
                      <p className="text-xs text-[#64789C] font-mono-tabular mt-1">
                        {p.predictionType} · {new Date(p.predictedAt).toLocaleString()}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Interventions Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E5ECF8] rounded-2xl p-5 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <h2 className="text-base font-bold text-[#0F2454]">Log Support Action</h2>
          <p className="text-xs text-[#64789C] mt-0.5 mb-4">
            Record Academic Counselling, Remedial Classes, or Parent-Teacher Meeting for{' '}
            {student.name}.
          </p>

          <form onSubmit={handleCreateIntervention} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">
                Intervention Type
              </label>
              <select
                value={ivType}
                onChange={(e) => setIvType(e.target.value as InterventionType)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2]"
              >
                {INTERVENTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#35507D] mb-1">Status</label>
                <select
                  value={ivStatus}
                  onChange={(e) => setIvStatus(e.target.value as InterventionStatus)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2]"
                >
                  {INTERVENTION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#35507D] mb-1">
                  Assigned Teacher / Staff
                </label>
                <input
                  type="text"
                  value={ivAssignedTo}
                  onChange={(e) => setIvAssignedTo(e.target.value)}
                  placeholder="Class Teacher or Subject Teacher"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">
                Intervention Plan &amp; Notes
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={ivDescription}
                onChange={(e) => setIvDescription(e.target.value)}
                placeholder="Describe Remedial Classes schedule, Unit Test preparation, or Parent-Teacher Meeting action points..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingIv}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingIv ? 'Saving...' : 'Save Intervention Record'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5ECF8] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="px-5 py-4 border-b border-[#EEF3FB]">
            <h2 className="text-base font-bold text-[#0F2454]">Intervention History</h2>
            <p className="text-xs text-[#64789C] mt-0.5">
              Student support records for {student.studentId}
            </p>
          </div>

          {interventions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64789C]">
              No interventions logged for this student yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF3FB]">
              {interventions.map((iv) => (
                <li key={iv._id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-[#0F2454]">
                        {iv.interventionType}
                      </span>
                      <span className="text-xs text-[#64789C] ml-2">
                        · Assigned to {iv.assignedTo}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <InterventionStatusText status={iv.status} />
                      <select
                        aria-label="Update intervention status"
                        value={iv.status}
                        onChange={(e) =>
                          handleStatusChange(iv._id, e.target.value as InterventionStatus)
                        }
                        className="text-xs border border-[#DCE6F7] rounded-lg px-2 py-1 bg-[#F8FAFF] text-[#0F2454]"
                      >
                        {INTERVENTION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="text-sm text-[#35507D] leading-relaxed">{iv.description}</p>
                  <p className="text-xs text-[#64789C] font-mono-tabular">
                    Created {new Date(iv.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
