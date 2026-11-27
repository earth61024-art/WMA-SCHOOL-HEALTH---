import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Search, 
  Calendar, 
  Clock, 
  Eye, 
  Edit3, 
  Trash2, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  Printer, 
  AlertTriangle, 
  CheckCircle2, 
  X,
  History,
  Thermometer,
  Pill,
  Activity,
  Stethoscope,
  ClipboardList,
  MapPin,
  FileText,
  UserCheck,
  LayoutList,
  Table as TableIcon,
  Phone,
  HeartPulse,
  ShieldAlert
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Classroom, NurseVisit, SeverityLevel, Student, SymptomCategory, TreatmentResult, UserProfile } from '../../types';
import { dataService } from '../../services/dataService';
import { printElementOnly } from '../../utils/printHelper';

interface VisitHistoryViewProps {
  currentUser: UserProfile;
  initialStudentId?: string | null;
}

const getSeverityBadge = (level: SeverityLevel) => {
  switch (level) {
    case 'mild':
      return { label: 'เล็กน้อย', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'moderate':
      return { label: 'ปานกลาง', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'severe':
      return { label: 'รุนแรง', cls: 'bg-orange-50 text-orange-700 border-orange-200' };
    case 'emergency':
      return { label: 'ฉุกเฉิน', cls: 'bg-rose-50 text-rose-700 border-rose-200 font-bold' };
    default:
      return { label: 'ทั่วไป', cls: 'bg-slate-50 text-slate-700 border-slate-200' };
  }
};

const getTreatmentResultLabel = (result: TreatmentResult) => {
  switch (result) {
    case 'return_to_class':
      return { label: 'กลับเข้าห้องเรียน', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'rest_in_infirmary':
      return { label: 'พักสังเกตอาการที่ห้องพยาบาล', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'contact_parent':
      return { label: 'ติดต่อผู้ปกครอง', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'parent_pickup':
      return { label: 'ผู้ปกครองมารับกลับบ้าน', cls: 'bg-amber-100 text-amber-800 border-amber-300' };
    case 'refer_to_hospital':
      return { label: 'ส่งต่อสถานพยาบาล', cls: 'bg-rose-50 text-rose-700 border-rose-200 font-bold' };
    default:
      return { label: 'อื่น ๆ', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
};

const getSymptomList = (v: NurseVisit): string[] => {
  if (v.symptom_categories && v.symptom_categories.length > 0) {
    return v.symptom_categories;
  }
  if (v.symptom_category_name) {
    return v.symptom_category_name.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return ['ไม่ระบุอาการ'];
};

export const VisitHistoryView: React.FC<VisitHistoryViewProps> = ({
  currentUser,
  initialStudentId,
}) => {
  const [visits, setVisits] = useState<NurseVisit[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [categories, setCategories] = useState<SymptomCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Display mode: 'cards' shows full details cleanly per person, 'table' shows full detailed table
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedClassroom, setSelectedClassroom] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedResult, setSelectedResult] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals & Drawers
  const [viewingVisit, setViewingVisit] = useState<NurseVisit | null>(null);
  const [editingVisit, setEditingVisit] = useState<NurseVisit | null>(null);
  const [deletingVisit, setDeletingVisit] = useState<NurseVisit | null>(null);
  const [studentHistoryModalId, setStudentHistoryModalId] = useState<string | null>(initialStudentId || null);
  const visitSlipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadData();
  }, [currentUser]);

  useEffect(() => {
    if (initialStudentId) {
      setStudentHistoryModalId(initialStudentId);
    }
  }, [initialStudentId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [vList, sList] = await Promise.all([
        dataService.getVisits(),
        dataService.getStudents(),
      ]);
      setVisits(vList);
      setStudents(sList);
      setClassrooms(dataService.getClassrooms());
      setCategories(dataService.getSymptomCategories());
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to lookup student profile for health alerts
  const studentMap = useMemo(() => {
    const map: Record<string, Student> = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  // Filtered List
  const filteredVisits = useMemo(() => {
    return visits.filter((v) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery = !q || (
        v.student_name.toLowerCase().includes(q) ||
        v.student_code.toLowerCase().includes(q) ||
        v.symptom_detail.toLowerCase().includes(q) ||
        (v.symptom_category_name && v.symptom_category_name.toLowerCase().includes(q)) ||
        (v.affected_area && v.affected_area.toLowerCase().includes(q)) ||
        (v.first_aid_detail && v.first_aid_detail.toLowerCase().includes(q)) ||
        (v.medicine_detail && v.medicine_detail.toLowerCase().includes(q)) ||
        (v.additional_note && v.additional_note.toLowerCase().includes(q)) ||
        (v.first_aid_services && v.first_aid_services.some((s) => s.toLowerCase().includes(q))) ||
        (v.additional_outcomes && v.additional_outcomes.some((o) => o.toLowerCase().includes(q))) ||
        v.recorded_by.toLowerCase().includes(q)
      );

      const matchGrade = selectedGrade === 'all' || v.grade_level === selectedGrade;
      const matchRoom = selectedClassroom === 'all' || v.classroom_id === selectedClassroom;
      const matchCategory = selectedCategory === 'all' ||
        v.symptom_category_id === selectedCategory ||
        Boolean(v.symptom_category_ids && v.symptom_category_ids.includes(selectedCategory));
      const matchResult = selectedResult === 'all' || v.treatment_result === selectedResult;

      const matchStart = !startDate || v.visit_date >= startDate;
      const matchEnd = !endDate || v.visit_date <= endDate;

      return matchQuery && matchGrade && matchRoom && matchCategory && matchResult && matchStart && matchEnd;
    });
  }, [visits, searchQuery, selectedGrade, selectedClassroom, selectedCategory, selectedResult, startDate, endDate]);

  // Paginated Slices
  const totalPages = Math.ceil(filteredVisits.length / pageSize) || 1;
  const paginatedVisits = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredVisits.slice(start, start + pageSize);
  }, [filteredVisits, currentPage, pageSize]);

  // Student Lifetime History Drilldown
  const studentHistoryVisits = useMemo(() => {
    if (!studentHistoryModalId) return [];
    return visits.filter((v) => v.student_id === studentHistoryModalId);
  }, [visits, studentHistoryModalId]);

  const studentProfile = useMemo(() => {
    if (!studentHistoryModalId) return null;
    return students.find((s) => s.id === studentHistoryModalId) || null;
  }, [students, studentHistoryModalId]);

  // Delete Action
  const handleDeleteConfirm = async () => {
    if (!deletingVisit) return;
    try {
      await dataService.deleteVisit(deletingVisit.id);
      setDeletingVisit(null);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  // Edit Action
  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisit) return;
    try {
      await dataService.saveVisit(editingVisit);
      setEditingVisit(null);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  // Export to Excel (SheetJS) with ALL recorded fields
  const handleExportExcel = () => {
    const rows = filteredVisits.map((v, index) => ({
      'ลำดับ': index + 1,
      'วันที่': v.visit_date,
      'เวลา': v.visit_time,
      'เลขประจำตัว': v.student_code,
      'ชื่อ-นามสกุล': v.student_name,
      'ระดับชั้น': v.grade_level,
      'ห้องเรียน': v.classroom_name,
      'หมวดหมู่อาการ': getSymptomList(v).join(', '),
      'ระดับความรุนแรง': getSeverityBadge(v.severity_level).label,
      'อุณหภูมิ (°C)': v.body_temperature ?? '-',
      'รายละเอียดอาการ': v.symptom_detail,
      'บริเวณที่มีอาการ': v.affected_area || '-',
      'บริการพยาบาล/ปฐมพยาบาลที่เลือก': v.first_aid_services && v.first_aid_services.length > 0 ? v.first_aid_services.join(', ') : '-',
      'รายละเอียดการปฐมพยาบาล': v.first_aid_detail || '-',
      'ยาและเวชภัณฑ์ที่จ่าย': v.medicines_dispensed && v.medicines_dispensed.length > 0
        ? v.medicines_dispensed.map((m) => `${m.name} (${m.quantity})`).join(', ')
        : (v.medicine_detail ? `${v.medicine_detail} (${v.medicine_quantity || '-'})` : '-'),
      'ผลการดูแลหลัก': getTreatmentResultLabel(v.treatment_result).label,
      'การดำเนินการเพิ่มเติม': v.additional_outcomes && v.additional_outcomes.length > 0 ? v.additional_outcomes.join(', ') : '-',
      'หมายเหตุเพิ่มเติม': v.additional_note || '-',
      'ผู้บันทึก': v.recorded_by,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ประวัติห้องพยาบาล');
    XLSX.writeFile(wb, `WMA_Infirmary_History_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[300px]">
        <div className="text-center">
          <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-500 text-xs font-medium">กำลังโหลดประวัติการใช้บริการ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header & Export Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
            ประวัติการใช้บริการห้องพยาบาล
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
            แสดงรายละเอียดข้อมูลการรักษาพยาบาลที่บันทึกไว้ทั้งหมดของนักเรียนแต่ละคน โรงเรียนวัดใหม่อมตรส
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-medium">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-blue-700 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>แบบรายละเอียดครบทุกช่อง</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-blue-700 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>แบบตาราง</span>
            </button>
          </div>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>ส่งออก Excel ({filteredVisits.length} รายการ)</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          
          {/* Query search */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ค้นหาชื่อ, รหัส, อาการ, ยา, การปฐมพยาบาล, หมายเหตุ..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
            />
          </div>

          {/* Grade Filter */}
          <div>
            <select
              value={selectedGrade}
              onChange={(e) => {
                setSelectedGrade(e.target.value);
                setSelectedClassroom('all');
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-blue-500"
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

          {/* Symptom Category Filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-blue-500"
            >
              <option value="all">ทุกหมวดหมู่อาการ</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.category_name}
                </option>
              ))}
            </select>
          </div>

          {/* Result Filter */}
          <div>
            <select
              value={selectedResult}
              onChange={(e) => {
                setSelectedResult(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-blue-500"
            >
              <option value="all">ทุกผลการดูแล</option>
              <option value="return_to_class">กลับเข้าห้องเรียน</option>
              <option value="rest_in_infirmary">พักสังเกตอาการที่ห้องพยาบาล</option>
              <option value="contact_parent">ติดต่อผู้ปกครอง</option>
              <option value="parent_pickup">ผู้ปกครองมารับกลับบ้าน</option>
              <option value="refer_to_hospital">ส่งต่อสถานพยาบาล</option>
              <option value="other">อื่น ๆ</option>
            </select>
          </div>

        </div>

        {/* Date & Classroom Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {classrooms.length > 0 && (
              <select
                value={selectedClassroom}
                onChange={(e) => {
                  setSelectedClassroom(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs"
              >
                <option value="all">ทุกห้องเรียน</option>
                {classrooms
                  .filter((c) => selectedGrade === 'all' || c.grade_level === selectedGrade)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      ห้อง {c.classroom_name}
                    </option>
                  ))}
              </select>
            )}
            <span className="text-slate-500 font-medium">ช่วงวันที่:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs"
            />
            <span className="text-slate-400">ถึง</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs"
            />
            {(startDate || endDate || searchQuery || selectedGrade !== 'all' || selectedClassroom !== 'all' || selectedCategory !== 'all' || selectedResult !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGrade('all');
                  setSelectedClassroom('all');
                  setSelectedCategory('all');
                  setSelectedResult('all');
                  setStartDate('');
                  setEndDate('');
                  setCurrentPage(1);
                }}
                className="text-blue-600 hover:text-blue-800 text-xs font-medium ml-2 cursor-pointer"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>

          <div className="text-slate-500 font-mono tabular-nums">
            แสดง <strong className="text-slate-900">{filteredVisits.length}</strong> รายการ
          </div>
        </div>
      </div>

      {/* =========================================================================
          VIEW 1: FULL DETAILED INDIVIDUAL RECORD CARDS (Shows EVERY recorded field)
         ========================================================================= */}
      {viewMode === 'cards' && (
        <div className="space-y-4">
          {paginatedVisits.map((v, idx) => {
            const rowNum = (currentPage - 1) * pageSize + idx + 1;
            const std = studentMap[v.student_id];
            const severity = getSeverityBadge(v.severity_level);
            const outcome = getTreatmentResultLabel(v.treatment_result);
            const symptomTags = getSymptomList(v);
            const hasFever = v.body_temperature !== undefined && v.body_temperature >= 37.5;

            return (
              <div
                key={v.id}
                className="bg-white rounded-xl border border-slate-200 shadow-2xs hover:border-blue-300 transition-colors overflow-hidden"
              >
                {/* Card Top Strip: Student Identity + Date/Time + Quick Actions */}
                <div className="px-4 sm:px-5 py-3 bg-slate-50/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold font-mono shrink-0">
                      {rowNum}
                    </span>

                    <button
                      type="button"
                      onClick={() => setStudentHistoryModalId(v.student_id)}
                      className="font-heading font-bold text-slate-900 text-sm sm:text-base hover:text-blue-600 hover:underline text-left cursor-pointer"
                      title="คลิกเพื่อดูประวัติสุขภาพทั้งหมดของนักเรียนคนนี้"
                    >
                      {v.student_name}
                    </button>

                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[11px] font-semibold">
                      รหัส {v.student_code}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[11px] font-semibold">
                      ชั้น {v.classroom_name}
                    </span>

                    {std?.blood_group && (
                      <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-medium">
                        กรุ๊ปเลือด {std.blood_group}
                      </span>
                    )}
                    {std?.congenital_disease && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium">
                        <HeartPulse className="w-3 h-3 text-amber-600" />
                        โรคประจำตัว: {std.congenital_disease}
                      </span>
                    )}
                    {std?.drug_allergy && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-semibold">
                        <ShieldAlert className="w-3 h-3 text-rose-600" />
                        แพ้ยา/อาหาร: {std.drug_allergy}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      {v.visit_date}
                      <Clock className="w-3.5 h-3.5 text-slate-400 ml-1" />
                      {v.visit_time} น.
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setStudentHistoryModalId(v.student_id)}
                        className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        title="ดูประวัติรวมทั้งหมดของนักเรียนคนนี้"
                      >
                        <History className="w-3 h-3" />
                        <span>ประวัติรายบุคคล</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewingVisit(v)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg cursor-pointer"
                        title="ดูรายละเอียดฉบับเต็ม / พิมพ์"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {['admin', 'nurse'].includes(currentUser.role) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingVisit(v)}
                            className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg cursor-pointer"
                            title="แก้ไขข้อมูล"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingVisit(v)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg cursor-pointer"
                            title="ลบข้อมูล"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Body: Every recorded section shown completely */}
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  
                  {/* Column 1: Vital Signs, Symptoms & Assessment */}
                  <div className="space-y-3 bg-slate-50/60 p-3.5 rounded-xl border border-slate-200/80">
                    <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                      <span className="font-heading font-bold text-slate-800 flex items-center gap-1.5">
                        <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
                        อาการและการประเมินเบื้องต้น
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${severity.cls}`}>
                          ระดับ: {severity.label}
                        </span>
                      </div>
                    </div>

                    {/* Temperature */}
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Thermometer className="w-3.5 h-3.5 text-slate-400" />
                        อุณหภูมิร่างกาย:
                      </span>
                      <span className={`font-mono font-bold px-2 py-0.5 rounded border text-[11px] ${
                        v.body_temperature === undefined
                          ? 'bg-white text-slate-400 border-slate-200'
                          : hasFever
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}>
                        {v.body_temperature !== undefined ? `${v.body_temperature} °C` : 'ไม่ได้วัด'}
                      </span>
                    </div>

                    {/* All Selected Symptom Categories */}
                    <div>
                      <span className="text-slate-500 block mb-1">หมวดหมู่อาการที่บันทึก:</span>
                      <div className="flex flex-wrap gap-1">
                        {symptomTags.map((tag, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Symptom Detail */}
                    <div>
                      <span className="text-slate-500 block mb-1">รายละเอียดอาการ:</span>
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-slate-200 leading-relaxed whitespace-pre-wrap">
                        {v.symptom_detail}
                      </p>
                    </div>

                    {/* Affected Area */}
                    <div>
                      <span className="text-slate-500 inline-flex items-center gap-1 mr-1.5">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        บริเวณที่มีอาการ:
                      </span>
                      <span className="font-medium text-slate-800">
                        {v.affected_area?.trim() || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Column 2: Nursing Services & Medicines */}
                  <div className="space-y-3 bg-slate-50/60 p-3.5 rounded-xl border border-slate-200/80">
                    <div className="border-b border-slate-200/70 pb-2">
                      <span className="font-heading font-bold text-slate-800 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-teal-600" />
                        การปฐมพยาบาล ยา และเวชภัณฑ์
                      </span>
                    </div>

                    {/* Selected Nursing Services */}
                    <div>
                      <span className="text-slate-500 block mb-1">บริการพยาบาลที่ให้:</span>
                      {v.first_aid_services && v.first_aid_services.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {v.first_aid_services.map((srv, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium"
                            >
                              ✓ {srv}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">- ไม่ได้เลือกบริการเฉพาะ -</span>
                      )}
                    </div>

                    {/* First Aid Detail */}
                    <div>
                      <span className="text-slate-500 block mb-1">รายละเอียดการปฐมพยาบาล:</span>
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-slate-200 leading-relaxed whitespace-pre-wrap">
                        {v.first_aid_detail?.trim() || '-'}
                      </p>
                    </div>

                    {/* Dispensed Medicines */}
                    <div>
                      <span className="text-slate-500 flex items-center gap-1 mb-1">
                        <Pill className="w-3.5 h-3.5 text-emerald-600" />
                        ยาและเวชภัณฑ์ที่จ่าย:
                      </span>
                      {v.medicines_dispensed && v.medicines_dispensed.length > 0 ? (
                        <div className="space-y-1">
                          {v.medicines_dispensed.map((med, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between bg-emerald-50/80 border border-emerald-200 text-emerald-900 px-2.5 py-1.5 rounded-lg"
                            >
                              <span className="font-medium">{med.name}</span>
                              <span className="font-mono font-bold text-emerald-700 shrink-0 ml-2">
                                {med.quantity}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : v.medicine_detail ? (
                        <div className="bg-emerald-50/80 border border-emerald-200 text-emerald-900 px-2.5 py-1.5 rounded-lg font-medium">
                          {v.medicine_detail} {v.medicine_quantity ? `(${v.medicine_quantity})` : ''}
                        </div>
                      ) : (
                        <span className="text-slate-400">ไม่ได้จ่ายยา/เวชภัณฑ์</span>
                      )}
                    </div>
                  </div>

                  {/* Column 3: Outcomes, Notes & Recorder */}
                  <div className="space-y-3 bg-slate-50/60 p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="border-b border-slate-200/70 pb-2">
                        <span className="font-heading font-bold text-slate-800 flex items-center gap-1.5">
                          <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
                          ผลการดูแลและหมายเหตุ
                        </span>
                      </div>

                      {/* Primary Treatment Result */}
                      <div>
                        <span className="text-slate-500 block mb-1">ผลการดูแลหลัก:</span>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${outcome.cls}`}>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {outcome.label}
                        </span>
                      </div>

                      {/* Additional Outcomes */}
                      <div>
                        <span className="text-slate-500 block mb-1">การดำเนินการเพิ่มเติม:</span>
                        {v.additional_outcomes && v.additional_outcomes.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {v.additional_outcomes.map((tag, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-medium"
                              >
                                ✓ {tag}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </div>

                      {/* Additional Note */}
                      <div>
                        <span className="text-slate-500 flex items-center gap-1 mb-1">
                          <FileText className="w-3 h-3 text-slate-400" />
                          หมายเหตุเพิ่มเติม:
                        </span>
                        <p className="text-slate-800 bg-white p-2 rounded-lg border border-slate-200 leading-relaxed whitespace-pre-wrap">
                          {v.additional_note?.trim() || '-'}
                        </p>
                      </div>
                    </div>

                    {/* Footer Meta: Recorder & Parent Phone */}
                    <div className="pt-2.5 mt-2 border-t border-slate-200/80 space-y-1 text-[11px] text-slate-500">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                          ผู้บันทึก:
                        </span>
                        <span className="font-semibold text-slate-800">{v.recorded_by}</span>
                      </div>
                      {std?.emergency_phone && (
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            เบอร์ผู้ปกครอง ({std.parent_name || 'ฉุกเฉิน'}):
                          </span>
                          <span className="font-mono font-medium text-slate-700">{std.emergency_phone}</span>
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            );
          })}

          {paginatedVisits.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
              <div className="max-w-sm mx-auto text-center space-y-1.5">
                <p className="text-sm font-semibold text-slate-700">
                  ไม่พบข้อมูลการเข้าใช้บริการห้องพยาบาล
                </p>
                <p className="text-xs text-slate-500">
                  ระบบพร้อมสำหรับการบันทึกข้อมูลการรักษาจริงของโรงเรียนวัดใหม่อมตรส
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          VIEW 2: FULL DETAILED TABLE (Shows every recorded column clearly)
         ========================================================================= */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <th className="py-3 px-3 w-12 text-center">ลำดับ</th>
                  <th className="py-3 px-3 whitespace-nowrap">วัน - เวลา</th>
                  <th className="py-3 px-3 whitespace-nowrap">นักเรียน / ชั้น</th>
                  <th className="py-3 px-3 whitespace-nowrap">อุณหภูมิ / ความรุนแรง</th>
                  <th className="py-3 px-3 min-w-[200px]">อาการและบริเวณที่มีอาการ</th>
                  <th className="py-3 px-3 min-w-[200px]">การปฐมพยาบาลและยาที่ให้</th>
                  <th className="py-3 px-3 min-w-[180px]">ผลการดูแลและหมายเหตุ</th>
                  <th className="py-3 px-3 whitespace-nowrap">ผู้บันทึก</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 align-top">
                {paginatedVisits.map((v, idx) => {
                  const rowNum = (currentPage - 1) * pageSize + idx + 1;
                  const severity = getSeverityBadge(v.severity_level);
                  const outcome = getTreatmentResultLabel(v.treatment_result);
                  const symptomTags = getSymptomList(v);
                  const hasFever = v.body_temperature !== undefined && v.body_temperature >= 37.5;

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 text-center text-slate-400 font-mono tabular-nums">
                        {rowNum}
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap font-mono tabular-nums">
                        <div className="font-semibold">{v.visit_date}</div>
                        <div className="text-[11px] text-slate-400">{v.visit_time} น.</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setStudentHistoryModalId(v.student_id)}
                          className="font-semibold text-slate-900 hover:text-blue-600 hover:underline text-left block cursor-pointer"
                          title="คลิกเพื่อดูประวัติสุขภาพย้อนหลังของนักเรียนคนนี้ทั้งหมด"
                        >
                          {v.student_name}
                        </button>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono text-blue-700 font-medium">{v.student_code}</span> · {v.classroom_name}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap space-y-1">
                        <div>
                          <span className={`inline-block font-mono font-semibold px-2 py-0.5 rounded border text-[11px] ${
                            v.body_temperature === undefined
                              ? 'bg-slate-50 text-slate-400 border-slate-200'
                              : hasFever
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}>
                            {v.body_temperature !== undefined ? `${v.body_temperature} °C` : '- °C'}
                          </span>
                        </div>
                        <div>
                          <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${severity.cls}`}>
                            {severity.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 space-y-1.5">
                        <div className="flex flex-wrap gap-1">
                          {symptomTags.map((tag, i) => (
                            <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-200">
                              {tag}
                            </span>
                          ))}
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap">{v.symptom_detail}</p>
                        {v.affected_area && (
                          <p className="text-[11px] text-slate-500">
                            บริเวณ: <span className="text-slate-700 font-medium">{v.affected_area}</span>
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 space-y-1.5">
                        {v.first_aid_services && v.first_aid_services.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {v.first_aid_services.map((srv, i) => (
                              <span key={i} className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-medium">
                                ✓ {srv}
                              </span>
                            ))}
                          </div>
                        )}
                        {v.first_aid_detail && (
                          <p className="text-slate-700 text-[11px] whitespace-pre-wrap">
                            ปฐมพยาบาล: {v.first_aid_detail}
                          </p>
                        )}
                        {v.medicines_dispensed && v.medicines_dispensed.length > 0 ? (
                          <div className="space-y-0.5">
                            {v.medicines_dispensed.map((med, i) => (
                              <div key={i} className="text-[11px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                💊 {med.name} ({med.quantity})
                              </div>
                            ))}
                          </div>
                        ) : v.medicine_detail ? (
                          <div className="text-[11px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            💊 {v.medicine_detail} {v.medicine_quantity ? `(${v.medicine_quantity})` : ''}
                          </div>
                        ) : null}
                        {!v.first_aid_detail && (!v.first_aid_services || v.first_aid_services.length === 0) && !v.medicine_detail && (!v.medicines_dispensed || v.medicines_dispensed.length === 0) && (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 space-y-1.5">
                        <div>
                          <span className={`inline-block font-medium border px-2 py-0.5 rounded text-[11px] ${outcome.cls}`}>
                            {outcome.label}
                          </span>
                        </div>
                        {v.additional_outcomes && v.additional_outcomes.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {v.additional_outcomes.map((o, i) => (
                              <span key={i} className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px]">
                                ✓ {o}
                              </span>
                            ))}
                          </div>
                        )}
                        {v.additional_note && (
                          <p className="text-[11px] text-slate-600 whitespace-pre-wrap">
                            หมายเหตุ: {v.additional_note}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap text-[11px]">
                        {v.recorded_by}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setViewingVisit(v)}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded cursor-pointer"
                            title="ดูรายละเอียดฉบับเต็ม"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {['admin', 'nurse'].includes(currentUser.role) && (
                            <>
                              <button
                                onClick={() => setEditingVisit(v)}
                                className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded cursor-pointer"
                                title="แก้ไขข้อมูล"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeletingVisit(v)}
                                className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded cursor-pointer"
                                title="ลบข้อมูล"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {paginatedVisits.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center py-12 text-slate-400">
                      <div className="max-w-sm mx-auto text-center space-y-1.5">
                        <p className="text-sm font-semibold text-slate-700">
                          ยังไม่มีข้อมูลการเข้าใช้บริการห้องพยาบาล
                        </p>
                        <p className="text-xs text-slate-500">
                          ระบบพร้อมสำหรับการบันทึกข้อมูลการรักษาจริงของโรงเรียนวัดใหม่อมตรส
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span>แสดงรายการต่อหน้า:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span>
            หน้า {currentPage} จาก {totalPages}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="p-1.5 border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* DETAIL MODAL (ALL RECORDED FIELDS) */}
      {viewingVisit && (() => {
        const std = studentMap[viewingVisit.student_id];
        const severity = getSeverityBadge(viewingVisit.severity_level);
        const outcome = getTreatmentResultLabel(viewingVisit.treatment_result);
        const symptomTags = getSymptomList(viewingVisit);

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div ref={visitSlipRef} className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <h3 className="font-heading font-bold text-slate-900 text-base">
                  รายละเอียดการเข้าห้องพยาบาลฉบับเต็ม
                </h3>
                <button
                  onClick={() => setViewingVisit(null)}
                  className="no-print p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-4 space-y-3.5 text-xs overflow-y-auto pr-1">
                {/* Student Info Box */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div className="col-span-2">
                    <span className="text-slate-400 block">ชื่อ-นามสกุลนักเรียน</span>
                    <span className="font-bold text-slate-900 text-sm">{viewingVisit.student_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">เลขประจำตัว / ชั้น</span>
                    <span className="font-mono font-semibold text-slate-800">{viewingVisit.student_code} ({viewingVisit.classroom_name})</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">วัน-เวลาที่เข้าตรวจ</span>
                    <span className="font-mono font-semibold text-slate-800">{viewingVisit.visit_date} {viewingVisit.visit_time} น.</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">อุณหภูมิร่างกาย</span>
                    <span className="font-mono font-bold text-slate-800">
                      {viewingVisit.body_temperature !== undefined ? `${viewingVisit.body_temperature} °C` : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">ระดับความรุนแรง</span>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded border text-[11px] font-semibold ${severity.cls}`}>
                      {severity.label}
                    </span>
                  </div>
                  {std && (
                    <>
                      <div>
                        <span className="text-slate-400 block">
                          {std.blood_group ? 'กลุ่มเลือด / โรคประจำตัว' : 'โรคประจำตัว'}
                        </span>
                        <span className="text-slate-800 font-medium">
                          {std.blood_group ? `${std.blood_group} / ` : ''}
                          {std.congenital_disease || 'ไม่มี'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">ประวัติแพ้ยา / ฉุกเฉิน</span>
                        <span className={std.drug_allergy ? 'text-rose-700 font-bold' : 'text-slate-800'}>
                          {std.drug_allergy || 'ไม่มี'} ({std.emergency_phone || '-'})
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Symptoms */}
                <div>
                  <span className="text-slate-500 font-semibold block mb-1">หมวดหมู่อาการทั้งหมด:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {symptomTags.map((tag, i) => (
                      <span key={i} className="inline-block px-2.5 py-1 rounded bg-blue-50 text-blue-800 font-medium border border-blue-200">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 font-semibold block mb-1">รายละเอียดอาการ:</span>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 whitespace-pre-wrap">
                      {viewingVisit.symptom_detail}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold block mb-1">บริเวณที่มีอาการ:</span>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
                      {viewingVisit.affected_area || '-'}
                    </div>
                  </div>
                </div>

                {/* First Aid Services & Detail */}
                <div>
                  <span className="text-slate-500 font-semibold block mb-1">บริการพยาบาลและปฐมพยาบาล:</span>
                  {viewingVisit.first_aid_services && viewingVisit.first_aid_services.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {viewingVisit.first_aid_services.map((srv, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                          ✓ {srv}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 whitespace-pre-wrap">
                    {viewingVisit.first_aid_detail || '-'}
                  </div>
                </div>

                {/* Medicines */}
                <div>
                  <span className="text-slate-500 font-semibold block mb-1">ยาและเวชภัณฑ์ที่จ่าย:</span>
                  {viewingVisit.medicines_dispensed && viewingVisit.medicines_dispensed.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {viewingVisit.medicines_dispensed.map((med, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
                          <span className="font-medium">{med.name}</span>
                          <span className="font-mono font-bold text-emerald-700 ml-2">{med.quantity}</span>
                        </div>
                      ))}
                    </div>
                  ) : viewingVisit.medicine_detail ? (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium">
                      {viewingVisit.medicine_detail} ({viewingVisit.medicine_quantity || '-'})
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-400">
                      ไม่ได้จ่ายยา/เวชภัณฑ์
                    </div>
                  )}
                </div>

                {/* Outcomes & Additional Note */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-slate-500 font-semibold block mb-1">การดำเนินการเพิ่มเติม:</span>
                    {viewingVisit.additional_outcomes && viewingVisit.additional_outcomes.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {viewingVisit.additional_outcomes.map((tag, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[11px] font-medium border border-indigo-200">
                            ✓ {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold block mb-1">หมายเหตุเพิ่มเติม:</span>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 whitespace-pre-wrap">
                      {viewingVisit.additional_note || '-'}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                  <div>
                    <span className="text-slate-400 block">ผลการดูแลหลัก:</span>
                    <span className={`inline-block mt-0.5 px-2.5 py-0.5 rounded border font-semibold ${outcome.cls}`}>
                      {outcome.label}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block">ผู้บันทึก:</span>
                    <span className="font-semibold text-slate-800">{viewingVisit.recorded_by}</span>
                  </div>
                </div>
              </div>

              <div className="no-print flex justify-end gap-2 pt-3 border-t border-slate-100 shrink-0">
                <button
                  onClick={() => printElementOnly(visitSlipRef.current)}
                  className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  พิมพ์ใบบันทึก
                </button>
                <button
                  onClick={() => setViewingVisit(null)}
                  className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer"
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* EDIT MODAL */}
      {editingVisit && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleEditSave} className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="font-heading font-bold text-slate-900 text-base">
                แก้ไขบันทึกการรักษา ({editingVisit.student_name})
              </h3>
              <button
                type="button"
                onClick={() => setEditingVisit(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">วันที่เข้าตรวจ</label>
                  <input
                    type="date"
                    required
                    value={editingVisit.visit_date}
                    onChange={(e) => setEditingVisit({ ...editingVisit, visit_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">เวลาที่เข้าตรวจ</label>
                  <input
                    type="time"
                    required
                    value={editingVisit.visit_time}
                    onChange={(e) => setEditingVisit({ ...editingVisit, visit_time: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">อุณหภูมิร่างกาย (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="34"
                    max="43"
                    value={editingVisit.body_temperature ?? ''}
                    onChange={(e) => setEditingVisit({
                      ...editingVisit,
                      body_temperature: e.target.value ? parseFloat(e.target.value) : undefined,
                    })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">ระดับความรุนแรง</label>
                  <select
                    value={editingVisit.severity_level}
                    onChange={(e) => setEditingVisit({ ...editingVisit, severity_level: e.target.value as SeverityLevel })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="mild">เล็กน้อย</option>
                    <option value="moderate">ปานกลาง</option>
                    <option value="severe">รุนแรง</option>
                    <option value="emergency">ฉุกเฉิน</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">รายละเอียดอาการ</label>
                <textarea
                  rows={2}
                  required
                  value={editingVisit.symptom_detail}
                  onChange={(e) => setEditingVisit({ ...editingVisit, symptom_detail: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">บริเวณที่มีอาการ</label>
                <input
                  type="text"
                  value={editingVisit.affected_area || ''}
                  onChange={(e) => setEditingVisit({ ...editingVisit, affected_area: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">การปฐมพยาบาล</label>
                <input
                  type="text"
                  value={editingVisit.first_aid_detail || ''}
                  onChange={(e) => setEditingVisit({ ...editingVisit, first_aid_detail: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">ยาที่ให้</label>
                  <input
                    type="text"
                    value={editingVisit.medicine_detail || ''}
                    onChange={(e) => setEditingVisit({ ...editingVisit, medicine_detail: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">จำนวนที่จ่าย</label>
                  <input
                    type="text"
                    value={editingVisit.medicine_quantity || ''}
                    onChange={(e) => setEditingVisit({ ...editingVisit, medicine_quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">ผลการดูแล</label>
                <select
                  value={editingVisit.treatment_result}
                  onChange={(e) => setEditingVisit({ ...editingVisit, treatment_result: e.target.value as TreatmentResult })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value="return_to_class">กลับเข้าห้องเรียน</option>
                  <option value="rest_in_infirmary">พักสังเกตอาการที่ห้องพยาบาล</option>
                  <option value="contact_parent">ติดต่อผู้ปกครอง</option>
                  <option value="parent_pickup">ผู้ปกครองมารับกลับบ้าน</option>
                  <option value="refer_to_hospital">ส่งต่อสถานพยาบาล</option>
                  <option value="other">อื่น ๆ</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">หมายเหตุเพิ่มเติม</label>
                <input
                  type="text"
                  value={editingVisit.additional_note || ''}
                  onChange={(e) => setEditingVisit({ ...editingVisit, additional_note: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
                การแก้ไขข้อมูลจะถูกบันทึกใน Audit Log เพื่อความโปร่งใสและตรวจสอบได้
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setEditingVisit(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                บันทึกการแก้ไข
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingVisit && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 animate-in zoom-in-95 duration-100">
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center mb-3">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="font-heading font-bold text-center text-slate-900 text-base mb-1">
              ยืนยันการลบรายการ?
            </h3>
            <p className="text-xs text-slate-500 text-center mb-4">
              คุณกำลังจะลบรายการของ <strong>{deletingVisit.student_name}</strong> วันที่ {deletingVisit.visit_date} การกระทำนี้ไม่สามารถย้อนกลับได้ และจะถูกบันทึกใน Audit Log
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => setDeletingVisit(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT INDIVIDUAL LIFETIME HISTORY MODAL (ALL FIELDS FOR EACH VISIT) */}
      {studentHistoryModalId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6 max-h-[88vh] flex flex-col animate-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-blue-600" />
                <h3 className="font-heading font-bold text-slate-900 text-base">
                  ประวัติสุขภาพและเข้าห้องพยาบาลรายบุคคล (ครบทุกรายการที่บันทึก)
                </h3>
              </div>
              <button
                onClick={() => setStudentHistoryModalId(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {studentProfile && (
              <div className="my-3 p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shrink-0">
                <div className="space-y-1">
                  <div className="font-bold text-slate-900 text-sm">
                    {studentProfile.title}{studentProfile.first_name} {studentProfile.last_name}
                  </div>
                  <div className="text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                    <span>เลขประจำตัว: <strong>{studentProfile.student_code}</strong></span>
                    <span>ชั้น: <strong>{studentProfile.classroom_name}</strong></span>
                    {studentProfile.blood_group && <span>กรุ๊ปเลือด: <strong>{studentProfile.blood_group}</strong></span>}
                    {studentProfile.parent_name && <span>ผู้ปกครอง: {studentProfile.parent_name} ({studentProfile.emergency_phone || '-'})</span>}
                  </div>
                  {(studentProfile.congenital_disease || studentProfile.drug_allergy) && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {studentProfile.congenital_disease && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium text-[11px]">
                          โรคประจำตัว: {studentProfile.congenital_disease}
                        </span>
                      )}
                      {studentProfile.drug_allergy && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold text-[11px]">
                          แพ้ยา/อาหาร: {studentProfile.drug_allergy}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span className="text-slate-500 block">เข้าห้องพยาบาลรวม</span>
                  <strong className="text-lg font-mono text-blue-700">{studentHistoryVisits.length} ครั้ง</strong>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {studentHistoryVisits.length > 0 ? (
                studentHistoryVisits.map((v, i) => {
                  const severity = getSeverityBadge(v.severity_level);
                  const outcome = getTreatmentResultLabel(v.treatment_result);
                  const symptomTags = getSymptomList(v);

                  return (
                    <div key={v.id} className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors text-xs space-y-2.5 bg-slate-50/40">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-white bg-blue-600 px-2 py-0.5 rounded font-mono">
                            ครั้งที่ {studentHistoryVisits.length - i}
                          </span>
                          {symptomTags.map((tag, idx) => (
                            <span key={idx} className="font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                              {tag}
                            </span>
                          ))}
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-medium ${severity.cls}`}>
                            ระดับ: {severity.label}
                          </span>
                          {v.body_temperature !== undefined && (
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono font-semibold text-slate-700">
                              🌡 {v.body_temperature} °C
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-slate-500 text-[11px] font-medium">
                          {v.visit_date} เวลา {v.visit_time} น.
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-slate-400 block">รายละเอียดอาการ:</span>
                          <p className="text-slate-800 font-medium whitespace-pre-wrap">{v.symptom_detail}</p>
                          {v.affected_area && (
                            <p className="text-slate-500 mt-0.5">บริเวณที่มีอาการ: <span className="text-slate-800">{v.affected_area}</span></p>
                          )}
                        </div>

                        <div>
                          <span className="text-slate-400 block">การปฐมพยาบาล / บริการพยาบาล:</span>
                          {v.first_aid_services && v.first_aid_services.length > 0 && (
                            <div className="flex flex-wrap gap-1 my-0.5">
                              {v.first_aid_services.map((srv, idx) => (
                                <span key={idx} className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px]">
                                  ✓ {srv}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="text-slate-700 whitespace-pre-wrap">{v.first_aid_detail || '-'}</p>
                        </div>
                      </div>

                      {/* Medicines & Outcomes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-200/60">
                        <div>
                          <span className="text-slate-400 block">ยาและเวชภัณฑ์ที่จ่าย:</span>
                          {v.medicines_dispensed && v.medicines_dispensed.length > 0 ? (
                            <ul className="space-y-0.5 mt-0.5">
                              {v.medicines_dispensed.map((med, idx) => (
                                <li key={idx} className="text-emerald-800 font-medium">
                                  • {med.name} ({med.quantity})
                                </li>
                              ))}
                            </ul>
                          ) : v.medicine_detail ? (
                            <span className="text-emerald-800 font-medium">{v.medicine_detail} ({v.medicine_quantity || '-'})</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </div>

                        <div>
                          <span className="text-slate-400 block">ผลการดูแลและหมายเหตุ:</span>
                          <span className={`inline-block mt-0.5 px-2 py-0.5 rounded border font-semibold text-[11px] ${outcome.cls}`}>
                            {outcome.label}
                          </span>
                          {v.additional_outcomes && v.additional_outcomes.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {v.additional_outcomes.map((o, idx) => (
                                <span key={idx} className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px]">
                                  ✓ {o}
                                </span>
                              ))}
                            </div>
                          )}
                          {v.additional_note && (
                            <p className="text-slate-600 mt-1 whitespace-pre-wrap">หมายเหตุ: {v.additional_note}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-200/60">
                        <span>ผู้บันทึก: <strong className="text-slate-700">{v.recorded_by}</strong></span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  ไม่พบประวัติการเข้าห้องพยาบาลของนักเรียนคนนี้
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end shrink-0">
              <button
                onClick={() => setStudentHistoryModalId(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
