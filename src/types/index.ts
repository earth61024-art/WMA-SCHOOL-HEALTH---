/**
 * WMA SCHOOL HEALTH - Types & Data Models
 * School: โรงเรียนวัดใหม่อมตรส กรุงเทพมหานคร
 */

export type UserRole = 'admin' | 'nurse' | 'teacher';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string;
  assigned_classroom_id?: string; // For teachers: only see their assigned classroom
  position?: string; // ตำแหน่ง เช่น ครูผู้รับผิดชอบงานห้องพยาบาล
  phone?: string; // เบอร์โทรศัพท์ติดต่อ
  created_at: string;
  updated_at?: string;
}

export type GradeLevel = 'ป.1' | 'ป.2' | 'ป.3' | 'ป.4' | 'ป.5' | 'ป.6';

export interface Classroom {
  id: string;
  grade_level: GradeLevel;
  classroom_name: string; // e.g. "ป.1/1"
  academic_year_id: string;
  homeroom_teacher_id?: string;
  homeroom_teacher_name?: string;
  student_count?: number;
  created_at: string;
}

export interface AcademicYear {
  id: string;
  year_name: string; // e.g. "2569"
  semester: string; // e.g. "1" or "2"
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export type StudentStatus = 'active' | 'graduated' | 'transferred' | 'suspended';

export interface Student {
  id: string;
  student_code: string; // เลขประจำตัวนักเรียน เช่น 6169
  citizen_id?: string; // เลขประจำตัวประชาชน เช่น 1-1008-01843-55-1
  title: string; // ด.ช. / ด.ญ. / นาย / น.ส.
  first_name: string;
  last_name: string;
  grade_level: GradeLevel;
  classroom_id: string;
  classroom_name?: string;
  academic_year_id: string;
  birth_date?: string; // e.g. 5 มิ.ย. 2562
  parent_name?: string;
  emergency_phone?: string;
  congenital_disease?: string; // โรคประจำตัว
  drug_allergy?: string; // ประวัติแพ้ยา/อาหาร
  blood_group?: string; // กลุ่มเลือด
  status: StudentStatus;
  created_at: string;
  updated_at?: string;
}

export interface SymptomCategory {
  id: string;
  category_name: string;
  description?: string;
  icon?: string;
  is_active: boolean;
  created_at: string;
}

export type SeverityLevel = 'mild' | 'moderate' | 'severe' | 'emergency';

export type TreatmentResult = 
  | 'return_to_class' // กลับเข้าห้องเรียน
  | 'rest_in_infirmary' // พักสังเกตอาการที่ห้องพยาบาล
  | 'contact_parent' // ติดต่อผู้ปกครอง
  | 'parent_pickup' // ผู้ปกครองมารับกลับบ้าน
  | 'refer_to_hospital' // ส่งต่อสถานพยาบาล
  | 'other'; // อื่น ๆ

export interface MedicineItem {
  id: string;
  name: string;
  type: 'oral' | 'external' | 'supplies'; // ยารับประทาน / ยาใช้ภายนอก / เวชภัณฑ์
  unit: string; // เม็ด, ช้อนชา, แผ่น, ขวด, ซอง
  current_stock: number;
}

export interface DispensedMedicine {
  id?: string;
  name: string;
  quantity: string;
  unit?: string;
}

export interface NurseVisit {
  id: string;
  student_id: string;
  student_code: string;
  student_name: string;
  grade_level: GradeLevel;
  classroom_id: string;
  classroom_name: string;
  visit_date: string; // YYYY-MM-DD
  visit_time: string; // HH:mm
  symptom_category_id: string;
  symptom_category_name: string;
  symptom_category_ids?: string[]; // Multiple selected category IDs
  symptom_categories?: string[]; // Multiple selected category names
  symptom_detail: string;
  affected_area?: string; // บริเวณที่มีอาการ
  severity_level: SeverityLevel;
  body_temperature?: number; // อุณหภูมิร่างกาย (องศาเซลเซียส)
  first_aid_detail?: string; // การปฐมพยาบาล
  first_aid_services?: string[]; // Multiple selected first aid service names
  medicine_detail?: string; // ยาที่ให้ (รวมหลายรายการ)
  medicine_quantity?: string; // จำนวน
  medicines_dispensed?: DispensedMedicine[]; // Multiple dispensed medicines list
  treatment_result: TreatmentResult;
  additional_outcomes?: string[]; // Multiple selected outcomes
  additional_note?: string; // หมายเหตุเพิ่มเติม
  recorded_by: string; // ชื่อผู้บันทึก
  recorder_id?: string;
  created_at: string;
  updated_at?: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  user_name: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'IMPORT' | 'EXPORT';
  table_name: string;
  record_id?: string;
  details: string;
  old_data?: Record<string, unknown>;
  new_data?: Record<string, unknown>;
  created_at: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConnected: boolean;
  lastTestedAt?: string;
  error?: string;
}

export interface AlertThresholdSettings {
  maxVisitsPerMonth: number;
  periodDays: number;
  alertEnabled: boolean;
}

export interface SchoolDirectorInfo {
  director_name: string;
  director_position: string;
  updated_at?: string;
}

