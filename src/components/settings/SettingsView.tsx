import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Building2, 
  Database, 
  Pill, 
  Tag, 
  Download, 
  RotateCcw, 
  Copy, 
  Check, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  Plus, 
  Trash2, 
  Edit2,
  ExternalLink,
  ShieldCheck,
  FileCode,
  HeartPulse,
  Award,
  Cloud
} from 'lucide-react';
import { AcademicYear, Classroom, MedicineItem, SchoolDirectorInfo, SymptomCategory, UserProfile } from '../../types';
import { dataService } from '../../services/dataService';
import { 
  getSupabaseCredentials, 
  saveSupabaseCredentials, 
  testSupabaseConnection 
} from '../../services/supabaseClient';
import { SUPABASE_SQL_MIGRATION } from '../../data/sqlMigration';
import { GoogleWorkspacePanel } from '../google/GoogleWorkspacePanel';

interface SettingsViewProps {
  currentUser: UserProfile;
  initialTab?: string;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ currentUser, initialTab }) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab || 'school');

  // School & Academic year
  const [academicYear, setAcademicYear] = useState<AcademicYear>(dataService.getAcademicYear());
  const [schoolName] = useState('โรงเรียนวัดใหม่อมตรส');
  const [systemName] = useState('WMA SCHOOL HEALTH');

  // Nurse Profile state
  const [nurseProfile, setNurseProfile] = useState<UserProfile>(() => dataService.getNurseProfile());
  const [nurseSavedNotice, setNurseSavedNotice] = useState(false);

  // School Director state
  const [directorInfo, setDirectorInfo] = useState<SchoolDirectorInfo>(() => dataService.getDirectorInfo());
  const [directorSavedNotice, setDirectorSavedNotice] = useState(false);
  const [academicSavedNotice, setAcademicSavedNotice] = useState(false);

  // Categories & Medicines
  const [categories, setCategories] = useState<SymptomCategory[]>([]);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [newMedName, setNewMedName] = useState('');
  const [newMedUnit, setNewMedUnit] = useState('เม็ด');
  const [newMedType, setNewMedType] = useState<'oral' | 'external' | 'supplies'>('oral');

  // Supabase Configuration
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<{
    tested: boolean;
    success: boolean;
    message: string;
    loading: boolean;
  }>({
    tested: false,
    success: false,
    message: '',
    loading: false,
  });

  // Copy Migration Code
  const [copiedMigration, setCopiedMigration] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const loadSettings = () => {
    setAcademicYear(dataService.getAcademicYear());
    setNurseProfile(dataService.getNurseProfile());
    setDirectorInfo(dataService.getDirectorInfo());
    setCategories(dataService.getSymptomCategories());
    setMedicines(dataService.getMedicines());

    const creds = getSupabaseCredentials();
    setSupabaseUrl(creds.url);
    setSupabaseAnonKey(creds.anonKey);
  };

  const handleSaveNurseProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = dataService.updateNurseProfile(nurseProfile);
    setNurseProfile(updated);
    setNurseSavedNotice(true);
    setTimeout(() => setNurseSavedNotice(false), 3500);
  };

  const handleSaveDirectorInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = dataService.updateDirectorInfo(directorInfo);
    setDirectorInfo(updated);
    setDirectorSavedNotice(true);
    setTimeout(() => setDirectorSavedNotice(false), 3500);
  };

  const handleSaveAcademicYear = (e: React.FormEvent) => {
    e.preventDefault();
    dataService.updateAcademicYear(academicYear);
    setAcademicSavedNotice(true);
    setTimeout(() => setAcademicSavedNotice(false), 3500);
  };

  // Add Category
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const cat: SymptomCategory = {
      id: `sym-${Date.now()}`,
      category_name: newCategoryName.trim(),
      description: newCategoryDesc.trim() || undefined,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    dataService.saveSymptomCategory(cat);
    setNewCategoryName('');
    setNewCategoryDesc('');
    setCategories(dataService.getSymptomCategories());
  };

  const handleDeleteCategory = (id: string) => {
    if (confirm('คุณต้องการลบหมวดหมู่อาการนี้ใช่หรือไม่?')) {
      dataService.deleteSymptomCategory(id);
      setCategories(dataService.getSymptomCategories());
    }
  };

  // Add Medicine
  const handleAddMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedName.trim()) return;
    const med: MedicineItem = {
      id: `med-${Date.now()}`,
      name: newMedName.trim(),
      type: newMedType,
      unit: newMedUnit.trim() || 'เม็ด',
      current_stock: 50,
    };
    dataService.saveMedicine(med);
    setNewMedName('');
    setMedicines(dataService.getMedicines());
  };

  // Test Supabase Connection
  const handleTestSupabase = async () => {
    setConnectionStatus({ tested: false, success: false, message: '', loading: true });
    saveSupabaseCredentials(supabaseUrl, supabaseAnonKey);

    const res = await testSupabaseConnection(supabaseUrl, supabaseAnonKey);
    setConnectionStatus({
      tested: true,
      success: res.success,
      message: res.message,
      loading: false,
    });
  };

  // Copy SQL Migration
  const handleCopyMigration = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_MIGRATION);
    setCopiedMigration(true);
    setTimeout(() => setCopiedMigration(false), 2500);
  };

  // Backup Download
  const handleDownloadBackup = () => {
    const jsonStr = dataService.exportBackupData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WMA_Health_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Clear Visits Only
  const handleClearVisits = () => {
    if (confirm('ยืนยันล้างประวัติการเข้าห้องพยาบาลทั้งหมด (เป็น 0 รายการ) เพื่อเริ่มต้นบันทึกข้อมูลจริง?')) {
      dataService.clearAllVisits();
      alert('ล้างประวัติการเข้าห้องพยาบาลเรียบร้อยแล้ว (จำนวน 0 รายการ)');
      window.location.reload();
    }
  };

  // Clear Students Only
  const handleClearStudents = () => {
    if (confirm('ยืนยันล้างรายชื่อนักเรียนทั้งหมด (เป็น 0 คน) เพื่อเตรียมนำเข้าข้อมูลจริงจากไฟล์ Excel/CSV?')) {
      dataService.clearAllStudents();
      alert('ล้างรายชื่อนักเรียนเรียบร้อยแล้ว (จำนวน 0 คน)');
      window.location.reload();
    }
  };

  // Restore School Students 2569
  const handleRestoreStudents = () => {
    if (confirm('ยืนยันโหลดรายชื่อนักเรียน 55 คน โรงเรียนวัดใหม่อมตรส (ปีการศึกษา 2569)?')) {
      dataService.restoreSchoolStudents2569();
      alert('นำเข้ารายชื่อนักเรียน 55 คน โรงเรียนวัดใหม่อมตรส เรียบร้อยแล้ว');
      window.location.reload();
    }
  };

  // Reset to Factory Defaults
  const handleResetDefaults = () => {
    if (confirm('คำเตือน: คุณต้องการรีเซ็ตข้อมูลระบบกลับสู่ค่าเริ่มต้นโรงเรียนวัดใหม่อมตรส (ปีการศึกษา 2569) ใช่หรือไม่? ข้อมูลการรักษาจะถูกล้างเป็น 0')) {
      dataService.resetToFactoryDefaults();
      alert('รีเซ็ตข้อมูลระบบพร้อมใช้งานจริงเรียบร้อย');
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="pb-2 border-b border-slate-200">
        <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
          ตั้งค่าระบบ WMA SCHOOL HEALTH
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
          จัดการข้อมูลสถานศึกษา หมวดหมู่อาการ คลังยา การเชื่อมต่อ Google Drive & Sheets และฐานข้อมูล Supabase
        </p>
      </div>

      {/* Settings Tab Navigation */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-2 text-xs font-semibold">
        {[
          { id: 'school', label: '1. ข้อมูลโรงเรียน ผู้อำนวยการ & ครูพยาบาล', icon: Building2 },
          { id: 'categories', label: '2. หมวดหมู่อาการ', icon: Tag },
          { id: 'medicines', label: '3. ยาและเวชภัณฑ์', icon: Pill },
          { id: 'google', label: '4. เชื่อมต่อ Google (Drive & Sheets)', icon: Cloud },
          { id: 'supabase', label: '5. เชื่อมต่อ Supabase & ฐานข้อมูล', icon: Database },
          { id: 'sql', label: '6. SQL Migration & RLS', icon: FileCode },
          { id: 'backup', label: '7. สำรองและรีเซ็ตข้อมูล', icon: RotateCcw },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: School & Nurse Profile */}
      {activeTab === 'school' && (
        <div className="space-y-6 max-w-3xl">
          {/* Nurse Profile Card */}
          <div className="bg-white p-6 rounded-xl border border-blue-200 shadow-2xs space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold shrink-0">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-heading font-bold text-slate-900">
                    ข้อมูลครูผู้รับผิดชอบงานห้องพยาบาล (School Nurse Profile)
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    ข้อมูลนี้จะแสดงเป็นชื่อผู้บันทึกการรักษา, ผู้ลงนามรายงานสรุปทางการ และเบอร์ติดต่อห้องพยาบาล
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                บุคลากรห้องพยาบาล
              </span>
            </div>

            {nurseSavedNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-medium">บันทึกข้อมูลครูพยาบาลสำเร็จ ข้อมูลในระบบได้รับการอัปเดตเรียบร้อยแล้ว</span>
              </div>
            )}

            <form onSubmit={handleSaveNurseProfile} className="space-y-3.5 pt-1">
              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  ชื่อ - นามสกุลครูพยาบาล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nurseProfile.full_name}
                  onChange={(e) => setNurseProfile({ ...nurseProfile, full_name: e.target.value })}
                  placeholder="เช่น นางสมหญิง สุขใจ หรือกรอกชื่อ-สกุลจริง"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    ตำแหน่ง / หน้าที่รับผิดชอบ
                  </label>
                  <input
                    type="text"
                    value={nurseProfile.position || ''}
                    onChange={(e) => setNurseProfile({ ...nurseProfile, position: e.target.value })}
                    placeholder="เช่น ครูผู้รับผิดชอบงานห้องพยาบาล"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    เบอร์โทรศัพท์ติดต่อห้องพยาบาล
                  </label>
                  <input
                    type="text"
                    value={nurseProfile.phone || ''}
                    onChange={(e) => setNurseProfile({ ...nurseProfile, phone: e.target.value })}
                    placeholder="เช่น 02-281-2345 ต่อ 104 หรือเบอร์มือถือ"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  อีเมลติดต่อ
                </label>
                <input
                  type="email"
                  value={nurseProfile.email}
                  onChange={(e) => setNurseProfile({ ...nurseProfile, email: e.target.value })}
                  placeholder="nurse@wmaschool.ac.th"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>บันทึกข้อมูลครูพยาบาล</span>
                </button>
              </div>
            </form>
          </div>

          {/* Director Profile Card */}
          <div className="bg-white p-6 rounded-xl border border-indigo-200 shadow-2xs space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-heading font-bold text-slate-900">
                    ข้อมูลผู้อำนวยการสถานศึกษา (School Director)
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    ชื่อ - นามสกุล และตำแหน่งผู้อำนวยการสำหรับลงนามรับรองในรายงานสรุปทางการขนาด A4
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                ผู้รับรองรายงาน
              </span>
            </div>

            {directorSavedNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-medium">บันทึกข้อมูลผู้อำนวยการสถานศึกษาสำเร็จ ชื่อจะแสดงในหน้ารายงานทางการอัตโนมัติ</span>
              </div>
            )}

            <form onSubmit={handleSaveDirectorInfo} className="space-y-3.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    ชื่อ - นามสกุล ผู้อำนวยการ
                  </label>
                  <input
                    type="text"
                    value={directorInfo.director_name}
                    onChange={(e) => setDirectorInfo({ ...directorInfo, director_name: e.target.value })}
                    placeholder="เช่น นาย/นาง ชื่อ นามสกุล (เว้นว่างได้หากต้องการลงนามด้วยมือ)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    ตำแหน่งที่แสดงใต้ลายเซ็น
                  </label>
                  <input
                    type="text"
                    value={directorInfo.director_position}
                    onChange={(e) => setDirectorInfo({ ...directorInfo, director_position: e.target.value })}
                    placeholder="ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>บันทึกข้อมูลผู้อำนวยการ</span>
                </button>
              </div>
            </form>
          </div>

          {/* School & Academic Year Card */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5 text-xs">
            <div>
              <h3 className="text-sm font-heading font-bold text-slate-900">
                ข้อมูลสถานศึกษาและชื่อระบบ
              </h3>
              <p className="text-slate-500 mt-0.5">ข้อมูลหลักที่แสดงบนหัวเอกสารและรายงานทางการ</p>
            </div>

            {/* Official Logo Display */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-blue-50/50 border border-blue-200">
              <img
                src="/logo.png"
                alt="ตราสัญลักษณ์ห้องพยาบาล โรงเรียนวัดใหม่อมตรส"
                className="w-16 h-16 rounded-full object-contain bg-white p-1 border border-blue-200 shadow-xs shrink-0"
              />
              <div className="space-y-1">
                <h4 className="font-heading font-bold text-slate-900 text-sm">
                  ตราสัญลักษณ์ประจำห้องพยาบาล
                </h4>
                <p className="text-slate-600 text-xs">
                  ห้องพยาบาล โรงเรียนวัดใหม่อมตรส เขตพระนคร สังกัดกรุงเทพมหานคร
                </p>
                <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-medium">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>ใช้งานเป็นตราสัญลักษณ์หลักของระบบและเอกสารพิมพ์ราชการ</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-700 font-medium mb-1">ชื่อสถานศึกษา</label>
                <input
                  type="text"
                  disabled
                  value={schoolName}
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-slate-700 font-semibold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">ชื่อระบบ</label>
                <input
                  type="text"
                  disabled
                  value={systemName}
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-slate-700 font-bold"
                />
              </div>

              <form onSubmit={handleSaveAcademicYear} className="pt-4 border-t border-slate-100 space-y-3">
                <h4 className="font-semibold text-slate-900">กำหนดปีการศึกษาและภาคเรียน</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-medium mb-1">ปีการศึกษา</label>
                    <input
                      type="text"
                      value={academicYear.year_name}
                      onChange={(e) => setAcademicYear({ ...academicYear, year_name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-medium mb-1">ภาคเรียนที่</label>
                    <select
                      value={academicYear.semester}
                      onChange={(e) => setAcademicYear({ ...academicYear, semester: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="1">ภาคเรียนที่ 1</option>
                      <option value="2">ภาคเรียนที่ 2</option>
                    </select>
                  </div>
                </div>

                {academicSavedNotice && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-medium">บันทึกการตั้งค่าปีการศึกษาเรียบร้อยแล้ว</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-2xs cursor-pointer"
                  >
                    บันทึกการตั้งค่าปีการศึกษา
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Symptom Categories */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-heading font-bold text-slate-900">
              หมวดหมู่อาการที่เปิดใช้งาน ({categories.length} หมวดหมู่)
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {categories.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-slate-900">{c.category_name}</span>
                    {c.description && <p className="text-slate-400 text-[11px]">{c.description}</p>}
                  </div>
                  <button
                    onClick={() => handleDeleteCategory(c.id)}
                    className="text-slate-400 hover:text-rose-600 p-1 rounded"
                    title="ลบหมวดหมู่"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-3">
            <h3 className="text-sm font-heading font-bold text-slate-900">
              เพิ่มหมวดหมู่อาการใหม่
            </h3>
            <form onSubmit={handleAddCategory} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-medium mb-1">ชื่อหมวดหมู่</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ปวดตา, แพ้อาหาร"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">คำอธิบาย</label>
                <input
                  type="text"
                  placeholder="รายละเอียดเพิ่มเติม..."
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-2xs"
              >
                เพิ่มหมวดหมู่
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: Medicines */}
      {activeTab === 'medicines' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-heading font-bold text-slate-900">
              รายการยาและเวชภัณฑ์ประจำห้องพยาบาล ({medicines.length} รายการ)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-medium">
                    <th className="py-2 px-3">ชื่อยา/เวชภัณฑ์</th>
                    <th className="py-2 px-3">ประเภท</th>
                    <th className="py-2 px-3">หน่วยจ่าย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medicines.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-medium text-slate-900">{m.name}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                          {m.type === 'oral' ? 'ยารับประทาน' : m.type === 'external' ? 'ยาทาภายนอก' : 'เวชภัณฑ์'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{m.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-3">
            <h3 className="text-sm font-heading font-bold text-slate-900">
              เพิ่มรายการยา / เวชภัณฑ์
            </h3>
            <form onSubmit={handleAddMedicine} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-medium mb-1">ชื่อยาหรือเวชภัณฑ์</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ยาแก้ไอขับเสมหะ"
                  value={newMedName}
                  onChange={(e) => setNewMedName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">ประเภท</label>
                <select
                  value={newMedType}
                  onChange={(e) => setNewMedType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="oral">ยารับประทาน</option>
                  <option value="external">ยาใช้ภายนอก</option>
                  <option value="supplies">เวชภัณฑ์ / อุปกรณ์ทำแผล</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">หน่วยจ่าย (Unit)</label>
                <input
                  type="text"
                  placeholder="เช่น เม็ด, ช้อนชา, แผ่น, ขวด"
                  value={newMedUnit}
                  onChange={(e) => setNewMedUnit(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-2xs"
              >
                บันทึกยาใหม่
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: GOOGLE WORKSPACE (DRIVE & SHEETS) */}
      {activeTab === 'google' && <GoogleWorkspacePanel />}

      {/* TAB 5: SUPABASE CONNECTION */}
      {activeTab === 'supabase' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs max-w-3xl space-y-6 text-xs">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-heading font-bold text-slate-900">
                การตั้งค่าเชื่อมต่อฐานข้อมูล Supabase (PostgreSQL)
              </h3>
            </div>
            <p className="text-slate-500 mt-1 leading-relaxed">
              ระบบรองรับการเชื่อมต่อโดยตรงกับ Supabase เพื่อจัดเก็บข้อมูลบนคลาวด์แบบรวมศูนย์ (Central Database) พร้อมระบบรักษาความปลอดภัย Row Level Security (RLS)
            </p>
          </div>

          {/* Connection Status Box (Honest report) */}
          <div className={`p-4 rounded-xl border ${
            connectionStatus.tested
              ? connectionStatus.success
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}>
            <div className="flex items-center gap-2.5 font-semibold text-sm">
              {connectionStatus.tested ? (
                connectionStatus.success ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>สถานะ: เชื่อมต่อฐานข้อมูล Supabase สำเร็จ</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                    <span>สถานะ: เชื่อมต่อไม่สำเร็จ</span>
                  </>
                )
              ) : (
                <>
                  <Database className="w-5 h-5 text-slate-500" />
                  <span>สถานะปัจจุบัน: {supabaseUrl ? 'พร้อมทดสอบการเชื่อมต่อ' : 'โหมดจัดเก็บในเบราว์เซอร์ (ยังไม่ได้เชื่อมต่อ Supabase)'}</span>
                </>
              )}
            </div>
            {connectionStatus.message && (
              <p className="mt-1 text-xs opacity-90">{connectionStatus.message}</p>
            )}
            {!supabaseUrl && (
              <p className="mt-1 text-[11px] text-slate-500">
                ขณะนี้ระบบกำลังทำงานในโหมดออฟไลน์/เบราว์เซอร์ โดยมีข้อมูลนักเรียน 55 คนของโรงเรียนวัดใหม่อมตรสพร้อมใช้งานครบถ้วน
              </p>
            )}
          </div>

          {/* Input Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-slate-700 font-medium mb-1">
                Supabase Project URL
              </label>
              <input
                type="text"
                placeholder="https://your-project-id.supabase.co"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs"
              />
              <p className="text-[11px] text-slate-400 mt-0.5">
                ดูได้จาก Supabase Dashboard &rarr; Project Settings &rarr; API &rarr; Project URL
              </p>
            </div>

            <div>
              <label className="block text-slate-700 font-medium mb-1">
                Supabase Anon (Public) Key
              </label>
              <input
                type="password"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                value={supabaseAnonKey}
                onChange={(e) => setSupabaseAnonKey(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs"
              />
              <p className="text-[11px] text-slate-400 mt-0.5">
                (ห้ามใช้ Service Role Key ใน Frontend ให้ใช้เฉพาะ Anon/Public Key เท่านั้น)
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={connectionStatus.loading}
                onClick={handleTestSupabase}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-2xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {connectionStatus.loading ? 'กำลังทดสอบ...' : 'ทดสอบและบันทึกการเชื่อมต่อ'}
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              ขั้นตอนการติดตั้ง Supabase ใน 3 นาที:
            </h4>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 text-[11px] leading-relaxed">
              <li>สร้างโปรเจกต์ใหม่ใน <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-blue-600 underline">supabase.com</a></li>
              <li>เปิดเมนู <strong>SQL Editor</strong> ในหน้าต่าง Supabase</li>
              <li>ไปที่แท็บ <strong>"6. SQL Migration & RLS"</strong> ด้านบน แล้วคลิกปุ่ม <strong>"คัดลอก SQL Migration"</strong></li>
              <li>นำไปวาง (Paste) ใน SQL Editor ของ Supabase แล้วกด <strong>Run</strong></li>
              <li>คัดลอก Project URL และ Anon Key มาใส่ในช่องด้านบน แล้วกดทดสอบการเชื่อมต่อ</li>
            </ol>
          </div>
        </div>
      )}

      {/* TAB 5: SQL MIGRATION & RLS SCRIPT */}
      {activeTab === 'sql' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-base font-heading font-bold text-slate-900">
                SQL Migration & Row Level Security (RLS) Policies
              </h3>
              <p className="text-slate-500 mt-0.5">
                สคริปต์สร้างตาราง PostgreSQL, Foreign Keys, Indexes, Triggers และ RLS Policies สำหรับ Supabase
              </p>
            </div>

            <button
              onClick={handleCopyMigration}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs transition-colors shrink-0"
            >
              {copiedMigration ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>คัดลอกสำเร็จ!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>คัดลอก SQL Migration</span>
                </>
              )}
            </button>
          </div>

          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 leading-relaxed text-[11px]">
            <strong>การทำงานของ RLS:</strong> กำหนดให้ผู้ดูแลระบบ (Admin) และครูห้องพยาบาล (Nurse) เข้าถึงข้อมูลนักเรียนและบันทึกการรักษาได้ทั้งโรงเรียน ส่วนครูประจำชั้น (Teacher) จะถูกจำกัดด้วย Policy ให้เข้าถึงได้เฉพาะนักเรียนในห้องที่ตนรับผิดชอบเท่านั้น (Classroom Isolation)
          </div>

          <pre className="p-4 bg-slate-950 text-slate-200 rounded-xl font-mono text-[11px] overflow-x-auto max-h-[500px] leading-relaxed">
            {SUPABASE_SQL_MIGRATION}
          </pre>
        </div>
      )}

      {/* TAB 6: Backup & Reset */}
      {activeTab === 'backup' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs max-w-2xl space-y-6 text-xs">
          <div>
            <h3 className="text-base font-heading font-bold text-slate-900">
              จัดการข้อมูล สำรองข้อมูล และการล้างข้อมูลเพื่อเริ่มใช้งานจริง
            </h3>
            <p className="text-slate-500 mt-0.5">
              เลือกคำสั่งจัดการข้อมูลตามความต้องการสำหรับการใช้งานจริงของโรงเรียนวัดใหม่อมตรส
            </p>
          </div>

          {/* Action 1: Clear Visits Only */}
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-semibold text-amber-950 text-sm">
                  1. ล้างประวัติการเข้าห้องพยาบาลตัวอย่างทั้งหมด (เริ่มต้น 0 รายการ)
                </h4>
                <p className="text-amber-800 text-[11px] mt-0.5">
                  ล้างเฉพาะบันทึกประวัติการรักษาตัวอย่างทั้งหมดให้เป็น 0 รายการ โดยคงรายชื่อนักเรียนไว้ เพื่อให้พร้อมสำหรับการบันทึกการเข้าใช้ห้องพยาบาลจริง
                </p>
              </div>
              <button
                onClick={handleClearVisits}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold shrink-0 shadow-2xs"
              >
                ล้างประวัติการรักษา
              </button>
            </div>
          </div>

          {/* Action 2: Clear Students Only */}
          <div className="p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-semibold text-slate-900 text-sm">
                  2. ล้างข้อมูลนักเรียนทั้งหมด (เริ่มต้น 0 คน)
                </h4>
                <p className="text-slate-500 text-[11px] mt-0.5">
                  ล้างรายชื่อนักเรียนทั้งหมดให้เป็นว่างเปล่า เพื่อเตรียมนำเข้าไฟล์รายชื่อนักเรียนจริงของท่านผ่านระบบนำเข้า Excel / CSV (7-Step Import Wizard)
                </p>
              </div>
              <button
                onClick={handleClearStudents}
                className="px-4 py-2 border border-rose-300 text-rose-700 hover:bg-rose-50 rounded-lg font-semibold shrink-0"
              >
                ล้างรายชื่อนักเรียน
              </button>
            </div>
          </div>

          {/* Action 3: Restore Students 2569 */}
          <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-semibold text-blue-950 text-sm">
                  3. คืนค่ารายชื่อนักเรียน 55 คน โรงเรียนวัดใหม่อมตรส (ปีการศึกษา 2569)
                </h4>
                <p className="text-blue-800 text-[11px] mt-0.5">
                  โหลดรายชื่อนักเรียนจริง 55 คน (ชั้น ป.1 ถึง ป.6) จากเอกสารทางการของโรงเรียนวัดใหม่อมตรส
                </p>
              </div>
              <button
                onClick={handleRestoreStudents}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shrink-0 shadow-2xs"
              >
                โหลดรายชื่อ 55 คน
              </button>
            </div>
          </div>

          {/* Action 4: Download Backup */}
          <div className="p-4 rounded-xl border border-slate-200 space-y-3">
            <h4 className="font-semibold text-slate-900 text-sm">4. ดาวน์โหลดไฟล์สำรองข้อมูล (JSON Backup)</h4>
            <p className="text-slate-500 text-[11px]">
              สำรองข้อมูลปัจจุบันทั้งหมดในระบบเป็นไฟล์ JSON รวมถึงคลังยา หมวดหมู่อาการ และ Audit Logs
            </p>
            <button
              onClick={handleDownloadBackup}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              <Download className="w-4 h-4" />
              <span>ดาวน์โหลดไฟล์สำรองข้อมูล</span>
            </button>
          </div>

          {/* Action 5: Reset All */}
          <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-semibold text-rose-900 text-sm">5. รีเซ็ตระบบสู่ค่าเริ่มต้นพร้อมใช้งานจริง</h4>
                <p className="text-rose-700 text-[11px] mt-0.5">
                  รีเซ็ตข้อมูลทั้งหมดกลับสู่ค่าเริ่มต้น: ประวัติการรักษา 0 รายการ, รายชื่อนักเรียน 55 คนโรงเรียนวัดใหม่อมตรส, หมวดหมู่อาการและคลังยาเริ่มต้น
                </p>
              </div>
              <button
                onClick={handleResetDefaults}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold shrink-0 shadow-2xs"
              >
                รีเซ็ตสู่ค่าเริ่มต้น
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
