import React, { useState, useEffect, useCallback } from 'react';
import {
  Cloud,
  FileSpreadsheet,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  LogOut,
  UploadCloud,
  DownloadCloud,
  Plus,
  Link2,
  Mail,
  ShieldCheck,
  X,
  Info,
  Database,
} from 'lucide-react';
import { useGoogleWorkspace } from '../../contexts/GoogleWorkspaceContext';
import {
  createDriveBackupFile,
  createHealthSpreadsheet,
  DriveBackupFileMeta,
  extractSpreadsheetId,
  findDriveBackupFile,
  getSpreadsheetMetadata,
  readDriveBackupFile,
  SpreadsheetMetadata,
  syncDataToSpreadsheet,
  TARGET_GOOGLE_EMAIL,
  updateDriveBackupFile,
} from '../../services/googleWorkspaceService';
import { dataService } from '../../services/dataService';

interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  variant: 'primary' | 'warning';
  onConfirm: () => Promise<void>;
}

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled, label = 'Sign in with Google' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="gsi-material-button"
  >
    <div className="gsi-material-button-state"></div>
    <div className="gsi-material-button-content-wrapper">
      <div className="gsi-material-button-icon">
        <svg
          version="1.1"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          style={{ display: 'block' }}
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      </div>
      <span className="gsi-material-button-contents">{label}</span>
    </div>
  </button>
);

export const GoogleWorkspacePanel: React.FC = () => {
  const {
    googleUser,
    accessToken,
    needsAuth,
    isSigningIn,
    authError,
    syncPrefs,
    isTargetEmailMatch,
    firestoreConnected,
    firestoreError,
    firestoreCounts,
    isSyncingFirestore,
    lastFirestoreSyncAt,
    signIn,
    signOut,
    updateSyncPrefs,
    clearAuthError,
    syncAllToFirestore,
  } = useGoogleWorkspace();

  const [driveBackupMeta, setDriveBackupMeta] = useState<DriveBackupFileMeta | null>(null);
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [sheetInputUrl, setSheetInputUrl] = useState(syncPrefs.spreadsheetId || '');
  const [newSheetTitle, setNewSheetTitle] = useState(
    'สมุดบันทึกห้องพยาบาล โรงเรียนวัดใหม่อมตรส'
  );

  const [isBusy, setIsBusy] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const refreshCloudMetadata = useCallback(async () => {
    if (!accessToken) return;
    setIsBusy(true);
    try {
      const backupFile = await findDriveBackupFile(accessToken);
      setDriveBackupMeta(backupFile);
      if (backupFile) {
        updateSyncPrefs({ driveFileId: backupFile.id });
      }

      if (syncPrefs.spreadsheetId) {
        try {
          const meta = await getSpreadsheetMetadata(accessToken, syncPrefs.spreadsheetId);
          setSheetMeta(meta);
          updateSyncPrefs({
            spreadsheetId: meta.spreadsheetId,
            spreadsheetUrl: meta.spreadsheetUrl,
            spreadsheetTitle: meta.title,
          });
        } catch {
          setSheetMeta(null);
        }
      }
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        message: err?.message || 'ไม่สามารถตรวจสอบข้อมูลบน Google Drive / Sheets ได้',
      });
    } finally {
      setIsBusy(false);
    }
  }, [accessToken, syncPrefs.spreadsheetId, updateSyncPrefs]);

  useEffect(() => {
    if (accessToken && !needsAuth) {
      refreshCloudMetadata();
    }
  }, [accessToken, needsAuth]);

  const buildSyncPayload = async () => {
    const [students, visits] = await Promise.all([
      dataService.getStudents(),
      dataService.getVisits(),
    ]);
    return {
      academicYear: dataService.getAcademicYear(),
      directorInfo: dataService.getDirectorInfo(),
      nurseProfile: dataService.getNurseProfile(),
      students,
      visits,
      categories: dataService.getSymptomCategories(),
      medicines: dataService.getMedicines(),
    };
  };

  // --- Google Drive Backup Handlers ---
  const handleBackupToDrive = async () => {
    if (!accessToken) {
      setStatusNotice({ type: 'error', message: 'กรุณาเข้าสู่ระบบ Google ก่อน' });
      return;
    }
    setIsBusy(true);
    setStatusNotice(null);
    try {
      const existingFile = driveBackupMeta || (await findDriveBackupFile(accessToken));
      const backupJson = dataService.exportBackupData();
      const parsed = JSON.parse(backupJson);
      const sCount = Array.isArray(parsed.students) ? parsed.students.length : 0;
      const vCount = Array.isArray(parsed.visits) ? parsed.visits.length : 0;

      if (!existingFile) {
        // Creating a brand new Drive file
        const created = await createDriveBackupFile(accessToken, backupJson);
        setDriveBackupMeta(created);
        updateSyncPrefs({
          driveFileId: created.id,
          lastDriveSyncAt: new Date().toISOString(),
        });
        setStatusNotice({
          type: 'success',
          message: `สร้างไฟล์สำรองข้อมูลบน Google Drive (${googleUser?.email}) สำเร็จ (นักเรียน ${sCount} คน, ประวัติ ${vCount} รายการ)`,
        });
      } else {
        // Updating existing file -> MANDATORY confirmation dialog
        setIsBusy(false);
        setConfirmDialog({
          isOpen: true,
          title: 'ยืนยันการอัปเดตไฟล์สำรองบน Google Drive',
          description: `ระบบพบไฟล์สำรอง "${existingFile.name}" บน Google Drive ของบัญชี ${googleUser?.email || ''} อยู่แล้ว ต้องการเขียนทับด้วยข้อมูลปัจจุบันหรือไม่?`,
          details: [
            `ข้อมูลที่จะส่งขึ้น Google Drive: นักเรียน ${sCount} คน และประวัติการเข้าห้องพยาบาล ${vCount} รายการ`,
            `ไฟล์เดิมแก้ไขล่าสุดเมื่อ: ${
              existingFile.modifiedTime
                ? new Date(existingFile.modifiedTime).toLocaleString('th-TH')
                : '-'
            }`,
          ],
          confirmLabel: 'ยืนยันอัปเดตไฟล์บน Google Drive',
          variant: 'primary',
          onConfirm: async () => {
            setIsBusy(true);
            try {
              const updated = await updateDriveBackupFile(accessToken, existingFile.id, backupJson);
              setDriveBackupMeta(updated);
              updateSyncPrefs({
                driveFileId: updated.id,
                lastDriveSyncAt: new Date().toISOString(),
              });
              setStatusNotice({
                type: 'success',
                message: `อัปเดตไฟล์สำรองบน Google Drive สำเร็จ (นักเรียน ${sCount} คน, ประวัติ ${vCount} รายการ)`,
              });
            } finally {
              setIsBusy(false);
            }
          },
        });
        return;
      }
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        message: err?.message || 'เกิดข้อผิดพลาดในการสำรองข้อมูลไปยัง Google Drive',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestoreFromDrive = async () => {
    if (!accessToken || !driveBackupMeta) return;
    setIsBusy(true);
    setStatusNotice(null);
    try {
      const content = await readDriveBackupFile(accessToken, driveBackupMeta.id);
      const parsed = JSON.parse(content);
      const sCount = Array.isArray(parsed.students) ? parsed.students.length : 0;
      const vCount = Array.isArray(parsed.visits) ? parsed.visits.length : 0;
      const expAt = parsed.exported_at
        ? new Date(parsed.exported_at).toLocaleString('th-TH')
        : '-';

      setIsBusy(false);
      setConfirmDialog({
        isOpen: true,
        title: 'ยืนยันการกู้คืนข้อมูลจาก Google Drive',
        description:
          'การกู้คืนจะนำข้อมูลจาก Google Drive มาแทนที่ข้อมูลที่จัดเก็บในเบราว์เซอร์เครื่องนี้ทันที กรุณาตรวจสอบรายละเอียดก่อนยืนยัน:',
        details: [
          `ไฟล์ต้นทาง: ${driveBackupMeta.name}`,
          `สำรองข้อมูลเมื่อ: ${expAt}`,
          `จำนวนนักเรียน: ${sCount} คน | ประวัติการรักษา: ${vCount} รายการ`,
        ],
        confirmLabel: 'ยืนยันกู้คืนข้อมูลเข้าสู่ระบบ',
        variant: 'warning',
        onConfirm: async () => {
          setIsBusy(true);
          try {
            const res = dataService.importBackupData(content);
            setStatusNotice({
              type: 'success',
              message: `กู้คืนข้อมูลจาก Google Drive สำเร็จ (นักเรียน ${res.studentsCount} คน, ประวัติ ${res.visitsCount} รายการ) กำลังรีเฟรชข้อมูล...`,
            });
            setTimeout(() => window.location.reload(), 1200);
          } finally {
            setIsBusy(false);
          }
        },
      });
    } catch (err: any) {
      setIsBusy(false);
      setStatusNotice({
        type: 'error',
        message: err?.message || 'ไม่สามารถอ่านไฟล์สำรองจาก Google Drive ได้',
      });
    }
  };

  // --- Google Sheets Sync Handlers ---
  const handleCreateNewSheet = async () => {
    if (!accessToken) return;
    setIsBusy(true);
    setStatusNotice(null);
    try {
      const meta = await createHealthSpreadsheet(
        accessToken,
        newSheetTitle.trim() || 'สมุดบันทึกห้องพยาบาล โรงเรียนวัดใหม่อมตรส'
      );
      const payload = await buildSyncPayload();
      const syncRes = await syncDataToSpreadsheet(accessToken, meta.spreadsheetId, payload);
      setSheetMeta(meta);
      setSheetInputUrl(meta.spreadsheetId);
      updateSyncPrefs({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl: meta.spreadsheetUrl,
        spreadsheetTitle: meta.title,
        lastSheetSyncAt: new Date().toISOString(),
      });
      setStatusNotice({
        type: 'success',
        message: `สร้างและส่งข้อมูลไปยัง Google Sheets "${meta.title}" สำเร็จ (${syncRes.updatedCells} เซลล์)`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        message: err?.message || 'ไม่สามารถสร้าง Google Sheet ใหม่ได้',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleLinkExistingSheet = async () => {
    if (!accessToken || !sheetInputUrl.trim()) return;
    setIsBusy(true);
    setStatusNotice(null);
    try {
      const id = extractSpreadsheetId(sheetInputUrl);
      const meta = await getSpreadsheetMetadata(accessToken, id);
      setSheetMeta(meta);
      updateSyncPrefs({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl: meta.spreadsheetUrl,
        spreadsheetTitle: meta.title,
      });
      setStatusNotice({
        type: 'success',
        message: `เชื่อมโยง Google Sheet "${meta.title}" สำเร็จ (พบ ${meta.sheetTitles.length} แท็บ)`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        message: err?.message || 'ไม่พบ Google Sheet ตามลิงก์/รหัสที่ระบุ หรือไม่มีสิทธิ์เข้าถึง',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSyncToExistingSheet = async () => {
    if (!accessToken || !sheetMeta) return;
    setIsBusy(true);
    setStatusNotice(null);
    try {
      const payload = await buildSyncPayload();
      setIsBusy(false);
      setConfirmDialog({
        isOpen: true,
        title: 'ยืนยันการซิงค์และอัปเดตข้อมูลลง Google Sheets',
        description: `ระบบจะล้างข้อมูลเดิมในแท็บมาตรฐาน 4 แท็บ และเขียนข้อมูลล่าสุดลงใน Google Sheet "${sheetMeta.title}"`,
        details: [
          `แท็บที่จะอัปเดต: สรุปภาพรวม, ประวัติการใช้บริการ (${payload.visits.length} รายการ), รายชื่อนักเรียน (${payload.students.length} คน), คลังยาและอาการ`,
          `บัญชี Google ปลายทาง: ${googleUser?.email || TARGET_GOOGLE_EMAIL}`,
        ],
        confirmLabel: 'ยืนยันซิงค์ข้อมูลลง Google Sheets',
        variant: 'primary',
        onConfirm: async () => {
          setIsBusy(true);
          try {
            const res = await syncDataToSpreadsheet(accessToken, sheetMeta.spreadsheetId, payload);
            updateSyncPrefs({
              lastSheetSyncAt: new Date().toISOString(),
            });
            setStatusNotice({
              type: 'success',
              message: `ซิงค์ข้อมูลไปยัง Google Sheets "${res.title}" สำเร็จ (${res.updatedCells} เซลล์)`,
            });
          } finally {
            setIsBusy(false);
          }
        },
      });
    } catch (err: any) {
      setIsBusy(false);
      setStatusNotice({
        type: 'error',
        message: err?.message || 'ไม่สามารถเตรียมข้อมูลซิงค์ได้',
      });
    }
  };

  const handlePushToFirestore = async () => {
    setStatusNotice(null);
    try {
      const syncedCount = await syncAllToFirestore();
      setStatusNotice({
        type: 'success',
        message: `ซิงค์ข้อมูลทั้งหมดขึ้น Firebase Firestore (asia-southeast1) สำเร็จแล้ว (${syncedCount} เอกสาร)`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        message: err?.message || 'ไม่สามารถซิงค์ข้อมูลขึ้น Firebase Firestore ได้',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl text-xs">
      {/* Firebase Firestore Cloud Database Card */}
      <div className="bg-white p-6 rounded-xl border border-amber-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-heading font-bold text-slate-900">
                  ฐานข้อมูลคลาวด์ Firebase Firestore (Real-time Database)
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    firestoreConnected
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {firestoreConnected ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      เซิร์ฟเวอร์พร้อมใช้งาน (asia-southeast1)
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3 text-rose-600" />
                      ออฟไลน์
                    </>
                  )}
                </span>
              </div>
              <p className="text-slate-500 mt-0.5 leading-relaxed">
                จัดเก็บข้อมูลนักเรียน ประวัติเข้าห้องพยาบาล คลังยา และการตั้งค่าโรงเรียนแบบ Real-time บน Firebase Cloud ของโครงการ{' '}
                <span className="font-mono text-slate-700">gen-lang-client-0235531774</span>
              </p>
            </div>
          </div>

          {googleUser && googleUser.emailVerified && (
            <button
              type="button"
              disabled={isSyncingFirestore || isBusy}
              onClick={handlePushToFirestore}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingFirestore ? 'animate-spin' : ''}`} />
              <span>
                {isSyncingFirestore ? 'กำลังซิงค์ข้อมูล...' : 'ซิงค์ข้อมูลขึ้น Firebase Firestore'}
              </span>
            </button>
          )}
        </div>

        {firestoreError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{firestoreError}</span>
          </div>
        )}

        {googleUser && googleUser.emailVerified ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[11px]">นักเรียนบน Firestore</span>
              <strong className="text-base font-mono text-slate-900 tabular-nums">
                {firestoreCounts.students}
              </strong>{' '}
              คน
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[11px]">ประวัติรับบริการ</span>
              <strong className="text-base font-mono text-blue-700 tabular-nums">
                {firestoreCounts.visits}
              </strong>{' '}
              ครั้ง
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[11px]">หมวดหมู่อาการ</span>
              <strong className="text-base font-mono text-emerald-700 tabular-nums">
                {firestoreCounts.categories}
              </strong>{' '}
              หมวดหมู่
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[11px]">ยาและเวชภัณฑ์</span>
              <strong className="text-base font-mono text-amber-700 tabular-nums">
                {firestoreCounts.medicines}
              </strong>{' '}
              รายการ
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-900 text-[11px]">
            กรุณาเข้าสู่ระบบด้วยบัญชี Google (<strong className="font-mono">{TARGET_GOOGLE_EMAIL}</strong>) ด้านล่าง เพื่อเปิดใช้งานการซิงค์ข้อมูลขึ้น Firebase Firestore แบบ Real-time
          </div>
        )}

        {lastFirestoreSyncAt && (
          <p className="text-[11px] text-slate-500">
            ซิงค์ข้อมูลขึ้น Firebase Firestore ล่าสุดเมื่อ:{' '}
            {new Date(lastFirestoreSyncAt).toLocaleString('th-TH')}
          </p>
        )}
      </div>

      {/* Header & Target Account Info */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-heading font-bold text-slate-900">
                เชื่อมต่อข้อมูลเข้ากับบัญชี Google (Google Drive & Google Sheets)
              </h3>
              <p className="text-slate-500 mt-0.5 leading-relaxed">
                ซิงค์ประวัติการใช้บริการห้องพยาบาล รายชื่อนักเรียน และสำรองข้อมูลขึ้นบัญชี Google (แนะนำบัญชีหลัก:{' '}
                <strong className="font-mono text-blue-700">{TARGET_GOOGLE_EMAIL}</strong>)
              </p>
            </div>
          </div>
        </div>

        {/* Auth Error Notice */}
        {authError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
            <button onClick={clearAuthError} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Operation Status Notice */}
        {statusNotice && (
          <div
            className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
              statusNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : statusNotice.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : statusNotice.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            )}
            <span className="font-medium leading-relaxed">{statusNotice.message}</span>
          </div>
        )}

        {/* Sign-in / Connected Account Box */}
        {needsAuth || !googleUser ? (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
                <Mail className="w-4 h-4 text-blue-600" />
                <span>ยังไม่ได้เชื่อมต่อบัญชี Google</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                คลิกปุ่มด้านขวาเพื่อเข้าสู่ระบบด้วยบัญชี{' '}
                <strong className="font-mono text-slate-900">{TARGET_GOOGLE_EMAIL}</strong>{' '}
                และอนุญาตการเข้าถึง Google Drive และ Google Sheets
              </p>
              {googleUser && (
                <p className="text-[11px] text-amber-700">
                  เซสชันเดิมหมดอายุ กรุณาคลิกเข้าสู่ระบบด้วย Google อีกครั้งเพื่อรับสิทธิ์ซิงค์ข้อมูล
                </p>
              )}
            </div>
            <div className="shrink-0">
              <GoogleSignInButton
                onClick={() => signIn(TARGET_GOOGLE_EMAIL)}
                disabled={isSigningIn}
                label={isSigningIn ? 'กำลังเข้าสู่ระบบ...' : 'Sign in with Google'}
              />
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {googleUser.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName || 'Google User'}
                  className="w-11 h-11 rounded-full border border-emerald-300 shadow-2xs"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-emerald-200 text-emerald-800 flex items-center justify-center font-bold text-sm">
                  {(googleUser.email || 'G')[0].toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading font-bold text-slate-900 text-sm">
                    {googleUser.displayName || 'ผู้ใช้งาน Google'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    เชื่อมต่อแล้ว
                  </span>
                </div>
                <p className="font-mono text-slate-700 font-medium mt-0.5">
                  {googleUser.email}
                </p>
                {!isTargetEmailMatch && (
                  <p className="text-[11px] text-amber-700 mt-0.5 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>
                      บัญชีที่เชื่อมต่อไม่ใช่ <strong>{TARGET_GOOGLE_EMAIL}</strong> หากต้องการเปลี่ยนบัญชี กรุณากดสลับบัญชี
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => signIn(TARGET_GOOGLE_EMAIL)}
                disabled={isSigningIn}
                className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>สลับบัญชี</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="px-3 py-1.5 border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Connected Workspace Actions */}
      {!needsAuth && accessToken && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Google Sheets Sync */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-heading font-bold text-slate-900 text-sm">
                    ซิงค์ข้อมูลลง Google Sheets
                  </h4>
                  <p className="text-slate-500 text-[11px]">
                    ส่งข้อมูลประวัติการตรวจ รายชื่อนักเรียน และคลังยาเข้าตาราง Google Sheets
                  </p>
                </div>
              </div>
            </div>

            {sheetMeta ? (
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-emerald-700 font-semibold block">
                      สเปรดชีตที่เชื่อมต่ออยู่:
                    </span>
                    <h5 className="font-bold text-slate-900 text-sm">{sheetMeta.title}</h5>
                  </div>
                  <a
                    href={sheetMeta.spreadsheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 font-semibold shrink-0"
                  >
                    <span>เปิดชีต</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-[11px] text-slate-600">
                  แท็บในไฟล์: {sheetMeta.sheetTitles.join(', ')}
                </div>
                {syncPrefs.lastSheetSyncAt && (
                  <div className="text-[11px] text-slate-500">
                    ซิงค์ล่าสุดเมื่อ:{' '}
                    {new Date(syncPrefs.lastSheetSyncAt).toLocaleString('th-TH')}
                  </div>
                )}

                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleSyncToExistingSheet}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                    <span>ซิงค์ข้อมูลล่าสุดลงชีตนี้</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSheetMeta(null);
                      setSheetInputUrl('');
                      updateSyncPrefs({
                        spreadsheetId: undefined,
                        spreadsheetUrl: undefined,
                        spreadsheetTitle: undefined,
                      });
                    }}
                    className="px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg font-medium cursor-pointer"
                  >
                    เปลี่ยนชีตปลายทาง
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Create New Sheet */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <label className="block font-semibold text-slate-800">
                    วิธีที่ 1: สร้างไฟล์ Google Sheets ใหม่ให้อัตโนมัติ
                  </label>
                  <input
                    type="text"
                    value={newSheetTitle}
                    onChange={(e) => setNewSheetTitle(e.target.value)}
                    placeholder="ชื่อไฟล์ Google Sheets"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleCreateNewSheet}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>สร้าง Google Sheet ใหม่และซิงค์ข้อมูลทันที</span>
                  </button>
                </div>

                {/* Or Link Existing Sheet */}
                <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <label className="block font-semibold text-slate-800">
                    วิธีที่ 2: เชื่อมต่อกับลิงก์ Google Sheets ที่มีอยู่แล้ว
                  </label>
                  <input
                    type="text"
                    value={sheetInputUrl}
                    onChange={(e) => setSheetInputUrl(e.target.value)}
                    placeholder="วาง URL หรือ Spreadsheet ID (https://docs.google.com/spreadsheets/d/...)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={isBusy || !sheetInputUrl.trim()}
                    onClick={handleLinkExistingSheet}
                    className="w-full py-2 border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-800 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                    <span>ตรวจสอบและเชื่อมต่อชีตนี้</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Google Drive Cloud Backup & Restore */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-heading font-bold text-slate-900 text-sm">
                    สำรองและกู้คืนฐานข้อมูลบน Google Drive
                  </h4>
                  <p className="text-slate-500 text-[11px]">
                    บันทึกข้อมูลทั้งระบบเป็นไฟล์สำรองบน Google Drive เพื่อย้ายเครื่องหรือกู้คืนได้ตลอดเวลา
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">สถานะไฟล์สำรองบน Drive</span>
                  <button
                    type="button"
                    onClick={refreshCloudMetadata}
                    disabled={isBusy}
                    className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isBusy ? 'animate-spin' : ''}`} />
                    <span>รีเฟรช</span>
                  </button>
                </div>

                {driveBackupMeta ? (
                  <div className="space-y-1 text-[11px] text-slate-600">
                    <div className="flex items-center justify-between">
                      <span>ชื่อไฟล์:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {driveBackupMeta.name}
                      </span>
                    </div>
                    {driveBackupMeta.modifiedTime && (
                      <div className="flex items-center justify-between">
                        <span>บันทึกล่าสุดบนคลาวด์:</span>
                        <span className="font-mono">
                          {new Date(driveBackupMeta.modifiedTime).toLocaleString('th-TH')}
                        </span>
                      </div>
                    )}
                    {driveBackupMeta.webViewLink && (
                      <div className="pt-1 text-right">
                        <a
                          href={driveBackupMeta.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                        >
                          <span>ดูไฟล์ใน Google Drive</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    ยังไม่พบไฟล์สำรองในบัญชี Google Drive นี้ คลิกปุ่มด้านล่างเพื่อสร้างไฟล์สำรองแรก
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleBackupToDrive}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-semibold flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                <span>
                  {driveBackupMeta
                    ? 'อัปเดตข้อมูลสำรองขึ้น Google Drive'
                    : 'สร้างไฟล์สำรองข้อมูลบน Google Drive'}
                </span>
              </button>

              {driveBackupMeta && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleRestoreFromDrive}
                  className="w-full py-2.5 border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 rounded-lg font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <DownloadCloud className="w-4 h-4" />
                  <span>กู้คืนข้อมูลจาก Google Drive เข้าสู่เครื่องนี้</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Security / Privacy Info */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-[11px] text-slate-600">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          ระบบเข้าถึงเฉพาะไฟล์และ Google Sheets ที่สร้างหรือเชื่อมต่อผ่านแอปนี้เท่านั้น
          และจะแสดงหน้าต่างยืนยันความถูกต้องทุกครั้งก่อนการอัปเดตหรือเขียนทับข้อมูลบนบัญชี Google ของท่าน
        </p>
      </div>

      {/* Explicit Confirmation Modal for Workspace Write / Overwrite Operations */}
      {confirmDialog && confirmDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-100">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    confirmDialog.variant === 'warning'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="font-heading font-bold text-slate-900 text-sm sm:text-base">
                  {confirmDialog.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              {confirmDialog.description}
            </p>

            {confirmDialog.details.length > 0 && (
              <ul className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-[11px] text-slate-700 list-disc list-inside">
                {confirmDialog.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await action();
                }}
                className={`px-4 py-2 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer ${
                  confirmDialog.variant === 'warning'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
