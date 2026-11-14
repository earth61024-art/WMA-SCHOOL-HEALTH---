import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Legend,
  LineChart,
  Line
} from 'recharts';
import { 
  AlertCircle, 
  ShieldAlert, 
  TrendingUp, 
  Calendar, 
  Filter, 
  Sliders, 
  HelpCircle, 
  Info,
  Clock,
  HeartPulse,
  Activity,
  UserCheck,
  CheckCircle2
} from 'lucide-react';
import { NurseVisit, Student, UserProfile } from '../../types';
import { dataService } from '../../services/dataService';

interface AnalyticsViewProps {
  currentUser: UserProfile;
  onViewStudentHistory?: (studentId: string) => void;
}

const COLORS = ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b', '#14b8a6', '#f97316'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  currentUser,
  onViewStudentHistory,
}) => {
  const [visits, setVisits] = useState<NurseVisit[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [timeframe, setTimeframe] = useState<'all' | 'month' | 'semester'>('all');
  const [thresholdCount, setThresholdCount] = useState<number>(5);
  const [thresholdDays, setThresholdDays] = useState<number>(30);
  const [isEditingThreshold, setIsEditingThreshold] = useState(false);

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const loadData = async () => {
    try {
      const [vList, sList] = await Promise.all([
        dataService.getVisits(),
        dataService.getStudents(),
      ]);
      setVisits(vList);
      setStudents(sList);
      const settings = dataService.getAlertSettings();
      setThresholdCount(settings.maxVisitsPerMonth || 5);
      setThresholdDays(settings.periodDays || 30);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveThreshold = () => {
    dataService.saveAlertSettings({
      maxVisitsPerMonth: thresholdCount,
      periodDays: thresholdDays,
      alertEnabled: true,
    });
    setIsEditingThreshold(false);
  };

  // Filtered visits by selected timeframe
  const filteredVisits = useMemo(() => {
    if (timeframe === 'all') return visits;
    const now = new Date();
    if (timeframe === 'month') {
      const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      return visits.filter((v) => v.visit_date.startsWith(monthPrefix));
    }
    return visits;
  }, [visits, timeframe]);

  // 8.1 Symptom Categories Analysis
  const symptomStats = useMemo(() => {
    const map: Record<string, number> = {};
    filteredVisits.forEach((v) => {
      if (v.symptom_categories && v.symptom_categories.length > 0) {
        v.symptom_categories.forEach((cat) => {
          map[cat] = (map[cat] || 0) + 1;
        });
      } else {
        const key = v.symptom_category_name || 'ไม่ระบุ';
        map[key] = (map[key] || 0) + 1;
      }
    });

    const total = filteredVisits.length || 1;
    const list = Object.entries(map).map(([name, count]) => ({
      name,
      count,
      percentage: Math.round((count / total) * 100),
    }));

    return list.sort((a, b) => b.count - a.count);
  }, [filteredVisits]);

  // 8.2 Grade Level Analysis (ป.1 - ป.6)
  const gradeStats = useMemo(() => {
    const map: Record<string, number> = {
      'ป.1': 0,
      'ป.2': 0,
      'ป.3': 0,
      'ป.4': 0,
      'ป.5': 0,
      'ป.6': 0,
    };
    filteredVisits.forEach((v) => {
      if (map[v.grade_level] !== undefined) {
        map[v.grade_level]++;
      }
    });

    return Object.entries(map).map(([grade, count]) => ({
      grade,
      count,
    }));
  }, [filteredVisits]);

  // 8.3 Classroom Analysis
  const classroomStats = useMemo(() => {
    const map: Record<string, number> = {};
    filteredVisits.forEach((v) => {
      const room = v.classroom_name || v.grade_level;
      map[room] = (map[room] || 0) + 1;
    });

    return Object.entries(map).map(([classroom, count]) => ({
      classroom,
      count,
    })).sort((a, b) => a.classroom.localeCompare(b.classroom));
  }, [filteredVisits]);

  // 8.5 Care Outcome Analysis
  const outcomeStats = useMemo(() => {
    const map: Record<string, number> = {
      'กลับเข้าห้องเรียน': 0,
      'พักสังเกตอาการที่ห้องพยาบาล': 0,
      'ติดต่อผู้ปกครอง': 0,
      'ผู้ปกครองมารับกลับบ้าน': 0,
      'ส่งต่อสถานพยาบาล': 0,
      'อื่น ๆ': 0,
    };

    filteredVisits.forEach((v) => {
      if (v.treatment_result === 'return_to_class') map['กลับเข้าห้องเรียน']++;
      else if (v.treatment_result === 'rest_in_infirmary') map['พักสังเกตอาการที่ห้องพยาบาล']++;
      else if (v.treatment_result === 'contact_parent') map['ติดต่อผู้ปกครอง']++;
      else if (v.treatment_result === 'parent_pickup') map['ผู้ปกครองมารับกลับบ้าน']++;
      else if (v.treatment_result === 'refer_to_hospital') map['ส่งต่อสถานพยาบาล']++;
      else map['อื่น ๆ']++;
    });

    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredVisits]);

  // 8.6 Frequent Visit Alerts (Students entering infirmary >= threshold in past periodDays)
  const frequentAlerts = useMemo(() => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - thresholdDays);
    const cutoffStr = cutoffDate.toISOString().split('T')[0];

    const studentVisits: Record<string, { count: number; symptoms: string[]; latestDate: string }> = {};

    visits.forEach((v) => {
      if (v.visit_date >= cutoffStr) {
        if (!studentVisits[v.student_id]) {
          studentVisits[v.student_id] = { count: 0, symptoms: [], latestDate: v.visit_date };
        }
        studentVisits[v.student_id].count++;
        studentVisits[v.student_id].symptoms.push(v.symptom_category_name);
        if (v.visit_date > studentVisits[v.student_id].latestDate) {
          studentVisits[v.student_id].latestDate = v.visit_date;
        }
      }
    });

    return Object.entries(studentVisits)
      .filter(([_, data]) => data.count >= thresholdCount)
      .map(([studentId, data]) => {
        const student = students.find((s) => s.id === studentId);
        // Find most frequent symptom
        const symCount: Record<string, number> = {};
        data.symptoms.forEach((s) => {
          symCount[s] = (symCount[s] || 0) + 1;
        });
        const topSymptom = Object.entries(symCount).sort((a, b) => b[1] - a[1])[0]?.[0] || 'ปวดศีรษะ';

        return {
          studentId,
          student,
          count: data.count,
          topSymptom,
          latestDate: data.latestDate,
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [visits, students, thresholdCount, thresholdDays]);

  return (
    <div className="space-y-6">

      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
            สถิติและการวิเคราะห์ข้อมูลห้องพยาบาล
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
            วิเคราะห์แนวโน้มสุขภาพ อาการที่พบบ่อย และระบบเฝ้าระวัง โรงเรียนวัดใหม่อมตรส
          </p>
        </div>

        {/* Timeframe Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs font-medium">
          <button
            onClick={() => setTimeframe('all')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              timeframe === 'all' ? 'bg-blue-600 text-white shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ปีการศึกษา 2569
          </button>
          <button
            onClick={() => setTimeframe('month')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              timeframe === 'month' ? 'bg-blue-600 text-white shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            เดือนนี้
          </button>
        </div>
      </div>

      {/* SECTION 8.6: Frequent Visit Alert Monitoring Panel */}
      <div className="bg-white rounded-xl border border-amber-200 shadow-2xs overflow-hidden">
        <div className="p-4 bg-amber-50/70 border-b border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-100 text-amber-700">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-heading font-bold text-amber-950">
                ระบบเฝ้าระวังและแจ้งเตือนการเข้าห้องพยาบาลซ้ำ (Frequent Visit Surveillance)
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                เกณฑ์ปัจจุบัน: เข้าห้องพยาบาลตั้งแต่ <strong>{thresholdCount} ครั้ง</strong> ขึ้นไป ในรอบ <strong>{thresholdDays} วัน</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditingThreshold(!isEditingThreshold)}
              className="text-xs font-semibold text-amber-800 hover:text-amber-950 px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200/80 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>ปรับเกณฑ์แจ้งเตือน</span>
            </button>
          </div>
        </div>

        {/* Edit Threshold Form */}
        {isEditingThreshold && (
          <div className="p-4 bg-amber-50/30 border-b border-amber-100 flex flex-wrap items-center gap-4 text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <span className="text-slate-700 font-medium">จำนวนครั้งขั้นต่ำ:</span>
              <input
                type="number"
                min={2}
                max={20}
                value={thresholdCount}
                onChange={(e) => setThresholdCount(Number(e.target.value))}
                className="w-16 px-2 py-1 border border-slate-300 rounded bg-white text-center font-mono"
              />
              <span className="text-slate-500">ครั้ง</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-700 font-medium">ภายในช่วงเวลา:</span>
              <input
                type="number"
                min={7}
                max={90}
                value={thresholdDays}
                onChange={(e) => setThresholdDays(Number(e.target.value))}
                className="w-16 px-2 py-1 border border-slate-300 rounded bg-white text-center font-mono"
              />
              <span className="text-slate-500">วัน</span>
            </div>

            <button
              onClick={handleSaveThreshold}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-medium text-xs shadow-2xs"
            >
              บันทึกเกณฑ์
            </button>
          </div>
        )}

        {/* Alert List */}
        <div className="p-4 space-y-3">
          {frequentAlerts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {frequentAlerts.map((item) => (
                <div
                  key={item.studentId}
                  className="p-3.5 rounded-xl border border-amber-200/70 bg-white hover:bg-amber-50/30 transition-colors flex items-center justify-between text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        {item.student ? `${item.student.title}${item.student.first_name} ${item.student.last_name}` : 'นักเรียน'}
                      </span>
                      <span className="font-mono text-[11px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                        {item.student?.student_code}
                      </span>
                    </div>
                    <p className="text-slate-500 text-[11px]">
                      ห้อง: <strong>{item.student?.classroom_name}</strong> · อาการที่พบบ่อย: <strong className="text-amber-800">{item.topSymptom}</strong>
                    </p>
                    <p className="text-slate-400 text-[10px]">
                      เข้าตรวจล่าสุด: {item.latestDate}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xl font-bold font-mono text-amber-600 block tabular-nums">
                      {item.count} ครั้ง
                    </span>
                    {onViewStudentHistory && (
                      <button
                        onClick={() => onViewStudentHistory(item.studentId)}
                        className="text-[11px] font-semibold text-blue-600 hover:underline mt-1"
                      >
                        ดูประวัติ &rarr;
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4 text-slate-500 text-xs flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>ไม่พบนักเรียนที่มีประวัติเข้าห้องพยาบาลเกินเกณฑ์เฝ้าระวังในช่วง {thresholdDays} วันที่ผ่านมา</span>
            </div>
          )}

          {/* Privacy & Compassionate Health Policy Note */}
          <div className="p-3 rounded-lg bg-slate-50 text-[11px] text-slate-500 leading-relaxed border border-slate-100 flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <strong>หลักการคุ้มครองข้อมูลสุขภาพ (PDPA & Child Privacy):</strong> การแจ้งเตือนนี้มีวัตถุประสงค์เพื่อส่งเสริมการดูแลเอาใจใส่ร่วมกันระหว่างครูประจำชั้นและผู้ปกครอง ไม่ใช่การวินิจฉัยโรคทางการแพทย์ และห้ามตีตราหรือเปิดเผยต่อบุคคลภายนอกที่ไม่เกี่ยวข้อง
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Symptoms Bar Chart & Care Outcomes Pie Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* 8.1 Symptom Categories Distribution */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-heading font-semibold text-slate-900">
                สถิติตามประเภทอาการ (Top Complaints)
              </h2>
              <p className="text-xs text-slate-500">จัดลำดับอาการที่พบบ่อยที่สุดในโรงเรียน</p>
            </div>
            <span className="text-xs font-mono text-slate-400">จำนวน (ครั้ง)</span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={symptomStats.slice(0, 7)} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#1e293b' }} width={90} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                  formatter={(val: any) => [`${val} ครั้ง`, 'จำนวน']}
                />
                <Bar dataKey="count" fill="#2563eb" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 8.5 Care Outcomes Pie Chart */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="mb-4">
            <h2 className="text-base font-heading font-semibold text-slate-900">
              สถิติผลการดูแลรักษา (Treatment Results)
            </h2>
            <p className="text-xs text-slate-500">ผลการดูแลหลังรับบริการห้องพยาบาล</p>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={outcomeStats.filter((o) => o.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {outcomeStats.map((_, index) => (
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
                  wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Grid: Grade Level & Classroom Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* 8.2 Grade Level Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="mb-4">
            <h2 className="text-base font-heading font-semibold text-slate-900">
              การใช้บริการแยกตามระดับชั้น (ป.1 - ป.6)
            </h2>
            <p className="text-xs text-slate-500">เปรียบเทียบความถี่การเข้าห้องพยาบาลแต่ละระดับชั้น</p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gradeStats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="grade" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                  formatter={(val: any) => [`${val} ครั้ง`, 'จำนวน']}
                />
                <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 8.1 Detailed Table Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-heading font-semibold text-slate-900 mb-1">
              ตารางสรุปสัดส่วนอาการเจ็บป่วย
            </h2>
            <p className="text-xs text-slate-500 mb-4">ข้อมูลเชิงปริมาณและสัดส่วนร้อยละ</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-medium">
                    <th className="py-2 px-3">หมวดหมู่อาการ</th>
                    <th className="py-2 px-3 text-right">จำนวน (ครั้ง)</th>
                    <th className="py-2 px-3 text-right">สัดส่วน (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {symptomStats.slice(0, 6).map((s) => (
                    <tr key={s.name} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-sans font-medium text-slate-800">
                        {s.name}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        {s.count}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500">
                        {s.percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            คำนวณจากบันทึกข้อมูลสุขภาพ โรงเรียนวัดใหม่อมตรส กรุงเทพมหานคร
          </div>
        </div>

      </div>

    </div>
  );
};
