import { useMemo, useState, type FormEvent } from 'react';
import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  createStudent,
  deleteStudent,
  extractErrorMessage,
  updateStudent,
} from '../lib/api.ts';
import type { AuthUser, StudentRecord } from '../types/index.ts';
import { RiskIndicator } from './RiskBadge.tsx';

interface StudentsViewProps {
  students: StudentRecord[];
  currentUser: AuthUser;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSelectStudent: (studentId: string) => void;
}

const EMPTY_FORM = {
  studentId: '',
  rollNumber: '01',
  name: '',
  className: 'Class 10 - Section A',
  academicYear: '2026-27',
  attendanceRate: '85',
  gpa: '3.0',
  failedCourses: '0',
  disciplinaryIncidents: '0',
  consecutiveAbsences: '0',
};

function safeNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function StudentsView({
  students,
  currentUser,
  loading,
  onRefresh,
  onSelectStudent,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<string>('All');
  const [classFilter, setClassFilter] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const classes = useMemo(() => {
    const set = new Set(students.map((s) => s.className).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (riskFilter !== 'All' && s.currentRiskLevel !== riskFilter) return false;
      if (classFilter !== 'All' && s.className !== classFilter) return false;
      if (q) {
        const match =
          String(s.name ?? '').toLowerCase().includes(q) ||
          String(s.studentId ?? '').toLowerCase().includes(q) ||
          String(s.className ?? '').toLowerCase().includes(q) ||
          String(s.rollNumber ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, search, riskFilter, classFilter]);

  function openCreateModal() {
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM,
      studentId: `SCH-2026-${String(students.length + 101)}`,
      rollNumber: String(students.length + 1).padStart(2, '0'),
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(student: StudentRecord) {
    setEditingStudent(student);
    setForm({
      studentId: student.studentId,
      rollNumber: student.rollNumber,
      name: student.name,
      className: student.className,
      academicYear: student.academicYear,
      attendanceRate: String(safeNumber(student.attendanceRate, 85)),
      gpa: String(safeNumber(student.gpa, 3)),
      failedCourses: String(safeNumber(student.failedCourses)),
      disciplinaryIncidents: String(safeNumber(student.disciplinaryIncidents)),
      consecutiveAbsences: String(safeNumber(student.consecutiveAbsences)),
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveStudent(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    const payload = {
      studentId: form.studentId.trim().toUpperCase(),
      rollNumber: form.rollNumber.trim(),
      name: form.name.trim(),
      className: form.className.trim(),
      academicYear: form.academicYear.trim(),
      attendanceRate: Number(form.attendanceRate),
      gpa: Number(form.gpa),
      failedCourses: Number(form.failedCourses),
      disciplinaryIncidents: Number(form.disciplinaryIncidents),
      consecutiveAbsences: Number(form.consecutiveAbsences),
    };

    try {
      if (editingStudent) {
        await updateStudent(editingStudent._id, payload);
      } else {
        await createStudent(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Failed to save student record.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(student: StudentRecord) {
    setActionError(null);
    try {
      await deleteStudent(student._id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to delete student record.'));
    }
  }

  const riskTabs = ['All', 'High Risk', 'Medium Risk', 'Low Risk', 'Unassessed'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2454]">Student Management</h1>
          <p className="text-sm text-[#4B638E] mt-0.5">
            Maintain student Roll Numbers, Class &amp; Section details, attendance, and Unit Test /
            Examination indicators.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Add Student</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
        >
          {actionError}
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white border border-[#E5ECF8] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-[#64789C] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Student ID, Roll No., name, or class..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
            />
          </div>

          <select
            aria-label="Filter by class and section"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2]"
          >
            {classes.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Classes & Sections' : c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF4FC] border border-[#E2EAF8] rounded-xl overflow-x-auto">
          {riskTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRiskFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${riskFilter === tab
                  ? 'bg-white text-[#1D6FF2] font-semibold shadow-xs'
                  : 'text-[#4B638E] hover:text-[#0F2454]'
                }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5ECF8] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 bg-[#EFF4FC] rounded animate-pulse" />
            ))}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#0F2454]">
              No students match your current filter criteria.
            </p>
            <p className="text-xs text-[#64789C]">
              Adjust your search terms or add a new student record.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFF] border-b border-[#EEF3FB] text-[#64789C]">
                  <th className="py-3 px-4 font-semibold">Student ID</th>
                  <th className="py-3 px-3 font-semibold">Name &amp; Class</th>
                  <th className="py-3 px-3 font-semibold text-right">Attendance</th>
                  <th className="py-3 px-3 font-semibold text-right">Perf. Index</th>
                  <th className="py-3 px-3 font-semibold text-right">Failed Subj.</th>
                  <th className="py-3 px-3 font-semibold text-right">Disciplinary</th>
                  <th className="py-3 px-3 font-semibold text-right">Consec. Abs.</th>
                  <th className="py-3 px-3 font-semibold">Risk Level</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3FB]">
                {filteredStudents.map((s) => (
                  <tr key={s._id} className="hover:bg-[#F7FAFF] transition-colors">
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-[#1D6FF2] whitespace-nowrap">
                      {s.studentId}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#0F2454]">{s.name}</div>
                      <div className="text-[#64789C]">
                        Roll {s.rollNumber} · {s.className} · AY {s.academicYear}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-medium text-[#0F2454]">
                      {safeNumber(s.attendanceRate).toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#35507D]">
                      {safeNumber(s.gpa).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#35507D]">
                      {s.failedCourses}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#35507D]">
                      {s.disciplinaryIncidents}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#35507D]">
                      {s.consecutiveAbsences}
                    </td>
                    <td className="py-3 px-3">
                      <RiskIndicator level={s.currentRiskLevel} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(s.studentId)}
                          title="View Student Profile"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#1D6FF2] border border-[#BFDBFE] bg-white hover:bg-[#EFF6FF] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          title="Edit Student"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#35507D] border border-[#DCE6F7] bg-[#F8FAFF] hover:bg-[#EFF4FC] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {currentUser.role === 'Admin' &&
                          (confirmDeleteId === s._id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                className="px-2 py-1 rounded-md bg-[#DC2626] text-white text-xs font-semibold hover:bg-[#B91C1C] cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-md border border-[#DCE6F7] text-[#35507D] text-xs hover:bg-[#F8FAFF] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(s._id)}
                              title="Delete Student (School Administrator only)"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#64789C] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#082468]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E2EAF8] rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto text-[#0F2454] shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#EEF3FB]">
              <h2 className="text-lg font-bold text-[#0F2454]">
                {editingStudent ? `Edit Student · ${editingStudent.studentId}` : 'Add New Student'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64789C] hover:bg-[#F4F7FE] hover:text-[#0F2454] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveStudent} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#35507D] mb-1">
                    Admission / Student ID
                  </label>
                  <input
                    type="text"
                    required
                    value={form.studentId}
                    onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#35507D] mb-1">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    required
                    value={form.rollNumber}
                    onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#35507D] mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#35507D] mb-1">
                    Class &amp; Section
                  </label>
                  <input
                    type="text"
                    required
                    value={form.className}
                    onChange={(e) => setForm({ ...form, className: e.target.value })}
                    placeholder="Class 10 - Section A"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#35507D] mb-1">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    required
                    value={form.academicYear}
                    onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                    placeholder="2026-27"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#EEF3FB]">
                <p className="text-xs font-semibold text-[#0F2454] mb-3">
                  Attendance, Periodic Assessment &amp; Conduct Indicators
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#35507D] mb-1">
                      Attendance (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      required
                      value={form.attendanceRate}
                      onChange={(e) => setForm({ ...form, attendanceRate: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#35507D] mb-1">
                      Performance Index (0.0 – 4.0)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={4}
                      required
                      value={form.gpa}
                      onChange={(e) => setForm({ ...form, gpa: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#35507D] mb-1">
                      Failed Subjects
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      required
                      value={form.failedCourses}
                      onChange={(e) => setForm({ ...form, failedCourses: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#35507D] mb-1">
                      Disciplinary Incidents
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={form.disciplinaryIncidents}
                      onChange={(e) => setForm({ ...form, disciplinaryIncidents: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#35507D] mb-1">
                      Consecutive Absences
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      required
                      value={form.consecutiveAbsences}
                      onChange={(e) => setForm({ ...form, consecutiveAbsences: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EEF3FB] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#35507D] border border-[#DCE6F7] bg-white rounded-xl hover:bg-[#F8FAFF] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
