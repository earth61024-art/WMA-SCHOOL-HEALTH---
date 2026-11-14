import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Activity, 
  Calendar, 
  TrendingUp, 
  AlertCircle, 
  Clock, 
  ChevronRight, 
  ChevronLeft,
  ArrowUpRight, 
  CheckCircle2,
  Filter, 
  PlusCircle, 
  FileText,
  CalendarDays,
  CalendarRange,
  BarChart3,
  Award,
  Sparkles
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';
import { NurseVisit, Student, UserProfile } from '../../types';
import { dataService } from '../../services/dataService';

interface DashboardViewProps {
  currentUser: UserProfile;
  onNavigate: (view: string) => void;
  onSelectStudentHistory?: (studentId: string) => void;
}

type DashboardMode = 'monthly' | 'yearly' | 'overview';
type QuickFilterType = 'today' | '7days' | 'month' | 'semester' | 'year' | 'custom';

const COLORS = ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b'];

const THAI_MONTHS = [
  { value: '01', label: 'มกราคม', short: 'ม.ค.' },
  { value: '02', label: 'กุมภาพันธ์', short: 'ก.พ.' },
  { value: '03', label: 'มีนาคม', short: 'มี.ค.' },
  { value: '04', label: 'เมษายน', short: 'เม.ย.' },
  { value: '05', label: 'พฤษภาคม', short: 'พ.ค.' },
  { value: '06', label: 'มิถุนายน', short: 'มิ.ย.' },
  { value: '07', label: 'กรกฎาคม', short: 'ก.ค.' },
  { value: '08', label: 'สิงหาคม', short: 'ส.ค.' },
  { value: '09', label: 'กันยายน', short: 'ก.ย.' },
  { value: '10', label: 'ตุลาคม', short: 'ต.ค.' },
  { value: '11', label: 'พฤศจิกายน', short: 'พ.ย.' },
  { value: '12', label: 'ธันวาคม', short: 'ธ.ค.' },
];

const AVAILABLE_YEARS = [
  { christian: '2026', thai: '2569' },
  { christian: '2025', thai: '2568' },
  { christian: '2027', thai: '2570' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser,
  onNavigate,
  onSelectStudentHistory,
}) => {
  const [visits, setVisits] = useState<NurseVisit[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Main Dashboard Mode: Monthly vs Yearly vs Overview
  const [dashboardMode, setDashboardMode] = useState<DashboardMode>('monthly');

  // Monthly state: Default to current year & month (e.g. 2026-11)
  const now = new Date();
  const currentYearStr = String(now.getFullYear());
  const currentMonthStr = String(now.getMonth() + 1).padStart(2, '0');
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);

  // Yearly state: Cycle mode (calendar: Jan-Dec vs academic: May-Apr)
  const [yearCycle, setYearCycle] = useState<'academic' | 'calendar'>('academic');

  // Quick filter state for overview mode
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>('month');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [vList, sList] = await Promise.all([
        dataService.getVisits(),
        dataService.getStudents(),
      ]);
      setVisits(vList);
      setStudents(sList);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // ----------------------------------------------------------------------
  // 1. MONTHLY CALCULATIONS (รายเดือน)
  // ----------------------------------------------------------------------
  const monthlyKey = `${selectedYear}-${selectedMonth}`;
  const thaiMonthObj = THAI_MONTHS.find((m) => m.value === selectedMonth) || THAI_MONTHS[10];
  const thaiYearNumber = parseInt(selectedYear) + 543;

  const monthlyVisits = useMemo(() => {
    return visits.filter((v) => v.visit_date.startsWith(monthlyKey));
  }, [visits, monthlyKey]);

  // Days in selected month (e.g., 30 for Nov, 31 for Dec, 28/29 for Feb)
  const daysInMonth = useMemo(() => {
    const y = parseInt(selectedYear);
    const m = parseInt(selectedMonth);
    return new Date(y, m, 0).getDate();
  }, [selectedYear, selectedMonth]);

  // Monthly daily trajectory (days 1 to daysInMonth)
  const monthlyDailyTrend = useMemo(() => {
    const dayMap: Record<number, number> = {};
    for (let i = 1; i <= daysInMonth; i++) {
      dayMap[i] = 0;
    }
    monthlyVisits.forEach((v) => {
      const dayNum = parseInt(v.visit_date.split('-')[2]);
      if (dayMap[dayNum] !== undefined) {
        dayMap[dayNum]++;
      }
    });

    return Object.entries(dayMap).map(([day, count]) => ({
      day: `${day}`,
      dayFull: `วันที่ ${day} ${thaiMonthObj.short}`,
      visits: count,
    }));
  }, [monthlyVisits, daysInMonth, thaiMonthObj]);

  const uniqueStudentsMonthly = useMemo(() => {
    return new Set(monthlyVisits.map((v) => v.student_id)).size;
  }, [monthlyVisits]);

  const returnedToClassMonthly = useMemo(() => {
    return monthlyVisits.filter((v) => v.treatment_result === 'return_to_class').length;
  }, [monthlyVisits]);

  const returnRateMonthly = monthlyVisits.length > 0
    ? Math.round((returnedToClassMonthly / monthlyVisits.length) * 100)
    : 100;

  // Monthly breakdown by Grade Level
  const monthlyGradeData = useMemo(() => {
    const grades: Record<string, number> = {
      'ป.1': 0, 'ป.2': 0, 'ป.3': 0, 'ป.4': 0, 'ป.5': 0, 'ป.6': 0
    };
    monthlyVisits.forEach((v) => {
      if (grades[v.grade_level] !== undefined) {
        grades[v.grade_level]++;
      }
    });
    return Object.entries(grades).map(([name, count]) => ({ name, count }));
  }, [monthlyVisits]);

  // Monthly Top Symptoms
  const monthlySymptomData = useMemo(() => {
    const counts: Record<string, number> = {};
    monthlyVisits.forEach((v) => {
      const sym = v.symptom_category_name || 'ไม่ระบุ';
      counts[sym] = (counts[sym] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [monthlyVisits]);

  // Monthly Weekly Breakdown
  const monthlyWeeklyData = useMemo(() => {
    const weeks = [
      { name: 'สัปดาห์ที่ 1 (วันที่ 1 - 7)', start: 1, end: 7, count: 0, studentIds: new Set<string>(), topSymptom: '-' },
      { name: 'สัปดาห์ที่ 2 (วันที่ 8 - 14)', start: 8, end: 14, count: 0, studentIds: new Set<string>(), topSymptom: '-' },
      { name: 'สัปดาห์ที่ 3 (วันที่ 15 - 21)', start: 15, end: 21, count: 0, studentIds: new Set<string>(), topSymptom: '-' },
      { name: 'สัปดาห์ที่ 4 (วันที่ 22 - 28)', start: 22, end: 28, count: 0, studentIds: new Set<string>(), topSymptom: '-' },
      { name: `สัปดาห์ที่ 5 (วันที่ 29 - ${daysInMonth})`, start: 29, end: daysInMonth, count: 0, studentIds: new Set<string>(), topSymptom: '-' },
    ];

    const weekSymptoms: Record<number, Record<string, number>> = { 0: {}, 1: {}, 2: {}, 3: {}, 4: {} };

    monthlyVisits.forEach((v) => {
      const day = parseInt(v.visit_date.split('-')[2]);
      let wIdx = 0;
      if (day <= 7) wIdx = 0;
      else if (day <= 14) wIdx = 1;
      else if (day <= 21) wIdx = 2;
      else if (day <= 28) wIdx = 3;
      else wIdx = 4;

      weeks[wIdx].count++;
      weeks[wIdx].studentIds.add(v.student_id);

      const sym = v.symptom_category_name || 'ทั่วไป';
      weekSymptoms[wIdx][sym] = (weekSymptoms[wIdx][sym] || 0) + 1;
    });

    return weeks.map((w, idx) => {
      const symEntries = Object.entries(weekSymptoms[idx]).sort((a, b) => b[1] - a[1]);
      const topSym = symEntries.length > 0 ? `${symEntries[0][0]} (${symEntries[0][1]})` : '-';
      return {
        name: w.name,
        count: w.count,
        uniqueStudents: w.studentIds.size,
        topSymptom: topSym,
      };
    });
  }, [monthlyVisits, daysInMonth]);

  // Month navigation helpers
  const handlePrevMonth = () => {
    let m = parseInt(selectedMonth) - 1;
    let y = parseInt(selectedYear);
    if (m < 1) {
      m = 12;
      y -= 1;
    }
    setSelectedMonth(String(m).padStart(2, '0'));
    setSelectedYear(String(y));
  };

  const handleNextMonth = () => {
    let m = parseInt(selectedMonth) + 1;
    let y = parseInt(selectedYear);
    if (m > 12) {
      m = 1;
      y += 1;
    }
    setSelectedMonth(String(m).padStart(2, '0'));
    setSelectedYear(String(y));
  };

  // ----------------------------------------------------------------------
  // 2. YEARLY CALCULATIONS (รายปี)
  // ----------------------------------------------------------------------
  // 12 months sequence based on cycle
  const yearlyMonthsList = useMemo(() => {
    if (yearCycle === 'academic') {
      // Academic Year: May of selectedYear to April of (selectedYear + 1)
      const nextY = parseInt(selectedYear) + 1;
      return [
        { month: '05', year: selectedYear, label: 'พ.ค.', full: `พฤษภาคม ${parseInt(selectedYear) + 543}` },
        { month: '06', year: selectedYear, label: 'มิ.ย.', full: `มิถุนายน ${parseInt(selectedYear) + 543}` },
        { month: '07', year: selectedYear, label: 'ก.ค.', full: `กรกฎาคม ${parseInt(selectedYear) + 543}` },
        { month: '08', year: selectedYear, label: 'ส.ค.', full: `สิงหาคม ${parseInt(selectedYear) + 543}` },
        { month: '09', year: selectedYear, label: 'ก.ย.', full: `กันยายน ${parseInt(selectedYear) + 543}` },
        { month: '10', year: selectedYear, label: 'ต.ค.', full: `ตุลาคม ${parseInt(selectedYear) + 543}` },
        { month: '11', year: selectedYear, label: 'พ.ย.', full: `พฤศจิกายน ${parseInt(selectedYear) + 543}` },
        { month: '12', year: selectedYear, label: 'ธ.ค.', full: `ธันวาคม ${parseInt(selectedYear) + 543}` },
        { month: '01', year: String(nextY), label: 'ม.ค.', full: `มกราคม ${nextY + 543}` },
        { month: '02', year: String(nextY), label: 'ก.พ.', full: `กุมภาพันธ์ ${nextY + 543}` },
        { month: '03', year: String(nextY), label: 'มี.ค.', full: `มีนาคม ${nextY + 543}` },
        { month: '04', year: String(nextY), label: 'เม.ย.', full: `เมษายน ${nextY + 543}` },
      ];
    } else {
      // Calendar Year: Jan - Dec of selectedYear
      return THAI_MONTHS.map((m) => ({
        month: m.value,
        year: selectedYear,
        label: m.short,
        full: `${m.label} ${parseInt(selectedYear) + 543}`,
      }));
    }
  }, [yearCycle, selectedYear]);

  // Aggregate yearly visits
  const yearlyVisits = useMemo(() => {
    return visits.filter((v) => {
      return yearlyMonthsList.some((item) => v.visit_date.startsWith(`${item.year}-${item.month}`));
    });
  }, [visits, yearlyMonthsList]);

  // 12-Month Table & Chart Data
  const yearlyMonthlyData = useMemo(() => {
    return yearlyMonthsList.map((item) => {
      const prefix = `${item.year}-${item.month}`;
      const monthMatches = visits.filter((v) => v.visit_date.startsWith(prefix));
      const uStudents = new Set(monthMatches.map((v) => v.student_id)).size;
      const returned = monthMatches.filter((v) => v.treatment_result === 'return_to_class').length;
      const rate = monthMatches.length > 0 ? Math.round((returned / monthMatches.length) * 100) : 100;

      // Symptom map
      const symMap: Record<string, number> = {};
      monthMatches.forEach((v) => {
        const s = v.symptom_category_name || 'ทั่วไป';
        symMap[s] = (symMap[s] || 0) + 1;
      });
      const symEntries = Object.entries(symMap).sort((a, b) => b[1] - a[1]);
      const topSym = symEntries.length > 0 ? `${symEntries[0][0]} (${symEntries[0][1]})` : '-';

      return {
        monthKey: prefix,
        label: item.label,
        fullLabel: item.full,
        count: monthMatches.length,
        uniqueStudents: uStudents,
        returnRate: rate,
        topSymptom: topSym,
      };
    });
  }, [visits, yearlyMonthsList]);

  // Peak month in yearly view
  const peakMonth = useMemo(() => {
    if (yearlyMonthlyData.length === 0) return null;
    const sorted = [...yearlyMonthlyData].sort((a, b) => b.count - a.count);
    return sorted[0].count > 0 ? sorted[0] : null;
  }, [yearlyMonthlyData]);

  const uniqueStudentsYearly = useMemo(() => {
    return new Set(yearlyVisits.map((v) => v.student_id)).size;
  }, [yearlyVisits]);

  const averageVisitsPerMonth = useMemo(() => {
    if (yearlyVisits.length === 0) return 0;
    return (yearlyVisits.length / 12).toFixed(1);
  }, [yearlyVisits]);

  // Yearly grade level breakdown
  const yearlyGradeData = useMemo(() => {
    const grades: Record<string, number> = {
      'ป.1': 0, 'ป.2': 0, 'ป.3': 0, 'ป.4': 0, 'ป.5': 0, 'ป.6': 0
    };
    yearlyVisits.forEach((v) => {
      if (grades[v.grade_level] !== undefined) {
        grades[v.grade_level]++;
      }
    });
    return Object.entries(grades).map(([name, count]) => ({ name, count }));
  }, [yearlyVisits]);

  // Yearly Top Symptoms
  const yearlySymptomData = useMemo(() => {
    const counts: Record<string, number> = {};
    yearlyVisits.forEach((v) => {
      const sym = v.symptom_category_name || 'ไม่ระบุ';
      counts[sym] = (counts[sym] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [yearlyVisits]);

  // ----------------------------------------------------------------------
  // 3. QUICK FILTER OVERVIEW CALCULATIONS
  // ----------------------------------------------------------------------
  const quickFilteredVisits = useMemo(() => {
    const todayStr = now.toISOString().split('T')[0];
    return visits.filter((v) => {
      const vDate = v.visit_date;
      if (quickFilter === 'today') return vDate === todayStr;
      if (quickFilter === '7days') {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        return new Date(vDate) >= d;
      }
      if (quickFilter === 'month') {
        const thisM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        return vDate.startsWith(thisM);
      }
      if (quickFilter === 'semester' || quickFilter === 'year') return true;
      if (quickFilter === 'custom') {
        if (customStart && vDate < customStart) return false;
        if (customEnd && vDate > customEnd) return false;
        return true;
      }
      return true;
    });
  }, [visits, quickFilter, customStart, customEnd]);

  // Frequent Visit Alerts
  const frequentVisitors = useMemo(() => {
    const alertSettings = dataService.getAlertSettings();
    const threshold = alertSettings.maxVisitsPerMonth || 5;

    const studentCounts: Record<string, { count: number; student: Student | null; latestDate: string }> = {};
    visits.forEach((v) => {
      if (!studentCounts[v.student_id]) {
        const found = students.find((s) => s.id === v.student_id) || null;
        studentCounts[v.student_id] = { count: 0, student: found, latestDate: v.visit_date };
      }
      studentCounts[v.student_id].count++;
      if (v.visit_date > studentCounts[v.student_id].latestDate) {
        studentCounts[v.student_id].latestDate = v.visit_date;
      }
    });

    return Object.entries(studentCounts)
      .filter(([_, data]) => data.count >= threshold)
      .map(([studentId, data]) => ({
        studentId,
        student: data.student,
        count: data.count,
        latestDate: data.latestDate,
      }));
  }, [visits, students]);

  const recentVisits = visits.slice(0, 5);

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-500 text-sm font-medium">กำลังโหลดข้อมูลห้องพยาบาล...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3.5">
          <img
            src="/logo.png"
            alt="โลโก้ห้องพยาบาล โรงเรียนวัดใหม่อมตรส"
            className="w-14 h-14 rounded-full object-contain bg-white p-0.5 border border-blue-200 shadow-xs shrink-0 hover:scale-105 transition-transform"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
                Dashboard ภาพรวมห้องพยาบาล
              </h1>
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                สังกัดกรุงเทพมหานคร
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
              ห้องพยาบาล โรงเรียนวัดใหม่อมตรส เขตพระนคร กรุงเทพมหานคร
            </p>
          </div>
        </div>

        {/* Action button if role permits */}
        {['admin', 'nurse'].includes(currentUser.role) && (
          <button
            onClick={() => onNavigate('nurse-visit')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ บันทึกเข้าห้องพยาบาล</span>
          </button>
        )}
      </div>

      {/* Main View Mode Switcher: รายเดือน | รายปี | ฟิลเตอร์ด่วน */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-lg text-xs font-semibold">
          <button
            onClick={() => setDashboardMode('monthly')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md transition-all cursor-pointer ${
              dashboardMode === 'monthly'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>สถิติรายเดือน</span>
          </button>

          <button
            onClick={() => setDashboardMode('yearly')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md transition-all cursor-pointer ${
              dashboardMode === 'yearly'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CalendarRange className="w-4 h-4" />
            <span>สถิติรายปี</span>
          </button>

          <button
            onClick={() => setDashboardMode('overview')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md transition-all cursor-pointer ${
              dashboardMode === 'overview'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>ฟิลเตอร์ด่วน</span>
          </button>
        </div>

        {/* Current Context Subtitle Badge */}
        <div className="text-xs text-slate-500 flex items-center gap-2">
          {dashboardMode === 'monthly' && (
            <span className="font-medium text-slate-700 bg-blue-50 text-blue-800 px-2.5 py-1 rounded-md border border-blue-200">
              📅 สถิติประจำเดือน: <strong>{thaiMonthObj.label} พ.ศ. {thaiYearNumber}</strong>
            </span>
          )}
          {dashboardMode === 'yearly' && (
            <span className="font-medium text-slate-700 bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md border border-emerald-200">
              📆 สถิติประจำ: <strong>{yearCycle === 'academic' ? `ปีการศึกษา ${thaiYearNumber}` : `ปีปฏิทิน พ.ศ. ${thaiYearNumber}`}</strong>
            </span>
          )}
          {dashboardMode === 'overview' && (
            <span className="font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
              พบ {quickFilteredVisits.length} รายการ
            </span>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 1. MONTHLY CONTROLS & DASHBOARD (มุมมองรายเดือน)                   */}
      {/* ------------------------------------------------------------------ */}
      {dashboardMode === 'monthly' && (
        <div className="space-y-6">

          {/* Monthly Picker Toolbar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700">เลือกปี พ.ศ.:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 bg-white cursor-pointer"
                >
                  {AVAILABLE_YEARS.map((y) => (
                    <option key={y.christian} value={y.christian}>
                      พ.ศ. {y.thai} ({y.christian})
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
                  <button
                    onClick={handlePrevMonth}
                    title="เดือนก่อนหน้า"
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setSelectedYear(currentYearStr);
                      setSelectedMonth(currentMonthStr);
                    }}
                    className="px-2.5 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded font-medium cursor-pointer"
                  >
                    เดือนปัจจุบัน
                  </button>
                  <button
                    onClick={handleNextMonth}
                    title="เดือนถัดไป"
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-500 font-mono">
                ข้อมูลในเดือนนี้: <strong className="text-blue-600 font-bold">{monthlyVisits.length}</strong> รายการ
              </div>
            </div>

            {/* 12 Months Pill Selectors */}
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 pt-2 border-t border-slate-100">
              {THAI_MONTHS.map((m) => {
                const isSelected = selectedMonth === m.value;
                const countThisMonth = visits.filter((v) => v.visit_date.startsWith(`${selectedYear}-${m.value}`)).length;
                return (
                  <button
                    key={m.value}
                    onClick={() => setSelectedMonth(m.value)}
                    className={`p-2 rounded-lg text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs font-bold'
                        : 'bg-slate-50 hover:bg-blue-50/70 border border-slate-200/80 text-slate-700'
                    }`}
                  >
                    <span className="text-xs">{m.short}</span>
                    <span className={`text-[10px] mt-0.5 tabular-nums ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                      {countThisMonth} ครั้ง
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Monthly KPI 4 Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Monthly Total */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  ยอดเข้าพยาบาลประจำเดือน
                </span>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 tabular-nums">
                  {monthlyVisits.length}
                </span>
                <span className="text-xs text-slate-400">ครั้ง</span>
              </div>
              <p className="text-xs text-slate-500 mt-1 truncate">
                เดือน {thaiMonthObj.label} {thaiYearNumber}
              </p>
            </div>

            {/* Card 2: Average Per Day */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  เฉลี่ยต่อวันทำการ
                </span>
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-indigo-600 tabular-nums">
                  {(monthlyVisits.length / 20).toFixed(1)}
                </span>
                <span className="text-xs text-slate-400">ครั้ง / วัน</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                คำนวณจาก 20 วันทำการต่อเดือน
              </p>
            </div>

            {/* Card 3: Unique Students */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  นักเรียนที่รับบริการ
                </span>
                <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 tabular-nums">
                  {uniqueStudentsMonthly}
                </span>
                <span className="text-xs text-slate-400">คน (จาก {students.length} คน)</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                คิดเป็น {students.length > 0 ? Math.round((uniqueStudentsMonthly / students.length) * 100) : 0}% ของนักเรียนทั้งหมด
              </p>
            </div>

            {/* Card 4: Return Rate */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  กลับเข้าเรียนได้ปกติ
                </span>
                <div className="p-2 rounded-lg bg-teal-50 text-teal-600">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-teal-600 tabular-nums">
                  {returnRateMonthly}%
                </span>
                <span className="text-xs text-slate-400">({returnedToClassMonthly} ครั้ง)</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                อาการทุเลาและกลับเข้าห้องเรียน
              </p>
            </div>
          </div>

          {/* Monthly Daily Trend Chart */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-heading font-semibold text-slate-900">
                  แนวโน้มการเข้าห้องพยาบาลรายวัน (วันที่ 1 ถึง {daysInMonth} {thaiMonthObj.label})
                </h2>
                <p className="text-xs text-slate-500">
                  จำแนกจำนวนการเข้ารับบริการในแต่ละวันตลอดทั้งเดือน {thaiMonthObj.label} พ.ศ. {thaiYearNumber}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">หน่วย: ครั้ง</span>
            </div>

            <div className="h-64 w-full">
              {monthlyVisits.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyDailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="monthGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                      labelStyle={{ color: '#94a3b8', marginBottom: '4px' }}
                      formatter={(val: any) => [`${val} ครั้ง`, 'จำนวนผู้เข้าใช้บริการ']}
                      labelFormatter={(label) => `วันที่ ${label} ${thaiMonthObj.label} ${thaiYearNumber}`}
                    />
                    <Area type="monotone" dataKey="visits" stroke="#2563eb" strokeWidth={2.5} fillOpacity={1} fill="url(#monthGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                  <Calendar className="w-8 h-8 text-slate-300 mb-2" />
                  <span>ไม่มีบันทึกการเข้าห้องพยาบาลในเดือน {thaiMonthObj.label} พ.ศ. {thaiYearNumber}</span>
                </div>
              )}
            </div>
          </div>

          {/* Monthly Breakdown: Grade & Symptoms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* By Grade */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <div className="mb-4">
                <h3 className="text-base font-heading font-semibold text-slate-900">
                  สถิติประจำเดือนแยกตามระดับชั้น (ป.1 - ป.6)
                </h3>
                <p className="text-xs text-slate-500">จำนวนครั้งที่นักเรียนแต่ละชั้นมาห้องพยาบาลในเดือนนี้</p>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyGradeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                      formatter={(val: any) => [`${val} ครั้ง`, 'จำนวน']}
                    />
                    <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Symptom */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <div className="mb-4">
                <h3 className="text-base font-heading font-semibold text-slate-900">
                  สัดส่วนประเภทอาการในเดือน {thaiMonthObj.label}
                </h3>
                <p className="text-xs text-slate-500">อาการที่พบบ่อยที่สุดของนักเรียนประจำเดือน</p>
              </div>

              <div className="h-60 w-full flex items-center justify-center">
                {monthlySymptomData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={monthlySymptomData.slice(0, 6)}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {monthlySymptomData.slice(0, 6).map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                        formatter={(val: any) => [`${val} ครั้ง`, 'จำนวน']}
                      />
                      <Legend 
                        layout="horizontal" 
                        verticalAlign="bottom" 
                        align="center"
                        wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-slate-400 text-xs">ไม่มีข้อมูลอาการในเดือนนี้</div>
                )}
              </div>
            </div>
          </div>

          {/* Monthly Weekly Breakdown Table */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-heading font-semibold text-slate-900">
                  ตารางสรุปจำแนกรายสัปดาห์ (ประจำเดือน {thaiMonthObj.label} {thaiYearNumber})
                </h3>
                <p className="text-xs text-slate-500">
                  เปรียบเทียบสถิติการเจ็บป่วยในแต่ละช่วงสัปดาห์เพื่อติดตามแนวโน้มการระบาด
                </p>
              </div>
              <button
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
              >
                <span>ออกรายงานประจำเดือน A4</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                    <th className="py-2.5 px-3">ช่วงสัปดาห์</th>
                    <th className="py-2.5 px-3 text-center">จำนวนการเข้าใช้บริการ</th>
                    <th className="py-2.5 px-3 text-center">จำนวนนักเรียน (คน)</th>
                    <th className="py-2.5 px-3">อาการเด่นประจำสัปดาห์</th>
                    <th className="py-2.5 px-3 text-right">สัดส่วนในเดือน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyWeeklyData.map((w, idx) => {
                    const pct = monthlyVisits.length > 0 ? Math.round((w.count / monthlyVisits.length) * 100) : 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-medium text-slate-800">
                          {w.name}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 tabular-nums">
                          {w.count} ครั้ง
                        </td>
                        <td className="py-2.5 px-3 text-center font-medium text-slate-600 tabular-nums">
                          {w.uniqueStudents} คน
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {w.topSymptom}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-semibold text-[11px]">
                            {pct}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 2. YEARLY CONTROLS & DASHBOARD (มุมมองรายปี)                     */}
      {/* ------------------------------------------------------------------ */}
      {dashboardMode === 'yearly' && (
        <div className="space-y-6">

          {/* Yearly Picker Toolbar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">เลือกปี:</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 bg-white cursor-pointer"
                  >
                    {AVAILABLE_YEARS.map((y) => (
                      <option key={y.christian} value={y.christian}>
                        ปีการศึกษา {y.thai} (ค.ศ. {y.christian})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs">
                  <button
                    onClick={() => setYearCycle('academic')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      yearCycle === 'academic'
                        ? 'bg-white text-blue-700 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ตามปีการศึกษา (พ.ค. - เม.ย.)
                  </button>
                  <button
                    onClick={() => setYearCycle('calendar')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      yearCycle === 'calendar'
                        ? 'bg-white text-blue-700 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ตามปีปฏิทิน (ม.ค. - ธ.ค.)
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-500 font-mono">
                ยอดรวมตลอดปี: <strong className="text-emerald-700 font-bold">{yearlyVisits.length}</strong> ครั้ง
              </div>
            </div>
          </div>

          {/* Yearly KPI 4 Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Annual Total */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  ยอดรวมตลอดทั้งปี
                </span>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <Award className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 tabular-nums">
                  {yearlyVisits.length}
                </span>
                <span className="text-xs text-slate-400">ครั้ง</span>
              </div>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {yearCycle === 'academic' ? `ปีการศึกษา ${thaiYearNumber}` : `ปีปฏิทิน พ.ศ. ${thaiYearNumber}`}
              </p>
            </div>

            {/* Card 2: Peak Month */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  เดือนที่สถิติสูงสุด (Peak)
                </span>
                <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl sm:text-2xl font-heading font-bold text-amber-700 truncate">
                  {peakMonth ? peakMonth.label : '-'}
                </span>
                {peakMonth && (
                  <span className="text-xs text-slate-500 font-mono">({peakMonth.count} ครั้ง)</span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {peakMonth ? `สูงสุดในรอบ 12 เดือน` : 'ยังไม่มีสถิติ'}
              </p>
            </div>

            {/* Card 3: Unique Students Yearly */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  นักเรียนเคยใช้บริการสะสม
                </span>
                <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 tabular-nums">
                  {uniqueStudentsYearly}
                </span>
                <span className="text-xs text-slate-400">คน (จาก {students.length} คน)</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                คิดเป็น {students.length > 0 ? Math.round((uniqueStudentsYearly / students.length) * 100) : 0}% ของนักเรียนโรงเรียน
              </p>
            </div>

            {/* Card 4: Monthly Average */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  ค่าเฉลี่ยต่อเดือน
                </span>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <Calendar className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-heading font-bold text-blue-600 tabular-nums">
                  {averageVisitsPerMonth}
                </span>
                <span className="text-xs text-slate-400">ครั้ง / เดือน</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                คำนวณเฉลี่ยตลอดทั้ง 12 เดือน
              </p>
            </div>
          </div>

          {/* 12-Month Bar Chart */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-heading font-semibold text-slate-900">
                  สถิติเปรียบเทียบการเข้าห้องพยาบาลรายเดือน (12 เดือน)
                </h2>
                <p className="text-xs text-slate-500">
                  {yearCycle === 'academic'
                    ? `รอบปีการศึกษา ${thaiYearNumber} (พฤษภาคม ${thaiYearNumber} ถึง เมษายน ${thaiYearNumber + 1})`
                    : `รอบปีปฏิทิน ${thaiYearNumber} (มกราคม ถึง ธันวาคม ${thaiYearNumber})`}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">หน่วย: ครั้ง</span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearlyMonthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                    labelStyle={{ color: '#94a3b8', marginBottom: '4px' }}
                    formatter={(val: any) => [`${val} ครั้ง`, 'จำนวนผู้เข้าใช้บริการ']}
                    labelFormatter={(_, payload) => {
                      if (payload && payload[0]) return payload[0].payload.fullLabel;
                      return '';
                    }}
                  />
                  <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 12-Month Detailed Comparison Table */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-heading font-semibold text-slate-900">
                  ตารางสรุปเปรียบเทียบสถิติรายเดือนทั้ง 12 เดือน
                </h3>
                <p className="text-xs text-slate-500">
                  รายละเอียดสรุปจำนวนครั้ง จำนวนนักเรียน อาการหลัก และอัตราส่งกลับเข้าเรียน
                </p>
              </div>
              <button
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
              >
                <span>ออกรายงานประจำปี A4</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                    <th className="py-2.5 px-3">เดือน</th>
                    <th className="py-2.5 px-3">จำนวนครั้ง (สัดส่วน)</th>
                    <th className="py-2.5 px-3 text-center">นักเรียน (คน)</th>
                    <th className="py-2.5 px-3">ประเภทอาการเด่น</th>
                    <th className="py-2.5 px-3 text-center">ส่งกลับห้องเรียน (%)</th>
                    <th className="py-2.5 px-3 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearlyMonthlyData.map((m, idx) => {
                    const maxCount = peakMonth ? peakMonth.count : 1;
                    const barWidth = maxCount > 0 ? Math.round((m.count / maxCount) * 100) : 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {m.fullLabel}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold tabular-nums text-slate-900 min-w-[32px]">{m.count} ครั้ง</span>
                            <div className="w-24 bg-slate-100 rounded-full h-2 overflow-hidden hidden sm:block">
                              <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${barWidth}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-medium text-slate-600 tabular-nums">
                          {m.uniqueStudents} คน
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {m.topSymptom}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            m.count === 0 ? 'text-slate-400 bg-slate-50' :
                            m.returnRate >= 80 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                          }`}>
                            {m.count === 0 ? '-' : `${m.returnRate}%`}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedYear(m.monthKey.split('-')[0]);
                              setSelectedMonth(m.monthKey.split('-')[1]);
                              setDashboardMode('monthly');
                            }}
                            className="text-blue-600 hover:text-blue-800 font-medium text-[11px] cursor-pointer"
                          >
                            ดูรายวัน &rarr;
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100/80 font-semibold text-slate-900 border-t-2 border-slate-300">
                    <td className="py-2.5 px-3">รวมทั้งปี (Total)</td>
                    <td className="py-2.5 px-3 text-emerald-700 font-bold">{yearlyVisits.length} ครั้ง</td>
                    <td className="py-2.5 px-3 text-center">{uniqueStudentsYearly} คน</td>
                    <td className="py-2.5 px-3 text-slate-500">-</td>
                    <td className="py-2.5 px-3 text-center text-teal-700">
                      {yearlyVisits.length > 0 ? `${Math.round((yearlyVisits.filter(v => v.treatment_result === 'return_to_class').length / yearlyVisits.length) * 100)}%` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => onNavigate('reports')}
                        className="text-xs text-blue-700 hover:underline"
                      >
                        พิมพ์รายงาน
                      </button>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Yearly Grade & Symptoms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <h3 className="text-base font-heading font-semibold text-slate-900 mb-1">
                การเจ็บป่วยสะสมทั้งปี แยกตามระดับชั้น
              </h3>
              <p className="text-xs text-slate-500 mb-4">ชั้น ป.1 - ป.6 โรงเรียนวัดใหม่อมตรส</p>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={yearlyGradeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                      formatter={(val: any) => [`${val} ครั้ง`, 'จำนวน']}
                    />
                    <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <h3 className="text-base font-heading font-semibold text-slate-900 mb-1">
                ประเภทอาการสะสมสูงสุดทั้งปี (Top Symptoms)
              </h3>
              <p className="text-xs text-slate-500 mb-4">สัดส่วนอาการเจ็บป่วยตลอดทั้งปีการศึกษา</p>

              <div className="h-60 w-full flex items-center justify-center">
                {yearlySymptomData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={yearlySymptomData.slice(0, 6)}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {yearlySymptomData.slice(0, 6).map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                        formatter={(val: any) => [`${val} ครั้ง`, 'จำนวน']}
                      />
                      <Legend 
                        layout="horizontal" 
                        verticalAlign="bottom" 
                        align="center"
                        wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-slate-400 text-xs">ไม่มีข้อมูลอาการในปีนี้</div>
                )}
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 3. OVERVIEW / QUICK FILTERS MODE (ฟิลเตอร์ด่วน)                  */}
      {/* ------------------------------------------------------------------ */}
      {dashboardMode === 'overview' && (
        <div className="space-y-6">

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              <span className="text-slate-400 font-medium px-2 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                ช่วงเวลา:
              </span>
              {[
                { id: 'today', label: 'วันนี้' },
                { id: '7days', label: '7 วันที่ผ่านมา' },
                { id: 'month', label: 'เดือนนี้' },
                { id: 'semester', label: 'ภาคเรียนนี้' },
                { id: 'year', label: 'ปีการศึกษานี้' },
                { id: 'custom', label: 'กำหนดเอง' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setQuickFilter(tab.id as QuickFilterType)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    quickFilter === tab.id
                      ? 'bg-blue-600 text-white shadow-2xs font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {quickFilter === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs"
                />
                <span className="text-slate-400">ถึง</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            )}
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 uppercase">เข้าพยาบาลวันนี้</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {visits.filter(v => v.visit_date === now.toISOString().split('T')[0]).length} ครั้ง
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 uppercase">ยอดเดือนนี้</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">
                {visits.filter(v => v.visit_date.startsWith(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)).length} ครั้ง
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 uppercase">นักเรียนที่ใช้บริการ</span>
              <div className="text-2xl font-bold text-purple-600 mt-1">
                {new Set(quickFilteredVisits.map(v => v.student_id)).size} คน
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 uppercase">กลับเข้าเรียน</span>
              <div className="text-2xl font-bold text-teal-600 mt-1">
                {quickFilteredVisits.length > 0 ? Math.round((quickFilteredVisits.filter(v => v.treatment_result === 'return_to_class').length / quickFilteredVisits.length) * 100) : 100}%
              </div>
            </div>
          </div>

        </div>
      )}

      {/* Ready for Real Data Status Banner (Shown when no visits recorded yet) */}
      {visits.length === 0 && (
        <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-blue-900">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-100 text-blue-700 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-blue-950">
                ระบบพร้อมสำหรับการบันทึกข้อมูลจริง (โรงเรียนวัดใหม่อมตรส)
              </h2>
              <p className="text-xs text-blue-800 mt-0.5">
                สามารถบันทึกการเข้ารับบริการของนักเรียน เมื่อบันทึกแล้วระบบจะประมวลผลสถิติรายเดือนและรายปีโดยอัตโนมัติ
              </p>
            </div>
          </div>
          {['admin', 'nurse'].includes(currentUser.role) && (
            <button
              onClick={() => onNavigate('nurse-visit')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shrink-0 transition-colors shadow-2xs cursor-pointer"
            >
              + บันทึกรายการแรก
            </button>
          )}
        </div>
      )}

      {/* Frequent Visit Alert Banner (Care tracking, privacy-compliant) */}
      {frequentVisitors.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-100 text-amber-700 shrink-0 mt-0.5 sm:mt-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-amber-900">
                แจ้งเตือนการติดตามดูแล: มีนักเรียนเข้าห้องพยาบาลบ่อย ({frequentVisitors.length} คน)
              </h2>
              <p className="text-xs text-amber-700 mt-0.5">
                นักเรียนเข้ารับบริการตั้งแต่ 5 ครั้งขึ้นไปในรอบเดือน ควรประสานครูประจำชั้นหรือผู้ปกครองเพื่อดูแลสุขภาพอย่างใกล้ชิด
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('history')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer shadow-2xs"
          >
            ดูรายชื่อนักเรียน &rarr;
          </button>
        </div>
      )}

      {/* Latest Visits Table */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-heading font-semibold text-slate-900">
              รายการเข้ารับบริการล่าสุด
            </h2>
            <p className="text-xs text-slate-500">บันทึกข้อมูลการรักษาล่าสุด 5 รายการ</p>
          </div>
          <button
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
          >
            ดูทั้งหมด ({visits.length}) &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 px-3">วัน-เวลา</th>
                <th className="py-2.5 px-3">เลขประจำตัว</th>
                <th className="py-2.5 px-3">ชื่อ-นามสกุล</th>
                <th className="py-2.5 px-3">ห้อง</th>
                <th className="py-2.5 px-3">อาการ</th>
                <th className="py-2.5 px-3">ผลการดูแล</th>
                <th className="py-2.5 px-3 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentVisits.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap font-mono tabular-nums">
                    {v.visit_date} {v.visit_time}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-medium text-slate-700">
                    {v.student_code}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {v.student_name}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {v.classroom_name}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700">
                      {v.symptom_category_name}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {v.treatment_result === 'return_to_class' && (
                      <span className="text-emerald-700 font-medium">กลับเข้าห้องเรียน</span>
                    )}
                    {v.treatment_result === 'rest_in_infirmary' && (
                      <span className="text-blue-700 font-medium">พักสังเกตอาการ</span>
                    )}
                    {v.treatment_result === 'parent_pickup' && (
                      <span className="text-amber-700 font-medium">ผู้ปกครองมารับกลับ</span>
                    )}
                    {v.treatment_result === 'contact_parent' && (
                      <span className="text-amber-700 font-medium">ติดต่อผู้ปกครอง</span>
                    )}
                    {v.treatment_result === 'refer_to_hospital' && (
                      <span className="text-rose-700 font-medium">ส่งต่อสถานพยาบาล</span>
                    )}
                    {v.treatment_result === 'other' && (
                      <span className="text-slate-600 font-medium">อื่น ๆ</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => onNavigate('history')}
                      className="text-blue-600 hover:text-blue-800 text-[11px] font-medium cursor-pointer"
                    >
                      รายละเอียด
                    </button>
                  </td>
                </tr>
              ))}
              {recentVisits.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-6 text-slate-400">
                    ยังไม่มีข้อมูลการเข้าห้องพยาบาล
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
