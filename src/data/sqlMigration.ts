/**
 * WMA SCHOOL HEALTH - Database Schema & Supabase SQL Migration
 * School: โรงเรียนวัดใหม่อมตรส กรุงเทพมหานคร
 * Academic Year 2569
 * 
 * Includes PostgreSQL table structures, constraints, indexes,
 * triggers, and complete Row Level Security (RLS) policies.
 */

export const SUPABASE_SQL_MIGRATION = `-- ==============================================================================
-- WMA SCHOOL HEALTH - DATABASE INITIALIZATION & RLS POLICIES
-- School: โรงเรียนวัดใหม่อมตรส (Wat Mai Amataros School, Bangkok)
-- Target Database: Supabase / PostgreSQL
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Drop existing tables if needed (Clean rebuild)
-- DROP TABLE IF EXISTS audit_logs CASCADE;
-- DROP TABLE IF EXISTS nurse_visits CASCADE;
-- DROP TABLE IF EXISTS user_classrooms CASCADE;
-- DROP TABLE IF EXISTS students CASCADE;
-- DROP TABLE IF EXISTS classrooms CASCADE;
-- DROP TABLE IF EXISTS academic_years CASCADE;
-- DROP TABLE IF EXISTS symptom_categories CASCADE;
-- DROP TABLE IF EXISTS profiles CASCADE;

-- ------------------------------------------------------------------------------
-- 3. PROFILES TABLE (Linked with auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'nurse', 'teacher')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ------------------------------------------------------------------------------
-- 4. ACADEMIC YEARS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_years (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    year_name TEXT NOT NULL, -- e.g. "2569"
    semester TEXT NOT NULL DEFAULT '1', -- "1" or "2"
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_year_semester UNIQUE (year_name, semester)
);

-- ------------------------------------------------------------------------------
-- 5. CLASSROOMS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classrooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    grade_level TEXT NOT NULL CHECK (grade_level IN ('ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6')),
    classroom_name TEXT NOT NULL, -- e.g. "ป.1/1"
    academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE CASCADE,
    homeroom_teacher_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_classroom_per_year UNIQUE (classroom_name, academic_year_id)
);

-- ------------------------------------------------------------------------------
-- 6. USER CLASSROOMS (Teacher - Classroom Many-to-Many Assignment)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_classrooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_user_classroom_year UNIQUE (user_id, classroom_id, academic_year_id)
);

-- ------------------------------------------------------------------------------
-- 7. STUDENTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_code TEXT UNIQUE NOT NULL, -- เช่น 6169, 6200
    citizen_id TEXT, -- เลขประจำตัวประชาชน 13 หลัก
    title TEXT NOT NULL DEFAULT 'ด.ช.',
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    grade_level TEXT NOT NULL CHECK (grade_level IN ('ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6')),
    classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE RESTRICT,
    academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
    birth_date TEXT,
    parent_name TEXT,
    emergency_phone TEXT,
    congenital_disease TEXT,
    drug_allergy TEXT,
    blood_group TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'graduated', 'transferred', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_students_student_code ON public.students(student_code);
CREATE INDEX IF NOT EXISTS idx_students_classroom_id ON public.students(classroom_id);
CREATE INDEX IF NOT EXISTS idx_students_grade_level ON public.students(grade_level);

-- ------------------------------------------------------------------------------
-- 8. SYMPTOM CATEGORIES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.symptom_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_name TEXT UNIQUE NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ------------------------------------------------------------------------------
-- 9. NURSE VISITS TABLE (Infirmary Visit Records)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.nurse_visits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    visit_time TIME NOT NULL DEFAULT CURRENT_TIME,
    symptom_category_id UUID NOT NULL REFERENCES public.symptom_categories(id) ON DELETE RESTRICT,
    symptom_detail TEXT NOT NULL,
    affected_area TEXT,
    severity_level TEXT NOT NULL DEFAULT 'mild' CHECK (severity_level IN ('mild', 'moderate', 'severe', 'emergency')),
    body_temperature NUMERIC(4,1), -- e.g. 37.8
    first_aid_detail TEXT,
    medicine_detail TEXT,
    medicine_quantity TEXT,
    treatment_result TEXT NOT NULL DEFAULT 'return_to_class' CHECK (
        treatment_result IN ('return_to_class', 'rest_in_infirmary', 'contact_parent', 'parent_pickup', 'refer_to_hospital', 'other')
    ),
    additional_note TEXT,
    recorded_by TEXT NOT NULL,
    recorder_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_nurse_visits_student_id ON public.nurse_visits(student_id);
CREATE INDEX IF NOT EXISTS idx_nurse_visits_visit_date ON public.nurse_visits(visit_date);
CREATE INDEX IF NOT EXISTS idx_nurse_visits_symptom ON public.nurse_visits(symptom_category_id);

-- ------------------------------------------------------------------------------
-- 10. AUDIT LOGS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    user_name TEXT NOT NULL,
    action TEXT NOT NULL, -- CREATE, UPDATE, DELETE, IMPORT, EXPORT
    table_name TEXT NOT NULL,
    record_id TEXT,
    details TEXT,
    old_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at);

-- ==============================================================================
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.symptom_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nurse_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: Get user role from profiles
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ------------------------------------------------------------------------------
-- RLS: PROFILES
-- ------------------------------------------------------------------------------
-- Admin has full access to all profiles
CREATE POLICY "Admins full access to profiles" 
ON public.profiles FOR ALL 
USING (public.get_current_user_role() = 'admin');

-- Authenticated users can view active profiles (e.g. staff directory)
CREATE POLICY "Users can view profiles" 
ON public.profiles FOR SELECT 
USING (auth.role() = 'authenticated');

-- Users can update their own profile
CREATE POLICY "Users can update own profile" 
ON public.profiles FOR UPDATE 
USING (id = auth.uid());

-- ------------------------------------------------------------------------------
-- RLS: CLASSROOMS & ACADEMIC YEARS & SYMPTOM CATEGORIES
-- ------------------------------------------------------------------------------
CREATE POLICY "All authenticated can view academic years" 
ON public.academic_years FOR SELECT 
USING (auth.role() = 'authenticated');

CREATE POLICY "Admin manage academic years" 
ON public.academic_years FOR ALL 
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "All authenticated can view classrooms" 
ON public.classrooms FOR SELECT 
USING (auth.role() = 'authenticated');

CREATE POLICY "Admin manage classrooms" 
ON public.classrooms FOR ALL 
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "All authenticated can view symptom categories" 
ON public.symptom_categories FOR SELECT 
USING (auth.role() = 'authenticated');

CREATE POLICY "Admin and Nurse manage symptom categories" 
ON public.symptom_categories FOR ALL 
USING (public.get_current_user_role() IN ('admin', 'nurse'));

-- ------------------------------------------------------------------------------
-- RLS: STUDENTS (Privacy & PDPA Enforcement)
-- ------------------------------------------------------------------------------
-- Admin and Nurse can view all students
CREATE POLICY "Admin and Nurse view all students" 
ON public.students FOR SELECT 
USING (public.get_current_user_role() IN ('admin', 'nurse'));

-- Admin and Nurse can insert/update students
CREATE POLICY "Admin and Nurse manage students" 
ON public.students FOR ALL 
USING (public.get_current_user_role() IN ('admin', 'nurse'));

-- Teacher CAN ONLY view students in their assigned classrooms
CREATE POLICY "Teacher view assigned classroom students only" 
ON public.students FOR SELECT 
USING (
    public.get_current_user_role() = 'teacher' AND
    classroom_id IN (
        SELECT classroom_id FROM public.user_classrooms WHERE user_id = auth.uid()
    )
);

-- ------------------------------------------------------------------------------
-- RLS: NURSE VISITS (Medical Records Privacy)
-- ------------------------------------------------------------------------------
-- Admin and Nurse can access and manage all nurse visits
CREATE POLICY "Admin and Nurse full access to visits" 
ON public.nurse_visits FOR ALL 
USING (public.get_current_user_role() IN ('admin', 'nurse'));

-- Teacher CAN ONLY view visits for students in their assigned classroom!
CREATE POLICY "Teacher view visits of assigned classroom only" 
ON public.nurse_visits FOR SELECT 
USING (
    public.get_current_user_role() = 'teacher' AND
    student_id IN (
        SELECT s.id FROM public.students s
        JOIN public.user_classrooms uc ON s.classroom_id = uc.classroom_id
        WHERE uc.user_id = auth.uid()
    )
);

-- ------------------------------------------------------------------------------
-- RLS: AUDIT LOGS
-- ------------------------------------------------------------------------------
CREATE POLICY "Admin can view audit logs" 
ON public.audit_logs FOR SELECT 
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "Authenticated users can insert audit logs" 
ON public.audit_logs FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

-- ==============================================================================
-- 12. INITIAL SEED DATA (Academic Year 2569 & Default Categories)
-- ==============================================================================
INSERT INTO public.academic_years (year_name, semester, start_date, end_date, is_active)
VALUES ('2569', '1', '2026-05-16', '2026-10-15', true)
ON CONFLICT (year_name, semester) DO NOTHING;

INSERT INTO public.symptom_categories (category_name, description) VALUES
('ปวดศีรษะ', 'ปวดหัว มึนศีรษะ จากการตากแดดหรือความเครียด'),
('ปวดท้อง', 'ปวดท้อง ท้องอืด จุกแน่น ท้องผูก'),
('มีไข้', 'ตัวร้อน อุณหภูมิร่างกายสูงกว่า 37.5 องศาเซลเซียส'),
('ไอ / เจ็บคอ', 'มีอาการไอ คันคอ เจ็บคอ มีเสมหะ'),
('คลื่นไส้ / อาเจียน', 'วิงเวียน คลื่นไส้ ผะอืดผะอม หรืออาเจียน'),
('ท้องเสีย', 'ถ่ายเหลวมากกว่า 3 ครั้ง ถ่ายมีมูกเลือด'),
('เวียนศีรษะ / หน้ามืด', 'ตาลาย วิงเวียน เป็นลมจากการเข้าแถวหรือเล่นกีฬา'),
('บาดแผลถลอก / บาดเจ็บ', 'แผลถลอก แผลมีดบาด แผลฉีกขาดเล็กน้อย'),
('หกล้ม / ฟกช้ำ', 'หกล้มกระแทก ข้อเท้าพลิก มีรอยฟกช้ำบวมแดง'),
('แมลงสัตว์กัดต่อย', 'มด ยุง ผึ้ง ต่อ หรือแมลงกัด มีรอยแดงคัน'),
('ภูมิแพ้ / ลมพิษ', 'ผื่นคัน จาม น้ำมูกไหล คันตา ผื่นแพ้สัมผัส'),
('ปวดกล้ามเนื้อ', 'ปวดเมื่อยแขนขาจากการเรียนพลศึกษาหรือกิจกรรม'),
('เลือดกำเดาไหล', 'มีเลือดกำเดาไหลจากโพรงจมูก'),
('อุบัติเหตุ', 'อุบัติเหตุรุนแรง กระแทก ตกจากที่สูง'),
('อาการอื่น ๆ', 'อาการไม่ระบุในหมวดหมู่ข้างต้น')
ON CONFLICT (category_name) DO NOTHING;
`;
