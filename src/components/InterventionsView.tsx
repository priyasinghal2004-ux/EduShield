import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import {
  createIntervention,
  extractErrorMessage,
  updateIntervention,
} from '../lib/api.ts';
import type {
  InterventionRecord,
  InterventionStatus,
  InterventionType,
  StudentRecord,
} from '../types/index.ts';
import { InterventionStatusText } from './RiskBadge.tsx';

interface InterventionsViewProps {
  students: StudentRecord[];
  interventions: InterventionRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSelectStudent: (studentId: string) => void;
}

const TYPES: InterventionType[] = [
  'Academic Counselling',
  'Remedial Classes',
  'Attendance Recovery Plan',
  'Behavioral Mentoring',
  'Parent-Teacher Meeting',
  'Peer Study Group',
];

const STATUSES: InterventionStatus[] = ['Planned', 'In Progress', 'Completed', 'Escalated'];

export function InterventionsView({
  students,
  interventions,
  loading,
  onRefresh,
  onSelectStudent,
}: InterventionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [studentId, setStudentId] = useState<string>(students[0]?.studentId ?? '');
  const [interventionType, setInterventionType] = useState<InterventionType>('Academic Counselling');
  const [status, setStatus] = useState<InterventionStatus>('Planned');
  const [assignedTo, setAssignedTo] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredInterventions = useMemo(() => {
    if (statusFilter === 'All') return interventions;
    return interventions.filter((iv) => iv.status === statusFilter);
  }, [interventions, statusFilter]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const targetStudentId = studentId || students[0]?.studentId;
    if (!targetStudentId) return;
    setSubmitting(true);
    setError(null);
    try {
      await createIntervention({
        studentId: targetStudentId,
        interventionType,
        status,
        assignedTo: assignedTo.trim() || undefined,
        description: description.trim(),
      });
      setDescription('');
      setAssignedTo('');
      await onRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create intervention record.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(id: string, nextStatus: InterventionStatus) {
    setError(null);
    try {
      await updateIntervention(id, { status: nextStatus });
      await onRefresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update intervention status.'));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0F2454]">Intervention Management</h1>
        <p className="text-sm text-[#4B638E] mt-0.5">
          Record Academic Counselling, Remedial Classes, and Parent-Teacher Meetings, and track
          follow-up status.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-[#E5ECF8] rounded-2xl p-5 h-fit shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <h2 className="text-base font-bold text-[#0F2454]">Create Support Record</h2>
          <p className="text-xs text-[#64789C] mt-0.5 mb-4">
            Assign a student support plan to a Class Teacher or Subject Teacher
          </p>

          <form onSubmit={handleCreate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">Student</label>
              <select
                value={studentId || students[0]?.studentId || ''}
                onChange={(e) => setStudentId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              >
                {students.map((s) => (
                  <option key={s._id} value={s.studentId}>
                    {s.studentId} — {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">
                Intervention Type
              </label>
              <select
                value={interventionType}
                onChange={(e) => setInterventionType(e.target.value as InterventionType)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#35507D] mb-1">
                  Initial Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InterventionStatus)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#35507D] mb-1">
                  Assigned To
                </label>
                <input
                  type="text"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="Class Teacher"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">
                Intervention Description
              </label>
              <textarea
                required
                minLength={5}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline Remedial Classes schedule, Unit Test preparation targets, or Parent-Teacher Meeting notes..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || students.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl cursor-pointer transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Logging Intervention...' : 'Log Intervention Record'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 bg-white border border-[#E5ECF8] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="px-5 py-4 border-b border-[#EEF3FB] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0F2454]">Historical Interventions</h2>
              <p className="text-xs text-[#64789C] mt-0.5">
                Track progress across all student support records
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EFF4FC] border border-[#E2EAF8] rounded-xl overflow-x-auto">
              {['All', ...STATUSES].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-white text-[#1D6FF2] shadow-xs font-semibold'
                      : 'text-[#4B638E] hover:text-[#0F2454]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-[#EFF4FC] rounded animate-pulse" />
              ))}
            </div>
          ) : filteredInterventions.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64789C]">
              No intervention records match the selected status filter.
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF3FB]">
              {filteredInterventions.map((iv) => (
                <li key={iv._id} className="p-5 hover:bg-[#F7FAFF] space-y-2.5 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectStudent(iv.studentId)}
                        className="text-sm font-bold text-[#0F2454] hover:text-[#1D6FF2] hover:underline cursor-pointer"
                      >
                        {iv.studentName}
                      </button>
                      <span className="text-xs font-mono-tabular text-[#64789C] ml-2">
                        {iv.studentId} · {iv.interventionType} · Assigned: {iv.assignedTo}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <InterventionStatusText status={iv.status} />
                      <select
                        aria-label={`Change status for ${iv.studentName}`}
                        value={iv.status}
                        onChange={(e) =>
                          handleStatusUpdate(iv._id, e.target.value as InterventionStatus)
                        }
                        className="text-xs border border-[#DCE6F7] rounded-lg px-2.5 py-1.5 bg-[#F8FAFF] text-[#0F2454] font-medium focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="text-sm text-[#35507D] leading-relaxed">{iv.description}</p>
                  <p className="text-xs text-[#64789C] font-mono-tabular">
                    Logged {new Date(iv.createdAt).toLocaleString()}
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
