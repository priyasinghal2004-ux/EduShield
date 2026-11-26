import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  HeartHandshake,
  Play,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { extractErrorMessage, runBatchPrediction } from '../lib/api.ts';
import type { InterventionRecord, StudentRecord } from '../types/index.ts';
import { RiskIndicator } from './RiskBadge.tsx';

interface DashboardViewProps {
  userName?: string;
  currentDateLabel?: string;
  students: StudentRecord[];
  interventions: InterventionRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSelectStudent: (studentId: string) => void;
  onNavigate: (tab: 'students' | 'predictions' | 'interventions') => void;
}

const RISK_COLORS = {
  low: '#1D6FF2',
  medium: '#FBBF24',
  high: '#EF4444',
  unassessed: '#94A3B8',
};

function extractClassLabel(
  className: string | undefined | null
): { label: string; sortKey: number } {
  const safeClassName = String(className ?? '').trim();

  if (!safeClassName) {
    return { label: 'Other', sortKey: 999 };
  }

  const match = safeClassName.match(/(?:Class|Std|Grade)?\s*(\d+)/i);

  if (match) {
    const num = Number(match[1]);
    return { label: `Class ${num}`, sortKey: num };
  }

  return { label: safeClassName, sortKey: 999 };
}


function getStudentInitials(name?: string | null): string {
  const safeName = String(name ?? '').trim();
  const parts = safeName.split(/\s+/).filter(Boolean);

  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function DashboardView({
  userName,
  currentDateLabel,
  students,
  interventions,
  loading,
  onRefresh,
  onSelectStudent,
  onNavigate,
}: DashboardViewProps) {
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  const dateText = useMemo(
    () =>
      currentDateLabel ||
      new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    [currentDateLabel]
  );

  const firstName = useMemo(() => {
    const clean = (userName || '').trim();
    if (!clean) return 'Administrator';
    return clean.split(/\s+/)[0];
  }, [userName]);

  const metrics = useMemo(() => {
    const total = students.length;
    const low = students.filter((s) => s.currentRiskLevel === 'Low Risk').length;
    const medium = students.filter((s) => s.currentRiskLevel === 'Medium Risk').length;
    const high = students.filter((s) => s.currentRiskLevel === 'High Risk').length;
    const unassessed = students.filter((s) => s.currentRiskLevel === 'Unassessed').length;
    const assessed = total - unassessed;

    const avgAttendance =
      total > 0
        ? students.reduce(
          (sum, s) => sum + (Number.isFinite(Number(s.attendanceRate))
            ? Number(s.attendanceRate)
            : 0),
          0
        ) / total
        : 0;
    const lowAttendanceCount = students.filter((s) => s.attendanceRate < 75).length;

    const needingSupport = high + medium;
    const activeInterventions = interventions.filter((i) => i.status !== 'Completed').length;

    const highPct = total > 0 ? Math.round((high / total) * 100) : 0;
    const mediumPct = total > 0 ? Math.round((medium / total) * 100) : 0;
    const lowPct = total > 0 ? Math.round((low / total) * 100) : 0;
    const attendanceDeltaFromNorm = avgAttendance - 75;

    return {
      total,
      low,
      medium,
      high,
      unassessed,
      assessed,
      avgAttendance,
      lowAttendanceCount,
      needingSupport,
      activeInterventions,
      highPct,
      mediumPct,
      lowPct,
      attendanceDeltaFromNorm,
    };
  }, [students, interventions]);

  const donutData = useMemo(() => {
    const base = [
      { name: 'Low Risk', value: metrics.low, pct: metrics.lowPct, color: RISK_COLORS.low },
      { name: 'Medium Risk', value: metrics.medium, pct: metrics.mediumPct, color: RISK_COLORS.medium },
      { name: 'High Risk', value: metrics.high, pct: metrics.highPct, color: RISK_COLORS.high },
    ];
    if (metrics.unassessed > 0 && metrics.assessed === 0) {
      base.push({
        name: 'Unassessed',
        value: metrics.unassessed,
        pct: 100,
        color: RISK_COLORS.unassessed,
      });
    }
    return base;
  }, [metrics]);

  const classAnalytics = useMemo(() => {
    const map = new Map<
      string,
      {
        classLabel: string;
        sortKey: number;
        low: number;
        medium: number;
        high: number;
        attendanceSum: number;
        count: number;
      }
    >();

    for (const student of students) {
      const { label, sortKey } = extractClassLabel(student.className);
      const existing = map.get(label) ?? {
        classLabel: label,
        sortKey,
        low: 0,
        medium: 0,
        high: 0,
        attendanceSum: 0,
        count: 0,
      };

      if (student.currentRiskLevel === 'Low Risk') existing.low += 1;
      else if (student.currentRiskLevel === 'Medium Risk') existing.medium += 1;
      else if (student.currentRiskLevel === 'High Risk') existing.high += 1;

     const attendance = Number(student.attendanceRate);
existing.attendanceSum += Number.isFinite(attendance) ? attendance : 0;
      existing.count += 1;
      map.set(label, existing);
    }

    return Array.from(map.values())
      .sort((a, b) => a.sortKey - b.sortKey || a.classLabel.localeCompare(b.classLabel))
      .map((item) => ({
        classLabel: item.classLabel,
        'Low Risk': item.low,
        'Medium Risk': item.medium,
        'High Risk': item.high,
        avgAttendance: item.count > 0 ? Math.round(item.attendanceSum / item.count) : 0,
      }));
  }, [students]);

  const attentionStudents = useMemo(() => {
    const rank: Record<string, number> = {
      'High Risk': 0,
      'Medium Risk': 1,
      Unassessed: 2,
      'Low Risk': 3,
    };
    return [...students]
      .sort((a, b) => {
        const diff = (rank[a.currentRiskLevel] ?? 4) - (rank[b.currentRiskLevel] ?? 4);
        if (diff !== 0) return diff;
        return (
  (Number(a.attendanceRate) || 0) -
  (Number(b.attendanceRate) || 0)
);
      })
      .slice(0, 6);
  }, [students]);

  async function handleRunBatch() {
    setBatchRunning(true);
    setBatchError(null);
    setBatchNotice(null);
    try {
      const res = await runBatchPrediction();
      setBatchNotice(
        `Assessed ${res.totalProcessed} students: ${res.distribution['High Risk']} High Risk, ${res.distribution['Medium Risk']} Medium Risk, ${res.distribution['Low Risk']} Low Risk.`
      );
      if (res.failedCount > 0) {
        setBatchError(
          `${res.failedCount} student assessment${res.failedCount === 1 ? '' : 's'} failed: ${res.failures
            .slice(0, 3)
            .map((f) => `${f.studentId} (${f.error})`)
            .join('; ')}`
        );
      }
      await onRefresh();
    } catch (err) {
      setBatchError(extractErrorMessage(err, 'Failed to run batch student assessment.'));
    } finally {
      setBatchRunning(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Greeting Banner + AY Pill + Action Buttons */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-4">
        <div className="relative flex-1 overflow-hidden rounded-2xl border border-[#CFE2FB] bg-gradient-to-r from-[#EAF2FF] via-[#DCEAFE] to-[#BDD8FC] px-6 py-4 flex items-center justify-between gap-4 shadow-[0_2px_10px_rgba(29,111,242,0.06)] min-h-[88px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 380 120"
            className="pointer-events-none absolute right-0 top-0 h-full w-80 opacity-50"
            preserveAspectRatio="none"
          >
            <path
              d="M40,120 C120,45 210,105 380,15 L380,120 Z"
              fill="#93C5FD"
              fillOpacity="0.4"
            />
            <path
              d="M120,120 C190,65 265,112 380,48 L380,120 Z"
              fill="#60A5FA"
              fillOpacity="0.3"
            />
          </svg>

          <div className="relative z-10 min-w-0">
            <h1 className="text-lg sm:text-[22px] font-bold text-[#0F2454] leading-snug truncate">
              {getTimeGreeting()}, {firstName}!
            </h1>
            <p className="text-xs sm:text-sm text-[#35507D] mt-0.5 truncate">
              Here&apos;s the student retention overview for AY 2026–27.
            </p>
          </div>

          {/* Illustrated Schoolhouse Graphic on Banner Right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 180 86"
            className="relative z-10 hidden sm:block w-40 h-20 -my-4 shrink-0"
          >
            {/* Soft rolling hills */}
            <path d="M0,86 Q45,62 90,78 T180,74 L180,86 Z" fill="#93C5FD" fillOpacity="0.45" />
            {/* Left & Right Trees */}
            <rect x="23" y="64" width="3" height="14" rx="1.5" fill="#64789C" />
            <circle cx="24.5" cy="59" r="9" fill="#60A5FA" fillOpacity="0.8" />
            <rect x="40" y="68" width="2.5" height="11" rx="1.2" fill="#64789C" />
            <circle cx="41.2" cy="64" r="6.5" fill="#93C5FD" />
            <rect x="148" y="64" width="3" height="14" rx="1.5" fill="#64789C" />
            <circle cx="149.5" cy="59" r="8.5" fill="#60A5FA" fillOpacity="0.8" />
            <rect x="163" y="68" width="2.5" height="11" rx="1.2" fill="#64789C" />
            <circle cx="164.2" cy="64" r="6" fill="#93C5FD" />
            {/* Side Wings */}
            <rect x="52" y="47" width="25" height="31" rx="2" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />
            <rect x="115" y="47" width="25" height="31" rx="2" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />
            <path d="M50,47 L64.5,38 L77,47 Z" fill="#3B82F6" />
            <path d="M115,47 L127.5,38 L142,47 Z" fill="#3B82F6" />
            <rect x="58" y="54" width="5" height="7" rx="1" fill="#60A5FA" />
            <rect x="66" y="54" width="5" height="7" rx="1" fill="#60A5FA" />
            <rect x="121" y="54" width="5" height="7" rx="1" fill="#60A5FA" />
            <rect x="129" y="54" width="5" height="7" rx="1" fill="#60A5FA" />
            {/* Center Building */}
            <rect x="75" y="34" width="42" height="44" rx="2" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
            <path d="M72,34 L96,17 L120,34 Z" fill="#1D6FF2" />
            {/* Flag */}
            <line x1="96" y1="17" x2="96" y2="5" stroke="#1D4ED8" strokeWidth="1.5" />
            <path d="M96,5 L108,8.5 L96,12 Z" fill="#1D6FF2" />
            {/* Clock & Entrance */}
            <circle cx="96" cy="30" r="4.5" fill="#EFF6FF" stroke="#1D6FF2" strokeWidth="1.2" />
            <path d="M89,78 L89,61 A7,7 0 0 1 103,61 L103,78 Z" fill="#2563EB" />
            <rect x="81" y="43" width="6" height="8" rx="1" fill="#3B82F6" />
            <rect x="93" y="43" width="6" height="8" rx="1" fill="#3B82F6" />
            <rect x="105" y="43" width="6" height="8" rx="1" fill="#3B82F6" />
          </svg>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE6F7] bg-white px-3.5 py-2.5 text-xs text-[#4B638E] shadow-[0_2px_8px_rgba(15,36,84,0.04)] whitespace-nowrap">
            <Calendar className="w-4 h-4 text-[#1D6FF2] shrink-0" aria-hidden="true" />
            <span className="font-semibold text-[#0F2454]">AY 2026–27</span>
            <span className="text-[#CBD5E1]" aria-hidden="true">
              |
            </span>
            <span className="font-mono-tabular text-[#4B638E]">{dateText}</span>
          </div>

          <button
            type="button"
            onClick={() => onRefresh()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0F2454] bg-white border border-[#DCE6F7] rounded-xl hover:bg-[#F8FAFF] transition-colors whitespace-nowrap cursor-pointer shadow-[0_2px_8px_rgba(15,36,84,0.04)]"
          >
            <RefreshCw
              className={`w-4 h-4 text-[#1D6FF2] ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleRunBatch}
            disabled={batchRunning || students.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-50 rounded-xl transition-all whitespace-nowrap cursor-pointer shadow-[0_4px_14px_rgba(20,90,232,0.28)]"
          >
            <Play className="w-4 h-4 fill-white/20" aria-hidden="true" />
            <span>{batchRunning ? 'Assessing...' : 'Run Batch Assessment'}</span>
          </button>
        </div>
      </div>

      {batchNotice && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1D4ED8]">
          {batchNotice}
        </div>
      )}
      {batchError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#DC2626]"
        >
          {batchError}
        </div>
      )}

      {/* 4 KPI Cards */}
      <section aria-label="Key school metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex items-center gap-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="w-12 h-12 rounded-xl bg-[#EEF4FF] text-[#1D6FF2] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#4B638E]">Total Students</p>
            <p className="text-2xl sm:text-[28px] font-bold text-[#0F2454] mt-0.5 leading-tight font-mono-tabular">
              {metrics.total}
            </p>
            <p className="text-xs text-[#64789C] mt-1 font-mono-tabular">
              {metrics.assessed} assessed
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex items-center gap-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#EF4444] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#4B638E]">High-Risk Students</p>
            <p className="text-2xl sm:text-[28px] font-bold text-[#0F2454] mt-0.5 leading-tight font-mono-tabular">
              {metrics.high}
            </p>
            <p className="text-xs text-[#64789C] mt-1 font-mono-tabular">
              {metrics.highPct}% of school cohort
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex items-center gap-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center shrink-0">
            <CalendarCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#4B638E]">Average Attendance</p>
            <p className="text-2xl sm:text-[28px] font-bold text-[#0F2454] mt-0.5 leading-tight font-mono-tabular">
              {metrics.avgAttendance.toFixed(1)}%
            </p>
            <p
              className={`text-xs font-medium mt-1 font-mono-tabular ${metrics.attendanceDeltaFromNorm >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                }`}
            >
              {metrics.attendanceDeltaFromNorm >= 0
                ? `↑ +${metrics.attendanceDeltaFromNorm.toFixed(1)}% vs. 75% norm`
                : `${metrics.lowAttendanceCount} below 75% norm`}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex items-center gap-4 shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="w-12 h-12 rounded-xl bg-[#FFF7ED] text-[#F59E0B] flex items-center justify-center shrink-0">
            <HeartHandshake className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#4B638E]">Students Requiring Support</p>
            <p className="text-2xl sm:text-[28px] font-bold text-[#0F2454] mt-0.5 leading-tight font-mono-tabular">
              {metrics.needingSupport}
            </p>
            <p className="text-xs text-[#64789C] mt-1 font-mono-tabular">
              {metrics.activeInterventions} active plans
            </p>
          </div>
        </div>
      </section>

      {/* 3 Visual Analytics Charts */}
      <section aria-label="Visual analytics" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Risk Distribution Donut */}
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex flex-col shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#0F2454]">Risk Distribution</h2>
            <button
              type="button"
              onClick={() => onNavigate('predictions')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D6FF2] hover:text-[#0B46C8] cursor-pointer"
            >
              <span>Details</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-44 h-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={3}
                    cornerRadius={4}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${value} students`, 'Count']}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#E2EAF8',
                      color: '#0F2454',
                      borderRadius: '10px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15, 36, 84, 0.12)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-[#0F2454] font-mono-tabular leading-none">
                  {metrics.total}
                </span>
                <span className="text-xs font-medium text-[#64789C] mt-1">Students</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3.5 sm:pl-2">
              {donutData.map((item) => (
                <div key={item.name}>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#35507D]">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                  </div>
                  <p className="text-sm font-bold text-[#0F2454] font-mono-tabular pl-4.5 mt-0.5">
                    {item.value}{' '}
                    <span className="font-medium text-[#64789C]">({item.pct}%)</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Class-Wise Risk */}
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex flex-col shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-[#0F2454]">Class-Wise Risk</h2>
            <span className="text-xs font-medium text-[#64789C]">Students by class</span>
          </div>

          {classAnalytics.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#64789C] h-52">
              No class data available
            </div>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classAnalytics} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF3FB" vertical={false} />
                    <XAxis
                      dataKey="classLabel"
                      tick={{ fontSize: 11, fill: '#4B638E' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64789C' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#E2EAF8',
                        color: '#0F2454',
                        borderRadius: '10px',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15, 36, 84, 0.12)',
                      }}
                    />
                    <Bar dataKey="Low Risk" stackId="risk" fill={RISK_COLORS.low} barSize={24} isAnimationActive={false} />
                    <Bar dataKey="Medium Risk" stackId="risk" fill={RISK_COLORS.medium} barSize={24} isAnimationActive={false} />
                    <Bar
                      dataKey="High Risk"
                      stackId="risk"
                      fill={RISK_COLORS.high}
                      radius={[4, 4, 0, 0]}
                      barSize={24}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-center gap-4 pt-3 mt-auto text-xs text-[#4B638E]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1D6FF2]" aria-hidden="true" />
                  <span>Low Risk</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24]" aria-hidden="true" />
                  <span>Medium Risk</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
                  <span>High Risk</span>
                </span>
              </div>
            </>
          )}
        </div>

        {/* 3. Attendance Overview */}
        <div className="bg-white border border-[#E5ECF8] rounded-2xl p-5 flex flex-col shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-[#0F2454]">Attendance Overview</h2>
            <span className="text-xs font-medium text-[#64789C]">Class average</span>
          </div>

          {classAnalytics.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#64789C] h-52">
              No attendance data available
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classAnalytics} margin={{ top: 20, right: 6, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="attBlueStrong" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D6FF2" />
                      <stop offset="100%" stopColor="#3B82F6" />
                    </linearGradient>
                    <linearGradient id="attBlueLight" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#60A5FA" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF3FB" vertical={false} />
                  <XAxis
                    dataKey="classLabel"
                    tick={{ fontSize: 11, fill: '#4B638E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tickFormatter={(value) => `${value}%`}
                    tick={{ fontSize: 11, fill: '#64789C' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [`${value}%`, 'Avg Attendance']}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#E2EAF8',
                      color: '#0F2454',
                      borderRadius: '10px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15, 36, 84, 0.12)',
                    }}
                  />
                  <Bar dataKey="avgAttendance" radius={[6, 6, 0, 0]} barSize={28} isAnimationActive={false}>
                    <LabelList
                      dataKey="avgAttendance"
                      position="top"
                      formatter={(val: unknown) => `${val}%`}
                      style={{ fill: '#0F2454', fontSize: '11px', fontWeight: 700 }}
                    />
                    {classAnalytics.map((entry) => (
                      <Cell
                        key={entry.classLabel}
                        fill={entry.avgAttendance < 82 ? 'url(#attBlueLight)' : 'url(#attBlueStrong)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Students Requiring Attention */}
      <section className="bg-white border border-[#E5ECF8] rounded-2xl shadow-[0_2px_10px_rgba(15,36,84,0.03)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EEF3FB] flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-bold text-[#0F2454]">Students Requiring Attention</h2>
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate('interventions')}
              className="text-xs font-semibold text-[#0F2454] hover:text-[#1D6FF2] cursor-pointer whitespace-nowrap"
            >
              Support Plans ({metrics.activeInterventions})
            </button>
            <span className="text-[#CBD5E1] text-xs" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D6FF2] hover:text-[#0B46C8] cursor-pointer whitespace-nowrap"
            >
              <span>View All Students</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {attentionStudents.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64789C]">
            No student records found. Add students in the Students tab to start monitoring.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEF3FB] text-xs font-semibold text-[#64789C]">
                  <th className="py-3 px-6">Student</th>
                  <th className="py-3 px-4 text-center">Attendance</th>
                  <th className="py-3 px-4 text-center">Risk Level</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3FB] text-sm">
                {attentionStudents.map((student) => (
                  <tr key={student._id} className="hover:bg-[#F7FAFF] transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#EAF1FE] text-[#1D6FF2] text-xs font-bold flex items-center justify-center shrink-0">
                          {getStudentInitials(student.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0F2454] truncate">
                            {student.name}
                          </div>
                          <div className="text-xs text-[#64789C] font-mono-tabular mt-0.5">
                            Roll {student.rollNumber} · {student.className}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`py-3.5 px-4 text-center font-mono-tabular font-semibold ${(Number(student.attendanceRate) || 0) < 75
                        ? 'text-[#EF4444]'
                        : (Number(student.attendanceRate) || 0) < 82
                          ? 'text-[#D97706]'
                          : 'text-[#0F2454]'
                        }`}
                    >
                      {(Number.isFinite(Number(student.attendanceRate))
  ? Number(student.attendanceRate)
  : 0).toFixed(1)}%
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <RiskIndicator level={student.currentRiskLevel} />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(student.studentId)}
                        className="inline-flex items-center justify-center rounded-lg border border-[#BFDBFE] bg-white px-4 py-1.5 text-xs font-semibold text-[#1D6FF2] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
