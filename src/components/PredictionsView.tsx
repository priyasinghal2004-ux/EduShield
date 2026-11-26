import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Cpu, Layers, Play } from 'lucide-react';
import {
  extractErrorMessage,
  fetchPendingAssessmentStudents,
  runBatchPrediction,
  runSinglePrediction,
  type BatchFailureItem,
  type BatchPredictionResponse,
} from '../lib/api.ts';
import type { PredictionRecord, StudentRecord } from '../types/index.ts';
import { RiskIndicator } from './RiskBadge.tsx';
import { ShapChart } from './ShapChart.tsx';

interface PredictionsViewProps {
  students: StudentRecord[];
  predictions: PredictionRecord[];
  onRefresh: () => Promise<void>;
  onSelectStudent: (studentId: string) => void;
}

export function PredictionsView({
  students,
  predictions,
  onRefresh,
  onSelectStudent,
}: PredictionsViewProps) {
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    students[0]?.studentId ?? ''
  );
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);

  const [runningSingle, setRunningSingle] = useState(false);
  const [runningBatch, setRunningBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    completed: number;
    total: number;
    label: string;
  } | null>(null);
  const [activePrediction, setActivePrediction] = useState<PredictionRecord | null>(
    predictions[0] ?? null
  );
  const [batchResult, setBatchResult] = useState<BatchPredictionResponse | null>(null);
  const [batchFailures, setBatchFailures] = useState<BatchFailureItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedStudent = useMemo(
    () => students.find((s) => s.studentId === selectedStudentId) || students[0] || null,
    [students, selectedStudentId]
  );

  const displayedPrediction = activePrediction || predictions[0] || null;

  async function handleRunSingle() {
    if (!selectedStudent) return;
    setRunningSingle(true);
    setError(null);
    setBatchFailures([]);
    setSuccessMessage(null);
    try {
      const res = await runSinglePrediction(selectedStudent.studentId);
      setActivePrediction(res.prediction);
      setSuccessMessage(
        `Assessed ${res.student.name} (${res.student.studentId}): ${res.prediction.riskLevel}.`
      );
      await onRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to run individual prediction.'));
    } finally {
      setRunningSingle(false);
    }
  }

  function toggleBatchStudent(id: string) {
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function executeChunkedBatch(targetIds: string[], labelPrefix: string) {
    const chunkSize = 10;
    const accumulated: BatchPredictionResponse = {
      totalRequested: targetIds.length,
      totalProcessed: 0,
      failedCount: 0,
      failures: [],
      distribution: { 'Low Risk': 0, 'Medium Risk': 0, 'High Risk': 0 },
      predictions: [],
    };

    setBatchProgress({
      completed: 0,
      total: targetIds.length,
      label: `${labelPrefix} (0 of ${targetIds.length})`,
    });

    for (let i = 0; i < targetIds.length; i += chunkSize) {
      const chunk = targetIds.slice(i, i + chunkSize);
      const chunkRes = await runBatchPrediction({ studentIds: chunk });
      accumulated.totalProcessed += chunkRes.totalProcessed;
      accumulated.failedCount += chunkRes.failedCount;
      accumulated.failures.push(...(chunkRes.failures || []));
      accumulated.distribution['Low Risk'] += chunkRes.distribution['Low Risk'];
      accumulated.distribution['Medium Risk'] += chunkRes.distribution['Medium Risk'];
      accumulated.distribution['High Risk'] += chunkRes.distribution['High Risk'];
      accumulated.predictions.push(...chunkRes.predictions);

      const done = Math.min(i + chunk.length, targetIds.length);
      setBatchProgress({
        completed: done,
        total: targetIds.length,
        label: `${labelPrefix} (${done} of ${targetIds.length})`,
      });
    }

    return accumulated;
  }

  async function handleRunBatch() {
    if (students.length === 0) return;
    setRunningBatch(true);
    setError(null);
    setBatchFailures([]);
    setSuccessMessage(null);
    try {
      const targetIds =
        selectedBatchIds.length > 0 ? selectedBatchIds : students.map((s) => s.studentId);
      const res = await executeChunkedBatch(targetIds, 'Running batch prediction');
      setBatchResult(res);
      setBatchFailures(res.failures);
      setSuccessMessage(
        `Batch assessment finished: ${res.totalProcessed} of ${res.totalRequested} students assessed (${res.distribution['High Risk']} High, ${res.distribution['Medium Risk']} Medium, ${res.distribution['Low Risk']} Low).`
      );
      if (res.predictions[0]) {
        setActivePrediction(res.predictions[0]);
      }
      await onRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Batch prediction failed.'));
    } finally {
      setRunningBatch(false);
      setBatchProgress(null);
    }
  }

  async function handleAssessAll() {
    if (students.length === 0) return;
    setRunningBatch(true);
    setError(null);
    setBatchFailures([]);
    setSuccessMessage(null);
    setBatchProgress({
      completed: 0,
      total: students.length,
      label: 'Checking students needing risk assessment...',
    });

    try {
      const pending = await fetchPendingAssessmentStudents();
      const targetIds =
        pending.students.length > 0
          ? pending.students.map((s) => s.studentId)
          : students.map((s) => s.studentId);

      const scopeLabel =
        pending.students.length > 0
          ? 'Assessing unassessed & updated students'
          : 'Re-assessing all cohort students';

      const res = await executeChunkedBatch(targetIds, scopeLabel);
      setBatchResult(res);
      setBatchFailures(res.failures);
      setSuccessMessage(
        `Assessed ${res.totalProcessed} of ${res.totalRequested} student records using StandardScaler, Random Forest, and SHAP (${res.distribution['High Risk']} High Risk, ${res.distribution['Medium Risk']} Medium Risk, ${res.distribution['Low Risk']} Low Risk).`
      );
      if (res.predictions[0]) {
        setActivePrediction(res.predictions[0]);
      }
      await onRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to assess students.'));
    } finally {
      setRunningBatch(false);
      setBatchProgress(null);
    }
  }

  const batchChartData = useMemo(() => {
    if (!batchResult) return [];
    return [
      { level: 'Low Risk', count: batchResult.distribution['Low Risk'], color: '#1D6FF2' },
      { level: 'Medium Risk', count: batchResult.distribution['Medium Risk'], color: '#FBBF24' },
      { level: 'High Risk', count: batchResult.distribution['High Risk'], color: '#EF4444' },
    ];
  }, [batchResult]);

  const unassessedCount = useMemo(
    () => students.filter((s) => !s.currentRiskLevel || s.currentRiskLevel === 'Unassessed').length,
    [students]
  );

  const outdatedCount = useMemo(
    () =>
      students.filter((s) => {
        if (!s.currentRiskLevel || s.currentRiskLevel === 'Unassessed') return false;
        if (!s.lastPredictedAt) return true;
        return new Date(s.updatedAt).getTime() - new Date(s.lastPredictedAt).getTime() > 1000;
      }).length,
    [students]
  );

  const pendingAssessmentCount = unassessedCount + outdatedCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2454]">
            Risk Prediction &amp; Explainable AI
          </h1>
          <p className="text-sm text-[#4B638E] mt-0.5">
            StandardScaler preprocessing, Random Forest classification, and SHAP feature
            attribution for individual students and classes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pendingAssessmentCount > 0 && !runningBatch && (
            <span className="text-xs font-semibold text-[#D97706] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-2.5 py-1.5 font-mono-tabular">
              {pendingAssessmentCount} needing assessment
            </span>
          )}

          <button
            type="button"
            onClick={handleAssessAll}
            disabled={runningBatch || students.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl transition-all cursor-pointer shadow-xs"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningBatch ? 'Assessing Students...' : 'Assess All Students'}</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-[#EFF4FC] border border-[#E2EAF8] rounded-xl">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'single'
                  ? 'bg-white text-[#1D6FF2] shadow-xs'
                  : 'text-[#4B638E] hover:text-[#0F2454]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Single Prediction &amp; SHAP</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('batch')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'batch'
                  ? 'bg-white text-[#1D6FF2] shadow-xs'
                  : 'text-[#4B638E] hover:text-[#0F2454]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Batch Class Scoring</span>
            </button>
          </div>
        </div>
      </div>

      {batchProgress && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#BFDBFE] bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(15,36,84,0.03)] space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#0F2454]">
            <span>{batchProgress.label}</span>
            <span className="font-mono-tabular text-[#1D6FF2]">
              {batchProgress.total > 0
                ? `${Math.round((batchProgress.completed / batchProgress.total) * 100)}%`
                : '0%'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#EFF4FC] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#145AE8] to-[#1D6FF2] transition-all duration-200"
              style={{
                width: `${
                  batchProgress.total > 0
                    ? Math.round((batchProgress.completed / batchProgress.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1D4ED8] font-medium flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {batchFailures.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] space-y-1.5"
        >
          <div className="font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            <span>
              {batchFailures.length} student assessment{batchFailures.length === 1 ? '' : 's'} failed:
            </span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {batchFailures.map((f) => (
              <li key={f.studentId}>
                <span className="font-semibold">{f.studentName}</span> ({f.studentId}): {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode === 'single' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-[#E5ECF8] rounded-2xl p-5 space-y-5 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
            <div>
              <h2 className="text-base font-bold text-[#0F2454]">Select Student</h2>
              <p className="text-xs text-[#64789C] mt-0.5">
                Five ordered indicators evaluated by the ML model
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1.5">
                Student Record
              </label>
              <select
                value={selectedStudent?.studentId || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2]"
              >
                {students.map((s) => (
                  <option key={s._id} value={s.studentId}>
                    {s.studentId} — {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>

            {selectedStudent && (
              <div className="border-t border-[#EEF3FB] pt-4 space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-[#EEF3FB]">
                  <span className="text-[#64789C]">1. Attendance (%)</span>
                  <span className="font-mono-tabular font-semibold text-[#0F2454]">
                    {selectedStudent.attendanceRate}%
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#EEF3FB]">
                  <span className="text-[#64789C]">2. Performance Index (0–4.0)</span>
                  <span className="font-mono-tabular font-semibold text-[#0F2454]">
                    {selectedStudent.gpa.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#EEF3FB]">
                  <span className="text-[#64789C]">3. Failed Subjects</span>
                  <span className="font-mono-tabular font-semibold text-[#0F2454]">
                    {selectedStudent.failedCourses}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#EEF3FB]">
                  <span className="text-[#64789C]">4. Disciplinary Incidents</span>
                  <span className="font-mono-tabular font-semibold text-[#0F2454]">
                    {selectedStudent.disciplinaryIncidents}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#64789C]">5. Consecutive Absences</span>
                  <span className="font-mono-tabular font-semibold text-[#0F2454]">
                    {selectedStudent.consecutiveAbsences}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRunSingle}
              disabled={runningSingle || !selectedStudent}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningSingle ? 'Predicting & Explaining...' : 'Predict Risk & Explain'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 bg-white border border-[#E5ECF8] rounded-2xl p-6 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
            {displayedPrediction ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF3FB] pb-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-bold text-[#0F2454]">
                        {displayedPrediction.studentName}
                      </h2>
                      <RiskIndicator level={displayedPrediction.riskLevel} />
                    </div>
                    <p className="text-xs text-[#64789C] font-mono-tabular mt-0.5">
                      {displayedPrediction.studentId} · Assessed{' '}
                      {new Date(displayedPrediction.predictedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono-tabular">
                    <div>
                      <span className="text-[#64789C] block">Low</span>
                      <span className="font-semibold text-[#1D6FF2]">
                        {((displayedPrediction.probabilities['Low Risk'] || 0) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[#64789C] block">Medium</span>
                      <span className="font-semibold text-[#D97706]">
                        {((displayedPrediction.probabilities['Medium Risk'] || 0) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[#64789C] block">High</span>
                      <span className="font-semibold text-[#DC2626]">
                        {((displayedPrediction.probabilities['High Risk'] || 0) * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                <ShapChart prediction={displayedPrediction} />
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-[#64789C]">
                Select a student and run a prediction to generate Random Forest probabilities and
                SHAP explanations.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E5ECF8] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F2454]">Student Selection</h2>
                <p className="text-xs text-[#64789C] mt-0.5">
                  Leave empty to assess all {students.length} students, or select specific learners.
                </p>
              </div>
              {selectedBatchIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedBatchIds([])}
                  className="text-xs font-semibold text-[#1D6FF2] underline hover:text-[#0B46C8] cursor-pointer"
                >
                  Clear ({selectedBatchIds.length})
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#EEF3FB] border border-[#E2EAF8] bg-[#F8FAFF] rounded-xl">
              {students.map((s) => {
                const checked = selectedBatchIds.includes(s.studentId);
                return (
                  <label
                    key={s._id}
                    className="flex items-center justify-between px-3 py-2.5 text-xs hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBatchStudent(s.studentId)}
                        className="h-4 w-4 rounded border-[#CBD5E1] text-[#1D6FF2] accent-[#1D6FF2] focus:ring-[#1D6FF2]"
                      />
                      <div>
                        <span className="font-semibold text-[#0F2454]">{s.name}</span>
                        <span className="text-[#64789C] font-mono-tabular ml-2">
                          {s.studentId} · {s.className}
                        </span>
                      </div>
                    </div>
                    <RiskIndicator level={s.currentRiskLevel} />
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRunBatch}
              disabled={runningBatch || students.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {runningBatch
                  ? 'Scoring Students...'
                  : selectedBatchIds.length > 0
                    ? `Run Batch Prediction (${selectedBatchIds.length} Selected)`
                    : `Run Full School Batch Prediction (${students.length})`}
              </span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E5ECF8] rounded-2xl p-6 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
            {batchResult ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#EEF3FB] pb-3">
                  <div>
                    <h2 className="text-base font-bold text-[#0F2454]">
                      Batch Prediction Summary
                    </h2>
                    <p className="text-xs text-[#64789C] mt-0.5">
                      Processed {batchResult.totalProcessed} student records and saved snapshots to
                      MongoDB.
                    </p>
                  </div>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={batchChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF3FB" vertical={false} />
                      <XAxis dataKey="level" tick={{ fontSize: 12, fill: '#4B638E' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64789C' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#E2EAF8',
                          color: '#0F2454',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={48}>
                        {batchChartData.map((entry) => (
                          <Cell key={entry.level} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto border border-[#E5ECF8] rounded-xl max-h-60 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8FAFF] border-b border-[#EEF3FB] text-[#64789C]">
                        <th className="py-2 px-3 font-semibold">Student</th>
                        <th className="py-2 px-3 font-semibold">Predicted Risk</th>
                        <th className="py-2 px-3 font-semibold text-right">Score</th>
                        <th className="py-2 px-3 font-semibold text-right">SHAP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3FB]">
                      {batchResult.predictions.map((p) => (
                        <tr key={p._id} className="hover:bg-[#F7FAFF]">
                          <td className="py-2 px-3 font-medium text-[#0F2454]">
                            {p.studentName}{' '}
                            <span className="text-[#64789C] font-mono-tabular">
                              ({p.studentId})
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            <RiskIndicator level={p.riskLevel} />
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular text-[#35507D]">
                            {p.riskScore.toFixed(1)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setActivePrediction(p);
                                setMode('single');
                              }}
                              className="text-[#1D6FF2] underline hover:text-[#0B46C8] font-semibold cursor-pointer"
                            >
                              Inspect SHAP
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-[#64789C]">
                Execute a batch prediction run to evaluate school risk distribution and save
                snapshots.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Prediction History Table */}
      <div className="bg-white border border-[#E5ECF8] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
        <div className="px-5 py-4 border-b border-[#EEF3FB]">
          <h2 className="text-base font-bold text-[#0F2454]">Prediction History</h2>
          <p className="text-xs text-[#64789C] mt-0.5">
            Historical predictions stored in MongoDB; click any entry to inspect its SHAP chart.
          </p>
        </div>

        {predictions.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64789C]">
            No predictions logged yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFF] border-b border-[#EEF3FB] text-[#64789C]">
                  <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-3 font-semibold">Student</th>
                  <th className="py-2.5 px-3 font-semibold">Type</th>
                  <th className="py-2.5 px-3 font-semibold">Classification</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Confidence</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3FB]">
                {predictions.map((p) => (
                  <tr key={p._id} className="hover:bg-[#F7FAFF]">
                    <td className="py-2.5 px-4 font-mono-tabular text-[#64789C] whitespace-nowrap">
                      {new Date(p.predictedAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(p.studentId)}
                        className="font-semibold text-[#0F2454] hover:text-[#1D6FF2] cursor-pointer"
                      >
                        {p.studentName}
                      </button>
                      <span className="text-[#64789C] font-mono-tabular ml-2">{p.studentId}</span>
                    </td>
                    <td className="py-2.5 px-3 capitalize text-[#35507D]">{p.predictionType}</td>
                    <td className="py-2.5 px-3">
                      <RiskIndicator level={p.riskLevel} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-[#35507D]">
                      {(p.confidence * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePrediction(p);
                          setMode('single');
                        }}
                        className="font-semibold text-[#1D6FF2] underline hover:text-[#0B46C8] cursor-pointer"
                      >
                        View SHAP
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
