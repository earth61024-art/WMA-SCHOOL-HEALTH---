import React, { useState, useEffect } from 'react';
import { 
  UserCog, 
  UserPlus, 
  Shield, 
  HeartPulse, 
  User, 
  CheckCircle2, 
  XCircle, 
  Edit2, 
  Lock, 
  Activity, 
  FileText, 
  History,
  X
} from 'lucide-react';
import { AuditLog, Classroom, UserProfile, UserRole } from '../../types';
import { dataService } from '../../services/dataService';

interface UserManagementViewProps {
  currentUser: UserProfile;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({ currentUser }) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'audit_logs'>('users');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const loadData = () => {
    setUsers(dataService.getUsers());
    setClassrooms(dataService.getClassrooms());
    setAuditLogs(dataService.getAuditLogs());
  };

  const handleSaveUser = (userData: UserProfile) => {
    dataService.saveUser(userData);
    setEditingUser(null);
    setIsAddUserOpen(false);
    loadData();
  };

  const handleToggleActive = (user: UserProfile) => {
    const updated: UserProfile = { ...user, is_active: !user.is_active };
    dataService.saveUser(updated);
    loadData();
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 tracking-tight">
            ข้อมูลครูพยาบาลผู้ใช้งานระบบ
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-body mt-0.5">
            ข้อมูลครูผู้รับผิดชอบงานห้องพยาบาล โรงเรียนวัดใหม่อมตรส และประวัติการบันทึกข้อมูล (Audit Logs)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'users' && (
            <button
              onClick={() => {
                const nurse = users[0] || dataService.getNurseProfile();
                setEditingUser(nurse);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
              <span>แก้ไขข้อมูลครูพยาบาล</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('users')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'users'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <HeartPulse className="w-4 h-4" />
          <span>ข้อมูลครูพยาบาลผู้ใช้งาน ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('audit_logs')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'audit_logs'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>ประวัติการใช้งานระบบ (Audit Logs {auditLogs.length})</span>
        </button>
      </div>

      {/* TAB 1: USERS LIST */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <th className="py-3 px-4">ชื่อ - นามสกุล</th>
                  <th className="py-3 px-4">อีเมล / บัญชีเข้าใช้</th>
                  <th className="py-3 px-4">บทบาท (Role)</th>
                  <th className="py-3 px-4">ห้องเรียนที่รับผิดชอบ</th>
                  <th className="py-3 px-4">สถานะ</th>
                  <th className="py-3 px-4 text-right">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const assignedRoom = classrooms.find((c) => c.id === u.assigned_classroom_id);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700">
                            {u.role === 'admin' ? (
                              <Shield className="w-4 h-4 text-purple-600" />
                            ) : u.role === 'nurse' ? (
                              <HeartPulse className="w-4 h-4 text-blue-600" />
                            ) : (
                              <User className="w-4 h-4 text-emerald-600" />
                            )}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 block">{u.full_name}</span>
                            {u.position && (
                              <span className="text-[11px] text-slate-500 block">{u.position}</span>
                            )}
                            {u.phone && (
                              <span className="text-[10px] text-slate-400 font-mono block">📞 {u.phone}</span>
                            )}
                            {u.id === currentUser.id && (
                              <span className="text-[10px] text-blue-600 font-medium">(คุณกำลังใช้งานบัญชีนี้)</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {u.email}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {u.role === 'admin' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-purple-50 text-purple-700 font-semibold border border-purple-200 text-[11px]">
                            <Shield className="w-3 h-3" />
                            ผู้ดูแลระบบ (Admin)
                          </span>
                        )}
                        {u.role === 'nurse' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold border border-blue-200 text-[11px]">
                            <HeartPulse className="w-3 h-3" />
                            ครูห้องพยาบาล (Nurse)
                          </span>
                        )}
                        {u.role === 'teacher' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200 text-[11px]">
                            <User className="w-3 h-3" />
                            ครูประจำชั้น (Teacher)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {u.role === 'teacher' ? (
                          assignedRoom ? (
                            <span className="font-medium text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                              {assignedRoom.classroom_name} ({assignedRoom.grade_level})
                            </span>
                          ) : (
                            <span className="text-amber-600 text-[11px]">ยังไม่ระบุห้องเรียน</span>
                          )
                        ) : (
                          <span className="text-slate-400 text-[11px]">เข้าถึงทุกห้องเรียน</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          onClick={() => handleToggleActive(u)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                          }`}
                        >
                          {u.is_active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          <span>{u.is_active ? 'เปิดใช้งาน' : 'ระงับการใช้'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setEditingUser(u)}
                          className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded text-xs font-medium"
                        >
                          แก้ไขสิทธิ์
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: AUDIT LOGS */}
      {activeTab === 'audit_logs' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>บันทึกความปลอดภัยและการแก้ไขข้อมูล (Audit Trail) สำหรับการตรวจสอบย้อนหลัง</span>
            <span className="font-mono tabular-nums">ทั้งหมด {auditLogs.length} รายการ</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="bg-slate-100/60 border-b border-slate-200 text-slate-600 font-sans font-medium">
                  <th className="py-2.5 px-3">วัน - เวลา</th>
                  <th className="py-2.5 px-3">ผู้ดำเนินการ</th>
                  <th className="py-2.5 px-3">การกระทำ (Action)</th>
                  <th className="py-2.5 px-3">ตาราง</th>
                  <th className="py-2.5 px-3 font-sans">รายละเอียด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('th-TH')}
                    </td>
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-800 whitespace-nowrap">
                      {log.user_name}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        log.action === 'CREATE' ? 'bg-emerald-100 text-emerald-800' :
                        log.action === 'UPDATE' ? 'bg-amber-100 text-amber-800' :
                        log.action === 'DELETE' ? 'bg-rose-100 text-rose-800' :
                        log.action === 'IMPORT' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {log.table_name}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-slate-700">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT / ADD USER MODAL */}
      {(isAddUserOpen || editingUser) && (
        <UserModal
          user={editingUser}
          classrooms={classrooms}
          onClose={() => {
            setIsAddUserOpen(false);
            setEditingUser(null);
          }}
          onSave={handleSaveUser}
        />
      )}

    </div>
  );
};

interface UserModalProps {
  user: UserProfile | null;
  classrooms: Classroom[];
  onClose: () => void;
  onSave: (user: UserProfile) => void;
}

const UserModal: React.FC<UserModalProps> = ({
  user,
  classrooms,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<UserProfile>(() => {
    if (user) return user;
    return {
      id: 'user-nurse',
      full_name: 'นางสมหญิง สุขใจ',
      email: 'nurse@wmaschool.ac.th',
      role: 'nurse',
      position: 'ครูผู้รับผิดชอบงานห้องพยาบาล',
      phone: '02-281-2345 ต่อ 104',
      is_active: true,
      created_at: new Date().toISOString(),
    };
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name.trim() || !formData.email.trim()) {
      alert('กรุณากรอกชื่อและอีเมล');
      return;
    }
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 animate-in zoom-in-95 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-heading font-bold text-slate-900 text-base">
            {user ? 'แก้ไขข้อมูลครูพยาบาล' : 'ข้อมูลครูพยาบาลผู้ใช้งาน'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">
              ชื่อ - นามสกุล <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">
              อีเมล <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">
              ตำแหน่ง / หน้าที่รับผิดชอบ
            </label>
            <input
              type="text"
              placeholder="เช่น ครูผู้รับผิดชอบงานห้องพยาบาล, ครูชำนาญการ"
              value={formData.position || ''}
              onChange={(e) => setFormData({ ...formData, position: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">
              เบอร์โทรศัพท์ติดต่อ
            </label>
            <input
              type="text"
              placeholder="เช่น 02-281-2345 ต่อ 104 หรือเบอร์มือถือ"
              value={formData.phone || ''}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">บทบาท (Role)</label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
            >
              <option value="admin">ผู้ดูแลระบบ (Admin) - จัดการได้ทุกส่วน</option>
              <option value="nurse">ครูห้องพยาบาล (Nurse) - บันทึกและดูทั้งโรงเรียน</option>
              <option value="teacher">ครูประจำชั้น (Teacher) - ดูเฉพาะห้องที่ได้รับมอบหมาย</option>
            </select>
          </div>

          {formData.role === 'teacher' && (
            <div>
              <label className="block text-slate-700 font-medium mb-1">
                ห้องเรียนที่รับผิดชอบ (RLS Boundary)
              </label>
              <select
                value={formData.assigned_classroom_id || ''}
                onChange={(e) => setFormData({ ...formData, assigned_classroom_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              >
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.classroom_name} ({c.grade_level})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                ครูจะเห็นเฉพาะนักเรียนและประวัติการเข้าห้องพยาบาลของห้องนี้เท่านั้นตามหลัก PDPA
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveCheck"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="rounded text-blue-600"
            />
            <label htmlFor="isActiveCheck" className="text-slate-700 font-medium">
              เปิดใช้งานบัญชีนี้ (Active)
            </label>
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
            บันทึก
          </button>
        </div>
      </form>
    </div>
  );
};
