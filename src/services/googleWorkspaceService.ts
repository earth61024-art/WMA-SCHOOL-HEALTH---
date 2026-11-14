/**
 * WMA SCHOOL HEALTH - Google Workspace Integration Service
 * Uses Firebase Authentication + Google Drive API (drive.file) + Google Sheets API (spreadsheets)
 * Tokens are cached strictly in memory (never persisted to localStorage/sessionStorage).
 */

import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth } from './firebaseClient';
import {
  AcademicYear,
  MedicineItem,
  NurseVisit,
  SchoolDirectorInfo,
  Student,
  SymptomCategory,
  UserProfile,
} from '../types';

export const TARGET_GOOGLE_EMAIL = 'earth61024@gmail.com';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
];

const SYNC_PREFS_KEY = 'wma_google_sync_prefs_v1';
const DRIVE_BACKUP_FILENAME = 'WMA_School_Health_Cloud_Backup.json';

export interface GoogleSyncPrefs {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  spreadsheetTitle?: string;
  driveFileId?: string;
  lastDriveSyncAt?: string;
  lastSheetSyncAt?: string;
}

export interface DriveBackupFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetTitles: string[];
}

export interface SyncSheetPayload {
  academicYear: AcademicYear;
  directorInfo: SchoolDirectorInfo;
  nurseProfile: UserProfile;
  students: Student[];
  visits: NurseVisit[];
  categories: SymptomCategory[];
  medicines: MedicineItem[];
}

const createGoogleProvider = (loginHint?: string) => {
  const provider = new GoogleAuthProvider();
  GOOGLE_WORKSPACE_SCOPES.forEach((scope) => {
    provider.addScope(scope);
  });
  provider.setCustomParameters({
    ...(loginHint ? { login_hint: loginHint } : {}),
    prompt: 'select_account',
  });
  return provider;
};

// Strictly in-memory OAuth access token cache
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

export const googleSignIn = async (
  loginHint: string = TARGET_GOOGLE_EMAIL
): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const provider = createGoogleProvider(loginHint);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('ไม่สามารถรับสิทธิ์เข้าถึง Google Drive และ Google Sheets ได้ กรุณาลองใหม่อีกครั้ง');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const googleSignOut = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

// Non-secret UI preferences only (file/sheet IDs and sync timestamps)
export const getGoogleSyncPrefs = (): GoogleSyncPrefs => {
  try {
    const raw = localStorage.getItem(SYNC_PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveGoogleSyncPrefs = (partial: Partial<GoogleSyncPrefs>): GoogleSyncPrefs => {
  const next = { ...getGoogleSyncPrefs(), ...partial };
  localStorage.setItem(SYNC_PREFS_KEY, JSON.stringify(next));
  return next;
};

export const clearGoogleSyncPrefs = (): void => {
  localStorage.removeItem(SYNC_PREFS_KEY);
};

// ==========================================
// Google Drive API (drive.file scope)
// ==========================================

export const findDriveBackupFile = async (
  accessToken: string
): Promise<DriveBackupFileMeta | null> => {
  const q = encodeURIComponent(`name='${DRIVE_BACKUP_FILENAME}' and trashed=false`);
  const fields = encodeURIComponent('files(id,name,modifiedTime,size,webViewLink)');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime desc`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Google Drive API Error (${res.status})`);
  }
  const data = await res.json();
  return data.files && data.files.length > 0 ? (data.files[0] as DriveBackupFileMeta) : null;
};

const buildMultipartBody = (
  metadata: Record<string, unknown>,
  content: string,
  mimeType: string,
  boundary: string
): string => {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}; charset=UTF-8`,
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');
};

export const createDriveBackupFile = async (
  accessToken: string,
  backupJson: string
): Promise<DriveBackupFileMeta> => {
  const boundary = `wma_health_${Date.now()}`;
  const metadata = {
    name: DRIVE_BACKUP_FILENAME,
    mimeType: 'application/json',
    description: 'ข้อมูลสำรองระบบห้องพยาบาล โรงเรียนวัดใหม่อมตรส (WMA SCHOOL HEALTH)',
  };
  const body = buildMultipartBody(metadata, backupJson, 'application/json', boundary);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ไม่สามารถสร้างไฟล์สำรองบน Google Drive ได้ (${res.status})`);
  }
  return (await res.json()) as DriveBackupFileMeta;
};

export const updateDriveBackupFile = async (
  accessToken: string,
  fileId: string,
  backupJson: string
): Promise<DriveBackupFileMeta> => {
  const boundary = `wma_health_upd_${Date.now()}`;
  const metadata = {
    name: DRIVE_BACKUP_FILENAME,
    mimeType: 'application/json',
  };
  const body = buildMultipartBody(metadata, backupJson, 'application/json', boundary);

  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      fileId
    )}?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ไม่สามารถอัปเดตไฟล์บน Google Drive ได้ (${res.status})`);
  }
  return (await res.json()) as DriveBackupFileMeta;
};

export const readDriveBackupFile = async (
  accessToken: string,
  fileId: string
): Promise<string> => {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ไม่สามารถอ่านไฟล์จาก Google Drive ได้ (${res.status})`);
  }
  return await res.text();
};

// ==========================================
// Google Sheets API (spreadsheets scope)
// ==========================================

export const extractSpreadsheetId = (input: string): string => {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
};

export const SHEET_TABS = {
  SUMMARY: 'สรุปภาพรวม',
  VISITS: 'ประวัติการใช้บริการ',
  STUDENTS: 'รายชื่อนักเรียน',
  MASTER: 'คลังยาและอาการ',
} as const;

export const getSpreadsheetMetadata = async (
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> => {
  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)'
  );
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=${fields}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ไม่สามารถอ่านข้อมูล Google Sheet ได้ (${res.status})`);
  }
  const data = await res.json();
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title: data.properties?.title || 'Google Sheet',
    sheetTitles: (data.sheets || []).map((s: any) => s.properties?.title).filter(Boolean),
  };
};

export const createHealthSpreadsheet = async (
  accessToken: string,
  title: string = 'สมุดบันทึกห้องพยาบาล โรงเรียนวัดใหม่อมตรส (WMA School Health)'
): Promise<SpreadsheetMetadata> => {
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title,
        locale: 'th_TH',
        timeZone: 'Asia/Bangkok',
      },
      sheets: [
        { properties: { title: SHEET_TABS.SUMMARY } },
        { properties: { title: SHEET_TABS.VISITS } },
        { properties: { title: SHEET_TABS.STUDENTS } },
        { properties: { title: SHEET_TABS.MASTER } },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ไม่สามารถสร้าง Google Sheet ได้ (${res.status})`);
  }
  const data = await res.json();
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title: data.properties?.title || title,
    sheetTitles: (data.sheets || []).map((s: any) => s.properties?.title).filter(Boolean),
  };
};

const getOutcomeLabel = (result: NurseVisit['treatment_result']): string => {
  switch (result) {
    case 'return_to_class':
      return 'กลับเข้าห้องเรียน';
    case 'rest_in_infirmary':
      return 'พักสังเกตอาการที่ห้องพยาบาล';
    case 'contact_parent':
      return 'ติดต่อผู้ปกครอง';
    case 'parent_pickup':
      return 'ผู้ปกครองมารับกลับบ้าน';
    case 'refer_to_hospital':
      return 'ส่งต่อสถานพยาบาล';
    default:
      return 'อื่น ๆ';
  }
};

const getSeverityLabel = (level: NurseVisit['severity_level']): string => {
  switch (level) {
    case 'mild':
      return 'เล็กน้อย';
    case 'moderate':
      return 'ปานกลาง';
    case 'severe':
      return 'รุนแรง';
    case 'emergency':
      return 'ฉุกเฉิน';
    default:
      return 'ทั่วไป';
  }
};

export const syncDataToSpreadsheet = async (
  accessToken: string,
  spreadsheetId: string,
  payload: SyncSheetPayload
): Promise<{ updatedCells: number; spreadsheetUrl: string; title: string }> => {
  // 1. Always inspect existing tabs first (never assume "Sheet1" or target tabs exist)
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTabs = new Set(meta.sheetTitles);
  const requiredTabs = Object.values(SHEET_TABS);
  const missingTabs = requiredTabs.filter((tab) => !existingTabs.has(tab));

  if (missingTabs.length > 0) {
    const addRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: missingTabs.map((tabTitle) => ({
            addSheet: { properties: { title: tabTitle } },
          })),
        }),
      }
    );
    if (!addRes.ok) {
      const err = await addRes.json().catch(() => ({}));
      throw new Error(err.error?.message || 'ไม่สามารถสร้างแท็บชีตใหม่ใน Google Sheet ได้');
    }
  }

  // 2. Clear target ranges before writing clean rows
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchClear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ranges: requiredTabs.map((t) => `${t}!A1:Z5000`),
      }),
    }
  );
  if (!clearRes.ok) {
    const err = await clearRes.json().catch(() => ({}));
    throw new Error(err.error?.message || 'ไม่สามารถล้างข้อมูลเดิมก่อนอัปเดตได้');
  }

  // 3. Prepare 4 structured tables
  const nowThai = new Date().toLocaleString('th-TH');
  const summaryRows = [
    ['ระบบบริหารจัดการห้องพยาบาลโรงเรียนวัดใหม่อมตรส (WMA SCHOOL HEALTH)', ''],
    ['อัปเดตล่าสุดเมื่อ', nowThai],
    ['สถานศึกษา', 'โรงเรียนวัดใหม่อมตรส เขตพระนคร กรุงเทพมหานคร'],
    ['ปีการศึกษา / ภาคเรียน', `${payload.academicYear.year_name} / ภาคเรียนที่ ${payload.academicYear.semester}`],
    ['ครูผู้รับผิดชอบห้องพยาบาล', payload.nurseProfile.full_name],
    ['ตำแหน่งครูพยาบาล', payload.nurseProfile.position || 'ครูผู้รับผิดชอบงานห้องพยาบาล'],
    ['ผู้อำนวยการสถานศึกษา', payload.directorInfo.director_name || '(ยังไม่ระบุ)'],
    ['ตำแหน่งผู้อำนวยการ', payload.directorInfo.director_position || 'ผู้อำนวยการสถานศึกษา โรงเรียนวัดใหม่อมตรส'],
    ['', ''],
    ['สถิติภาพรวม', 'จำนวน'],
    ['จำนวนนักเรียนทั้งหมด (คน)', payload.students.length],
    ['จำนวนการเข้ารับบริการทั้งหมด (ครั้ง)', payload.visits.length],
    ['รายการยาและเวชภัณฑ์ในระบบ (รายการ)', payload.medicines.length],
    ['หมวดหมู่อาการที่เปิดใช้งาน (หมวดหมู่)', payload.categories.filter((c) => c.is_active).length],
  ];

  const visitHeaders = [
    'ลำดับ',
    'รหัสการตรวจ',
    'วันที่',
    'เวลา',
    'รหัสนักเรียน',
    'ชื่อ-นามสกุลนักเรียน',
    'ระดับชั้น',
    'ห้องเรียน',
    'หมวดหมู่อาการทั้งหมด',
    'รายละเอียดอาการ',
    'บริเวณที่มีอาการ',
    'อุณหภูมิ (°C)',
    'ระดับความรุนแรง',
    'บริการพยาบาลที่ได้รับ',
    'รายละเอียดปฐมพยาบาล',
    'ยาและเวชภัณฑ์ที่จ่าย',
    'ผลการดูแลรักษาหลัก',
    'การดำเนินการเพิ่มเติม',
    'หมายเหตุ',
    'ผู้บันทึก',
  ];

  const visitRows = [
    visitHeaders,
    ...payload.visits.map((v, idx) => {
      const symptomsText =
        v.symptom_categories && v.symptom_categories.length > 0
          ? v.symptom_categories.join(', ')
          : v.symptom_category_name || '';
      const servicesText =
        v.first_aid_services && v.first_aid_services.length > 0
          ? v.first_aid_services.join(', ')
          : '';
      const medsText =
        v.medicines_dispensed && v.medicines_dispensed.length > 0
          ? v.medicines_dispensed.map((m) => `${m.name} (${m.quantity})`).join(', ')
          : v.medicine_detail
          ? `${v.medicine_detail}${v.medicine_quantity ? ` (${v.medicine_quantity})` : ''}`
          : '';
      const extraOutcomes =
        v.additional_outcomes && v.additional_outcomes.length > 0
          ? v.additional_outcomes.join(', ')
          : '';

      return [
        idx + 1,
        v.id,
        v.visit_date,
        v.visit_time,
        v.student_code,
        v.student_name,
        v.grade_level,
        v.classroom_name,
        symptomsText,
        v.symptom_detail || '',
        v.affected_area || '',
        v.body_temperature !== undefined ? v.body_temperature : '',
        getSeverityLabel(v.severity_level),
        servicesText,
        v.first_aid_detail || '',
        medsText,
        getOutcomeLabel(v.treatment_result),
        extraOutcomes,
        v.additional_note || '',
        v.recorded_by,
      ];
    }),
  ];

  const studentHeaders = [
    'ลำดับ',
    'เลขประจำตัวนักเรียน',
    'คำนำหน้า',
    'ชื่อ',
    'นามสกุล',
    'ระดับชั้น',
    'ห้องเรียน',
    'วันเกิด',
    'กลุ่มเลือด',
    'โรคประจำตัว',
    'ประวัติแพ้ยา/อาหาร',
    'ผู้ปกครอง',
    'เบอร์ติดต่อฉุกเฉิน',
    'สถานะ',
  ];

  const studentRows = [
    studentHeaders,
    ...payload.students.map((s, idx) => [
      idx + 1,
      s.student_code,
      s.title,
      s.first_name,
      s.last_name,
      s.grade_level,
      s.classroom_name || s.classroom_id,
      s.birth_date || '',
      s.blood_group || '',
      s.congenital_disease || 'ไม่มี',
      s.drug_allergy || 'ไม่มี',
      s.parent_name || '',
      s.emergency_phone || '',
      s.status,
    ]),
  ];

  const masterRows = [
    ['ประเภทข้อมูล', 'รหัส', 'ชื่อรายการ', 'รายละเอียด / ประเภท', 'หน่วย / สถานะ'],
    ...payload.medicines.map((m) => [
      'ยาและเวชภัณฑ์',
      m.id,
      m.name,
      m.type === 'oral' ? 'ยารับประทาน' : m.type === 'external' ? 'ยาใช้ภายนอก' : 'เวชภัณฑ์',
      m.unit,
    ]),
    ...payload.categories.map((c) => [
      'หมวดหมู่อาการ',
      c.id,
      c.category_name,
      c.description || '',
      c.is_active ? 'เปิดใช้งาน' : 'ปิดใช้งาน',
    ]),
  ];

  // 4. Batch update all 4 sheets
  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `${SHEET_TABS.SUMMARY}!A1`, values: summaryRows },
          { range: `${SHEET_TABS.VISITS}!A1`, values: visitRows },
          { range: `${SHEET_TABS.STUDENTS}!A1`, values: studentRows },
          { range: `${SHEET_TABS.MASTER}!A1`, values: masterRows },
        ],
      }),
    }
  );

  if (!updateRes.ok) {
    const err = await updateRes.json().catch(() => ({}));
    throw new Error(err.error?.message || `ไม่สามารถเขียนข้อมูลลง Google Sheet ได้ (${updateRes.status})`);
  }

  const updateData = await updateRes.json();
  return {
    updatedCells: updateData.totalUpdatedCells || 0,
    spreadsheetUrl: meta.spreadsheetUrl,
    title: meta.title,
  };
};
