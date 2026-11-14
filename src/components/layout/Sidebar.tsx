import React from 'react';
import { 
  LayoutDashboard, 
  PlusCircle, 
  Clock, 
  Users, 
  BarChart3, 
  FileText, 
  UserCog, 
  Settings, 
  ShieldCheck,
  Building,
  School,
  FileSpreadsheet
} from 'lucide-react';
import { UserProfile } from '../../types';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  currentUser: UserProfile;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  currentUser,
}) => {
  // Navigation structure according to Section 3
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard ภาพรวม',
      icon: LayoutDashboard,
      allowedRoles: ['admin', 'nurse', 'teacher'],
    },
    {
      id: 'nurse-visit',
      label: 'บันทึกเข้าใช้ห้องพยาบาล',
      icon: PlusCircle,
      allowedRoles: ['admin', 'nurse'],
      highlight: true,
    },
    {
      id: 'history',
      label: 'ประวัติการใช้บริการ',
      icon: Clock,
      allowedRoles: ['admin', 'nurse', 'teacher'],
    },
    {
      id: 'students',
      label: 'ฐานข้อมูลนักเรียน',
      icon: Users,
      allowedRoles: ['admin', 'nurse', 'teacher'],
    },
    {
      id: 'analytics',
      label: 'สถิติและการวิเคราะห์',
      icon: BarChart3,
      allowedRoles: ['admin', 'nurse', 'teacher'],
    },
    {
      id: 'reports',
      label: 'รายงานและการพิมพ์',
      icon: FileText,
      allowedRoles: ['admin', 'nurse', 'teacher'],
    },
    {
      id: 'users',
      label: 'ข้อมูลครูพยาบาลและประวัติระบบ',
      icon: UserCog,
      allowedRoles: ['admin', 'nurse'],
    },
    {
      id: 'settings',
      label: 'ตั้งค่าระบบ',
      icon: Settings,
      allowedRoles: ['admin', 'nurse'],
    },
  ];

  const filteredItems = navItems.filter((item) =>
    item.allowedRoles.includes(currentUser.role)
  );

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 min-h-[calc(100vh-57px)] border-r border-slate-800">
      
      {/* School Badge / Header */}
      <div className="p-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="โลโก้โรงเรียนวัดใหม่อมตรส"
            className="w-10 h-10 rounded-full object-contain bg-white p-0.5 border border-blue-400/30 shadow-xs shrink-0"
          />
          <div>
            <h2 className="text-xs font-semibold text-white tracking-wide uppercase">
              โรงเรียนวัดใหม่อมตรส
            </h2>
            <p className="text-[11px] text-slate-400">
              เขตพระนคร กรุงเทพมหานคร
            </p>
          </div>
        </div>
      </div>

      {/* Role Notice for Teachers */}
      {currentUser.role === 'teacher' && (
        <div className="mx-3 mt-3 p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-[11px] text-emerald-300">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-200 mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>ขอบเขตสิทธิ์ครูประจำชั้น</span>
          </div>
          <p className="text-emerald-300/90 leading-relaxed">
            แสดงเฉพาะข้อมูลนักเรียนในห้องที่รับผิดชอบตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)
          </p>
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex-1 p-3 space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-3 py-1">
          เมนูหลัก
        </div>
        {filteredItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left ${
                isActive
                  ? 'bg-blue-600 text-white font-semibold shadow-xs'
                  : item.highlight
                  ? 'text-blue-300 hover:bg-slate-800 hover:text-white bg-blue-950/30'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-blue-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* System Footer info */}
      <div className="p-3 border-t border-slate-800 text-[11px] text-slate-500">
        <div className="flex items-center justify-between">
          <span>WMA School Health</span>
          <span className="font-mono text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400">v1.0.0</span>
        </div>
        <p className="text-[10px] text-slate-500 mt-1">
           Wat Mai Amataros School
        </p>
      </div>

    </aside>
  );
};
