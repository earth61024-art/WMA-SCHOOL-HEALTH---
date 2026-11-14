import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Database, 
  CheckCircle2, 
  AlertTriangle, 
  User, 
  ChevronDown, 
  LogOut, 
  Shield, 
  HeartPulse, 
  Calendar,
  ExternalLink,
  Edit2,
  X,
  Check,
  Cloud
} from 'lucide-react';
import { UserProfile } from '../../types';
import { dataService } from '../../services/dataService';
import { getSupabaseCredentials, testSupabaseConnection } from '../../services/supabaseClient';
import { useGoogleWorkspace } from '../../contexts/GoogleWorkspaceContext';
import { TARGET_GOOGLE_EMAIL } from '../../services/googleWorkspaceService';

interface TopbarProps {
  currentUser: UserProfile;
  onUserChange: (user: UserProfile) => void;
  onOpenSettingsTab?: (tab: string) => void;
  onNavigate: (view: string) => void;
  onOpenMobileMenu?: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  currentUser,
  onUserChange,
  onOpenSettingsTab,
  onNavigate,
}) => {
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isEditNurseModalOpen, setIsEditNurseModalOpen] = useState(false);
  const [supabaseStatus, setSupabaseStatus] = useState<{ isConnected: boolean; message: string; isChecking: boolean }>({
    isConnected: false,
    message: 'กำลังตรวจสอบ...',
    isChecking: true,
  });
  const { googleUser, needsAuth } = useGoogleWorkspace();

  // Nurse edit form state
  const nurseProfile = dataService.getNurseProfile();
  const [nurseForm, setNurseForm] = useState({
    full_name: nurseProfile.full_name,
    position: nurseProfile.position || 'ครูผู้รับผิดชอบงานห้องพยาบาล',
    phone: nurseProfile.phone || '02-281-2345 ต่อ 104',
    email: nurseProfile.email || 'nurse@wmaschool.ac.th',
  });
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);

  const allUsers = dataService.getUsers();
  const academicYear = dataService.getAcademicYear();

  useEffect(() => {
    checkConnection();
  }, []);

  // Sync nurseForm if nurseProfile changes
  useEffect(() => {
    const np = dataService.getNurseProfile();
    setNurseForm({
      full_name: np.full_name,
      position: np.position || 'ครูผู้รับผิดชอบงานห้องพยาบาล',
      phone: np.phone || '02-281-2345 ต่อ 104',
      email: np.email || 'nurse@wmaschool.ac.th',
    });
  }, [isEditNurseModalOpen, currentUser]);

  const checkConnection = async () => {
    setSupabaseStatus(prev => ({ ...prev, isChecking: true }));
    const creds = getSupabaseCredentials();
    if (!creds.url || !creds.anonKey) {
      setSupabaseStatus({
        isConnected: false,
        message: 'โหมดจัดเก็บในเครื่อง (Local Storage) - ยังไม่ได้เชื่อมต่อ Supabase ฐานข้อมูลจริง',
        isChecking: false,
      });
      return;
    }

    const res = await testSupabaseConnection(creds.url, creds.anonKey);
    setSupabaseStatus({
      isConnected: res.success,
      message: res.success 
        ? 'เชื่อมต่อฐานข้อมูล Supabase สำเร็จ (PostgreSQL)' 
        : `เชื่อมต่อไม่สำเร็จ: ${res.message}`,
      isChecking: false,
    });
  };

  const handleSelectUser = (user: UserProfile) => {
    onUserChange(user);
    setIsUserDropdownOpen(false);
  };

  const handleSaveNurse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nurseForm.full_name.trim()) {
      alert('กรุณากรอกชื่อครูพยาบาล');
      return;
    }
    const updated = dataService.updateNurseProfile({
      full_name: nurseForm.full_name.trim(),
      position: nurseForm.position.trim(),
      phone: nurseForm.phone.trim(),
      email: nurseForm.email.trim(),
    });

    if (currentUser.role === 'nurse' || currentUser.id === 'user-nurse') {
      onUserChange(updated);
    }
    setSaveSuccessNotice(true);
    setTimeout(() => {
      setSaveSuccessNotice(false);
      setIsEditNurseModalOpen(false);
    }, 1200);
  };

  const todayThai = new Date().toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          
          {/* Left: School & System Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="โลโก้ห้องพยาบาล โรงเรียนวัดใหม่อมตรส"
              className="h-11 w-11 rounded-full object-contain shadow-xs shrink-0 border border-blue-200 bg-white p-0.5 hover:scale-105 transition-transform"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-slate-900 text-base sm:text-lg tracking-tight leading-none truncate">
                  WMA SCHOOL HEALTH
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  วัดใหม่อมตรส
                </span>
              </div>
              <p className="text-xs text-slate-500 font-body truncate mt-0.5">
                ห้องพยาบาลโรงเรียนวัดใหม่อมตรส · ปีการศึกษา {academicYear.year_name} (ภาคเรียนที่ {academicYear.semester})
              </p>
            </div>
          </div>

          {/* Center: Live Google & Supabase Status Indicators */}
          <div className="hidden lg:flex items-center gap-2">
            <button
              onClick={() => {
                if (onOpenSettingsTab) onOpenSettingsTab('google');
                onNavigate('settings');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                googleUser
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-blue-50/80 border-blue-200 text-blue-800 hover:bg-blue-100'
              }`}
              title={`คลิกเพื่อเชื่อมข้อมูลกับ Firebase และบัญชี Google (${TARGET_GOOGLE_EMAIL})`}
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-[240px]">
                {googleUser ? (
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 inline shrink-0" />
                    Firebase & Google: {googleUser.email}
                  </span>
                ) : (
                  <span>เชื่อมต่อ Firebase & Google ({TARGET_GOOGLE_EMAIL})</span>
                )}
              </span>
            </button>

            <button
              onClick={() => {
                if (onOpenSettingsTab) onOpenSettingsTab('supabase');
                onNavigate('settings');
              }}
              className={`hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                supabaseStatus.isConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-amber-50/80 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
              title="คลิกเพื่อตั้งค่าการเชื่อมต่อฐานข้อมูล Supabase"
            >
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-[220px]">
                {supabaseStatus.isConnected ? (
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 inline" />
                    Supabase: เชื่อมต่อแล้ว
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 inline" />
                    โหมด Local Storage
                  </span>
                )}
              </span>
            </button>
          </div>

          {/* Right: Date & User Switcher & Edit Nurse Button */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{todayThai}</span>
            </div>

            {/* Quick Button: Edit Nurse Profile */}
            <button
              onClick={() => setIsEditNurseModalOpen(true)}
              title="แก้ไขข้อมูลครูพยาบาล"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Edit2 className="h-3.5 w-3.5 text-blue-600" />
              <span className="hidden sm:inline">เปลี่ยนข้อมูลครูพยาบาล</span>
            </button>

            {/* User Account: School Nurse Profile */}
            <div className="relative">
              <button
                onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                className="flex items-center gap-2 p-1.5 pr-2.5 rounded-lg hover:bg-slate-100 transition-colors border border-slate-200/80 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs uppercase overflow-hidden border border-blue-200">
                  <HeartPulse className="h-4 w-4 text-blue-600" />
                </div>
                <div className="text-left hidden md:block">
                  <div className="text-xs font-semibold text-slate-800 truncate max-w-[140px]">
                    {currentUser.full_name}
                  </div>
                  <div className="text-[11px] text-blue-600 font-medium truncate max-w-[140px]">
                    {currentUser.position || 'ครูห้องพยาบาล'}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {/* Dropdown Menu: School Nurse Info & Settings */}
              {isUserDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsUserDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 py-3 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-4 pb-3 border-b border-slate-100">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          ครูพยาบาลผู้ใช้งานหลัก
                        </span>
                        <span className="flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          ใช้งานปกติ
                        </span>
                      </div>
                      <h4 className="text-sm font-heading font-bold text-slate-900 mt-2">
                        {currentUser.full_name}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {currentUser.position || 'ครูผู้รับผิดชอบงานห้องพยาบาล'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        โรงเรียนวัดใหม่อมตรส กรุงเทพมหานคร
                      </p>
                    </div>

                    <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-slate-400">เบอร์โทรศัพท์:</span>
                        <span className="font-mono font-medium text-slate-800">{currentUser.phone || '02-281-2345 ต่อ 104'}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-slate-400">อีเมลติดต่อ:</span>
                        <span className="font-mono font-medium text-slate-800 truncate max-w-[170px]">{currentUser.email || 'nurse@wmaschool.ac.th'}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-slate-400">สิทธิ์การใช้งาน:</span>
                        <span className="font-semibold text-blue-700">เข้าถึงข้อมูลทุกส่วนของห้องพยาบาล</span>
                      </div>
                    </div>

                    <div className="p-2 space-y-1">
                      <button
                        onClick={() => {
                          setIsUserDropdownOpen(false);
                          setIsEditNurseModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-blue-700 hover:bg-blue-50 rounded-lg flex items-center gap-2 font-medium transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>แก้ไขข้อมูลครูพยาบาล</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsUserDropdownOpen(false);
                          if (onOpenSettingsTab) onOpenSettingsTab('google');
                          onNavigate('settings');
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-emerald-700 hover:bg-emerald-50 rounded-lg flex items-center justify-between font-medium transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                          <span>เชื่อมต่อ Google Drive & Sheets</span>
                        </span>
                        <span className="text-emerald-500">&rarr;</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsUserDropdownOpen(false);
                          if (onOpenSettingsTab) onOpenSettingsTab('school');
                          onNavigate('settings');
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-50 rounded-lg flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>ตั้งค่าระบบและข้อมูลโรงเรียน</span>
                        <span className="text-slate-400">&rarr;</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

          </div>

        </div>
      </header>

      {/* Edit Nurse Profile Modal */}
      {isEditNurseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form 
            onSubmit={handleSaveNurse} 
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 animate-in zoom-in-95 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                  <HeartPulse className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-slate-900 text-sm sm:text-base">
                    แก้ไขข้อมูลครูพยาบาล
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    ข้อมูลผู้รับผิดชอบงานห้องพยาบาล โรงเรียนวัดใหม่อมตรส
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setIsEditNurseModalOpen(false)} 
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveSuccessNotice && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-medium">บันทึกข้อมูลครูพยาบาลเรียบร้อยแล้ว</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  ชื่อ - นามสกุลครูพยาบาล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น นางสมหญิง สุขใจ หรือชื่อ-สกุลจริง"
                  value={nurseForm.full_name}
                  onChange={(e) => setNurseForm({ ...nurseForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  ตำแหน่ง / หน้าที่รับผิดชอบ
                </label>
                <input
                  type="text"
                  placeholder="เช่น ครูผู้รับผิดชอบงานห้องพยาบาล, ครูชำนาญการ"
                  value={nurseForm.position}
                  onChange={(e) => setNurseForm({ ...nurseForm, position: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  เบอร์โทรศัพท์ติดต่อห้องพยาบาล
                </label>
                <input
                  type="text"
                  placeholder="เช่น 02-281-2345 ต่อ 104 หรือเบอร์มือถือ"
                  value={nurseForm.phone}
                  onChange={(e) => setNurseForm({ ...nurseForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  อีเมลติดต่อ
                </label>
                <input
                  type="email"
                  placeholder="nurse@wmaschool.ac.th"
                  value={nurseForm.email}
                  onChange={(e) => setNurseForm({ ...nurseForm, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEditNurseModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>บันทึกข้อมูล</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
