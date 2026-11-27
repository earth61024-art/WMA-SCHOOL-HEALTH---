import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  FileText, 
  Printer, 
  Download, 
  Calendar, 
  Filter, 
  Building2, 
  School, 
  CheckCircle, 
  Clock, 
  User, 
  FileSpreadsheet,
  Award,
  ChevronDown,
  Edit2,
  X,
  Check,
  CheckCircle2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AcademicYear, Classroom, GradeLevel, NurseVisit, SchoolDirectorInfo, Student, UserProfile } from '../../types';
import { dataService } from '../../services/dataService';
import { printElementOnly } from '../../utils/printHelper';

interface ReportsViewProps {
  currentUser: UserProfile;
}

type ReportType = 
  | 'daily'
  | 'monthly'
  | 'semester'
  | 'annual'
  | 'by_grade'
  | 'by_classroom'
  | 'by_symptom'
  | 'by_outcome'
  | 'individual'
  | 'executive_summary';

export const ReportsView: React.FC<ReportsViewProps> = ({ currentUser }) => {
  const [reportType, setReportType] = useState<ReportType>('executive_summary');
  const [visits, setVisits] = useState<NurseVisit[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [academicYear, setAcademicYear] = useState<AcademicYear>(dataService.getAcademicYear());
  const [directorInfo, setDirectorInfo] = useState<SchoolDirectorInfo>(() => dataService.getDirectorInfo());
  const [isEditDirectorOpen, setIsEditDirectorOpen] = useState(false);
  const [directorForm, setDirectorForm] = useState<SchoolDirectorInfo>(() => dataService.getDirectorInfo());
  const [directorSaveNotice, setDirectorSaveNotice] = useState(false);
  const reportSheetRef = useRef<HTMLDivElement>(null);

  // Filter criteria
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedClassroom, setSelectedClassroom] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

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
      setClassrooms(dataService.getClassrooms());
      setAcademicYear(dataService.getAcademicYear());
      const dir = dataService.getDirectorInfo();
      setDirectorInfo(dir);
      setDirectorForm(dir);
      if (sList.length > 0) {
        setSelectedStudentId(sList[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenEditDirector = () => {
    const dir = dataService.getDirectorInfo();
    setDirectorForm(dir);
    setDirectorSaveNotice(false);
    setIsEditDirectorOpen(true);
  };

  const handleSaveDirector = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = dataService.updateDirectorInfo(directorForm);
    setDirectorInfo(updated);
    setDirectorSaveNotice(true);
    setTimeout(() => {
      setDirectorSaveNotice(false);
      setIsEditDirectorOpen(false);
    }, 900);
  };

  // Filtered visits for the active report
  const filteredVisits = useMemo(() => {
    return visits.filter((v) => {
      if (reportType === 'daily') {
        return v.visit_date === selectedDate;
      }
      if (reportType === 'monthly') {
        return v.visit_date.startsWith(selectedMonth);
      }
      if (reportType === 'by_grade') {
        if (selectedGrade !== 'all') return v.grade_level === selectedGrade;
        return true;
      }
      if (reportType === 'by_classroom') {
        if (selectedClassroom !== 'all') return v.classroom_id === selectedClassroom;
        return true;
      }
      if (reportType === 'individual') {
        return v.student_id === selectedStudentId;
      }
      // Semester, Annual, Executive summary, Symptom, Outcome: includes active academic year
      return true;
    });
  }, [visits, reportType, selectedDate, selectedMonth, selectedGrade, selectedClassroom, selectedStudentId]);

  // Aggregate Metrics
  const totalVisitsCount = filteredVisits.length;
  const uniqueStudentsCount = new Set(filteredVisits.map((v) => v.student_id)).size;
  const returnedToClassCount = filteredVisits.filter((v) => v.treatment_result === 'return_to_class').length;
  const parentPickupCount = filteredVisits.filter((v) => v.treatment_result === 'parent_pickup').length;

  // Selected Student for Individual Report
  const currentStudent = students.find((s) => s.id === selectedStudentId);

  // Print Action: isolate only the A4 report sheet
  const handlePrint = () => {
    printElementOnly(reportSheetRef.current);
  };

  // Export to Excel Action (SheetJS)
  const handleExportExcel = () => {
    const exportData = filteredVisits.map((v, i) => ({
      'ลำดับ': i + 1,
      'วันที่': v.visit_date,
      'เวลา': v.visit_time,
      'เลขประจำตัว': v.student_code,
      'ชื่อ-นามสกุล': v.student_name,
      'ระดับชั้น/ห้อง': v.classroom_name,
      'หมวดหมู่อาการ': v.symptom_category_name,
      'รายละเอียดอาการ': v.symptom_detail,
      'อุณหภูมิ (°C)': v.body_temperature || '-',
      'การปฐมพยาบาล': v.first_aid_detail || '-',
      'ยาและเวชภัณฑ์': v.medicine_detail || '-',
      'ผลการดูแล': 
        v.treatment_result === 'return_to_class' ? 'กลับเข้าห้องเรียน' :
        v.treatment_result === 'rest_in_infirmary' ? 'พักสังเกตอาการ' :
        v.treatment_result === 'parent_pickup' ? 'ผู้ปกครองมารับกลับ' :
        v.treatment_result === 'contact_parent' ? 'ติดต่อผู้ปกครอง' :
        v.treatment_result === 'refer_to_hospital' ? 'ส่งต่อโรงพยาบาล' : 'อื่น ๆ',
      'ผู้บันทึก': v.recorded_by,
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'รายงานห้องพยาบาล');
    XLSX.writeFile(wb, `WMA_Report_${reportType}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Export to CSV Action
  const handleExportCSV = () => {
    const exportData = filteredVisits.map((v, i) => ({
      'ลำดับ': i + 1,
      'วันที่': v.visit_date,
      'เวลา': v.visit_time,
      'เลขประจำตัว': v.student_code,
      'ชื่อ-นามสกุล': v.student_name,
      'ระดับชั้น/ห้อง': v.classroom_name,
      'หมวดหมู่อาการ': v.symptom_category_name,
      'รายละเอียดอาการ': v.symptom_detail,
      'ผลการดูแล': v.treatment_result,
      'ผู้บันทึก': v.recorded_by,
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const csvOutput = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(['\uFEFF' + csvOutput], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WMA_Report_${reportType}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reportTitleThai = useMemo(() => {
    switch (reportType) {
      case 'daily': return `รายงานการใช้บริการห้องพยาบาลรายวัน (ประจำวันที่ ${selectedDate})`;
      case 'monthly': return `รายงานการใช้บริการห้องพยาบาลรายเดือน (ประจำเดือน ${selectedMonth})`;
      case 'semester': return `รายงานการใช้บริการห้องพยาบาล ภาคเรียนที่ ${academicYear.semester} ปีการศึกษา ${academicYear.year_name}`;
      case 'annual': return `รายงานสรุปการใช้บริการห้องพยาบาล ประจำปีการศึกษา ${academicYear.year_name}`;
      case 'by_grade': return `รายงานสถิติการใช้บริการห้องพยาบาล แยกตามระดับชั้น`;
      case 'by_classroom': return `รายงานสถิติการใช้บริการห้องพยาบาล แยกตามห้องเรียน`;
      case 'by_symptom': return `รายงานสถิติการเจ็บป่วยแยกตามประเภทอาการ`;
      case 'by_outcome': return `รายงานสรุปผลการดูแลและการส่งต่อนักเรียน`;
      case 'individual': return `รายงานประวัติการใช้บริการสุขภาพและห้องพยาบาลรายบุคคล`;
      case 'executive_summary': return `รายงานสรุปภาพรวมการบริหารงานห้องพยาบาลสำหรับผู้บริหาร`;
      default: return 'รายงานการใช้บริการห้องพยาบาล';
    }
  }, [reportType, selectedDate, selectedMonth, academicYear]);

  return (
    <div className="space-y-6">

      {/* Control Header (Hidden when printing) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
            รายงานและการพิมพ์เอกสารทางการ
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
            สร้างรายงานมาตรฐานขนาด A4 พร้อมหัวจดหมายโรงเรียนวัดใหม่อมตรส และส่งออกไฟล์ Excel/CSV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenEditDirector}
            className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>แก้ไขชื่อผู้อำนวยการ</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer"
          >
            ส่งออก CSV
          </button>
          <button
            onClick={handleExportExcel}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>ส่งออก Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>พิมพ์รายงาน A4</span>
          </button>
        </div>
      </div>

      {/* Report Selection & Parameter Filters (Hidden when printing) */}
      <div className="no-print bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-4">
        
        {/* 10 Types of Reports Tabs */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            เลือกประเภทรายงาน (10 รูปแบบตามระเบียบโรงเรียน):
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {[
              { id: 'executive_summary', label: '10. สรุปภาพรวมสำหรับผู้บริหาร' },
              { id: 'daily', label: '1. รายงานรายวัน' },
              { id: 'monthly', label: '2. รายงานรายเดือน' },
              { id: 'semester', label: '3. รายงานรายภาคเรียน' },
              { id: 'annual', label: '4. รายงานรายปีการศึกษา' },
              { id: 'by_grade', label: '5. แยกตามระดับชั้น' },
              { id: 'by_classroom', label: '6. แยกตามห้องเรียน' },
              { id: 'by_symptom', label: '7. แยกตามประเภทอาการ' },
              { id: 'by_outcome', label: '8. สรุปผลการดูแลรักษา' },
              { id: 'individual', label: '9. ประวัติสุขภาพรายบุคคล' },
            ].map((r) => {
              const isActive = reportType === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setReportType(r.id as ReportType)}
                  className={`p-2 rounded-lg border text-xs text-left transition-all font-medium ${
                    isActive
                      ? 'bg-blue-600 border-blue-600 text-white shadow-2xs font-semibold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Criteria Options */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs">
          {reportType === 'daily' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-medium">เลือกวันที่:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>
          )}

          {reportType === 'monthly' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-medium">เลือกเดือน:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>
          )}

          {reportType === 'by_grade' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-medium">เลือกระดับชั้น:</span>
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="all">ทุกระดับชั้น (ป.1 - ป.6)</option>
                <option value="ป.1">ชั้น ป.1</option>
                <option value="ป.2">ชั้น ป.2</option>
                <option value="ป.3">ชั้น ป.3</option>
                <option value="ป.4">ชั้น ป.4</option>
                <option value="ป.5">ชั้น ป.5</option>
                <option value="ป.6">ชั้น ป.6</option>
              </select>
            </div>
          )}

          {reportType === 'by_classroom' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-medium">เลือกห้องเรียน:</span>
              <select
                value={selectedClassroom}
                onChange={(e) => setSelectedClassroom(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="all">ทุกห้องเรียน</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>{c.classroom_name}</option>
                ))}
              </select>
            </div>
          )}

          {reportType === 'individual' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-medium">เลือกนักเรียน:</span>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white max-w-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.student_code} - {s.title}{s.first_name} {s.last_name} ({s.classroom_name})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="text-slate-500 font-mono tabular-nums ml-auto">
            รายการในรายงาน: <strong>{filteredVisits.length}</strong> รายการ
          </div>
        </div>

      </div>

      {/* =========================================================================
          OFFICIAL FORMAL A4 REPORT SHEET (Styled for Screen & High-Res Print)
         ========================================================================= */}
      <div ref={reportSheetRef} className="print-container bg-white p-8 sm:p-12 rounded-2xl border border-slate-200 shadow-sm max-w-4xl mx-auto text-slate-800 font-body">

        {/* 1. Official School Letterhead */}
        <div className="text-center pb-6 border-b-2 border-slate-800 space-y-1">
          <img
            src="/logo.png"
            alt="ตราสัญลักษณ์ห้องพยาบาล โรงเรียนวัดใหม่อมตรส"
            className="w-20 h-20 mx-auto rounded-full object-contain bg-white p-1 border border-slate-300 shadow-2xs mb-2 print:border-none"
          />
          <h2 className="text-xl font-heading font-bold text-slate-900 tracking-tight">
            ห้องพยาบาล โรงเรียนวัดใหม่อมตรส
          </h2>
          <p className="text-xs text-slate-600">
            เขตพระนคร สังกัดกรุงเทพมหานคร
          </p>
          <p className="text-xs font-semibold text-blue-900 pt-0.5">
            ระบบบริหารจัดการห้องพยาบาลและข้อมูลการใช้บริการสุขภาพของนักเรียน (WMA SCHOOL HEALTH)
          </p>
        </div>

        {/* 2. Report Title & Document Meta */}
        <div className="py-5 space-y-1.5">
          <h3 className="text-base font-heading font-bold text-center text-slate-900">
            {reportTitleThai}
          </h3>
          <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
            <span>ปีการศึกษา: <strong>{academicYear.year_name} (ภาคเรียนที่ {academicYear.semester})</strong></span>
            <span>วันที่พิมพ์รายงาน: <strong>{new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}</strong></span>
            <span>จัดทำโดย: <strong>{currentUser.full_name}</strong></span>
          </div>
        </div>

        {/* 3. Executive KPI Summary Box */}
        <div className="grid grid-cols-4 gap-3 p-3.5 bg-slate-50 border border-slate-300 rounded-lg text-center text-xs mb-6">
          <div>
            <span className="text-slate-500 block text-[11px]">จำนวนครั้งที่เข้าตรวจ</span>
            <strong className="text-base font-mono text-slate-900 tabular-nums">{totalVisitsCount}</strong> ครั้ง
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">จำนวนนักเรียนที่รับบริการ</span>
            <strong className="text-base font-mono text-blue-700 tabular-nums">{uniqueStudentsCount}</strong> คน
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">กลับเข้าห้องเรียนได้</span>
            <strong className="text-base font-mono text-emerald-700 tabular-nums">{returnedToClassCount}</strong> ครั้ง
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">ผู้ปกครองรับกลับ</span>
            <strong className="text-base font-mono text-amber-700 tabular-nums">{parentPickupCount}</strong> ครั้ง
          </div>
        </div>

        {/* 4. Individual Profile Header if Report is Individual */}
        {reportType === 'individual' && currentStudent && (
          <div className="mb-6 p-4 border border-blue-200 bg-blue-50/40 rounded-lg text-xs space-y-1">
            <h4 className="font-heading font-bold text-blue-950 text-sm mb-2">
              ข้อมูลส่วนตัวนักเรียน
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div>ชื่อ-นามสกุล: <strong>{currentStudent.title}{currentStudent.first_name} {currentStudent.last_name}</strong></div>
              <div>เลขประจำตัว: <strong>{currentStudent.student_code}</strong></div>
              <div>ชั้นเรียน: <strong>{currentStudent.classroom_name}</strong></div>
              <div>วันเกิด: <strong>{currentStudent.birth_date || '-'}</strong></div>
              <div>ผู้ปกครอง: <strong>{currentStudent.parent_name || '-'}</strong></div>
              <div>เบอร์ติดต่อฉุกเฉิน: <strong>{currentStudent.emergency_phone || '-'}</strong></div>
              <div>โรคประจำตัว: <strong>{currentStudent.congenital_disease || 'ไม่มี'}</strong></div>
              <div>แพ้ยา/อาหาร: <strong>{currentStudent.drug_allergy || 'ไม่มี'}</strong></div>
              {currentStudent.blood_group && (
                <div>กลุ่มเลือด: <strong>{currentStudent.blood_group}</strong></div>
              )}
            </div>
          </div>
        )}

        {/* 5. Detailed Records Table */}
        <div className="overflow-x-auto mb-8">
          <table className="w-full text-left text-xs border border-slate-300 border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-semibold border-b border-slate-300">
                <th className="p-2 border-r border-slate-300 w-10 text-center">ลำดับ</th>
                <th className="p-2 border-r border-slate-300 whitespace-nowrap">วัน-เวลา</th>
                {reportType !== 'individual' && (
                  <>
                    <th className="p-2 border-r border-slate-300 whitespace-nowrap">เลขประจำตัว</th>
                    <th className="p-2 border-r border-slate-300 whitespace-nowrap">ชื่อ-นามสกุล</th>
                    <th className="p-2 border-r border-slate-300 whitespace-nowrap">ชั้น/ห้อง</th>
                  </>
                )}
                <th className="p-2 border-r border-slate-300 whitespace-nowrap">อาการเจ็บป่วย</th>
                <th className="p-2 border-r border-slate-300">การปฐมพยาบาล / ยาที่ให้</th>
                <th className="p-2 border-r border-slate-300 whitespace-nowrap">ผลการดูแล</th>
                <th className="p-2 whitespace-nowrap">ผู้บันทึก</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredVisits.map((v, i) => (
                <tr key={v.id} className="text-slate-700">
                  <td className="p-2 text-center border-r border-slate-200 font-mono tabular-nums">
                    {i + 1}
                  </td>
                  <td className="p-2 border-r border-slate-200 whitespace-nowrap font-mono tabular-nums text-[11px]">
                    {v.visit_date} {v.visit_time}
                  </td>
                  {reportType !== 'individual' && (
                    <>
                      <td className="p-2 border-r border-slate-200 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {v.student_code}
                      </td>
                      <td className="p-2 border-r border-slate-200 font-medium whitespace-nowrap">
                        {v.student_name}
                      </td>
                      <td className="p-2 border-r border-slate-200 whitespace-nowrap">
                        {v.classroom_name}
                      </td>
                    </>
                  )}
                  <td className="p-2 border-r border-slate-200">
                    <span className="font-semibold text-slate-900">{v.symptom_category_name}</span>
                    <span className="text-[11px] text-slate-500 block">{v.symptom_detail}</span>
                  </td>
                  <td className="p-2 border-r border-slate-200 text-[11px]">
                    <div>{v.first_aid_detail || '-'}</div>
                    {v.medicine_detail && (
                      <div className="text-slate-500">
                        ยา: {v.medicine_detail} ({v.medicine_quantity || '-'})
                      </div>
                    )}
                  </td>
                  <td className="p-2 border-r border-slate-200 whitespace-nowrap text-[11px]">
                    {v.treatment_result === 'return_to_class' && 'กลับเข้าห้องเรียน'}
                    {v.treatment_result === 'rest_in_infirmary' && 'พักสังเกตอาการ'}
                    {v.treatment_result === 'parent_pickup' && 'ผู้ปกครองรับกลับ'}
                    {v.treatment_result === 'contact_parent' && 'ติดต่อผู้ปกครอง'}
                    {v.treatment_result === 'refer_to_hospital' && 'ส่งต่อโรงพยาบาล'}
                    {v.treatment_result === 'other' && 'อื่น ๆ'}
                  </td>
                  <td className="p-2 text-[11px] whitespace-nowrap text-slate-600">
                    {v.recorded_by}
                  </td>
                </tr>
              ))}
              {filteredVisits.length === 0 && (
                <tr>
                  <td colSpan={reportType === 'individual' ? 6 : 9} className="p-8 text-center text-slate-400">
                    ไม่พบข้อมูลการใช้บริการตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 6. Signature Blocks for Official Inspection */}
        <div className="print-break-inside-avoid grid grid-cols-2 gap-8 pt-8 border-t border-slate-300 text-xs text-center">
          <div className="space-y-12">
            <p className="font-medium text-slate-700">ลงชื่อ............................................................ ผู้จัดทำรายงาน</p>
            <div>
              <p className="font-semibold text-slate-900">( {currentUser.full_name} )</p>
              <p className="text-slate-500 text-[11px]">ตำแหน่ง {currentUser.position || (currentUser.role === 'nurse' ? 'ครูผู้รับผิดชอบงานห้องพยาบาล' : 'เจ้าหน้าที่ผู้ปฏิบัติงาน')}</p>
              <p className="text-slate-400 text-[10px] mt-1">วันที่ ...... เดือน ..................... พ.ศ. ..........</p>
            </div>
          </div>

          <div className="space-y-12">
            <p className="font-medium text-slate-700">ลงชื่อ............................................................ ผู้รับรองรายงาน</p>
            <div>
              <div className="inline-flex items-center justify-center gap-1.5">
                <p className="font-semibold text-slate-900">
                  ( {directorInfo.director_name.trim() || '............................................................'} )
                </p>
                <button
                  type="button"
                  onClick={handleOpenEditDirector}
                  title="แก้ไขชื่อผู้อำนวยการ"
                  className="no-print p-1 text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
              </div>
              <p className="text-slate-500 text-[11px]">
                {directorInfo.director_position || 'ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส'}
              </p>
              <p className="text-slate-400 text-[10px] mt-1">วันที่ ...... เดือน ..................... พ.ศ. ..........</p>
            </div>
          </div>
        </div>

        {/* 7. Footer Seal & Confidentiality Note */}
        <div className="mt-8 pt-4 border-t border-slate-200 text-[10px] text-slate-400 flex justify-between items-center">
          <span>เอกสารงานอนามัยโรงเรียนวัดใหม่อมตรส · WMA SCHOOL HEALTH</span>
          <span>หน้า 1 / 1 · ข้อมูลส่วนบุคคลคุ้มครองตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562</span>
        </div>

      </div>

      {/* Edit Director Modal */}
      {isEditDirectorOpen && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDirector}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 animate-in zoom-in-95 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-slate-900 text-sm sm:text-base">
                    แก้ไขชื่อผู้อำนวยการสถานศึกษา
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    สำหรับแสดงใต้ลายเซ็นผู้รับรองรายงานเอกสารทางการ (A4)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditDirectorOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {directorSaveNotice && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-medium">บันทึกชื่อผู้อำนวยการเรียบร้อยแล้ว</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  ชื่อ - นามสกุล ผู้อำนวยการ
                </label>
                <input
                  type="text"
                  placeholder="เช่น นาย/นาง ชื่อ นามสกุล (เว้นว่างได้หากต้องการลงนามด้วยมือ)"
                  value={directorForm.director_name}
                  onChange={(e) => setDirectorForm({ ...directorForm, director_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  ตำแหน่งที่แสดงใต้ลายเซ็น
                </label>
                <input
                  type="text"
                  placeholder="ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส"
                  value={directorForm.director_position}
                  onChange={(e) => setDirectorForm({ ...directorForm, director_position: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEditDirectorOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>บันทึกข้อมูล</span>
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
