/**
 * WMA SCHOOL HEALTH - Unified Data Service Layer
 * Supports both Live Supabase PostgreSQL database and robust LocalStorage persistence
 * with Audit Logging and Role-based filtering.
 */

import {
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_CLASSROOMS,
  DEFAULT_MEDICINES,
  DEFAULT_SYMPTOM_CATEGORIES,
  DEFAULT_USERS,
  SEED_STUDENTS,
  SEED_VISITS,
} from '../data/seedData';
import {
  AcademicYear,
  AlertThresholdSettings,
  AuditLog,
  Classroom,
  MedicineItem,
  NurseVisit,
  SchoolDirectorInfo,
  Student,
  SymptomCategory,
  UserProfile,
  UserRole,
} from '../types';
import { getSupabaseClient } from './supabaseClient';
import {
  deleteCategoryFromFirestore,
  deleteVisitFromFirestore,
  pushAllLocalDataToFirestore,
  syncAuditLogToFirestore,
  syncCategoryToFirestore,
  syncMedicineToFirestore,
  syncSchoolConfigToFirestore,
  syncStudentToFirestore,
  syncVisitToFirestore,
} from './firestoreSyncService';

const STORAGE_KEYS = {
  STUDENTS: 'wma_students_v1',
  VISITS: 'wma_visits_v1',
  CLASSROOMS: 'wma_classrooms_v1',
  CATEGORIES: 'wma_categories_v1',
  MEDICINES: 'wma_medicines_v1',
  USERS: 'wma_users_v1',
  AUDIT_LOGS: 'wma_audit_logs_v1',
  ACADEMIC_YEAR: 'wma_academic_year_v1',
  ALERT_SETTINGS: 'wma_alert_settings_v1',
  DIRECTOR_INFO: 'wma_director_info_v1',
  CURRENT_USER: 'wma_current_user_v1',
};

class DataService {
  private currentUser: UserProfile = DEFAULT_USERS[0]; // School Nurse Kru Somying Sukjai

  constructor() {
    this.initStorage();
  }

  private initStorage(): void {
    const PRODUCTION_CLEAN_KEY = 'wma_clean_production_v2';
    if (!localStorage.getItem(PRODUCTION_CLEAN_KEY)) {
      // Clear all sample visits for production readiness
      localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify([]));
      localStorage.setItem(PRODUCTION_CLEAN_KEY, 'true');
    }

    // Migration to ensure only the school nurse exists in user roles
    const NURSE_ONLY_MIGRATION = 'wma_nurse_only_v4';
    if (!localStorage.getItem(NURSE_ONLY_MIGRATION)) {
      const nurseUser = DEFAULT_USERS[0];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([nurseUser]));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(nurseUser));
      this.currentUser = nurseUser;
      localStorage.setItem(NURSE_ONLY_MIGRATION, 'true');
    }

    if (!localStorage.getItem(STORAGE_KEYS.STUDENTS)) {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(SEED_STUDENTS));
    }

    // One-time migration: clear blood_group from all existing student records
    const CLEAR_BLOOD_GROUP_KEY = 'wma_clear_blood_group_v1';
    if (!localStorage.getItem(CLEAR_BLOOD_GROUP_KEY)) {
      try {
        const rawStudents = localStorage.getItem(STORAGE_KEYS.STUDENTS);
        if (rawStudents) {
          const parsedStudents = JSON.parse(rawStudents) as Student[];
          const cleaned = parsedStudents.map((s) => {
            const copy = { ...s };
            delete copy.blood_group;
            return copy;
          });
          localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(cleaned));
        }
      } catch {
        // ignore parse errors
      }
      localStorage.setItem(CLEAR_BLOOD_GROUP_KEY, 'true');
    }
    if (!localStorage.getItem(STORAGE_KEYS.VISITS)) {
      localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CLASSROOMS)) {
      localStorage.setItem(STORAGE_KEYS.CLASSROOMS, JSON.stringify(DEFAULT_CLASSROOMS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_SYMPTOM_CATEGORIES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.MEDICINES)) {
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(DEFAULT_MEDICINES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACADEMIC_YEAR)) {
      localStorage.setItem(STORAGE_KEYS.ACADEMIC_YEAR, JSON.stringify(DEFAULT_ACADEMIC_YEAR));
    }
    if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) {
      const initialLogs: AuditLog[] = [
        {
          id: 'log-seed-1',
          user_id: 'user-nurse',
          user_name: 'นางสมหญิง สุขใจ (ครูห้องพยาบาล)',
          action: 'IMPORT',
          table_name: 'students',
          details: 'เริ่มต้นนำเข้าข้อมูลนักเรียนโรงเรียนวัดใหม่อมตรส 55 คน (ปีการศึกษา 2569)',
          created_at: new Date().toISOString(),
        },
      ];
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(initialLogs));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ALERT_SETTINGS)) {
      const defaultAlerts: AlertThresholdSettings = {
        maxVisitsPerMonth: 5,
        periodDays: 30,
        alertEnabled: true,
      };
      localStorage.setItem(STORAGE_KEYS.ALERT_SETTINGS, JSON.stringify(defaultAlerts));
    }
    if (!localStorage.getItem(STORAGE_KEYS.DIRECTOR_INFO)) {
      const defaultDirector: SchoolDirectorInfo = {
        director_name: '',
        director_position: 'ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส',
      };
      localStorage.setItem(STORAGE_KEYS.DIRECTOR_INFO, JSON.stringify(defaultDirector));
    }

    const savedUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed && parsed.role === 'nurse') {
          this.currentUser = parsed;
        } else {
          this.currentUser = DEFAULT_USERS[0];
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(DEFAULT_USERS[0]));
        }
      } catch {
        this.currentUser = DEFAULT_USERS[0];
      }
    }
  }

  // --- Auth & User Profile ---
  getCurrentUser(): UserProfile {
    if (!this.currentUser || this.currentUser.role !== 'nurse') {
      this.currentUser = this.getNurseProfile();
    }
    return this.currentUser;
  }

  setCurrentUser(user: UserProfile): void {
    this.currentUser = user;
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    this.logAudit({
      action: 'LOGIN',
      table_name: 'profiles',
      record_id: user.id,
      details: `ผู้ใช้ ${user.full_name} (${user.role}) เข้าสู่ระบบ`,
    });
  }

  getUsers(): UserProfile[] {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    let users: UserProfile[] = raw ? JSON.parse(raw) : DEFAULT_USERS;
    const nurseOnly = users.filter((u) => u.role === 'nurse');
    if (nurseOnly.length === 0) {
      return DEFAULT_USERS;
    }
    return nurseOnly;
  }

  getNurseProfile(): UserProfile {
    const users = this.getUsers();
    const nurse = users.find((u) => u.role === 'nurse') || users.find((u) => u.id === 'user-nurse');
    return nurse || DEFAULT_USERS[0];
  }

  updateNurseProfile(nurseData: Partial<UserProfile>): UserProfile {
    const currentNurse = this.getNurseProfile();
    const updated: UserProfile = {
      ...currentNurse,
      ...nurseData,
      id: currentNurse.id,
      role: 'nurse',
      updated_at: new Date().toISOString(),
    };
    this.saveUser(updated);
    if (this.currentUser.id === currentNurse.id || this.currentUser.role === 'nurse') {
      this.currentUser = updated;
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(updated));
    }
    syncSchoolConfigToFirestore('nurse_profile', updated as unknown as Record<string, unknown>).catch((e) =>
      console.warn('Firestore nurse_profile sync warning:', e)
    );
    return updated;
  }

  saveUser(user: UserProfile): void {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    const old = idx >= 0 ? users[idx] : undefined;
    if (idx >= 0) {
      users[idx] = { ...user, updated_at: new Date().toISOString() };
    } else {
      users.push({ ...user, created_at: new Date().toISOString() });
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    if (this.currentUser && this.currentUser.id === user.id) {
      this.currentUser = { ...this.currentUser, ...user };
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(this.currentUser));
    }

    this.logAudit({
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      table_name: 'profiles',
      record_id: user.id,
      details: `${idx >= 0 ? 'แก้ไข' : 'เพิ่ม'}ข้อมูลผู้ใช้งาน: ${user.full_name} (${user.role})`,
      old_data: old as unknown as Record<string, unknown>,
      new_data: user as unknown as Record<string, unknown>,
    });
  }

  // --- Audit Logging ---
  getAuditLogs(): AuditLog[] {
    const raw = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
    return raw ? JSON.parse(raw) : [];
  }

  logAudit(log: Omit<AuditLog, 'id' | 'user_id' | 'user_name' | 'created_at'>): void {
    const logs = this.getAuditLogs();
    const newEntry: AuditLog = {
      ...log,
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      user_id: this.currentUser.id,
      user_name: this.currentUser.full_name,
      created_at: new Date().toISOString(),
    };
    logs.unshift(newEntry);
    // Keep last 500 logs
    if (logs.length > 500) logs.pop();
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs));
    syncAuditLogToFirestore(newEntry).catch((e) =>
      console.warn('Firestore audit_log sync warning:', e)
    );
  }

  // --- Classrooms & Academic Year ---
  getClassrooms(): Classroom[] {
    const raw = localStorage.getItem(STORAGE_KEYS.CLASSROOMS);
    return raw ? JSON.parse(raw) : DEFAULT_CLASSROOMS;
  }

  getAcademicYear(): AcademicYear {
    const raw = localStorage.getItem(STORAGE_KEYS.ACADEMIC_YEAR);
    return raw ? JSON.parse(raw) : DEFAULT_ACADEMIC_YEAR;
  }

  updateAcademicYear(ay: AcademicYear): void {
    localStorage.setItem(STORAGE_KEYS.ACADEMIC_YEAR, JSON.stringify(ay));
    syncSchoolConfigToFirestore('academic_year', ay as unknown as Record<string, unknown>).catch((e) =>
      console.warn('Firestore academic_year sync warning:', e)
    );
    this.logAudit({
      action: 'UPDATE',
      table_name: 'academic_years',
      record_id: ay.id,
      details: `อัปเดตข้อมูลปีการศึกษาเป็น ${ay.year_name} ภาคเรียนที่ ${ay.semester}`,
      new_data: ay as unknown as Record<string, unknown>,
    });
  }

  // --- School Director Info ---
  getDirectorInfo(): SchoolDirectorInfo {
    const raw = localStorage.getItem(STORAGE_KEYS.DIRECTOR_INFO);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        // fallback below
      }
    }
    return {
      director_name: '',
      director_position: 'ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส',
    };
  }

  updateDirectorInfo(info: Partial<SchoolDirectorInfo>): SchoolDirectorInfo {
    const current = this.getDirectorInfo();
    const updated: SchoolDirectorInfo = {
      ...current,
      ...info,
      director_name: (info.director_name !== undefined ? info.director_name : current.director_name).trim(),
      director_position: (info.director_position !== undefined ? info.director_position : current.director_position).trim() || 'ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส',
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEYS.DIRECTOR_INFO, JSON.stringify(updated));
    syncSchoolConfigToFirestore('director_info', updated as unknown as Record<string, unknown>).catch((e) =>
      console.warn('Firestore director_info sync warning:', e)
    );
    this.logAudit({
      action: 'UPDATE',
      table_name: 'system_settings',
      details: `อัปเดตข้อมูลผู้อำนวยการสถานศึกษา: ${updated.director_name || '(ไม่ได้ระบุชื่อ)'}`,
      old_data: current as unknown as Record<string, unknown>,
      new_data: updated as unknown as Record<string, unknown>,
    });
    return updated;
  }

  // --- Symptom Categories ---
  getSymptomCategories(): SymptomCategory[] {
    const raw = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    return raw ? JSON.parse(raw) : DEFAULT_SYMPTOM_CATEGORIES;
  }

  saveSymptomCategory(cat: SymptomCategory): void {
    const list = this.getSymptomCategories();
    const idx = list.findIndex((c) => c.id === cat.id);
    if (idx >= 0) {
      list[idx] = cat;
    } else {
      list.push(cat);
    }
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(list));
    syncCategoryToFirestore(cat).catch((e) =>
      console.warn('Firestore category sync warning:', e)
    );
    this.logAudit({
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      table_name: 'symptom_categories',
      record_id: cat.id,
      details: `${idx >= 0 ? 'แก้ไข' : 'เพิ่ม'}หมวดหมู่อาการ: ${cat.category_name}`,
      new_data: cat as unknown as Record<string, unknown>,
    });
  }

  deleteSymptomCategory(id: string): void {
    const list = this.getSymptomCategories();
    const target = list.find((c) => c.id === id);
    const updated = list.filter((c) => c.id !== id);
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(updated));
    deleteCategoryFromFirestore(id).catch((e) =>
      console.warn('Firestore category delete warning:', e)
    );
    if (target) {
      this.logAudit({
        action: 'DELETE',
        table_name: 'symptom_categories',
        record_id: id,
        details: `ลบหมวดหมู่อาการ: ${target.category_name}`,
      });
    }
  }

  // --- Medicines ---
  getMedicines(): MedicineItem[] {
    const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
    return raw ? JSON.parse(raw) : DEFAULT_MEDICINES;
  }

  saveMedicine(med: MedicineItem): void {
    const list = this.getMedicines();
    const idx = list.findIndex((m) => m.id === med.id);
    if (idx >= 0) {
      list[idx] = med;
    } else {
      list.push(med);
    }
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(list));
    syncMedicineToFirestore(med).catch((e) =>
      console.warn('Firestore medicine sync warning:', e)
    );
  }

  // --- Alert Settings ---
  getAlertSettings(): AlertThresholdSettings {
    const raw = localStorage.getItem(STORAGE_KEYS.ALERT_SETTINGS);
    return raw
      ? JSON.parse(raw)
      : { maxVisitsPerMonth: 5, periodDays: 30, alertEnabled: true };
  }

  saveAlertSettings(settings: AlertThresholdSettings): void {
    localStorage.setItem(STORAGE_KEYS.ALERT_SETTINGS, JSON.stringify(settings));
    syncSchoolConfigToFirestore('alert_settings', settings as unknown as Record<string, unknown>).catch((e) =>
      console.warn('Firestore alert_settings sync warning:', e)
    );
    this.logAudit({
      action: 'UPDATE',
      table_name: 'system_settings',
      details: `อัปเดตเกณฑ์แจ้งเตือนการเข้าห้องพยาบาลซ้ำ: ${settings.maxVisitsPerMonth} ครั้งในรอบ ${settings.periodDays} วัน`,
    });
  }

  // --- Students Management with Role-Based Privacy ---
  async getStudents(): Promise<Student[]> {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client.from('students').select('*');
        if (!error && data && data.length > 0) {
          return data as Student[];
        }
      } catch (err) {
        console.warn('Supabase query error, fallback to local storage:', err);
      }
    }

    const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    let allStudents: Student[] = raw ? JSON.parse(raw) : SEED_STUDENTS;

    // Enforce role permission: Teacher only sees students of their assigned classroom
    if (this.currentUser.role === 'teacher' && this.currentUser.assigned_classroom_id) {
      allStudents = allStudents.filter(
        (s) => s.classroom_id === this.currentUser.assigned_classroom_id
      );
    }

    return allStudents;
  }

  async getAllStudentsUnfiltered(): Promise<Student[]> {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    return raw ? JSON.parse(raw) : SEED_STUDENTS;
  }

  async getStudentById(id: string): Promise<Student | null> {
    const students = await this.getStudents();
    return students.find((s) => s.id === id) || null;
  }

  async getStudentByCode(code: string): Promise<Student | null> {
    const students = await this.getStudents();
    return students.find((s) => s.student_code.trim() === code.trim()) || null;
  }

  async saveStudent(student: Student): Promise<Student> {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    const list: Student[] = raw ? JSON.parse(raw) : [...SEED_STUDENTS];

    const idx = list.findIndex((s) => s.id === student.id || s.student_code === student.student_code);
    const oldData = idx >= 0 ? list[idx] : undefined;

    const normalizedStudent: Student = { ...student };
    if (!normalizedStudent.blood_group || !normalizedStudent.blood_group.trim()) {
      delete normalizedStudent.blood_group;
    }

    let savedStudent: Student;
    if (idx >= 0) {
      savedStudent = { ...normalizedStudent, updated_at: new Date().toISOString() };
      list[idx] = savedStudent;
    } else {
      savedStudent = {
        ...normalizedStudent,
        id: normalizedStudent.id || `std-${normalizedStudent.student_code}-${Date.now()}`,
        created_at: new Date().toISOString(),
      };
      list.push(savedStudent);
    }

    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(list));

    this.logAudit({
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      table_name: 'students',
      record_id: savedStudent.id,
      details: `${idx >= 0 ? 'แก้ไข' : 'เพิ่ม'}ข้อมูลนักเรียน: ${savedStudent.student_code} ${savedStudent.title}${savedStudent.first_name} ${savedStudent.last_name} (${savedStudent.classroom_name})`,
      old_data: oldData as unknown as Record<string, unknown>,
      new_data: savedStudent as unknown as Record<string, unknown>,
    });

    // Sync to Firestore if signed in
    syncStudentToFirestore(savedStudent).catch((e) =>
      console.warn('Could not sync student to Firestore:', e)
    );

    // Sync to Supabase if connected
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.from('students').upsert(savedStudent);
      } catch (e) {
        console.warn('Could not sync student to Supabase:', e);
      }
    }

    return savedStudent;
  }

  async batchImportStudents(newStudents: Student[]): Promise<{ imported: number; updated: number }> {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    const list: Student[] = raw ? JSON.parse(raw) : [...SEED_STUDENTS];

    let imported = 0;
    let updated = 0;

    for (const std of newStudents) {
      const idx = list.findIndex(
        (s) => s.student_code === std.student_code || (s.id && s.id === std.id)
      );
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...std, updated_at: new Date().toISOString() };
        updated++;
      } else {
        list.push({
          ...std,
          id: std.id || `std-${std.student_code}-${Date.now()}`,
          created_at: new Date().toISOString(),
        });
        imported++;
      }
    }

    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(list));

    this.logAudit({
      action: 'IMPORT',
      table_name: 'students',
      details: `นำเข้าข้อมูลนักเรียนสำเร็จ: เพิ่มใหม่ ${imported} คน, อัปเดตข้อมูล ${updated} คน`,
    });

    // Sync imported students to Firestore if signed in
    Promise.all(list.map((s) => syncStudentToFirestore(s))).catch((e) =>
      console.warn('Could not batch sync students to Firestore:', e)
    );

    return { imported, updated };
  }

  // --- Nurse Visits Management with Role-Based Privacy ---
  async getVisits(): Promise<NurseVisit[]> {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client.from('nurse_visits').select('*').order('visit_date', { ascending: false });
        if (!error && data && data.length > 0) {
          return data as NurseVisit[];
        }
      } catch (err) {
        console.warn('Supabase query error, fallback to local storage:', err);
      }
    }

    const raw = localStorage.getItem(STORAGE_KEYS.VISITS);
    let allVisits: NurseVisit[] = raw ? JSON.parse(raw) : SEED_VISITS;

    // Enforce role permission: Teacher only sees visits for their assigned classroom
    if (this.currentUser.role === 'teacher' && this.currentUser.assigned_classroom_id) {
      allVisits = allVisits.filter(
        (v) => v.classroom_id === this.currentUser.assigned_classroom_id
      );
    }

    return allVisits.sort((a, b) => {
      const dateDiff = new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return (b.visit_time || '').localeCompare(a.visit_time || '');
    });
  }

  async getVisitsByStudentId(studentId: string): Promise<NurseVisit[]> {
    const visits = await this.getVisits();
    return visits.filter((v) => v.student_id === studentId);
  }

  async saveVisit(visit: NurseVisit): Promise<NurseVisit> {
    const raw = localStorage.getItem(STORAGE_KEYS.VISITS);
    const list: NurseVisit[] = raw ? JSON.parse(raw) : [...SEED_VISITS];

    const idx = list.findIndex((v) => v.id === visit.id);
    const oldData = idx >= 0 ? list[idx] : undefined;

    let savedVisit: NurseVisit;
    if (idx >= 0) {
      savedVisit = { ...visit, updated_at: new Date().toISOString() };
      list[idx] = savedVisit;
    } else {
      savedVisit = {
        ...visit,
        id: visit.id || `vis-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        created_at: new Date().toISOString(),
      };
      list.unshift(savedVisit);
    }

    localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(list));

    this.logAudit({
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      table_name: 'nurse_visits',
      record_id: savedVisit.id,
      details: `${idx >= 0 ? 'แก้ไข' : 'บันทึก'}การเข้าห้องพยาบาล: ${savedVisit.student_name} (${savedVisit.classroom_name}) อาการ: ${savedVisit.symptom_category_name}`,
      old_data: oldData as unknown as Record<string, unknown>,
      new_data: savedVisit as unknown as Record<string, unknown>,
    });

    syncVisitToFirestore(savedVisit).catch((e) =>
      console.warn('Could not sync visit to Firestore:', e)
    );

    const client = getSupabaseClient();
    if (client) {
      try {
        await client.from('nurse_visits').upsert(savedVisit);
      } catch (e) {
        console.warn('Could not sync visit to Supabase:', e);
      }
    }

    return savedVisit;
  }

  async deleteVisit(id: string): Promise<void> {
    const raw = localStorage.getItem(STORAGE_KEYS.VISITS);
    const list: NurseVisit[] = raw ? JSON.parse(raw) : [...SEED_VISITS];
    const target = list.find((v) => v.id === id);
    const updated = list.filter((v) => v.id !== id);

    localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(updated));

    if (target) {
      this.logAudit({
        action: 'DELETE',
        table_name: 'nurse_visits',
        record_id: id,
        details: `ลบรายการเข้าห้องพยาบาลของ ${target.student_name} วันที่ ${target.visit_date}`,
        old_data: target as unknown as Record<string, unknown>,
      });
    }

    deleteVisitFromFirestore(id).catch((e) =>
      console.warn('Could not delete visit from Firestore:', e)
    );

    const client = getSupabaseClient();
    if (client) {
      try {
        await client.from('nurse_visits').delete().eq('id', id);
      } catch (e) {
        console.warn('Could not delete visit from Supabase:', e);
      }
    }
  }

  // --- Clear Methods for Production Readiness ---
  clearAllVisits(): void {
    localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify([]));
    this.logAudit({
      action: 'DELETE',
      table_name: 'nurse_visits',
      details: 'ล้างข้อมูลประวัติการรักษาพยาบาลตัวอย่างทั้งหมด เพื่อเตรียมรับข้อมูลจริง',
    });
  }

  clearAllStudents(): void {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify([]));
    this.logAudit({
      action: 'DELETE',
      table_name: 'students',
      details: 'ล้างรายชื่อนักเรียนทั้งหมด เพื่อเตรียมนำเข้าข้อมูลจริงจากไฟล์ Excel/CSV',
    });
  }

  restoreSchoolStudents2569(): void {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(SEED_STUDENTS));
    this.logAudit({
      action: 'IMPORT',
      table_name: 'students',
      details: 'นำเข้ารายชื่อนักเรียน 55 คน โรงเรียนวัดใหม่อมตรส (ปีการศึกษา 2569)',
    });
  }

  // --- Reset to Factory Seed Data ---
  resetToFactoryDefaults(): void {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(SEED_STUDENTS));
    localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.CLASSROOMS, JSON.stringify(DEFAULT_CLASSROOMS));
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_SYMPTOM_CATEGORIES));
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(DEFAULT_MEDICINES));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
    localStorage.setItem(STORAGE_KEYS.ACADEMIC_YEAR, JSON.stringify(DEFAULT_ACADEMIC_YEAR));

    this.logAudit({
      action: 'UPDATE',
      table_name: 'system',
      details: 'รีเซ็ตข้อมูลระบบพร้อมใช้งานจริง (ประวัติการรักษา 0 รายการ, ข้อมูลนักเรียน 55 คน โรงเรียนวัดใหม่อมตรส)',
    });
  }

  // Export all application data as JSON
  exportBackupData(): string {
    const backup = {
      exported_at: new Date().toISOString(),
      school: 'โรงเรียนวัดใหม่อมตรส กรุงเทพมหานคร',
      version: '1.0',
      academic_year: this.getAcademicYear(),
      director_info: this.getDirectorInfo(),
      classrooms: this.getClassrooms(),
      students: localStorage.getItem(STORAGE_KEYS.STUDENTS)
        ? JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS)!)
        : SEED_STUDENTS,
      visits: localStorage.getItem(STORAGE_KEYS.VISITS)
        ? JSON.parse(localStorage.getItem(STORAGE_KEYS.VISITS)!)
        : SEED_VISITS,
      symptom_categories: this.getSymptomCategories(),
      medicines: this.getMedicines(),
      users: this.getUsers(),
      audit_logs: this.getAuditLogs(),
    };
    return JSON.stringify(backup, null, 2);
  }

  // Restore application data from JSON backup (e.g. Google Drive Cloud Backup)
  importBackupData(jsonStr: string): {
    studentsCount: number;
    visitsCount: number;
    exportedAt?: string;
  } {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง');
    }

    if (Array.isArray(parsed.students)) {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(parsed.students));
    }
    if (Array.isArray(parsed.visits)) {
      localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(parsed.visits));
    }
    if (Array.isArray(parsed.classrooms)) {
      localStorage.setItem(STORAGE_KEYS.CLASSROOMS, JSON.stringify(parsed.classrooms));
    }
    if (Array.isArray(parsed.symptom_categories)) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(parsed.symptom_categories));
    }
    if (Array.isArray(parsed.medicines)) {
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(parsed.medicines));
    }
    if (parsed.academic_year && parsed.academic_year.year_name) {
      localStorage.setItem(STORAGE_KEYS.ACADEMIC_YEAR, JSON.stringify(parsed.academic_year));
    }
    if (parsed.director_info) {
      localStorage.setItem(STORAGE_KEYS.DIRECTOR_INFO, JSON.stringify(parsed.director_info));
    }

    const studentsCount = Array.isArray(parsed.students) ? parsed.students.length : 0;
    const visitsCount = Array.isArray(parsed.visits) ? parsed.visits.length : 0;

    this.logAudit({
      action: 'IMPORT',
      table_name: 'system',
      details: `กู้คืนข้อมูลจาก Google Drive Cloud Backup (นักเรียน ${studentsCount} คน, ประวัติ ${visitsCount} รายการ)`,
    });

    return {
      studentsCount,
      visitsCount,
      exportedAt: parsed.exported_at,
    };
  }

  // --- Firestore Hydration & Full Sync Helpers ---
  applyFirestoreStudents(items: Student[]): void {
    const cleaned = !localStorage.getItem('wma_firestore_clear_blood_group_v1')
      ? items.map((s) => {
          const copy = { ...s };
          delete copy.blood_group;
          return copy;
        })
      : items;
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(cleaned));
  }

  applyFirestoreVisits(items: NurseVisit[]): void {
    localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(items));
  }

  applyFirestoreCategories(items: SymptomCategory[]): void {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(items));
  }

  applyFirestoreMedicines(items: MedicineItem[]): void {
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(items));
  }

  applyFirestoreConfig(configId: string, payload: Record<string, unknown>): void {
    if (configId === 'academic_year') {
      localStorage.setItem(STORAGE_KEYS.ACADEMIC_YEAR, JSON.stringify(payload));
    } else if (configId === 'director_info') {
      localStorage.setItem(STORAGE_KEYS.DIRECTOR_INFO, JSON.stringify(payload));
    } else if (configId === 'nurse_profile') {
      const nurseOnly = [{ ...(payload as unknown as UserProfile), role: 'nurse' }];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(nurseOnly));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(nurseOnly[0]));
      this.currentUser = nurseOnly[0] as UserProfile;
    } else if (configId === 'alert_settings') {
      localStorage.setItem(STORAGE_KEYS.ALERT_SETTINGS, JSON.stringify(payload));
    }
  }

  async syncAllLocalToFirestore(): Promise<number> {
    const [students, visits] = await Promise.all([
      this.getAllStudentsUnfiltered(),
      this.getVisits(),
    ]);
    return pushAllLocalDataToFirestore({
      students,
      visits,
      categories: this.getSymptomCategories(),
      medicines: this.getMedicines(),
      academicYear: this.getAcademicYear(),
      directorInfo: this.getDirectorInfo(),
      nurseProfile: this.getNurseProfile(),
      alertSettings: this.getAlertSettings(),
    });
  }
}

export const dataService = new DataService();
