/**
 * WMA SCHOOL HEALTH - Firestore Sync & Real-Time Persistence Service
 * Enforces strict schema sanitization, server timestamps, and structured error reporting.
 */

import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AcademicYear,
  AlertThresholdSettings,
  AuditLog,
  MedicineItem,
  NurseVisit,
  SchoolDirectorInfo,
  Student,
  SymptomCategory,
  UserProfile,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'earth61024@gmail.com';

export interface FirestoreCounts {
  students: number;
  visits: number;
  categories: number;
  medicines: number;
}

const sanitizeDocId = (raw: string, fallbackPrefix = 'doc'): string => {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
};

const trunc = (val: unknown, maxLen: number, fallback = ''): string => {
  const s = typeof val === 'string' ? val.trim() : String(val ?? '').trim();
  return (s || fallback).slice(0, maxLen);
};

const optTrunc = (val: unknown, maxLen: number): string | undefined => {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim();
  return s.length > 0 ? s.slice(0, maxLen) : undefined;
};

const removeUndefined = <T extends Record<string, unknown>>(obj: T): T => {
  const clean: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      clean[k] = v;
    }
  });
  return clean as T;
};

const timestampToIso = (ts: unknown): string => {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
};

const getVerifiedUser = (): User | null => {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  return user;
};

// ==========================================
// Payload Builders (Matching firebase-blueprint.json & firestore.rules)
// ==========================================

const buildStudentPayload = (
  s: Student,
  uid: string,
  isUpdate: boolean
): Record<string, unknown> => {
  const id = sanitizeDocId(s.id || `std-${s.student_code}`, 'std');
  const validGrades = ['ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
  const validStatuses = ['active', 'graduated', 'transferred', 'suspended'];

  const base: Record<string, unknown> = {
    student_code: trunc(s.student_code, 32, '0000'),
    citizen_id: optTrunc(s.citizen_id, 32),
    title: trunc(s.title, 32, 'ด.ช.'),
    first_name: trunc(s.first_name, 120, 'ไม่ระบุ'),
    last_name: trunc(s.last_name, 120, 'ไม่ระบุ'),
    grade_level: validGrades.includes(s.grade_level) ? s.grade_level : 'ป.1',
    classroom_id: trunc(s.classroom_id, 64, 'c1'),
    classroom_name: optTrunc(s.classroom_name, 64),
    academic_year_id: trunc(s.academic_year_id, 64, 'ay-2569'),
    birth_date: optTrunc(s.birth_date, 64),
    parent_name: optTrunc(s.parent_name, 160),
    emergency_phone: optTrunc(s.emergency_phone, 64),
    congenital_disease: optTrunc(s.congenital_disease, 300),
    drug_allergy: optTrunc(s.drug_allergy, 300),
    blood_group: isUpdate
      ? optTrunc(s.blood_group, 32) ?? deleteField()
      : optTrunc(s.blood_group, 32),
    status: validStatuses.includes(s.status) ? s.status : 'active',
    updatedAt: serverTimestamp(),
  };

  if (!isUpdate) {
    base.id = id;
    base.ownerId = uid;
    base.createdAt = serverTimestamp();
  }

  return removeUndefined(base);
};

const buildVisitPayload = (
  v: NurseVisit,
  uid: string,
  isUpdate: boolean
): Record<string, unknown> => {
  const id = sanitizeDocId(v.id, 'vis');
  const validGrades = ['ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
  const validSeverity = ['mild', 'moderate', 'severe', 'emergency'];
  const validResults = [
    'return_to_class',
    'rest_in_infirmary',
    'contact_parent',
    'parent_pickup',
    'refer_to_hospital',
    'other',
  ];

  const base: Record<string, unknown> = {
    student_id: sanitizeDocId(v.student_id, 'std'),
    student_code: trunc(v.student_code, 32, '0000'),
    student_name: trunc(v.student_name, 200, 'นักเรียน'),
    grade_level: validGrades.includes(v.grade_level) ? v.grade_level : 'ป.1',
    classroom_id: trunc(v.classroom_id, 64, 'c1'),
    classroom_name: trunc(v.classroom_name, 64, 'ป.1/1'),
    visit_date: trunc(v.visit_date, 20, new Date().toISOString().split('T')[0]),
    visit_time: trunc(v.visit_time, 16, '08:30'),
    symptom_category_id: trunc(v.symptom_category_id, 64, 'sym-1'),
    symptom_category_name: trunc(v.symptom_category_name, 500, 'อาการทั่วไป'),
    symptom_category_ids: Array.isArray(v.symptom_category_ids)
      ? v.symptom_category_ids.slice(0, 30).map((x) => trunc(x, 64))
      : undefined,
    symptom_categories: Array.isArray(v.symptom_categories)
      ? v.symptom_categories.slice(0, 30).map((x) => trunc(x, 120))
      : undefined,
    symptom_detail: trunc(v.symptom_detail, 2000, '-'),
    affected_area: optTrunc(v.affected_area, 200),
    severity_level: validSeverity.includes(v.severity_level) ? v.severity_level : 'mild',
    body_temperature:
      typeof v.body_temperature === 'number' && !Number.isNaN(v.body_temperature)
        ? v.body_temperature
        : undefined,
    first_aid_detail: optTrunc(v.first_aid_detail, 1000),
    first_aid_services: Array.isArray(v.first_aid_services)
      ? v.first_aid_services.slice(0, 30).map((x) => trunc(x, 160))
      : undefined,
    medicine_detail: optTrunc(v.medicine_detail, 1000),
    medicine_quantity: optTrunc(v.medicine_quantity, 200),
    medicines_dispensed: Array.isArray(v.medicines_dispensed)
      ? v.medicines_dispensed.slice(0, 30).map((m) =>
          removeUndefined({
            id: optTrunc(m.id, 64),
            name: trunc(m.name, 160, 'ยา'),
            quantity: trunc(m.quantity, 80, '1'),
            unit: optTrunc(m.unit, 40),
          })
        )
      : undefined,
    treatment_result: validResults.includes(v.treatment_result)
      ? v.treatment_result
      : 'return_to_class',
    additional_outcomes: Array.isArray(v.additional_outcomes)
      ? v.additional_outcomes.slice(0, 30).map((x) => trunc(x, 160))
      : undefined,
    additional_note: optTrunc(v.additional_note, 1000),
    recorded_by: trunc(v.recorded_by, 200, 'ครูห้องพยาบาล'),
    recorder_id: optTrunc(v.recorder_id, 128),
    updatedAt: serverTimestamp(),
  };

  if (!isUpdate) {
    base.id = id;
    base.ownerId = uid;
    base.createdAt = serverTimestamp();
  }

  return removeUndefined(base);
};

const buildCategoryPayload = (
  c: SymptomCategory,
  uid: string,
  isUpdate: boolean
): Record<string, unknown> => {
  const id = sanitizeDocId(c.id, 'sym');
  const base: Record<string, unknown> = {
    category_name: trunc(c.category_name, 160, 'อาการทั่วไป'),
    description: optTrunc(c.description, 400),
    icon: optTrunc(c.icon, 64),
    is_active: Boolean(c.is_active),
    updatedAt: serverTimestamp(),
  };
  if (!isUpdate) {
    base.id = id;
    base.ownerId = uid;
    base.createdAt = serverTimestamp();
  }
  return removeUndefined(base);
};

const buildMedicinePayload = (
  m: MedicineItem,
  uid: string,
  isUpdate: boolean
): Record<string, unknown> => {
  const id = sanitizeDocId(m.id, 'med');
  const validTypes = ['oral', 'external', 'supplies'];
  const base: Record<string, unknown> = {
    name: trunc(m.name, 200, 'ยา'),
    type: validTypes.includes(m.type) ? m.type : 'oral',
    unit: trunc(m.unit, 64, 'เม็ด'),
    current_stock: typeof m.current_stock === 'number' ? m.current_stock : 0,
    updatedAt: serverTimestamp(),
  };
  if (!isUpdate) {
    base.id = id;
    base.ownerId = uid;
    base.createdAt = serverTimestamp();
  }
  return removeUndefined(base);
};

// ==========================================
// Write / Delete Operations
// ==========================================

export async function syncStudentToFirestore(student: Student): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(student.id || `std-${student.student_code}`, 'std');
  const docRef = doc(db, 'students', docId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, buildStudentPayload(student, user.uid, true));
    } else {
      await setDoc(docRef, buildStudentPayload(student, user.uid, false));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${docId}`);
  }
}

export async function syncVisitToFirestore(visit: NurseVisit): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(visit.id, 'vis');
  const docRef = doc(db, 'nurse_visits', docId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, buildVisitPayload(visit, user.uid, true));
    } else {
      await setDoc(docRef, buildVisitPayload(visit, user.uid, false));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `nurse_visits/${docId}`);
  }
}

export async function deleteVisitFromFirestore(id: string): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(id, 'vis');
  const docRef = doc(db, 'nurse_visits', docId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `nurse_visits/${docId}`);
  }
}

export async function syncCategoryToFirestore(cat: SymptomCategory): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(cat.id, 'sym');
  const docRef = doc(db, 'symptom_categories', docId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, buildCategoryPayload(cat, user.uid, true));
    } else {
      await setDoc(docRef, buildCategoryPayload(cat, user.uid, false));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `symptom_categories/${docId}`);
  }
}

export async function deleteCategoryFromFirestore(id: string): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(id, 'sym');
  const docRef = doc(db, 'symptom_categories', docId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `symptom_categories/${docId}`);
  }
}

export async function syncMedicineToFirestore(med: MedicineItem): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(med.id, 'med');
  const docRef = doc(db, 'medicines', docId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, buildMedicinePayload(med, user.uid, true));
    } else {
      await setDoc(docRef, buildMedicinePayload(med, user.uid, false));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `medicines/${docId}`);
  }
}

export async function syncSchoolConfigToFirestore(
  configId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(configId, 'cfg');
  const docRef = doc(db, 'school_configs', docId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: docId,
        ownerId: user.uid,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `school_configs/${docId}`);
  }
}

export async function syncAuditLogToFirestore(log: AuditLog): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;
  const docId = sanitizeDocId(log.id, 'log');
  const docRef = doc(db, 'audit_logs', docId);
  const validActions = ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'IMPORT', 'EXPORT'];
  try {
    await setDoc(
      docRef,
      removeUndefined({
        id: docId,
        ownerId: user.uid,
        user_id: trunc(log.user_id, 128, user.uid),
        user_name: trunc(log.user_name, 200, 'ครูห้องพยาบาล'),
        action: validActions.includes(log.action) ? log.action : 'UPDATE',
        table_name: trunc(log.table_name, 64, 'system'),
        record_id: optTrunc(log.record_id, 128),
        details: trunc(log.details, 1000, '-'),
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `audit_logs/${docId}`);
  }
}

// ==========================================
// Batch Sync Local Data -> Firestore
// ==========================================

export interface LocalSnapshotForFirestore {
  students: Student[];
  visits: NurseVisit[];
  categories: SymptomCategory[];
  medicines: MedicineItem[];
  academicYear: AcademicYear;
  directorInfo: SchoolDirectorInfo;
  nurseProfile: UserProfile;
  alertSettings: AlertThresholdSettings;
}

export async function pushAllLocalDataToFirestore(
  snapshot: LocalSnapshotForFirestore
): Promise<number> {
  const user = getVerifiedUser();
  if (!user) {
    throw new Error('กรุณาเข้าสู่ระบบด้วยบัญชี Google ที่ยืนยันอีเมลแล้วก่อนซิงค์ข้อมูล');
  }

  let totalOps = 0;

  type PendingWrite = {
    collectionName: string;
    docId: string;
    createData: Record<string, unknown>;
    updateData: Record<string, unknown>;
  };

  const writes: PendingWrite[] = [];

  snapshot.students.forEach((s) => {
    const docId = sanitizeDocId(s.id || `std-${s.student_code}`, 'std');
    writes.push({
      collectionName: 'students',
      docId,
      createData: buildStudentPayload(s, user.uid, false),
      updateData: buildStudentPayload(s, user.uid, true),
    });
  });

  snapshot.visits.forEach((v) => {
    const docId = sanitizeDocId(v.id, 'vis');
    writes.push({
      collectionName: 'nurse_visits',
      docId,
      createData: buildVisitPayload(v, user.uid, false),
      updateData: buildVisitPayload(v, user.uid, true),
    });
  });

  snapshot.categories.forEach((c) => {
    const docId = sanitizeDocId(c.id, 'sym');
    writes.push({
      collectionName: 'symptom_categories',
      docId,
      createData: buildCategoryPayload(c, user.uid, false),
      updateData: buildCategoryPayload(c, user.uid, true),
    });
  });

  snapshot.medicines.forEach((m) => {
    const docId = sanitizeDocId(m.id, 'med');
    writes.push({
      collectionName: 'medicines',
      docId,
      createData: buildMedicinePayload(m, user.uid, false),
      updateData: buildMedicinePayload(m, user.uid, true),
    });
  });

  const configs: Array<{ id: string; payload: Record<string, unknown> }> = [
    { id: 'academic_year', payload: snapshot.academicYear as unknown as Record<string, unknown> },
    { id: 'director_info', payload: snapshot.directorInfo as unknown as Record<string, unknown> },
    { id: 'nurse_profile', payload: snapshot.nurseProfile as unknown as Record<string, unknown> },
    { id: 'alert_settings', payload: snapshot.alertSettings as unknown as Record<string, unknown> },
  ];

  configs.forEach((cfg) => {
    writes.push({
      collectionName: 'school_configs',
      docId: cfg.id,
      createData: {
        id: cfg.id,
        ownerId: user.uid,
        payload: cfg.payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      updateData: {
        payload: cfg.payload,
        updatedAt: serverTimestamp(),
      },
    });
  });

  // Process sequentially in small chunks (checking exists to preserve immutable createdAt & ownerId)
  const CHUNK_SIZE = 200;
  for (let i = 0; i < writes.length; i += CHUNK_SIZE) {
    const chunk = writes.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const item of chunk) {
      const ref = doc(db, item.collectionName, item.docId);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          batch.update(ref, item.updateData);
        } else {
          batch.set(ref, item.createData);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `${item.collectionName}/${item.docId}`);
      }
    }

    try {
      await batch.commit();
      totalOps += chunk.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_sync');
    }
  }

  return totalOps;
}

// ==========================================
// Real-Time Firestore Listeners (onSnapshot)
// ==========================================

export function subscribeToFirestoreCollections(
  user: User,
  handlers: {
    onStudents: (items: Student[]) => void;
    onVisits: (items: NurseVisit[]) => void;
    onCategories: (items: SymptomCategory[]) => void;
    onMedicines: (items: MedicineItem[]) => void;
    onConfig: (configId: string, payload: Record<string, unknown>) => void;
    onCountsChange: (counts: FirestoreCounts) => void;
  }
): () => void {
  if (!user.emailVerified) {
    return () => {};
  }

  const isAdminEmail =
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const buildQuery = (colName: string) =>
    isAdminEmail
      ? collection(db, colName)
      : query(collection(db, colName), where('ownerId', '==', user.uid));

  const counts: FirestoreCounts = {
    students: 0,
    visits: 0,
    categories: 0,
    medicines: 0,
  };

  const emitCounts = () => handlers.onCountsChange({ ...counts });

  const unsubStudents = onSnapshot(
    buildQuery('students'),
    (snap) => {
      counts.students = snap.size;
      if (snap.size > 0) {
        // One-time cleanup of legacy blood_group fields stored in Firestore
        if (!localStorage.getItem('wma_firestore_clear_blood_group_v1')) {
          const docsWithBloodGroup = snap.docs.filter((d) => {
            const val = d.data()?.blood_group;
            return val !== undefined && val !== null && val !== '';
          });
          if (docsWithBloodGroup.length > 0) {
            const batch = writeBatch(db);
            docsWithBloodGroup.forEach((d) => {
              batch.update(d.ref, {
                blood_group: deleteField(),
                updatedAt: serverTimestamp(),
              });
            });
            batch
              .commit()
              .then(() => {
                localStorage.setItem('wma_firestore_clear_blood_group_v1', 'true');
              })
              .catch((err) => {
                console.warn('Firestore blood_group cleanup warning:', err);
              });
          } else {
            localStorage.setItem('wma_firestore_clear_blood_group_v1', 'true');
          }
        }

        const items: Student[] = snap.docs.map((d) => {
          const data = d.data();
          const studentObj: Student = {
            ...(data as unknown as Student),
            id: d.id,
            created_at: timestampToIso(data.createdAt),
            updated_at: timestampToIso(data.updatedAt),
          };
          if (!localStorage.getItem('wma_firestore_clear_blood_group_v1')) {
            delete studentObj.blood_group;
          }
          return studentObj;
        });
        handlers.onStudents(items);
      }
      emitCounts();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'students')
  );

  const unsubVisits = onSnapshot(
    buildQuery('nurse_visits'),
    (snap) => {
      counts.visits = snap.size;
      if (!snap.metadata.hasPendingWrites && snap.size > 0) {
        const items: NurseVisit[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as unknown as NurseVisit),
            id: d.id,
            created_at: timestampToIso(data.createdAt),
            updated_at: timestampToIso(data.updatedAt),
          };
        });
        handlers.onVisits(items);
      }
      emitCounts();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'nurse_visits')
  );

  const unsubCategories = onSnapshot(
    buildQuery('symptom_categories'),
    (snap) => {
      counts.categories = snap.size;
      if (snap.size > 0) {
        const items: SymptomCategory[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as unknown as SymptomCategory),
            id: d.id,
            created_at: timestampToIso(data.createdAt),
          };
        });
        handlers.onCategories(items);
      }
      emitCounts();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'symptom_categories')
  );

  const unsubMedicines = onSnapshot(
    buildQuery('medicines'),
    (snap) => {
      counts.medicines = snap.size;
      if (snap.size > 0) {
        const items: MedicineItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as unknown as MedicineItem),
            id: d.id,
          };
        });
        handlers.onMedicines(items);
      }
      emitCounts();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'medicines')
  );

  const unsubConfigs = onSnapshot(
    buildQuery('school_configs'),
    (snap) => {
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.payload && typeof data.payload === 'object') {
          handlers.onConfig(d.id, data.payload as Record<string, unknown>);
        }
      });
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'school_configs')
  );

  return () => {
    unsubStudents();
    unsubVisits();
    unsubCategories();
    unsubMedicines();
    unsubConfigs();
  };
}
