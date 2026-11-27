import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Search, 
  Plus, 
  Upload, 
  Download, 
  FileSpreadsheet, 
  Users, 
  Edit2, 
  Phone, 
  UserPlus, 
  AlertCircle, 
  CheckCircle2, 
  X, 
  ChevronRight, 
  ChevronLeft,
  FileText,
  AlertTriangle,
  MoveRight,
  ShieldAlert
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Classroom, GradeLevel, Student, StudentStatus, UserProfile } from '../../types';
import { dataService } from '../../services/dataService';

interface StudentDatabaseViewProps {
  currentUser: UserProfile;
  onViewStudentHistory?: (studentId: string) => void;
}

export const StudentDatabaseView: React.FC<StudentDatabaseViewProps> = ({
  currentUser,
  onViewStudentHistory,
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedClassroom, setSelectedClassroom] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('active');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modals
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [transferStudent, setTransferStudent] = useState<Student | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Import Wizard State (7 Steps as requested in Section 7)
  const [importStep, setImportStep] = useState<number>(1);
  const [importRawRows, setImportRawRows] = useState<any[]>([]);
  const [importHeaders, setImportHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<{
    student_code: string;
    first_name: string;
    last_name: string;
    grade_level: string;
    classroom_name: string;
    citizen_id: string;
    emergency_phone: string;
    parent_name: string;
    birth_date: string;
  }>({
    student_code: '',
    first_name: '',
    last_name: '',
    grade_level: '',
    classroom_name: '',
    citizen_id: '',
    emergency_phone: '',
    parent_name: '',
    birth_date: '',
  });
  const [validatedData, setValidatedData] = useState<{
    validRows: Student[];
    errorRows: { row: number; data: any; errors: string[] }[];
  }>({ validRows: [], errorRows: [] });
  const [importSummary, setImportSummary] = useState<{ imported: number; updated: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [sList, cList] = await Promise.all([
        dataService.getStudents(),
        Promise.resolve(dataService.getClassrooms()),
      ]);
      setStudents(sList);
      setClassrooms(cList);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // Filtered Students
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery = !q || (
        s.student_code.toLowerCase().includes(q) ||
        s.first_name.toLowerCase().includes(q) ||
        s.last_name.toLowerCase().includes(q) ||
        `${s.title}${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
        (s.parent_name && s.parent_name.toLowerCase().includes(q))
      );

      const matchGrade = selectedGrade === 'all' || s.grade_level === selectedGrade;
      const matchRoom = selectedClassroom === 'all' || s.classroom_id === selectedClassroom;
      const matchStatus = selectedStatus === 'all' || s.status === selectedStatus;

      return matchQuery && matchGrade && matchRoom && matchStatus;
    });
  }, [students, searchQuery, selectedGrade, selectedClassroom, selectedStatus]);

  // Paginated Slices
  const totalPages = Math.ceil(filteredStudents.length / pageSize) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, currentPage, pageSize]);

  // Save Add / Edit Student
  const handleSaveStudent = async (studentData: Student) => {
    try {
      await dataService.saveStudent(studentData);
      setEditingStudent(null);
      setIsAddModalOpen(false);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  // Transfer Classroom
  const handleTransferSubmit = async (newClassroomId: string) => {
    if (!transferStudent) return;
    const targetRoom = classrooms.find((c) => c.id === newClassroomId);
    if (!targetRoom) return;

    const updated: Student = {
      ...transferStudent,
      classroom_id: targetRoom.id,
      classroom_name: targetRoom.classroom_name,
      grade_level: targetRoom.grade_level,
    };

    await dataService.saveStudent(updated);
    setTransferStudent(null);
    await loadData();
  };

  // Export to Excel
  const handleExportExcel = () => {
    const exportRows = filteredStudents.map((s, idx) => ({
      'ลำดับ': idx + 1,
      'เลขประจำตัว': s.student_code,
      'เลขประจำตัวประชาชน': s.citizen_id || '-',
      'คำนำหน้า': s.title,
      'ชื่อ': s.first_name,
      'นามสกุล': s.last_name,
      'ระดับชั้น': s.grade_level,
      'ห้องเรียน': s.classroom_name || s.grade_level,
      'วันเกิด': s.birth_date || '-',
      'ชื่อผู้ปกครอง': s.parent_name || '-',
      'เบอร์ติดต่อฉุกเฉิน': s.emergency_phone || '-',
      'โรคประจำตัว': s.congenital_disease || 'ไม่มี',
      'ประวัติแพ้ยา': s.drug_allergy || 'ไม่มี',
      'กลุ่มเลือด': s.blood_group || '-',
      'สถานะ': s.status === 'active' ? 'กำลังศึกษา' : 'จำหน่าย/ย้าย',
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อนักเรียน');
    XLSX.writeFile(wb, `WMA_Students_WatMaiAmataros_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // --- Step 1: File Upload Handler ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (data.length < 2) {
          alert('ไฟล์ไม่มีข้อมูลหรือมีเพียงแถวหัวตาราง');
          return;
        }

        const headers = (data[0] as string[]).map((h) => String(h || '').trim());
        const rows = data.slice(1).map((row: any) => {
          const obj: any = {};
          headers.forEach((h, i) => {
            obj[h] = row[i] !== undefined ? String(row[i]).trim() : '';
          });
          return obj;
        });

        setImportHeaders(headers);
        setImportRawRows(rows);

        // Auto guess mapping
        const autoMap = { ...columnMapping };
        headers.forEach((h) => {
          const lower = h.toLowerCase();
          if (lower.includes('ประจำตัว') || lower.includes('code') || lower.includes('id') || lower.includes('รหัส')) {
            if (!lower.includes('ประชาชน')) autoMap.student_code = h;
          }
          if (lower.includes('ประชาชน') || lower.includes('citizen')) autoMap.citizen_id = h;
          if (lower.includes('ชื่อ') && !lower.includes('สกุล') && !lower.includes('ปกครอง')) autoMap.first_name = h;
          if (lower.includes('สกุล') && !lower.includes('ปกครอง')) autoMap.last_name = h;
          if (lower.includes('ชั้น') || lower.includes('grade')) autoMap.grade_level = h;
          if (lower.includes('ห้อง') || lower.includes('room')) autoMap.classroom_name = h;
          if (lower.includes('โทร') || lower.includes('phone') || lower.includes('ฉุกเฉิน')) autoMap.emergency_phone = h;
          if (lower.includes('ปกครอง') || lower.includes('parent')) autoMap.parent_name = h;
          if (lower.includes('เกิด') || lower.includes('birth')) autoMap.birth_date = h;
        });
        setColumnMapping(autoMap);

        // Move to Step 2
        setImportStep(2);
      } catch (err) {
        alert('เกิดข้อผิดพลาดในการอ่านไฟล์: ' + String(err));
      }
    };
    reader.readAsBinaryString(file);
  };

  // --- Step 4 & 5: Validate Mapped Data ---
  const handleValidateImport = () => {
    const validRows: Student[] = [];
    const errorRows: { row: number; data: any; errors: string[] }[] = [];

    const existingCodes = new Set(students.map((s) => s.student_code.trim()));

    importRawRows.forEach((row, index) => {
      const errors: string[] = [];
      const code = columnMapping.student_code ? row[columnMapping.student_code] : '';
      const fname = columnMapping.first_name ? row[columnMapping.first_name] : '';
      const lname = columnMapping.last_name ? row[columnMapping.last_name] : '-';
      const grade = columnMapping.grade_level ? row[columnMapping.grade_level] : 'ป.1';
      const cname = columnMapping.classroom_name ? row[columnMapping.classroom_name] : `${grade}/1`;

      if (!code) errors.push('ไม่มีเลขประจำตัวนักเรียน');
      if (!fname) errors.push('ไม่มีชื่อนักเรียน');

      // Check valid grade
      const validGrades: GradeLevel[] = ['ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
      const matchedGrade = validGrades.find((g) => grade.includes(g)) || 'ป.1';

      if (errors.length > 0) {
        errorRows.push({ row: index + 2, data: row, errors });
      } else {
        const studentObj: Student = {
          id: `std-${code}`,
          student_code: code,
          citizen_id: columnMapping.citizen_id ? row[columnMapping.citizen_id] : undefined,
          title: fname.startsWith('ด.ญ.') ? 'ด.ญ.' : fname.startsWith('ด.ช.') ? 'ด.ช.' : 'ด.ช.',
          first_name: fname.replace(/^(ด\.ช\.|ด\.ญ\.)\s*/, ''),
          last_name: lname,
          grade_level: matchedGrade,
          classroom_id: `c-${matchedGrade.replace('.', '')}-1`,
          classroom_name: cname || `${matchedGrade}/1`,
          academic_year_id: 'ay-2569',
          birth_date: columnMapping.birth_date ? row[columnMapping.birth_date] : undefined,
          parent_name: columnMapping.parent_name ? row[columnMapping.parent_name] : undefined,
          emergency_phone: columnMapping.emergency_phone ? row[columnMapping.emergency_phone] : undefined,
          status: 'active',
          created_at: new Date().toISOString(),
        };
        validRows.push(studentObj);
      }
    });

    setValidatedData({ validRows, errorRows });
    setImportStep(5);
  };

  // --- Step 7: Final Execution of Import ---
  const handleExecuteImport = async () => {
    if (validatedData.validRows.length === 0) return;
    try {
      const summary = await dataService.batchImportStudents(validatedData.validRows);
      setImportSummary(summary);
      setImportStep(7);
      await loadData();
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการนำเข้า: ' + String(err));
    }
  };

  const resetImportWizard = () => {
    setImportStep(1);
    setImportRawRows([]);
    setImportHeaders([]);
    setValidatedData({ validRows: [], errorRows: [] });
    setImportSummary(null);
    setIsImportModalOpen(false);
  };

  return (
    <div className="space-y-6">

      {/* Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
            ฐานข้อมูลนักเรียน
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
            โรงเรียนวัดใหม่อมตรส · ปีการศึกษา 2569 (ข้อมูลนักเรียนทั้งหมด {students.length} คน)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['admin', 'nurse'].includes(currentUser.role) && (
            <>
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0"
              >
                <Upload className="w-4 h-4 text-blue-600" />
                <span>นำเข้า Excel / CSV</span>
              </button>

              <button
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>เพิ่มนักเรียนใหม่</span>
              </button>
            </>
          )}

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0"
            title="ส่งออกรายชื่อนักเรียนเป็น Excel"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">ส่งออก</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ค้นหาชื่อ, นามสกุล, หรือเลขประจำตัว (เช่น 6169, 6200, 6158)..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
            />
          </div>

          <div>
            <select
              value={selectedGrade}
              onChange={(e) => {
                setSelectedGrade(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-blue-500"
            >
              <option value="all">ทุกระดับชั้น (ป.1 - ป.6)</option>
              <option value="ป.1">ชั้น ป.1 (17 คน)</option>
              <option value="ป.2">ชั้น ป.2 (8 คน)</option>
              <option value="ป.3">ชั้น ป.3 (14 คน)</option>
              <option value="ป.4">ชั้น ป.4 (5 คน)</option>
              <option value="ป.5">ชั้น ป.5 (3 คน)</option>
              <option value="ป.6">ชั้น ป.6 (8 คน)</option>
            </select>
          </div>

          <div>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-blue-500"
            >
              <option value="all">สถานะทั้งหมด</option>
              <option value="active">กำลังศึกษา (Active)</option>
              <option value="graduated">สำเร็จการศึกษา</option>
              <option value="transferred">ย้ายสถานศึกษา</option>
            </select>
          </div>

        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 font-mono tabular-nums">
          <span>พบ <strong>{filteredStudents.length}</strong> คน</span>
          <span>หน้า {currentPage} จาก {totalPages}</span>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <th className="py-3 px-3 w-12 text-center">ลำดับ</th>
                <th className="py-3 px-3 whitespace-nowrap">เลขประจำตัว</th>
                <th className="py-3 px-3 whitespace-nowrap">เลขบัตรประชาชน</th>
                <th className="py-3 px-3 whitespace-nowrap">ชื่อ - นามสกุล</th>
                <th className="py-3 px-3 whitespace-nowrap">ระดับชั้น/ห้อง</th>
                <th className="py-3 px-3 whitespace-nowrap">วันเกิด</th>
                <th className="py-3 px-3 whitespace-nowrap">ผู้ปกครอง / เบอร์ติดต่อ</th>
                <th className="py-3 px-3 whitespace-nowrap">โรคประจำตัว</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedStudents.map((s, idx) => {
                const rowNum = (currentPage - 1) * pageSize + idx + 1;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 text-center text-slate-400 font-mono tabular-nums">
                      {rowNum}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                      {s.student_code}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500 text-[11px] whitespace-nowrap">
                      {s.citizen_id || '-'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {s.title}{s.first_name} {s.last_name}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-800">
                        {s.classroom_name || s.grade_level}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {s.birth_date || '-'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="text-slate-800">{s.parent_name || '-'}</div>
                      {s.emergency_phone && (
                        <div className="text-[11px] text-emerald-700 font-mono flex items-center gap-1">
                          <Phone className="w-3 h-3 inline" />
                          {s.emergency_phone}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {s.congenital_disease ? (
                        <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded text-[11px] font-medium border border-amber-200">
                          {s.congenital_disease}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {onViewStudentHistory && (
                          <button
                            onClick={() => onViewStudentHistory(s.id)}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded text-[11px] font-medium"
                            title="ดูประวัติการเข้าห้องพยาบาล"
                          >
                            ประวัติรักษา
                          </button>
                        )}
                        {['admin', 'nurse'].includes(currentUser.role) && (
                          <>
                            <button
                              onClick={() => setTransferStudent(s)}
                              className="p-1 text-slate-500 hover:text-purple-600 hover:bg-slate-100 rounded"
                              title="ย้ายห้องเรียน / เปลี่ยนชั้น"
                            >
                              <MoveRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingStudent(s)}
                              className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded"
                              title="แก้ไขข้อมูลนักเรียน"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {paginatedStudents.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400">
                    <div className="max-w-sm mx-auto text-center space-y-2">
                      <p className="text-sm font-semibold text-slate-700">
                        {students.length === 0 ? 'ยังไม่มีข้อมูลนักเรียนในระบบ' : 'ไม่พบข้อมูลนักเรียนที่ตรงตามเงื่อนไขการค้นหา'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {students.length === 0 
                          ? 'พร้อมสำหรับการนำเข้ารายชื่อนักเรียนจริง หรือโหลดข้อมูล 55 คน จากเอกสารโรงเรียน'
                          : 'ลองปรับเปลี่ยนคำค้นหา หรือล้างตัวกรอง'}
                      </p>
                      {students.length === 0 && ['admin', 'nurse'].includes(currentUser.role) && (
                        <div className="flex items-center justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setIsImportModalOpen(true)}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                          >
                            นำเข้าไฟล์ Excel / CSV
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              dataService.restoreSchoolStudents2569();
                              await loadData();
                            }}
                            className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-medium"
                          >
                            โหลดรายชื่อ 55 คน (ปี 2569)
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>แสดงแถวต่อหน้า:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
            >
              <option value={15}>15</option>
              <option value={30}>30</option>
              <option value={60}>60</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono tabular-nums">
              {currentPage} / {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ADD / EDIT STUDENT MODAL */}
      {(isAddModalOpen || editingStudent) && (
        <StudentFormModal
          student={editingStudent}
          classrooms={classrooms}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingStudent(null);
          }}
          onSave={handleSaveStudent}
        />
      )}

      {/* TRANSFER CLASSROOM MODAL */}
      {transferStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 animate-in zoom-in-95">
            <h3 className="font-heading font-bold text-slate-900 text-base mb-1">
              ย้ายห้องเรียน / ปรับชั้นเรียน
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              นักเรียน: <strong>{transferStudent.title}{transferStudent.first_name} {transferStudent.last_name}</strong> (ปัจจุบัน: {transferStudent.classroom_name})
            </p>

            <div className="space-y-3 text-xs mb-4">
              <label className="block text-slate-700 font-medium">เลือกห้องเรียนปลายทาง</label>
              <select
                defaultValue={transferStudent.classroom_id}
                id="transferRoomSelect"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              >
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.classroom_name} ({c.grade_level})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setTransferStudent(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => {
                  const select = document.getElementById('transferRoomSelect') as HTMLSelectElement;
                  if (select) handleTransferSubmit(select.value);
                }}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold"
              >
                ยืนยันการย้ายห้อง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7-STEP EXCEL & CSV IMPORT WIZARD MODAL */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6 max-h-[90vh] flex flex-col animate-in zoom-in-95">
            
            {/* Modal Title & Step Progress Bar */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-bold text-slate-900 text-base">
                  ระบบนำเข้าข้อมูลนักเรียน (Import Wizard)
                </h3>
                <p className="text-xs text-slate-500">
                  ขั้นตอนที่ {importStep} จาก 7 ขั้นตอนตามมาตรฐานความปลอดภัยข้อมูล
                </p>
              </div>
              <button onClick={resetImportWizard} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stepper indicator */}
            <div className="flex items-center justify-between py-3 px-2 border-b border-slate-100 text-[11px] font-medium overflow-x-auto gap-2">
              {[
                '1. เลือกไฟล์',
                '2. ดูตัวอย่าง',
                '3. จับคู่คอลัมน์',
                '4. ตรวจสอบข้อมูล',
                '5. สรุปความถูกต้อง',
                '6. ยืนยันการนำเข้า',
                '7. บันทึกผล',
              ].map((name, index) => {
                const sNum = index + 1;
                const isCurrent = importStep === sNum;
                const isDone = importStep > sNum;
                return (
                  <span
                    key={name}
                    className={`whitespace-nowrap px-2 py-0.5 rounded ${
                      isCurrent
                        ? 'bg-blue-600 text-white font-bold'
                        : isDone
                        ? 'text-emerald-700 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {name}
                  </span>
                );
              })}
            </div>

            {/* Step Body */}
            <div className="flex-1 overflow-y-auto py-4">

              {/* STEP 1: Select File */}
              {importStep === 1 && (
                <div className="text-center py-8 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
                    <FileSpreadsheet className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-base font-semibold text-slate-900">
                      เลือกไฟล์ Excel (.xlsx, .xls) หรือ CSV
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      รองรับไฟล์รายชื่อนักเรียนจากระบบ SGS, DMC หรือไฟล์ Excel ทั่วไปของโรงเรียน
                    </p>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".xlsx, .xls, .csv"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                  >
                    เลือกไฟล์จากคอมพิวเตอร์
                  </button>
                </div>
              )}

              {/* STEP 2: Preview Raw Data */}
              {importStep === 2 && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-800">
                      พบข้อมูลทั้งหมด {importRawRows.length} แถว (แสดงตัวอย่าง 5 แถวแรก)
                    </span>
                    <span className="text-slate-400 font-mono">คอลัมน์: {importHeaders.join(', ')}</span>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          {importHeaders.map((h) => (
                            <th key={h} className="p-2 whitespace-nowrap text-slate-600">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {importRawRows.slice(0, 5).map((row, i) => (
                          <tr key={i}>
                            {importHeaders.map((h) => (
                              <td key={h} className="p-2 whitespace-nowrap text-slate-700">{row[h]}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* STEP 3: Column Mapping */}
              {importStep === 3 && (
                <div className="space-y-4 text-xs">
                  <p className="text-slate-600">
                    จับคู่หัวคอลัมน์จากไฟล์ Excel ของท่านให้ตรงกับฟิลด์ของระบบ WMA SCHOOL HEALTH
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        เลขประจำตัวนักเรียน <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={columnMapping.student_code}
                        onChange={(e) => setColumnMapping({ ...columnMapping, student_code: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                      >
                        <option value="">-- เลือกคอลัมน์ --</option>
                        {importHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        ชื่อนักเรียน <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={columnMapping.first_name}
                        onChange={(e) => setColumnMapping({ ...columnMapping, first_name: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                      >
                        <option value="">-- เลือกคอลัมน์ --</option>
                        {importHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">นามสกุล</label>
                      <select
                        value={columnMapping.last_name}
                        onChange={(e) => setColumnMapping({ ...columnMapping, last_name: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                      >
                        <option value="">-- เลือกคอลัมน์ --</option>
                        {importHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">ระดับชั้น (ป.1 - ป.6)</label>
                      <select
                        value={columnMapping.grade_level}
                        onChange={(e) => setColumnMapping({ ...columnMapping, grade_level: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                      >
                        <option value="">-- เลือกคอลัมน์ --</option>
                        {importHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">ห้องเรียน (เช่น ป.1/1)</label>
                      <select
                        value={columnMapping.classroom_name}
                        onChange={(e) => setColumnMapping({ ...columnMapping, classroom_name: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                      >
                        <option value="">-- เลือกคอลัมน์ --</option>
                        {importHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">เลขประจำตัวประชาชน</label>
                      <select
                        value={columnMapping.citizen_id}
                        onChange={(e) => setColumnMapping({ ...columnMapping, citizen_id: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                      >
                        <option value="">-- เลือกคอลัมน์ --</option>
                        {importHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4 & 5: Summary Validation Count */}
              {importStep === 5 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-3xl font-bold font-mono text-emerald-700">
                        {validatedData.validRows.length}
                      </span>
                      <p className="text-xs font-semibold text-emerald-800 mt-1">
                        ข้อมูลถูกต้องและพร้อมนำเข้า (คน)
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                      <span className="text-3xl font-bold font-mono text-rose-700">
                        {validatedData.errorRows.length}
                      </span>
                      <p className="text-xs font-semibold text-rose-800 mt-1">
                        ข้อมูลไม่สมบูรณ์ / มีข้อผิดพลาด (แถว)
                      </p>
                    </div>
                  </div>

                  {validatedData.errorRows.length > 0 && (
                    <div className="border border-rose-200 rounded-lg p-3 bg-rose-50/50 text-xs">
                      <span className="font-semibold text-rose-900 block mb-1">
                        รายการข้อผิดพลาดที่พบ (จะถูกข้ามการนำเข้า):
                      </span>
                      <ul className="list-disc list-inside space-y-1 text-rose-800 text-[11px]">
                        {validatedData.errorRows.slice(0, 5).map((err, i) => (
                          <li key={i}>
                            แถวที่ {err.row}: {err.errors.join(', ')}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 6: Confirmation */}
              {importStep === 6 && (
                <div className="p-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 mx-auto flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900">
                    ยืนยันการนำเข้าข้อมูลนักเรียน {validatedData.validRows.length} คน?
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    ข้อมูลจะถูกบันทึกลงในฐานข้อมูลนักเรียนของโรงเรียนวัดใหม่อมตรส หากมีเลขประจำตัวซ้ำ ระบบจะทำการอัปเดตข้อมูลให้เป็นปัจจุบัน
                  </p>
                </div>
              )}

              {/* STEP 7: Completed */}
              {importStep === 7 && importSummary && (
                <div className="p-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900">
                    นำเข้าข้อมูลนักเรียนสำเร็จเรียบร้อย
                  </h4>
                  <p className="text-xs text-slate-600">
                    เพิ่มนักเรียนใหม่: <strong>{importSummary.imported}</strong> คน · อัปเดตข้อมูลเดิม: <strong>{importSummary.updated}</strong> คน
                  </p>
                </div>
              )}

            </div>

            {/* Footer Navigation */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              {importStep > 1 && importStep < 7 ? (
                <button
                  type="button"
                  onClick={() => setImportStep((s) => s - 1)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  &larr; ย้อนกลับ
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                {importStep === 2 && (
                  <button
                    type="button"
                    onClick={() => setImportStep(3)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
                  >
                    ต่อไป: จับคู่คอลัมน์ &rarr;
                  </button>
                )}
                {importStep === 3 && (
                  <button
                    type="button"
                    onClick={handleValidateImport}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
                  >
                    ตรวจสอบข้อมูล &rarr;
                  </button>
                )}
                {importStep === 5 && (
                  <button
                    type="button"
                    disabled={validatedData.validRows.length === 0}
                    onClick={() => setImportStep(6)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                  >
                    ต่อไป: ยืนยันการนำเข้า &rarr;
                  </button>
                )}
                {importStep === 6 && (
                  <button
                    type="button"
                    onClick={handleExecuteImport}
                    className="px-5 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700"
                  >
                    เริ่มบันทึกข้อมูลลงฐานข้อมูล
                  </button>
                )}
                {importStep === 7 && (
                  <button
                    type="button"
                    onClick={resetImportWizard}
                    className="px-5 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800"
                  >
                    เสร็จสิ้น
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

// Modal Component for Adding/Editing a Student
interface StudentFormModalProps {
  student: Student | null;
  classrooms: Classroom[];
  onClose: () => void;
  onSave: (student: Student) => void;
}

const StudentFormModal: React.FC<StudentFormModalProps> = ({
  student,
  classrooms,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<Student>(() => {
    if (student) return student;
    return {
      id: '',
      student_code: '',
      citizen_id: '',
      title: 'ด.ช.',
      first_name: '',
      last_name: '',
      grade_level: 'ป.1',
      classroom_id: 'c-p1-1',
      classroom_name: 'ป.1/1',
      academic_year_id: 'ay-2569',
      birth_date: '',
      parent_name: '',
      emergency_phone: '',
      congenital_disease: '',
      drug_allergy: '',
      blood_group: '',
      status: 'active',
      created_at: new Date().toISOString(),
    };
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.student_code.trim() || !formData.first_name.trim()) {
      alert('กรุณากรอกเลขประจำตัวและชื่อนักเรียน');
      return;
    }
    const room = classrooms.find((c) => c.id === formData.classroom_id);
    const prepared: Student = {
      ...formData,
      classroom_name: room ? room.classroom_name : formData.grade_level,
      grade_level: room ? room.grade_level : formData.grade_level,
    };
    onSave(prepared);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 animate-in zoom-in-95 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-heading font-bold text-slate-900 text-base">
            {student ? 'แก้ไขข้อมูลนักเรียน' : 'เพิ่มข้อมูลนักเรียนใหม่'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">
              เลขประจำตัวนักเรียน <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="เช่น 6169"
              value={formData.student_code}
              onChange={(e) => setFormData({ ...formData, student_code: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">เลขประจำตัวประชาชน</label>
            <input
              type="text"
              placeholder="13 หลัก หรือ G-Code"
              value={formData.citizen_id || ''}
              onChange={(e) => setFormData({ ...formData, citizen_id: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="col-span-2 grid grid-cols-4 gap-2">
            <div>
              <label className="block text-slate-700 font-medium mb-1">คำนำหน้า</label>
              <select
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="ด.ช.">ด.ช.</option>
                <option value="ด.ญ.">ด.ญ.</option>
                <option value="นาย">นาย</option>
                <option value="น.ส.">น.ส.</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-slate-700 font-medium mb-1">
                ชื่อ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-medium mb-1">นามสกุล</label>
              <input
                type="text"
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">ห้องเรียน</label>
            <select
              value={formData.classroom_id}
              onChange={(e) => setFormData({ ...formData, classroom_id: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>{c.classroom_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">วันเกิด</label>
            <input
              type="text"
              placeholder="เช่น 5 มิ.ย. 2562"
              value={formData.birth_date || ''}
              onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">ชื่อผู้ปกครอง</label>
            <input
              type="text"
              value={formData.parent_name || ''}
              onChange={(e) => setFormData({ ...formData, parent_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">เบอร์ติดต่อฉุกเฉิน</label>
            <input
              type="text"
              placeholder="เช่น 081-422-9011"
              value={formData.emergency_phone || ''}
              onChange={(e) => setFormData({ ...formData, emergency_phone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">โรคประจำตัว</label>
            <input
              type="text"
              placeholder="เช่น โรคหอบหืด"
              value={formData.congenital_disease || ''}
              onChange={(e) => setFormData({ ...formData, congenital_disease: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">กลุ่มเลือด</label>
            <select
              value={formData.blood_group || ''}
              onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">ไม่ระบุ</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="AB">AB</option>
              <option value="O">O</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-lg text-xs hover:bg-slate-50"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
          >
            บันทึกข้อมูล
          </button>
        </div>
      </form>
    </div>
  );
};
