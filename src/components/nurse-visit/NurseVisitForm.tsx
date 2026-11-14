import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Search, 
  User, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Calendar, 
  HeartPulse, 
  Pill, 
  Thermometer, 
  RotateCcw, 
  Save, 
  Printer, 
  Eye, 
  Phone, 
  FileCheck,
  AlertTriangle,
  X,
  Check,
  Plus,
  Trash2
} from 'lucide-react';
import { 
  GradeLevel, 
  MedicineItem, 
  NurseVisit, 
  SeverityLevel, 
  Student, 
  SymptomCategory, 
  TreatmentResult, 
  UserProfile,
  DispensedMedicine
} from '../../types';
import { dataService } from '../../services/dataService';
import { printElementOnly } from '../../utils/printHelper';

export const FIRST_AID_SERVICES = [
  { id: 'fa-bed', name: 'นอนพักเตียงพยาบาล', icon: '🛏️', desc: 'พักสังเกตอาการในห้องพยาบาล' },
  { id: 'fa-cold', name: 'ประคบเย็น (Cold Pack)', icon: '🧊', desc: 'ลดบวม ฟกช้ำ หรือปวดศีรษะ' },
  { id: 'fa-hot', name: 'ประคบร้อน (Hot Pack)', icon: '♨️', desc: 'คลายกล้ามเนื้อ หรือปวดท้อง' },
  { id: 'fa-wound', name: 'ล้างแผล / ทำแผล / ใส่ยา', icon: '🩹', desc: 'ล้างน้ำเกลือ NSS ทาเบตาดีน' },
  { id: 'fa-plaster', name: 'ปิดพลาสเตอร์ยา / พันผ้าก๊อซ', icon: '🩹', desc: 'ปิดปกป้องบาดแผล' },
  { id: 'fa-sponge', name: 'เช็ดตัวลดไข้', icon: '💧', desc: 'ใช้น้ำเช็ดตัวลดอุณหภูมิร่างกาย' },
  { id: 'fa-vitals', name: 'ตรวจวัดไข้ / สัญญาณชีพ', icon: '🌡️', desc: 'วัดอุณหภูมิ สังเกตอาการ' },
  { id: 'fa-ors', name: 'ชงผงเกลือแร่ ORS ให้ดื่ม', icon: '🥤', desc: 'ชดเชยน้ำ/เกลือแร่' },
  { id: 'fa-med', name: 'จ่ายยารับประทาน', icon: '💊', desc: 'ให้ยาตามอาการ' },
  { id: 'fa-teacher', name: 'ประสานงานแจ้งครูประจำชั้น', icon: '👩‍🏫', desc: 'แจ้งครูเพื่อติดตามอาการ' },
  { id: 'fa-parent', name: 'โทรศัพท์แจ้งผู้ปกครอง', icon: '☎️', desc: 'แจ้งอาการให้ผู้ปกครองทราบ' },
];

export const CARE_OUTCOME_TAGS = [
  'โทรแจ้งผู้ปกครองรับทราบแล้ว',
  'ผู้ปกครองมารับกลับบ้าน',
  'ครูประจำชั้นมารับกลับห้องเรียน',
  'สังเกตอาการต่อเนื่องในห้องเรียน',
  'นัดดูอาการซ้ำช่วงพักกลางวัน/บ่าย',
  'ส่งต่อสถานพยาบาล/โรงพยาบาล',
];

export interface TimeSlot {
  time: string;
  label: string;
}

export interface TimeSlotGroup {
  groupLabel: string;
  slots: TimeSlot[];
}

export const TIME_SLOT_GROUPS: TimeSlotGroup[] = [
  {
    groupLabel: '🌅 ช่วงเช้าก่อนเข้าเรียน (06:00 - 07:45 น.)',
    slots: [
      { time: '06:00', label: '06:00 น. (6 โมงเช้า - เปิดห้องพยาบาล)' },
      { time: '06:15', label: '06:15 น.' },
      { time: '06:30', label: '06:30 น.' },
      { time: '06:45', label: '06:45 น.' },
      { time: '07:00', label: '07:00 น. (7 โมงเช้า - นักเรียนเริ่มมาถึง)' },
      { time: '07:15', label: '07:15 น.' },
      { time: '07:30', label: '07:30 น.' },
      { time: '07:45', label: '07:45 น. (เตรียมเข้าแถวเคารพธงชาติ)' },
    ],
  },
  {
    groupLabel: '🏫 ภาคเรียนเช้า (08:00 - 11:15 น.)',
    slots: [
      { time: '08:00', label: '08:00 น. (8 โมงเช้า - เข้าแถวเคารพธงชาติ)' },
      { time: '08:15', label: '08:15 น.' },
      { time: '08:30', label: '08:30 น. (เริ่มคาบเรียนที่ 1)' },
      { time: '08:45', label: '08:45 น.' },
      { time: '09:00', label: '09:00 น. (9 โมงเช้า)' },
      { time: '09:15', label: '09:15 น.' },
      { time: '09:30', label: '09:30 น. (คาบเรียนที่ 2)' },
      { time: '09:45', label: '09:45 น.' },
      { time: '10:00', label: '10:00 น. (10 โมงเช้า - ช่วงพักเบรคเช้า)' },
      { time: '10:15', label: '10:15 น.' },
      { time: '10:30', label: '10:30 น. (คาบเรียนที่ 3)' },
      { time: '10:45', label: '10:45 น.' },
      { time: '11:00', label: '11:00 น. (11 โมงเช้า)' },
      { time: '11:15', label: '11:15 น.' },
    ],
  },
  {
    groupLabel: '🍱 ช่วงพักกลางวัน (11:30 - 12:45 น.)',
    slots: [
      { time: '11:30', label: '11:30 น. (เริ่มพักรับประทานอาหารกลางวัน)' },
      { time: '11:45', label: '11:45 น. (ช่วงพักกลางวัน)' },
      { time: '12:00', label: '12:00 น. (เที่ยงวัน)' },
      { time: '12:15', label: '12:15 น.' },
      { time: '12:30', label: '12:30 น.' },
      { time: '12:45', label: '12:45 น. (เตรียมเข้าเรียนภาคบ่าย)' },
    ],
  },
  {
    groupLabel: '📚 ภาคเรียนบ่าย (13:00 - 15:15 น.)',
    slots: [
      { time: '13:00', label: '13:00 น. (บ่ายโมง - เริ่มเรียนภาคบ่าย)' },
      { time: '13:15', label: '13:15 น.' },
      { time: '13:30', label: '13:30 น. (คาบเรียนบ่าย)' },
      { time: '13:45', label: '13:45 น.' },
      { time: '14:00', label: '14:00 น. (บ่าย 2 โมง)' },
      { time: '14:15', label: '14:15 น.' },
      { time: '14:30', label: '14:30 น. (คาบกิจกรรม / พลศึกษา)' },
      { time: '14:45', label: '14:45 น.' },
      { time: '15:00', label: '15:00 น. (บ่าย 3 โมง)' },
      { time: '15:15', label: '15:15 น.' },
    ],
  },
  {
    groupLabel: '🔔 เลิกเรียน / กิจกรรมเย็น (15:30 - 17:00 น.)',
    slots: [
      { time: '15:30', label: '15:30 น. (เลิกเรียนประจำวัน)' },
      { time: '15:45', label: '15:45 น.' },
      { time: '16:00', label: '16:00 น. (4 โมงเย็น - กิจกรรมหลังเลิกเรียน)' },
      { time: '16:15', label: '16:15 น.' },
      { time: '16:30', label: '16:30 น. (รอผู้ปกครองมารับ)' },
      { time: '16:45', label: '16:45 น.' },
      { time: '17:00', label: '17:00 น. (5 โมงเย็น - ปิดบริการห้องพยาบาล)' },
    ],
  },
];

const getDefaultVisitTime = () => {
  const d = new Date();
  const h = d.getHours();
  const m = d.getMinutes();
  if (h < 6) return '06:00';
  if (h > 17 || (h === 17 && m > 0)) return '17:00';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

interface NurseVisitFormProps {
  currentUser: UserProfile;
  onSuccessNavigate?: (view: string) => void;
}

export const NurseVisitForm: React.FC<NurseVisitFormProps> = ({
  currentUser,
  onSuccessNavigate,
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [symptomCategories, setSymptomCategories] = useState<SymptomCategory[]>([]);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Form Fields
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [visitTime, setVisitTime] = useState<string>(getDefaultVisitTime);
  const [recordedBy, setRecordedBy] = useState(currentUser.full_name);
  
  // Multi-select: Symptom Categories
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [symptomDetail, setSymptomDetail] = useState('');
  const [affectedArea, setAffectedArea] = useState('');
  const [severityLevel, setSeverityLevel] = useState<SeverityLevel>('mild');
  const [bodyTemp, setBodyTemp] = useState<string>('36.6');

  // Multi-select: First Aid & Nursing Services
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [firstAidDetail, setFirstAidDetail] = useState('');

  // Multi-select: Medicines & Supplies Dispensed
  const [dispensedMedicines, setDispensedMedicines] = useState<DispensedMedicine[]>([]);

  // Multi-select: Care Outcomes & Follow-up Actions
  const [treatmentResult, setTreatmentResult] = useState<TreatmentResult>('return_to_class');
  const [selectedOutcomeTags, setSelectedOutcomeTags] = useState<string[]>([]);
  const [additionalNote, setAdditionalNote] = useState('');

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedVisitSlip, setSavedVisitSlip] = useState<NurseVisit | null>(null);
  const visitSlipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRecordedBy(currentUser.full_name);
    loadPrerequisites();
  }, [currentUser]);

  const loadPrerequisites = async () => {
    try {
      const [stdList, catList] = await Promise.all([
        dataService.getStudents(),
        Promise.resolve(dataService.getSymptomCategories()),
      ]);
      setStudents(stdList);
      setSymptomCategories(catList.filter((c) => c.is_active));
      setMedicines(dataService.getMedicines());
      if (catList.length > 0) {
        setSelectedCategoryIds([catList[0].id]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Helper toggles for multi-selection
  const toggleCategory = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const toggleService = (serviceName: string) => {
    setSelectedServices((prev) =>
      prev.includes(serviceName) ? prev.filter((s) => s !== serviceName) : [...prev, serviceName]
    );
  };

  const toggleOutcomeTag = (tag: string) => {
    setSelectedOutcomeTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleToggleMedicine = (med: MedicineItem) => {
    setDispensedMedicines((prev) => {
      const exists = prev.find((m) => m.name === med.name);
      if (exists) {
        return prev.filter((m) => m.name !== med.name);
      } else {
        const defaultQty = med.type === 'oral' 
          ? (med.unit === 'ช้อนชา' ? '1 ช้อนชา' : '1 เม็ด') 
          : (med.unit === 'ซอง' ? '1 ซอง' : `1 ${med.unit}`);
        return [...prev, { name: med.name, quantity: defaultQty, unit: med.unit }];
      }
    });
  };

  const handleUpdateMedicineQty = (name: string, quantity: string) => {
    setDispensedMedicines((prev) =>
      prev.map((m) => (m.name === name ? { ...m, quantity } : m))
    );
  };

  // Student Search Results Filter
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim() && selectedGrade === 'all') return [];

    return students.filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery = !q || (
        s.student_code.toLowerCase().includes(q) ||
        s.first_name.toLowerCase().includes(q) ||
        s.last_name.toLowerCase().includes(q) ||
        `${s.title}${s.first_name} ${s.last_name}`.toLowerCase().includes(q)
      );

      const matchGrade = selectedGrade === 'all' || s.grade_level === selectedGrade;
      return matchQuery && matchGrade;
    }).slice(0, 8); // show max 8 matches in dropdown
  }, [students, searchQuery, selectedGrade]);

  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setSearchQuery('');
    setIsSearching(false);
  };

  const handleClearStudent = () => {
    setSelectedStudent(null);
  };

  // Body Temperature Analysis
  const tempStatus = useMemo(() => {
    const t = parseFloat(bodyTemp);
    if (isNaN(t)) return null;
    if (t < 35.5) return { label: 'อุณหภูมิต่ำกว่าปกติ', color: 'text-sky-600 bg-sky-50 border-sky-200' };
    if (t <= 37.4) return { label: 'อุณหภูมิปกติ', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    if (t <= 38.4) return { label: 'มีไข้ต่ำ (Mild Fever)', color: 'text-amber-700 bg-amber-50 border-amber-200' };
    return { label: 'มีไข้สูง (High Fever)', color: 'text-rose-700 bg-rose-50 border-rose-200' };
  }, [bodyTemp]);

  const isPredefinedTime = useMemo(() => {
    return TIME_SLOT_GROUPS.some((g) => g.slots.some((s) => s.time === visitTime));
  }, [visitTime]);

  const handleResetForm = () => {
    setSelectedStudent(null);
    setSearchQuery('');
    setVisitDate(new Date().toISOString().split('T')[0]);
    setVisitTime(getDefaultVisitTime());
    setSelectedCategoryIds(symptomCategories.length > 0 ? [symptomCategories[0].id] : []);
    setSymptomDetail('');
    setAffectedArea('');
    setSeverityLevel('mild');
    setBodyTemp('36.6');
    setSelectedServices([]);
    setFirstAidDetail('');
    setDispensedMedicines([]);
    setTreatmentResult('return_to_class');
    setSelectedOutcomeTags([]);
    setAdditionalNote('');
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    if (!selectedStudent) {
      setErrorMessage('กรุณาค้นหาและเลือกนักเรียนที่เข้ารับบริการก่อนบันทึก');
      return;
    }

    if (selectedCategoryIds.length === 0) {
      setErrorMessage('กรุณาเลือกหมวดหมู่อาการของนักเรียนอย่างน้อย 1 อาการ');
      return;
    }

    if (!symptomDetail.trim()) {
      setErrorMessage('กรุณาระบุรายละเอียดอาการของนักเรียน');
      return;
    }

    const chosenCategories = symptomCategories.filter((c) => selectedCategoryIds.includes(c.id));
    const categoryNames = chosenCategories.map((c) => c.category_name);
    const categoryName = categoryNames.length > 0 ? categoryNames.join(', ') : 'อาการอื่น ๆ';

    const combinedFirstAid = [
      ...selectedServices,
      ...(firstAidDetail.trim() ? [firstAidDetail.trim()] : []),
    ].join(', ');

    const combinedMedicines = dispensedMedicines
      .map((m) => `${m.name} (${m.quantity})`)
      .join(', ');

    setIsSubmitting(true);
    try {
      const parsedTemp = parseFloat(bodyTemp);
      const newVisit: NurseVisit = {
        id: `vis-${Date.now()}`,
        student_id: selectedStudent.id,
        student_code: selectedStudent.student_code,
        student_name: `${selectedStudent.title}${selectedStudent.first_name} ${selectedStudent.last_name}`,
        grade_level: selectedStudent.grade_level,
        classroom_id: selectedStudent.classroom_id,
        classroom_name: selectedStudent.classroom_name || selectedStudent.grade_level,
        visit_date: visitDate,
        visit_time: visitTime,
        symptom_category_id: selectedCategoryIds[0] || '',
        symptom_category_name: categoryName,
        symptom_category_ids: selectedCategoryIds,
        symptom_categories: categoryNames,
        symptom_detail: symptomDetail.trim(),
        affected_area: affectedArea.trim() || undefined,
        severity_level: severityLevel,
        body_temperature: !isNaN(parsedTemp) ? parsedTemp : undefined,
        first_aid_detail: combinedFirstAid || undefined,
        first_aid_services: selectedServices,
        medicine_detail: combinedMedicines || undefined,
        medicine_quantity: dispensedMedicines.length > 0 ? `${dispensedMedicines.length} รายการ` : undefined,
        medicines_dispensed: dispensedMedicines,
        treatment_result: treatmentResult,
        additional_outcomes: selectedOutcomeTags,
        additional_note: additionalNote.trim() || undefined,
        recorded_by: recordedBy.trim() || currentUser.full_name,
        created_at: new Date().toISOString(),
      };

      const saved = await dataService.saveVisit(newVisit);
      setSavedVisitSlip(saved);
      handleResetForm();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`เกิดข้อผิดพลาดในการบันทึกข้อมูล: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="pb-2 border-b border-slate-200">
        <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
          บันทึกการเข้าใช้บริการห้องพยาบาล
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
          แบบฟอร์มบันทึกอาการ การปฐมพยาบาล และผลการดูแลรักษา โรงเรียนวัดใหม่อมตรส
        </p>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-3 animate-in fade-in">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* SECTION 5.1: Student Selection */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
                1
              </span>
              <h2 className="text-sm sm:text-base font-heading font-semibold text-slate-900">
                ข้อมูลนักเรียน (ค้นหาและเลือกนักเรียน)
              </h2>
            </div>
            {selectedStudent && (
              <button
                type="button"
                onClick={handleClearStudent}
                className="text-xs text-rose-600 hover:text-rose-700 font-medium flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                เปลี่ยนนักเรียน
              </button>
            )}
          </div>

          {!selectedStudent ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                
                {/* Grade Filter */}
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ระดับชั้น
                  </label>
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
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

                {/* Instant Student Search Input */}
                <div className="sm:col-span-3 relative">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ค้นหาด้วยชื่อ-นามสกุล หรือ เลขประจำตัวนักเรียน
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setIsSearching(true);
                      }}
                      onFocus={() => setIsSearching(true)}
                      placeholder="พิมพ์เลขประจำตัว เช่น 6169, 6200 หรือชื่อนักเรียน..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
                    />
                  </div>

                  {/* Dropdown Search Results */}
                  {isSearching && (searchQuery.trim() || selectedGrade !== 'all') && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {filteredStudents.length > 0 ? (
                        filteredStudents.map((s) => (
                          <button
                            type="button"
                            key={s.id}
                            onClick={() => handleSelectStudent(s)}
                            className="w-full p-2.5 text-left hover:bg-blue-50/70 transition-colors flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded text-[11px]">
                                {s.student_code}
                              </span>
                              <div>
                                <p className="font-medium text-slate-900">
                                  {s.title}{s.first_name} {s.last_name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  ชั้น {s.classroom_name || s.grade_level} · เกิด {s.birth_date || '-'}
                                </p>
                              </div>
                            </div>
                            <span className="text-[11px] text-blue-600 font-medium">
                              เลือก &rarr;
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          ไม่พบข้อมูลนักเรียนที่ตรงกับคำค้นหา
                        </div>
                      )}
                    </div>
                  )}
                </div>

              </div>

              {/* Quick Select Buttons from Roster */}
              <div className="pt-2">
                <span className="text-[11px] text-slate-400 block mb-1.5">
                  ตัวอย่างนักเรียนในฐานข้อมูลโรงเรียนวัดใหม่อมตรส (คลิกเพื่อเลือกทันที):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {students.slice(0, 6).map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => handleSelectStudent(s)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-xs transition-colors border border-slate-200/60"
                    >
                      {s.student_code} - {s.first_name} ({s.classroom_name})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Selected Student Profile Banner */
            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
                  {selectedStudent.first_name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {selectedStudent.title}{selectedStudent.first_name} {selectedStudent.last_name}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-xs font-mono font-medium bg-blue-100 text-blue-800">
                      รหัส {selectedStudent.student_code}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                    <span>ระดับชั้น: <strong>{selectedStudent.classroom_name || selectedStudent.grade_level}</strong></span>
                    <span>·</span>
                    <span>วันเกิด: {selectedStudent.birth_date || '-'}</span>
                    <span>·</span>
                    <span>ผู้ปกครอง: {selectedStudent.parent_name || '-'}</span>
                    {selectedStudent.emergency_phone && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-1 text-emerald-700 font-medium">
                          <Phone className="w-3 h-3" />
                          {selectedStudent.emergency_phone}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Health Warnings / Congenital disease */}
              <div className="flex flex-col gap-1 text-xs sm:text-right shrink-0">
                {selectedStudent.congenital_disease ? (
                  <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-100/90 px-2.5 py-1 rounded font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    โรคประจำตัว: {selectedStudent.congenital_disease}
                  </span>
                ) : (
                  <span className="text-slate-500 text-[11px]">ไม่มีโรคประจำตัวระบุ</span>
                )}
                {selectedStudent.blood_group && (
                  <span className="text-slate-600 text-[11px]">
                    กลุ่มเลือด: <strong>{selectedStudent.blood_group}</strong>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECTION 5.2 & 5.3: Visit & Symptoms Info */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
              2
            </span>
            <h2 className="text-sm sm:text-base font-heading font-semibold text-slate-900">
              ข้อมูลการเข้ารับบริการและอาการ
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            {/* Visit Date */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                วันที่เข้ารับบริการ
              </label>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
              />
            </div>

            {/* Visit Time: Selectable slots from 06:00 to 17:00 (6 โมงเช้า ถึง 5 โมงเย็น) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  เวลาเข้ารับบริการ <span className="text-rose-500">*</span>
                </span>
                <span className="text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-medium border border-blue-100">
                  06:00 - 17:00 น.
                </span>
              </label>

              {/* 1. Main Dropdown with categorized time slots from 6 โมงเช้า to 5 โมงเย็น */}
              <select
                value={isPredefinedTime ? visitTime : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    setVisitTime(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500 bg-white font-medium text-slate-800"
              >
                <option value="custom">
                  {isPredefinedTime ? '-- เลือกเวลาเข้ารับบริการ (06:00 - 17:00 น.) --' : `✏️ กำหนดเอง: ${visitTime} น.`}
                </option>
                {TIME_SLOT_GROUPS.map((group) => (
                  <optgroup key={group.groupLabel} label={group.groupLabel}>
                    {group.slots.map((slot) => (
                      <option key={slot.time} value={slot.time}>
                        {slot.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              {/* 2. Manual Time Input + Current Time Shortcut */}
              <div className="flex items-center gap-1.5">
                <input
                  type="time"
                  required
                  min="06:00"
                  max="17:00"
                  value={visitTime}
                  onChange={(e) => setVisitTime(e.target.value)}
                  className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded-lg focus:outline-blue-500 font-mono text-slate-800 bg-slate-50/60"
                  title="ระบุเวลาแบบละเอียดระดับนาที"
                />
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const h = now.getHours();
                    const m = now.getMinutes();
                    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
                    if (timeStr >= '06:00' && timeStr <= '17:00') {
                      setVisitTime(timeStr);
                    } else if (timeStr < '06:00') {
                      setVisitTime('06:00');
                    } else {
                      setVisitTime('17:00');
                    }
                  }}
                  className="px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap transition-colors cursor-pointer"
                  title="ใช้เวลาปัจจุบัน (06:00 - 17:00 น.)"
                >
                  เวลานี้
                </button>
              </div>

              {/* 3. Quick Preset Chips */}
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {[
                  { time: '06:00', label: '06:00 (เช้า)' },
                  { time: '08:00', label: '08:00 (เข้าแถว)' },
                  { time: '11:45', label: '11:45 (พักเที่ยง)' },
                  { time: '13:30', label: '13:30 (บ่าย)' },
                  { time: '15:30', label: '15:30 (เลิกเรียน)' },
                  { time: '17:00', label: '17:00 (5 โมงเย็น)' },
                ].map((preset) => (
                  <button
                    key={preset.time}
                    type="button"
                    onClick={() => setVisitTime(preset.time)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                      visitTime === preset.time
                        ? 'bg-blue-600 text-white border-blue-600 font-bold'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Warning if outside 06:00 - 17:00 */}
              {(visitTime < '06:00' || visitTime > '17:00') && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  <span>เวลาที่เลือกอยู่นอกช่วง 06:00 - 17:00 น. (6 โมงเช้า ถึง 5 โมงเย็น)</span>
                </p>
              )}
            </div>

            {/* Recorder Name */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ผู้บันทึกข้อมูล
              </label>
              <input
                type="text"
                required
                value={recordedBy}
                onChange={(e) => setRecordedBy(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
              />
            </div>

          </div>

          {/* Vitals: Body Temp & Severity */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            
            {/* Body Temp */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700 flex items-center gap-1">
                  <Thermometer className="w-3.5 h-3.5 text-rose-500" />
                  อุณหภูมิร่างกาย (°C)
                </label>
                {tempStatus && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium border ${tempStatus.color}`}>
                    {tempStatus.label}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="34.0"
                  max="42.0"
                  value={bodyTemp}
                  onChange={(e) => setBodyTemp(e.target.value)}
                  placeholder="เช่น 36.6, 38.2"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500 font-mono"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400">°C</span>
              </div>
            </div>

            {/* Severity Level */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ระดับความรุนแรงเบื้องต้น
              </label>
              <select
                value={severityLevel}
                onChange={(e) => setSeverityLevel(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-blue-500"
              >
                <option value="mild">เล็กน้อย (Mild) - ดูแลเบื้องต้นได้</option>
                <option value="moderate">ปานกลาง (Moderate) - ต้องเฝ้าระวัง</option>
                <option value="severe">รุนแรง (Severe) - ต้องติดต่อผู้ปกครอง</option>
                <option value="emergency">ฉุกเฉิน (Emergency) - ส่งโรงพยาบาลทันที</option>
              </select>
            </div>

            {/* Affected Body Area */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                บริเวณที่มีอาการ / ตำแหน่งบาดเจ็บ
              </label>
              <input
                type="text"
                value={affectedArea}
                onChange={(e) => setAffectedArea(e.target.value)}
                placeholder="เช่น ศีรษะ, หน้าท้อง, หัวเข่าขวา, แขนซ้าย"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
              />
            </div>

          </div>

          {/* Symptom Category Chips - MULTI SELECT */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5 text-blue-600" />
                <span>หมวดหมู่อาการ (เลือกได้มากกว่า 1 อาการ)</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-medium border border-blue-100">
                  เลือกแล้ว {selectedCategoryIds.length} อาการ
                </span>
                {selectedCategoryIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryIds([])}
                    className="text-[10px] text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    ล้างการเลือก
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {symptomCategories.map((cat) => {
                const isSelected = selectedCategoryIds.includes(cat.id);
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => toggleCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-2xs font-semibold ring-2 ring-blue-300'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    <span>{cat.category_name}</span>
                  </button>
                );
              })}
            </div>
            {selectedCategoryIds.length === 0 && (
              <p className="text-[11px] text-amber-600 mt-1.5">
                ⚠️ กรุณาเลือกอาการของนักเรียนอย่างน้อย 1 อาการ (สามารถเลือกได้หลายอาการพร้อมกัน)
              </p>
            )}
          </div>

          {/* Symptom Detail */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายละเอียดอาการ / สาเหตุเบื้องต้น <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={symptomDetail}
              onChange={(e) => setSymptomDetail(e.target.value)}
              placeholder="เช่น บ่นปวดศีรษะตื้อๆ ร่วมกับมีไข้ หลังตากแดดเข้าแถวตอนเช้า, สะดุดล้มบันไดมีแผลถลอกที่หัวเข่าขวาและฟกช้ำ..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
            />
          </div>

        </div>

        {/* SECTION 5.4 & 5.5: First Aid, Medicines & Care Outcome */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
              3
            </span>
            <div className="flex-1">
              <h2 className="text-sm sm:text-base font-heading font-semibold text-slate-900">
                การปฐมพยาบาล ยาที่ให้ และผลการดูแล (เลือกได้มากกว่า 1 อย่าง)
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                สามารถเลือกบริการ การปฐมพยาบาล ยาที่ให้ และผลการดูแลได้หลายรายการพร้อมกัน
              </p>
            </div>
          </div>

          {/* 1. First Aid & Nursing Services - MULTI SELECT */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5 text-blue-600" />
                <span>การปฐมพยาบาลและบริการห้องพยาบาล (เลือกได้มากกว่า 1 บริการ)</span>
              </label>
              <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-medium border border-blue-100">
                เลือกแล้ว {selectedServices.length} บริการ
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {FIRST_AID_SERVICES.map((service) => {
                const isSelected = selectedServices.includes(service.name);
                return (
                  <button
                    type="button"
                    key={service.id}
                    onClick={() => toggleService(service.name)}
                    className={`p-2.5 rounded-xl text-xs font-medium text-left transition-all border flex items-center gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs font-semibold'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-base shrink-0">{service.icon}</span>
                    <span className="truncate flex-1">{service.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0 stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            {/* Custom / Additional First Aid Details */}
            <div className="pt-1">
              <input
                type="text"
                value={firstAidDetail}
                onChange={(e) => setFirstAidDetail(e.target.value)}
                placeholder="รายละเอียดการปฐมพยาบาลเพิ่มเติม (เช่น นอนพัก 20 นาที, เช็ดตัวลดไข้ด้วยน้ำอุณหภูมิห้อง, ทายาฆ่าเชื้อ...)"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
              />
            </div>
          </div>

          {/* 2. Medicines & Medical Supplies - MULTI SELECT */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5 text-blue-600" />
                <span>รายการยาและเวชภัณฑ์ที่ใช้ (เลือกได้มากกว่า 1 รายการ)</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-medium border border-blue-100">
                  เลือกแล้ว {dispensedMedicines.length} รายการ
                </span>
                {dispensedMedicines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDispensedMedicines([])}
                    className="text-[10px] text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    ล้างรายการยา
                  </button>
                )}
              </div>
            </div>

            {/* Multi-select Grid for Medicines in Stock */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {medicines.map((m) => {
                const isSelected = dispensedMedicines.some((item) => item.name === m.name);
                const currentItem = dispensedMedicines.find((item) => item.name === m.name);

                return (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl border text-xs transition-all ${
                      isSelected
                        ? 'bg-blue-50/80 border-blue-400 shadow-2xs ring-1 ring-blue-300'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleMedicine(m)}
                        className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-slate-900 block truncate">{m.name}</span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {m.type === 'oral' ? 'ยารับประทาน' : m.type === 'external' ? 'ยาใช้ภายนอก' : 'เวชภัณฑ์'} · คงเหลือ {m.current_stock} {m.unit}
                        </span>
                      </div>
                    </label>

                    {isSelected && (
                      <div className="mt-2 pt-2 border-t border-blue-200 flex items-center gap-2 animate-in fade-in">
                        <span className="text-[11px] text-slate-600 font-medium whitespace-nowrap">จำนวนที่ใช้:</span>
                        <input
                          type="text"
                          value={currentItem?.quantity || ''}
                          onChange={(e) => handleUpdateMedicineQty(m.name, e.target.value)}
                          placeholder={`เช่น 1 ${m.unit}`}
                          className="flex-1 px-2 py-1 text-xs border border-blue-300 rounded bg-white font-medium text-slate-800 focus:outline-blue-500"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected Medicines Summary Bar */}
            {dispensedMedicines.length > 0 && (
              <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs flex flex-wrap items-center gap-1.5 animate-in fade-in">
                <span className="font-semibold text-blue-900 mr-1">รายการยา/เวชภัณฑ์ที่จ่าย:</span>
                {dispensedMedicines.map((m, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-white text-blue-800 rounded-md border border-blue-200 text-[11px] font-medium"
                  >
                    <span>{m.name}</span>
                    <span className="font-bold text-blue-600">({m.quantity})</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 3. Care Outcomes & Follow-up Actions - MULTI SELECT */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                ผลการดูแลหลัก (Primary Outcome) <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: 'return_to_class', label: 'กลับเข้าห้องเรียน', color: 'border-emerald-300 text-emerald-800 bg-emerald-50/50' },
                  { id: 'rest_in_infirmary', label: 'พักสังเกตอาการที่ห้องพยาบาล', color: 'border-blue-300 text-blue-800 bg-blue-50/50' },
                  { id: 'contact_parent', label: 'ติดต่อผู้ปกครอง', color: 'border-amber-300 text-amber-800 bg-amber-50/50' },
                  { id: 'parent_pickup', label: 'ผู้ปกครองมารับกลับบ้าน', color: 'border-amber-400 text-amber-900 bg-amber-100/50' },
                  { id: 'refer_to_hospital', label: 'ส่งต่อสถานพยาบาล', color: 'border-rose-300 text-rose-800 bg-rose-50/50' },
                  { id: 'other', label: 'อื่น ๆ', color: 'border-slate-300 text-slate-800 bg-slate-50' },
                ].map((res) => {
                  const isSelected = treatmentResult === res.id;
                  return (
                    <button
                      type="button"
                      key={res.id}
                      onClick={() => setTreatmentResult(res.id as TreatmentResult)}
                      className={`p-2.5 rounded-lg border text-xs font-medium text-left transition-all flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold ring-2 ring-blue-500/20'
                          : `${res.color} hover:bg-slate-100`
                      }`}
                    >
                      <span>{res.label}</span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Follow-up Action Tags (Multi-select) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700">
                  การดำเนินการและการติดตามผลเพิ่มเติม (เลือกได้มากกว่า 1 อย่าง)
                </label>
                <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-medium border border-emerald-100">
                  เลือกแล้ว {selectedOutcomeTags.length} อย่าง
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CARE_OUTCOME_TAGS.map((tag) => {
                  const isSelected = selectedOutcomeTags.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => toggleOutcomeTag(tag)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs font-semibold'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Additional Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              หมายเหตุเพิ่มเติม / ข้อแนะนำสำหรับครูประจำชั้นหรือผู้ปกครอง
            </label>
            <input
              type="text"
              value={additionalNote}
              onChange={(e) => setAdditionalNote(e.target.value)}
              placeholder="เช่น อาการดีขึ้น ยิ้มแย้มได้, แนะนำงดวิ่งเล่นตอนพักกลางวัน, ติดตามไข้ช่วงบ่าย..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-blue-500"
            />
          </div>

          <div className="p-3 rounded-lg bg-slate-50 text-[11px] text-slate-500">
            <strong>หมายเหตุทางการแพทย์:</strong> ระบบนี้เป็นระบบบันทึกข้อมูลการดูแลสุขภาพเบื้องต้นในสถานศึกษา ไม่ใช่ระบบวินิจฉัยโรคหรือสั่งจ่ายยา การดูแลเป็นไปตามแนวทางและข้อปฏิบัติของโรงเรียนวัดใหม่อมตรส
          </div>

        </div>

        {/* SECTION 5.6: Actions */}
        <div className="flex items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={handleResetForm}
            className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            ล้างข้อมูล
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold shadow-xs flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลเข้าห้องพยาบาล'}</span>
          </button>
        </div>

      </form>

      {/* Success Modal / Printable Visit Slip */}
      {savedVisitSlip && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div ref={visitSlipRef} className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 animate-in zoom-in-95 duration-150">
            <div className="text-center pb-4 border-b border-slate-100">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center mb-2">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-heading font-bold text-slate-900">
                บันทึกการเข้าใช้ห้องพยาบาลสำเร็จ
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                โรงเรียนวัดใหม่อมตรส · เลขที่บันทึก #{savedVisitSlip.id}
              </p>
            </div>

            {/* Visit Slip Card */}
            <div className="my-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">นักเรียน:</span>
                <strong className="text-slate-900">{savedVisitSlip.student_name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">เลขประจำตัว / ชั้น:</span>
                <span className="font-mono text-slate-800">{savedVisitSlip.student_code} ({savedVisitSlip.classroom_name})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">วัน-เวลา:</span>
                <span className="font-mono text-slate-800">{savedVisitSlip.visit_date} เวลา {savedVisitSlip.visit_time} น.</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">อาการ:</span>
                <span className="font-semibold text-blue-700">{savedVisitSlip.symptom_category_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">รายละเอียด:</span>
                <span className="text-slate-800 text-right max-w-[240px] truncate">{savedVisitSlip.symptom_detail}</span>
              </div>
              {savedVisitSlip.body_temperature && (
                <div className="flex justify-between">
                  <span className="text-slate-500">อุณหภูมิ:</span>
                  <span className="font-mono font-medium">{savedVisitSlip.body_temperature} °C</span>
                </div>
              )}
              {savedVisitSlip.first_aid_detail && (
                <div className="flex justify-between">
                  <span className="text-slate-500">การปฐมพยาบาล/บริการ:</span>
                  <span className="text-slate-800 text-right max-w-[240px]">{savedVisitSlip.first_aid_detail}</span>
                </div>
              )}
              {savedVisitSlip.medicine_detail && (
                <div className="flex justify-between">
                  <span className="text-slate-500">ยา/เวชภัณฑ์:</span>
                  <span className="text-slate-800 text-right max-w-[240px]">{savedVisitSlip.medicine_detail}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-slate-200">
                <span className="text-slate-500">ผลการดูแล:</span>
                <span className="font-semibold text-emerald-700">
                  {savedVisitSlip.treatment_result === 'return_to_class' && 'กลับเข้าห้องเรียน'}
                  {savedVisitSlip.treatment_result === 'rest_in_infirmary' && 'พักสังเกตอาการที่ห้องพยาบาล'}
                  {savedVisitSlip.treatment_result === 'contact_parent' && 'ติดต่อผู้ปกครอง'}
                  {savedVisitSlip.treatment_result === 'parent_pickup' && 'ผู้ปกครองมารับกลับบ้าน'}
                  {savedVisitSlip.treatment_result === 'refer_to_hospital' && 'ส่งต่อสถานพยาบาล'}
                  {savedVisitSlip.treatment_result === 'other' && 'อื่น ๆ'}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                <span>ผู้บันทึก: {savedVisitSlip.recorded_by}</span>
              </div>
            </div>

            <div className="no-print flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSavedVisitSlip(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                onClick={() => {
                  printElementOnly(visitSlipRef.current);
                }}
                className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                พิมพ์ใบส่งตัว / บันทึก
              </button>
              {onSuccessNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedVisitSlip(null);
                    onSuccessNavigate('history');
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  ไปหน้าประวัติ &rarr;
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
