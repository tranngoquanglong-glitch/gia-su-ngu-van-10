import React, { useEffect, useState } from 'react';
import mammoth from 'mammoth';
import {
  AlertCircle,
  CheckCircle2,
  CloudDownload,
  Code2,
  Copy,
  Download,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AuthSession,
  DgnlExam,
  DifficultyLevel,
  ExamSection,
  GradeLevel,
  LiteratureExam,
  StudentLeaderboardEntry,
  SubmissionRecord,
} from '../../types/app.ts';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { getRankInfo } from '../../theme/themePresets.ts';
import { getGenresForGradeSection } from '../../data/curriculumGdpt2018.ts';
import {
  APPS_SCRIPT_URL,
  DEFAULT_DRIVE_FOLDER_ID,
  isValidAppsScriptUrl,
  postAppsScript,
} from '../../services/appsScriptClient.ts';
import { AnimatedProgressBar, StyledCard, TactileButton } from '../shared/ThemeWidgets.tsx';

interface TeacherPortalViewProps {
  session: AuthSession | null;
  teacherSetupRequired: boolean;
  onOpenTeacherAuth: () => void;
  leaderboard: StudentLeaderboardEntry[];
  submissions: SubmissionRecord[];
  literatureExams: LiteratureExam[];
  dgnlExams: DgnlExam[];
  appsScriptUrl: string;
  onSaveAppsScriptUrl: (url: string) => void;
  onExamPublished: (updatedExams: DgnlExam[]) => void;
  onLiteratureExamPublished: (updatedExams: LiteratureExam[]) => void;
  onRefreshState: () => Promise<void>;
}

interface SourceFileEntry {
  path: string;
  language: string;
  content: string;
}

interface PreparedFilePayload {
  kind: 'docx' | 'pdf' | 'txt';
  fileName: string;
  fileSize: number;
  rawText?: string;
  pdfBase64?: string;
}

const DRIVE_FOLDER_STORAGE_KEY = 'giasuvan_drive_folder_id';
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

async function extractDocxTextInBrowser(file: File): Promise<string> {
  const mammothApi = mammoth as unknown as {
    extractRawText?: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    default?: {
      extractRawText?: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
  };
  const extractRawText = mammothApi.extractRawText ?? mammothApi.default?.extractRawText;
  if (typeof extractRawText !== 'function') {
    throw new Error('Không thể khởi tạo thư viện mammoth.js trên trình duyệt.');
  }
  const arrayBuffer = await file.arrayBuffer();
  const result = await extractRawText({ arrayBuffer });
  return (result?.value ?? '').trim();
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx < 0) {
        reject(new Error('Không thể mã hóa base64 từ tệp PDF.'));
        return;
      }
      resolve(dataUrl.slice(commaIdx + 1));
    };
    reader.onerror = () => {
      reject(new Error('Lỗi trình duyệt khi đọc tệp PDF.'));
    };
    reader.readAsDataURL(file);
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadLiteratureExamAsWord(exam: LiteratureExam) {
  const mcqHtml = exam.mcqQuestions
    .map(
      (q) =>
        `<p><strong>Câu ${q.number}:</strong> ${escapeHtml(q.question)}</p>
         <ul>${q.options.map((o) => `<li>${o.key}. ${escapeHtml(o.text)}</li>`).join('')}</ul>`,
    )
    .join('');

  const saHtml = exam.shortAnswerQuestions
    .map(
      (q) =>
        `<p><strong>Câu ${q.number} (${q.maxPoints} điểm):</strong> ${escapeHtml(q.question)}</p>`,
    )
    .join('');

  const answerHtml = [
    ...exam.mcqQuestions.map(
      (q) => `<p>Câu ${q.number}: <strong>${q.correctKey}</strong> — ${escapeHtml(q.explanation)}</p>`,
    ),
    ...exam.shortAnswerQuestions.map(
      (q) =>
        `<p><strong>Câu ${q.number} (${q.maxPoints}đ):</strong> ${escapeHtml(q.teacherAnswerKey).replace(/\n/g, '<br/>')}</p>`,
    ),
  ].join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="vi">
<head><meta charset="utf-8"><title>${escapeHtml(exam.title)}</title>
<style>body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.5;margin:2cm;} h1,h2,h3{margin-bottom:6pt;} .box{border:1px solid #444;padding:10pt;margin:10pt 0;}</style>
</head>
<body>
  <h2 style="text-align:center;">ĐỀ KIỂM TRA MÔN NGỮ VĂN — KHỐI ${exam.grade ?? '10'} (GDPT 2018)</h2>
  <p style="text-align:center;"><em>${escapeHtml(exam.title)}</em></p>
  <h3>PHẦN I. ĐỌC HIỂU (6,0 điểm)</h3>
  <div class="box">
    <p><strong>${escapeHtml(exam.passageTitle)}</strong></p>
    <p>${escapeHtml(exam.passageText).replace(/\n/g, '<br/>')}</p>
    ${exam.passageFootnote ? `<p><em>${escapeHtml(exam.passageFootnote)}</em></p>` : ''}
  </div>
  ${mcqHtml}
  ${saHtml}
  <h3>PHẦN II. VIẾT (${exam.essayPrompt.maxPoints.toFixed(1)} điểm)</h3>
  <p><strong>${escapeHtml(exam.essayPrompt.title)}</strong></p>
  <p>${escapeHtml(exam.essayPrompt.prompt)}</p>
  <hr/>
  <h3>ĐÁP ÁN, HƯỚNG DẪN CHẤM &amp; MA TRẬN ĐẶC TẢ</h3>
  ${exam.matrixNotes ? `<div class="box"><p>${escapeHtml(exam.matrixNotes).replace(/\n/g, '<br/>')}</p></div>` : ''}
  ${answerHtml}
  <h4>Gợi ý chấm bài Viết (${exam.essayPrompt.type}):</h4>
  <ul>${exam.essayPrompt.keyPoints.map((kp) => `<li>${escapeHtml(kp)}</li>`).join('')}</ul>
</body></html>`;

  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `DeNguVan_Khoi${exam.grade ?? '10'}_${Date.now()}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function TeacherPortalView({
  session,
  teacherSetupRequired,
  onOpenTeacherAuth,
  leaderboard,
  submissions,
  literatureExams,
  dgnlExams,
  appsScriptUrl,
  onSaveAppsScriptUrl,
  onExamPublished,
  onLiteratureExamPublished,
  onRefreshState,
}: TeacherPortalViewProps) {
  const { theme } = useAppTheme();
  const [teacherTab, setTeacherTab] = useState<'analytics' | 'sync_upload' | 'ai_designer' | 'source'>('analytics');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Student Detail Inspector State
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectedData, setInspectedData] = useState<{
    student: StudentLeaderboardEntry;
    submissions: SubmissionRecord[];
  } | null>(null);

  // Google Drive & Apps Script Sync State
  const [urlInput, setUrlInput] = useState(appsScriptUrl || APPS_SCRIPT_URL);
  const [driveFolderInput, setDriveFolderInput] = useState(() => {
    try {
      const stored = localStorage.getItem(DRIVE_FOLDER_STORAGE_KEY);
      if (!stored || stored === '1kAINhLh8v3VnlDnFtoroOrSG_zFli8JK') {
        localStorage.setItem(DRIVE_FOLDER_STORAGE_KEY, DEFAULT_DRIVE_FOLDER_ID);
        return DEFAULT_DRIVE_FOLDER_ID;
      }
      return stored;
    } catch {
      return DEFAULT_DRIVE_FOLDER_ID;
    }
  });
  const [forceDriveResync, setForceDriveResync] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [driveSyncResult, setDriveSyncResult] = useState<{
    type: 'ok' | 'err';
    message: string;
    details?: string[];
    files?: string[];
    errors?: Array<{ file_name?: string; error?: string }>;
    suggestRedeployCodeGs?: boolean;
  } | null>(null);
  const [copiedCodeGsQuick, setCopiedCodeGsQuick] = useState(false);

  // Exam Parser & Generator States
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [preparedFilePayload, setPreparedFilePayload] = useState<PreparedFilePayload | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [fileReadStatus, setFileReadStatus] = useState<{
    type: 'loading' | 'ok' | 'err';
    text: string;
  } | null>(null);
  const [parseStepStatus, setParseStepStatus] = useState<{
    type: 'loading' | 'ok' | 'err';
    text: string;
  } | null>(null);
  const [rawText, setRawText] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [parseTargetMode, setParseTargetMode] = useState<'Literature' | 'DGNL'>('Literature');
  const [parsing, setParsing] = useState(false);
  const [genGrade, setGenGrade] = useState<GradeLevel>('10');
  const [genTopic, setGenTopic] = useState('Sử thi Tây Nguyên, Thơ trữ tình Việt Nam & Ngữ pháp tiếng Việt');
  const [genCount, setGenCount] = useState(10);
  const [generating, setGenerating] = useState(false);
  const [previewDgnl, setPreviewDgnl] = useState<DgnlExam | null>(null);
  const [previewLit, setPreviewLit] = useState<LiteratureExam | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Teacher AI Exam Designer (with Matrix & Word Export)
  const [designGrade, setDesignGrade] = useState<GradeLevel>('10');
  const [designSection, setDesignSection] = useState<ExamSection>('DocHieu');
  const [designGenre, setDesignGenre] = useState<string>(() => getGenresForGradeSection('10', 'DocHieu')[0]);
  const [designDifficulty, setDesignDifficulty] = useState<DifficultyLevel>('VanDung');
  const [designLoading, setDesignLoading] = useState(false);
  const [designedLit, setDesignedLit] = useState<LiteratureExam | null>(null);
  const [designedDgnl, setDesignedDgnl] = useState<DgnlExam | null>(null);

  // Source Code Explorer State
  const [sourceFiles, setSourceFiles] = useState<SourceFileEntry[]>([]);
  const [selectedSourcePath, setSelectedSourcePath] = useState<string>('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  useEffect(() => {
    setUrlInput(appsScriptUrl || APPS_SCRIPT_URL);
  }, [appsScriptUrl]);

  useEffect(() => {
    if (teacherTab === 'source' && sourceFiles.length === 0) {
      fetch('/api/source-files')
        .then((r) => r.json())
        .then((data) => {
          const list: SourceFileEntry[] = data.files ?? [];
          setSourceFiles(list);
          if (list.length > 0) setSelectedSourcePath(list[0].path);
        })
        .catch(() => {
          // Non-fatal
        });
    }
  }, [teacherTab, sourceFiles.length]);

  const isTeacherAuthenticated = session?.role === 'teacher';

  const authHeaders = (): Record<string, string> =>
    session?.token ? { Authorization: `Bearer ${session.token}` } : {};

  // Teacher Auth Gate
  if (!isTeacherAuthenticated) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <StyledCard padding="lg" className="text-center space-y-4">
          <div
            className="w-14 h-14 mx-auto flex items-center justify-center"
            style={{
              backgroundColor: theme.palette.surfaceAlt,
              borderRadius: `${theme.radius.card}px`,
              border: `1.5px solid ${theme.palette.primary}`,
            }}
          >
            <Lock className="w-7 h-7" style={{ color: theme.palette.primary }} />
          </div>
          <h1 className="font-theme-heading text-2xl font-bold">
            Khu vực dành riêng cho Giáo viên
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: theme.palette.textMuted }}>
            {teacherSetupRequired
              ? 'Hệ thống chưa thiết lập mật khẩu Giáo viên lần đầu. Hãy tạo tài khoản Giáo viên để mở khóa bảng theo dõi từng học sinh, đồng bộ Google Drive, nạp đề .docx/.pdf và AI thiết kế đề kiểm tra.'
              : 'Vui lòng đăng nhập bằng tài khoản Giáo viên để theo dõi lịch sử học tập từng học sinh, xuất Excel/CSV và đẩy đề thi lên App Học sinh.'}
          </p>
          <div className="pt-2">
            <TactileButton size="lg" onClick={onOpenTeacherAuth}>
              <ShieldCheck className="w-4 h-4" />
              {teacherSetupRequired ? 'Thiết lập tài khoản Giáo viên ngay' : 'Đăng nhập Giáo viên'}
            </TactileButton>
          </div>
        </StyledCard>
      </div>
    );
  }

  const classes = ['ALL', ...Array.from(new Set(leaderboard.map((s) => s.className)))];
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredStudents = leaderboard.filter((s) => {
    const matchClass = classFilter === 'ALL' || s.className === classFilter;
    const matchName =
      !normalizedSearch ||
      s.fullName.toLowerCase().includes(normalizedSearch) ||
      s.className.toLowerCase().includes(normalizedSearch) ||
      (s.username && s.username.toLowerCase().includes(normalizedSearch));
    return matchClass && matchName;
  });

  const avgSkill = (key: 'tbDocHieuTN' | 'tbDocHieuTL' | 'tbNLXH' | 'tbNLVH') => {
    if (filteredStudents.length === 0) return 0;
    const sum = filteredStudents.reduce((acc, s) => acc + s[key], 0);
    return Number((sum / filteredStudents.length).toFixed(2));
  };

  const handleInspectStudent = async (studentId: string) => {
    setInspectLoading(true);
    try {
      if (session?.token) {
        const res = await fetch(`/api/teacher/students/${encodeURIComponent(studentId)}`, {
          headers: authHeaders(),
        });
        if (res.ok) {
          const data = await res.json();
          setInspectedData(data);
          return;
        }
      }
      // Graceful fallback using live state submissions (e.g., when teacher signed in via Apps Script or restored localStorage profile)
      const fallbackStudent = leaderboard.find((s) => s.id === studentId);
      if (fallbackStudent) {
        const studentSubs = submissions.filter(
          (sub) => sub.studentId === studentId || sub.studentId === fallbackStudent.username,
        );
        setInspectedData({ student: fallbackStudent, submissions: studentSubs });
      }
    } finally {
      setInspectLoading(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      if (session?.token) {
        const res = await fetch('/api/teacher/export-csv', {
          headers: authHeaders(),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'BangDiem_GiaSuNguVan.csv';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          return;
        }
      }
      // Client-side UTF-8 BOM CSV export fallback
      const header = 'HoTen,Lop,Khoi,TongXP,SoBaiDaLam,TB_NguVan,TB_DGNL,TB_Game,PhanYeuNhat,LanHocGanNhat';
      const rows = filteredStudents.map((s) =>
        [
          `"${s.fullName.replace(/"/g, '""')}"`,
          s.className,
          s.grade,
          s.xp,
          s.completedCount,
          s.avgScore.toFixed(1),
          s.tbDGNL.toFixed(1),
          s.tbGame.toFixed(1),
          `"${s.weakestSkill.replace(/"/g, '""')}"`,
          `"${(s.lastActive || 'Hôm nay').replace(/"/g, '""')}"`,
        ].join(','),
      );
      const blob = new Blob(['\uFEFF', [header, ...rows].join('\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'BangDiem_GiaSuNguVan.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore network abort
    }
  };

  const handleSaveAppsUrl = () => {
    const cleaned = urlInput.trim();
    if (cleaned && cleaned !== APPS_SCRIPT_URL && !isValidAppsScriptUrl(cleaned)) {
      setDriveSyncResult({
        type: 'err',
        message: 'Link Web App không hợp lệ. URL Google Apps Script phải bắt đầu bằng https://script.google.com/',
      });
      return;
    }
    onSaveAppsScriptUrl(cleaned || APPS_SCRIPT_URL);
    try {
      if (driveFolderInput.trim()) {
        localStorage.setItem(DRIVE_FOLDER_STORAGE_KEY, driveFolderInput.trim());
      } else {
        localStorage.removeItem(DRIVE_FOLDER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    setDriveSyncResult({
      type: 'ok',
      message: 'Đã lưu đường dẫn Google Apps Script và cấu hình thư mục Drive.',
    });
  };

  const handleQuickCopyCodeGs = async () => {
    try {
      let codeGs = sourceFiles.find((f) => f.path === 'Van10_Backend/Code.gs')?.content;
      if (!codeGs) {
        const res = await fetch('/api/source-files');
        const data = await res.json();
        const list: SourceFileEntry[] = data.files ?? [];
        setSourceFiles(list);
        codeGs = list.find((f) => f.path === 'Van10_Backend/Code.gs')?.content;
      }
      if (codeGs) {
        await navigator.clipboard.writeText(codeGs);
        setCopiedCodeGsQuick(true);
        window.setTimeout(() => setCopiedCodeGsQuick(false), 2600);
      }
    } catch {
      setTeacherTab('source');
      setSelectedSourcePath('Van10_Backend/Code.gs');
    }
  };

  const runDirectDriveFallback = async (
    folderId: string,
    forceResyncFlag: boolean,
    appsScriptNote?: string,
  ): Promise<boolean> => {
    try {
      const fbRes = await fetch('/api/drive/sync-public-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ folderId, forceResync: forceResyncFlag }),
      });
      const fbData = await fbRes.json();

      if (Array.isArray(fbData.literatureExams)) {
        onLiteratureExamPublished(fbData.literatureExams);
      }
      if (Array.isArray(fbData.dgnlExams)) {
        onExamPublished(fbData.dgnlExams);
      }

      if (fbData.ok && !fbData.needsPublicOrRedeploy) {
        const syncedItems = Array.isArray(fbData.syncedItems) ? fbData.syncedItems : [];
        for (const sItem of syncedItems) {
          if (sItem.loai_de === 'DGNL' && sItem.dgnlExam) {
            await pushToAppsScriptIfConfigured('upload_dgnl_exam', {
              grade: sItem.dgnlExam.grade ?? '10',
              ten_de: sItem.dgnlExam.ten_de,
              nguon: 'GoogleDrive',
              cau_hoi: sItem.dgnlExam.cau_hoi,
            });
          } else if (sItem.literatureExam) {
            await pushToAppsScriptIfConfigured('upload_exam', {
              loai_de: 'DocHieu',
              khoi: sItem.literatureExam.grade ?? '10',
              the_loai: sItem.literatureExam.genre || 'Đọc hiểu',
              ten_de: sItem.literatureExam.title,
              nguon: 'GoogleDrive',
              noi_dung: sItem.literatureExam,
            });
          }
        }
        if (Number(fbData.syncedCount || 0) > 0) {
          await onRefreshState();
        }
        const details: string[] = [
          `Thư mục Drive: ${fbData.folderId || folderId} · Quét trực tiếp qua máy chủ Web App + Gemini AI (không cần khai báo GEMINI_API_KEY trong Apps Script).`,
        ];
        if (appsScriptNote) {
          details.push(`Đã tự động vượt qua cảnh báo Apps Script cũ ("${appsScriptNote}").`);
        }
        setDriveSyncResult({
          type: 'ok',
          message:
            fbData.message ||
            `Đã đồng bộ thành công ${fbData.syncedCount ?? 0} file đề từ Google Drive.`,
          details,
          files:
            Array.isArray(fbData.syncedFiles) && fbData.syncedFiles.length > 0
              ? fbData.syncedFiles
              : Array.isArray(fbData.foundFiles)
                ? fbData.foundFiles.map(
                    (f: { file_name?: string; already_synced?: boolean }) =>
                      `${f.file_name || 'Tệp Drive'}${f.already_synced ? ' (đã đồng bộ trước đó)' : ''}`,
                  )
                : undefined,
          errors: Array.isArray(fbData.errors) && fbData.errors.length > 0 ? fbData.errors : undefined,
        });
        return true;
      }

      if (fbData.needsPublicOrRedeploy) {
        setDriveSyncResult({
          type: 'err',
          message:
            'Đã phát hiện lỗi Script Properties ở bản Google Apps Script cũ (và thư mục Drive hiện đang ở chế độ riêng tư).',
          details: [
            `Nguyên nhân từ Apps Script đang triển khai: ${appsScriptNote || 'Thiếu DRIVE_FOLDER_ID hoặc GEMINI_API_KEY trong Script Properties.'}`,
            `Cách khắc phục nhanh (chọn 1 trong 2):`,
            `• Cách 1 (10 giây — không cần đụng Apps Script): Mở thư mục Drive ${folderId} → Chia sẻ → "Bất kỳ ai có đường liên kết (Người xem)" → bấm lại "Đồng bộ Drive ngay".`,
            `• Cách 2 (triệt để): Bấm nút "Sao chép Code.gs đã sửa lỗi" bên dưới → dán đè vào Apps Script → Triển khai (Deploy) bản mới. Bản mới đã gắn sẵn DRIVE_FOLDER_ID = ${DEFAULT_DRIVE_FOLDER_ID} và KHÔNG cần GEMINI_API_KEY trong Script Properties.`,
          ],
          suggestRedeployCodeGs: true,
        });
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  const handleSyncDriveNow = async () => {
    const targetUrl = urlInput.trim();
    const resolvedFolderId = driveFolderInput.trim() || DEFAULT_DRIVE_FOLDER_ID;
    setSyncingDrive(true);
    setDriveSyncResult(null);
    try {
      try {
        if (driveFolderInput.trim()) {
          localStorage.setItem(DRIVE_FOLDER_STORAGE_KEY, driveFolderInput.trim());
        } else {
          localStorage.removeItem(DRIVE_FOLDER_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      if (!isValidAppsScriptUrl(targetUrl)) {
        const handled = await runDirectDriveFallback(resolvedFolderId, forceDriveResync);
        if (!handled) {
          setDriveSyncResult({
            type: 'err',
            message:
              'Vui lòng dán đường dẫn Google Apps Script hợp lệ (https://script.google.com/macros/s/.../exec) vào mục Drive & Nạp đề trước khi đồng bộ Drive.',
          });
          setTeacherTab('sync_upload');
        }
        return;
      }

      const data = await postAppsScript<{
        status?: string;
        message?: string;
        folder_id?: string;
        folder_name?: string;
        total_files_in_folder?: number;
        matched_files_count?: number;
        already_synced_count?: number;
        found_files?: Array<{
          file_id?: string;
          file_name?: string;
          kind?: string;
          already_synced?: boolean;
        }>;
        synced_count?: number;
        synced_files?: string[];
        extracted_files?: Array<{
          file_id: string;
          file_name: string;
          mime_type?: string;
          kind?: string;
          raw_text?: string;
          pdf_base64?: string;
        }>;
        needs_ai_parse?: boolean;
        errors?: Array<{ file_name?: string; error?: string }>;
      }>(
        'sync_drive_now',
        {
          folderId: resolvedFolderId,
          driveFolderId: resolvedFolderId,
          DRIVE_FOLDER_ID: resolvedFolderId,
          forceResync: forceDriveResync,
        },
        targetUrl,
      );

      if (!data) {
        const handled = await runDirectDriveFallback(
          resolvedFolderId,
          forceDriveResync,
          'Apps Script trả về phản hồi rỗng.',
        );
        if (!handled) {
          throw new Error('Apps Script trả về phản hồi rỗng hoặc không phải JSON hợp lệ.');
        }
        return;
      }

      const remoteErrors = Array.isArray(data.errors) ? data.errors : [];
      const remoteMsg = String(data.message || '');
      const isScriptPropsOrLegacyErr =
        data.status === 'error' &&
        /DRIVE_FOLDER_ID|GEMINI_API_KEY|Script Properties|Unsupported POST action|Action POST/i.test(
          remoteMsg,
        );

      if (isScriptPropsOrLegacyErr) {
        const handled = await runDirectDriveFallback(resolvedFolderId, forceDriveResync, remoteMsg);
        if (handled) return;
      }

      if (data.status === 'error' && !data.needs_ai_parse) {
        setDriveSyncResult({
          type: 'err',
          message: remoteMsg || 'Apps Script báo lỗi khi đồng bộ Drive.',
          errors: remoteErrors,
          suggestRedeployCodeGs: true,
        });
        return;
      }

      let finalSyncedFiles: string[] = Array.isArray(data.synced_files) ? [...data.synced_files] : [];
      const details: string[] = [];

      if (data.folder_name || data.folder_id) {
        details.push(
          `Thư mục quét: ${data.folder_name || 'Drive Folder'}${data.folder_id ? ` (${data.folder_id})` : ''}`,
        );
      }
      if (typeof data.total_files_in_folder === 'number' || typeof data.matched_files_count === 'number') {
        details.push(
          `Tổng tệp trong thư mục: ${data.total_files_in_folder ?? '?'} · Tệp đề hợp lệ (.docx/.gdoc/.pdf/.txt): ${data.matched_files_count ?? 0} · Đã đồng bộ trước đó: ${data.already_synced_count ?? 0}`,
        );
      }

      // If Apps Script extracted plain text or PDF base64 without Script Properties GEMINI_API_KEY,
      // parse and publish automatically using the server's Gemini API!
      const extraClientErrors: Array<{ file_name?: string; error?: string }> = [];
      if (data.needs_ai_parse && Array.isArray(data.extracted_files) && data.extracted_files.length > 0) {
        for (const extFile of data.extracted_files) {
          try {
            const isDgnlGuess = /dgnl|đgnl|đánh giá năng lực/i.test(
              `${extFile.file_name} ${(extFile.raw_text || '').slice(0, 600)}`,
            );
            const parseRes = await fetch('/api/teacher/parse-exam', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...authHeaders() },
              body: JSON.stringify({
                fileName: extFile.file_name,
                rawText: extFile.raw_text || undefined,
                pdfBase64: extFile.pdf_base64 || undefined,
                targetMode: isDgnlGuess ? 'DGNL' : 'Literature',
              }),
            });
            const parseJson = await parseRes.json();
            if (!parseRes.ok) {
              throw new Error(parseJson.error || `Lỗi AI bóc tách (HTTP ${parseRes.status})`);
            }
            if (parseJson.literatureExam) {
              const pubRes = await fetch('/api/teacher/publish-literature-exam', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders() },
                body: JSON.stringify({ exam: parseJson.literatureExam }),
              });
              const pubJson = await pubRes.json();
              if (pubRes.ok && pubJson.literatureExams) {
                onLiteratureExamPublished(pubJson.literatureExams);
                await pushToAppsScriptIfConfigured('upload_exam', {
                  loai_de: 'DocHieu',
                  khoi: pubJson.published?.grade ?? '10',
                  the_loai: pubJson.published?.genre || 'Đọc hiểu',
                  ten_de: pubJson.published?.title || extFile.file_name,
                  nguon: 'GoogleDrive',
                  noi_dung: pubJson.published,
                });
                await pushToAppsScriptIfConfigured('mark_drive_file_synced', {
                  file_id: extFile.file_id,
                  file_name: extFile.file_name,
                  loai_de: 'DocHieu',
                });
                finalSyncedFiles.push(extFile.file_name);
              }
            } else if (parseJson.exam) {
              const pubRes = await fetch('/api/teacher/publish-exam', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders() },
                body: JSON.stringify({ exam: parseJson.exam }),
              });
              const pubJson = await pubRes.json();
              if (pubRes.ok && pubJson.dgnlExams) {
                onExamPublished(pubJson.dgnlExams);
                await pushToAppsScriptIfConfigured('upload_dgnl_exam', {
                  grade: pubJson.published?.grade ?? '10',
                  ten_de: pubJson.published?.ten_de || extFile.file_name,
                  nguon: 'GoogleDrive',
                  cau_hoi: pubJson.published?.cau_hoi || [],
                });
                await pushToAppsScriptIfConfigured('mark_drive_file_synced', {
                  file_id: extFile.file_id,
                  file_name: extFile.file_name,
                  loai_de: 'DGNL',
                });
                finalSyncedFiles.push(extFile.file_name);
              }
            }
          } catch (clientErr) {
            extraClientErrors.push({
              file_name: extFile.file_name,
              error: clientErr instanceof Error ? clientErr.message : String(clientErr),
            });
          }
        }
      }

      const allErrors = [...remoteErrors, ...extraClientErrors];
      const totalSynced = finalSyncedFiles.length || (data.synced_count ?? 0);
      const isLegacyZeroResponse =
        totalSynced === 0 &&
        typeof data.matched_files_count !== 'number' &&
        allErrors.length === 0;

      if (totalSynced > 0) {
        await onRefreshState();
      }

      setDriveSyncResult({
        type: allErrors.length > 0 && totalSynced === 0 ? 'err' : 'ok',
        message:
          totalSynced > 0
            ? `Đã đồng bộ thành công ${totalSynced} file đề mới từ Google Drive.`
            : data.message ||
              `Tìm thấy ${data.matched_files_count ?? 0} file đề hợp lệ, ${totalSynced} file mới được đồng bộ.`,
        details: details.length > 0 ? details : undefined,
        files:
          finalSyncedFiles.length > 0
            ? finalSyncedFiles
            : Array.isArray(data.found_files)
              ? data.found_files.map(
                  (f) => `${f.file_name} (${f.already_synced ? 'đã đồng bộ trước đó' : f.kind || 'file'})`,
                )
              : undefined,
        errors: allErrors.length > 0 ? allErrors : undefined,
        suggestRedeployCodeGs: isLegacyZeroResponse,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Lỗi kết nối Apps Script.';
      const handled = await runDirectDriveFallback(resolvedFolderId, forceDriveResync, errMsg);
      if (!handled) {
        setDriveSyncResult({
          type: 'err',
          message: `Không thể gọi Apps Script: ${errMsg}. Kiểm tra đã triển khai Web App với quyền "Anyone" chưa.`,
          suggestRedeployCodeGs: true,
        });
      }
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    setStatusMessage(null);
    setParseStepStatus(null);
    setPreviewDgnl(null);
    setPreviewLit(null);

    if (!file) {
      setUploadFile(null);
      setPreparedFilePayload(null);
      setFileReadStatus(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.doc') && !lowerName.endsWith('.docx')) {
      setUploadFile(null);
      setPreparedFilePayload(null);
      setFileReadStatus({
        type: 'err',
        text: `Tệp "${file.name}" là định dạng .doc cũ. Trình duyệt chỉ đọc trực tiếp file .docx, .pdf hoặc .txt — hãy lưu lại dưới dạng .docx hoặc .pdf rồi tải lên.`,
      });
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadFile(null);
      setPreparedFilePayload(null);
      setFileReadStatus({
        type: 'err',
        text: `Tệp "${file.name}" vượt quá giới hạn 12 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      });
      return;
    }

    setUploadFile(file);
    setPreparedFilePayload(null);
    setReadingFile(true);

    try {
      if (lowerName.endsWith('.docx')) {
        setFileReadStatus({
          type: 'loading',
          text: `Đang đọc văn bản từ file Word "${file.name}" bằng mammoth.js...`,
        });
        const extracted = await extractDocxTextInBrowser(file);
        if (!extracted) {
          throw new Error(
            `Không tìm thấy văn bản trong file "${file.name}". Nếu file chỉ chứa ảnh chụp trang đề, hãy chuyển sang .pdf hoặc dán văn bản trực tiếp.`,
          );
        }
        setRawText(extracted);
        setPreparedFilePayload({
          kind: 'docx',
          fileName: file.name,
          fileSize: file.size,
          rawText: extracted,
        });
        setFileReadStatus({
          type: 'ok',
          text: `Đã đọc xong file Word "${file.name}" (${extracted.length.toLocaleString('vi-VN')} ký tự). Bấm "Trích xuất thành Đề tương tác" để AI phân tích.`,
        });
      } else if (lowerName.endsWith('.txt')) {
        setFileReadStatus({
          type: 'loading',
          text: `Đang đọc nội dung file văn bản "${file.name}"...`,
        });
        const text = (await file.text()).trim();
        if (!text) {
          throw new Error(`Tệp "${file.name}" đang trống.`);
        }
        setRawText(text);
        setPreparedFilePayload({
          kind: 'txt',
          fileName: file.name,
          fileSize: file.size,
          rawText: text,
        });
        setFileReadStatus({
          type: 'ok',
          text: `Đã đọc xong file "${file.name}" (${text.length.toLocaleString('vi-VN')} ký tự).`,
        });
      } else if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
        setFileReadStatus({
          type: 'loading',
          text: `Đang mã hóa base64 (inlineData) cho file PDF "${file.name}"...`,
        });
        const pdfBase64 = await readFileAsBase64(file);
        setPreparedFilePayload({
          kind: 'pdf',
          fileName: file.name,
          fileSize: file.size,
          pdfBase64,
        });
        setFileReadStatus({
          type: 'ok',
          text: `Đã nạp file PDF "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) — sẵn sàng gửi dữ liệu base64 (inlineData) trực tiếp tới Gemini API.`,
        });
      } else {
        throw new Error('Định dạng tệp không hợp lệ. Chỉ hỗ trợ .docx, .pdf hoặc .txt.');
      }
    } catch (err) {
      setPreparedFilePayload(null);
      setFileReadStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể đọc tệp đã chọn.',
      });
    } finally {
      setReadingFile(false);
    }
  };

  const handleParseExam = async () => {
    if (readingFile) {
      setParseStepStatus({
        type: 'loading',
        text: 'Đang hoàn tất đọc tệp, vui lòng đợi trong giây lát...',
      });
      return;
    }

    if (!uploadFile && !preparedFilePayload && !rawText.trim()) {
      const msg = 'Vui lòng chọn file (.docx, .pdf, .txt) hoặc dán nội dung đề thi để trích xuất.';
      setParseStepStatus({ type: 'err', text: msg });
      setStatusMessage({ type: 'err', text: msg });
      return;
    }

    setParsing(true);
    setStatusMessage(null);
    setPreviewDgnl(null);
    setPreviewLit(null);

    try {
      let textToSend = rawText.trim();
      let pdfBase64ToSend = preparedFilePayload?.kind === 'pdf' ? preparedFilePayload.pdfBase64 : undefined;
      const fileNameToSend = preparedFilePayload?.fileName || uploadFile?.name || '';

      // Fallback extraction if user selected a file and payload wasn't populated yet
      if (uploadFile && !textToSend && !pdfBase64ToSend) {
        setParseStepStatus({
          type: 'loading',
          text: `Bước 1/2: Đang đọc nội dung file "${uploadFile.name}"...`,
        });
        const lower = uploadFile.name.toLowerCase();
        if (lower.endsWith('.docx')) {
          textToSend = await extractDocxTextInBrowser(uploadFile);
          if (!textToSend) {
            throw new Error(`Không trích xuất được văn bản từ file "${uploadFile.name}".`);
          }
          setRawText(textToSend);
        } else if (lower.endsWith('.pdf') || uploadFile.type === 'application/pdf') {
          pdfBase64ToSend = await readFileAsBase64(uploadFile);
        } else if (lower.endsWith('.txt')) {
          textToSend = (await uploadFile.text()).trim();
          setRawText(textToSend);
        }
      }

      if (!textToSend && !pdfBase64ToSend) {
        throw new Error('Không có nội dung văn bản hoặc dữ liệu PDF hợp lệ để gửi AI trích xuất.');
      }

      setParseStepStatus({
        type: 'loading',
        text: pdfBase64ToSend
          ? `Bước 2/2: Đang gửi PDF base64 (${fileNameToSend}) tới Gemini API để phân loại & trích xuất...`
          : `Bước 2/2: Đang gửi ${textToSend.length.toLocaleString('vi-VN')} ký tự tới Gemini API để phân loại & tách đề...`,
      });

      const res = await fetch('/api/teacher/parse-exam', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({
          rawText: textToSend || undefined,
          pdfBase64: pdfBase64ToSend || undefined,
          fileName: fileNameToSend || undefined,
          mimeType: pdfBase64ToSend ? 'application/pdf' : 'text/plain',
          examTitle: examTitle.trim() || undefined,
          targetMode: parseTargetMode,
        }),
      });

      const rawResponseText = await res.text();
      let data: {
        error?: string;
        examKind?: string;
        literatureExam?: LiteratureExam;
        exam?: DgnlExam;
      } = {};
      try {
        data = JSON.parse(rawResponseText);
      } catch {
        throw new Error(
          res.ok
            ? 'Máy chủ trả về dữ liệu không đúng định dạng JSON.'
            : `Lỗi máy chủ HTTP ${res.status}: ${rawResponseText.slice(0, 180)}`,
        );
      }

      if (res.status === 401) {
        onOpenTeacherAuth();
        throw new Error(
          data.error ||
            'Phiên đăng nhập Giáo viên trên máy chủ đã hết hạn. Vui lòng đăng nhập lại tài khoản Giáo viên.',
        );
      }

      if (!res.ok) {
        throw new Error(data.error || `Không thể trích xuất đề thi (HTTP ${res.status}).`);
      }

      if (data.examKind === 'Literature' && data.literatureExam) {
        const successText = `Hoàn tất! Đã phân loại Khối ${data.literatureExam.grade} & trích xuất đề Ngữ văn tương tác (${data.literatureExam.mcqQuestions.length} câu TN, ${data.literatureExam.shortAnswerQuestions.length} câu TL, 1 đề Viết). Xem bản xem trước bên dưới để đẩy lên App Học sinh.`;
        setPreviewLit(data.literatureExam);
        setParseStepStatus({ type: 'ok', text: successText });
        setStatusMessage({ type: 'ok', text: successText });
      } else if (data.exam) {
        const successText = `Hoàn tất! Đã bóc tách thành công ${data.exam.cau_hoi.length} câu hỏi Bài thi đánh giá năng lực quốc gia môn Ngữ văn (Khối ${data.exam.grade ?? '10'}). Xem bản xem trước bên dưới.`;
        setPreviewDgnl(data.exam);
        setParseStepStatus({ type: 'ok', text: successText });
        setStatusMessage({ type: 'ok', text: successText });
      } else {
        throw new Error('Gemini API không trả về cấu trúc đề thi hợp lệ.');
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Lỗi trích xuất đề thi.';
      setParseStepStatus({ type: 'err', text: errMsg });
      setStatusMessage({ type: 'err', text: errMsg });
    } finally {
      setParsing(false);
    }
  };

  const handleGenerateDgnl = async () => {
    setGenerating(true);
    setStatusMessage(null);
    setPreviewDgnl(null);
    setPreviewLit(null);

    try {
      const res = await fetch('/api/teacher/generate-dgnl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ grade: genGrade, topic: genTopic, questionCount: genCount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể sinh đề tự động.');
      setPreviewDgnl(data.exam);
      setStatusMessage({
        type: 'ok',
        text: `AI đã sáng tạo bộ đề Bài thi đánh giá năng lực quốc gia Khối ${genGrade} gồm ${data.exam.cau_hoi.length} câu hỏi đủ 5 dạng bài.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi kết nối AI sinh đề.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const pushToAppsScriptIfConfigured = async (action: string, payload: Record<string, unknown>) => {
    if (!isValidAppsScriptUrl(urlInput)) return;
    try {
      await postAppsScript(action, payload, urlInput.trim());
    } catch {
      // Non-fatal mirror to Google Sheets
    }
  };

  const handlePublishDgnl = async (examToPublish: DgnlExam) => {
    setPublishing(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/teacher/publish-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ exam: examToPublish }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onOpenTeacherAuth();
        throw new Error(data.error || 'Phiên đăng nhập Giáo viên đã hết hạn. Vui lòng đăng nhập lại.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể phát hành đề thi.');
      onExamPublished(data.dgnlExams);
      await pushToAppsScriptIfConfigured('upload_dgnl_exam', {
        ten_de: data.published.ten_de,
        nguon: data.published.nguon,
        cau_hoi: data.published.cau_hoi,
      });
      setPreviewDgnl(null);
      setDesignedDgnl(null);
      setUploadFile(null);
      setPreparedFilePayload(null);
      setFileReadStatus(null);
      setParseStepStatus(null);
      setRawText('');
      setStatusMessage({
        type: 'ok',
        text: `Đã đẩy đề Bài thi đánh giá năng lực quốc gia "${data.published.ten_de}" xuống App Học sinh với nhãn MỚI!`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi phát hành Bài thi đánh giá năng lực quốc gia.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handlePublishLiterature = async (examToPublish: LiteratureExam) => {
    setPublishing(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/teacher/publish-literature-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ exam: examToPublish }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onOpenTeacherAuth();
        throw new Error(data.error || 'Phiên đăng nhập Giáo viên đã hết hạn. Vui lòng đăng nhập lại.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể phát hành đề Ngữ văn.');
      onLiteratureExamPublished(data.literatureExams);
      await pushToAppsScriptIfConfigured('upload_exam', {
        loai_de: 'DocHieu',
        khoi: data.published.grade ?? '10',
        the_loai: data.published.genre || 'Đọc hiểu',
        ten_de: data.published.title,
        nguon: 'GiaoVien',
        noi_dung: data.published,
      });
      setPreviewLit(null);
      setDesignedLit(null);
      setUploadFile(null);
      setPreparedFilePayload(null);
      setFileReadStatus(null);
      setParseStepStatus(null);
      setRawText('');
      setStatusMessage({
        type: 'ok',
        text: `Đã đẩy đề Ngữ văn "${data.published.title}" (Khối ${data.published.grade}) lên App Học sinh ngay lập tức!`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi phát hành đề Ngữ văn.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleTeacherDesignExam = async () => {
    setDesignLoading(true);
    setStatusMessage(null);
    setDesignedLit(null);
    setDesignedDgnl(null);
    try {
      const res = await fetch('/api/ai/design-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          grade: designGrade,
          section: designSection,
          genre: designGenre,
          difficulty: designDifficulty,
          includeMatrix: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể thiết kế đề.');
      if (data.examKind === 'DGNL' && data.dgnlExam) {
        setDesignedDgnl(data.dgnlExam);
      } else if (data.literatureExam) {
        setDesignedLit(data.literatureExam);
      }
      setStatusMessage({
        type: 'ok',
        text: 'AI đã biên soạn xong đề kiểm tra chuẩn GDPT 2018 kèm Ma trận & Hướng dẫn chấm.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi AI thiết kế đề.',
      });
    } finally {
      setDesignLoading(false);
    }
  };

  const activeSourceFile = sourceFiles.find((f) => f.path === selectedSourcePath);

  const handleCopySource = async () => {
    if (!activeSourceFile) return;
    try {
      await navigator.clipboard.writeText(activeSourceFile.content);
      setCopiedPath(activeSourceFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold" style={{ color: theme.palette.secondary }}>
            Đã đăng nhập Giáo viên: {session.fullName}
          </div>
          <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Cổng Giáo viên · Quản trị Gia Sư Ngữ Văn
          </h1>
          <p className="text-sm mt-1" style={{ color: theme.palette.textMuted }}>
            Theo dõi từng học sinh, đồng bộ Google Drive 1 chạm, nạp file đề .docx/.pdf &amp; AI thiết kế đề GDPT 2018
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <TactileButton
            size="sm"
            variant="secondary"
            disabled={syncingDrive}
            onClick={handleSyncDriveNow}
          >
            {syncingDrive ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang đồng bộ Drive...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                🔄 Đồng bộ Drive ngay
              </>
            )}
          </TactileButton>

          <div
            className="inline-flex flex-wrap items-center gap-1 p-1"
            style={{
              backgroundColor: theme.palette.surfaceAlt,
              borderRadius: `${theme.radius.button}px`,
              border: `1px solid ${theme.palette.border}`,
            }}
          >
            {[
              { id: 'analytics' as const, label: 'Theo dõi Học sinh' },
              { id: 'sync_upload' as const, label: 'Drive & Nạp đề' },
              { id: 'ai_designer' as const, label: 'AI Thiết kế đề' },
              { id: 'source' as const, label: 'Mã nguồn' },
            ].map((t) => {
              const active = teacherTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTeacherTab(t.id)}
                  className="px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    borderRadius: `${Math.max(6, theme.radius.button - 4)}px`,
                    backgroundColor: active ? theme.palette.surface : 'transparent',
                    color: active ? theme.palette.primary : theme.palette.textMuted,
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Global Drive Sync Toast Notification (visible across all Teacher tabs) */}
      {driveSyncResult && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 px-4 py-3 text-xs sm:text-sm"
          style={{
            backgroundColor:
              driveSyncResult.type === 'ok'
                ? theme.isDark
                  ? 'rgba(16,185,129,0.16)'
                  : '#ECFDF5'
                : theme.isDark
                  ? 'rgba(239,68,68,0.16)'
                  : '#FEF2F2',
            color:
              driveSyncResult.type === 'ok'
                ? theme.isDark
                  ? '#6EE7B7'
                  : '#065F46'
                : theme.isDark
                  ? '#FCA5A5'
                  : '#991B1B',
            border: `1px solid ${driveSyncResult.type === 'ok' ? '#10B98166' : '#EF444466'}`,
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          <div className="flex items-start gap-2.5">
            {driveSyncResult.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1.5">
              <p className="font-semibold">{driveSyncResult.message}</p>
              {driveSyncResult.details?.map((line, i) => (
                <p key={i} className="text-xs opacity-90">
                  {line}
                </p>
              ))}
              {driveSyncResult.files && driveSyncResult.files.length > 0 && (
                <ul className="list-disc pl-5 text-xs opacity-90">
                  {driveSyncResult.files.map((fname, idx) => (
                    <li key={idx}>{fname}</li>
                  ))}
                </ul>
              )}
              {driveSyncResult.errors && driveSyncResult.errors.length > 0 && (
                <ul className="list-disc pl-5 text-xs text-red-700 dark:text-red-300 space-y-0.5">
                  {driveSyncResult.errors.map((e, idx) => (
                    <li key={idx}>
                      <strong>{e.file_name || 'File'}:</strong> {e.error}
                    </li>
                  ))}
                </ul>
              )}
              {driveSyncResult.suggestRedeployCodeGs && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <TactileButton size="sm" variant="primary" onClick={handleQuickCopyCodeGs}>
                    <Copy className="w-3.5 h-3.5" />
                    {copiedCodeGsQuick ? 'Đã sao chép Code.gs mới nhất!' : 'Sao chép Code.gs đã sửa lỗi'}
                  </TactileButton>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherTab('source');
                      setSelectedSourcePath('Van10_Backend/Code.gs');
                    }}
                    className="text-xs underline font-semibold cursor-pointer px-1"
                  >
                    Xem tệp Van10_Backend/Code.gs →
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDriveSyncResult(null)}
            aria-label="Đóng thông báo"
            className="p-1 opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {statusMessage && (
        <div
          className="flex items-start gap-2.5 px-4 py-3 text-sm"
          style={{
            backgroundColor:
              statusMessage.type === 'ok'
                ? theme.isDark
                  ? 'rgba(16,185,129,0.14)'
                  : '#ECFDF5'
                : theme.isDark
                  ? 'rgba(239,68,68,0.14)'
                  : '#FEF2F2',
            color:
              statusMessage.type === 'ok'
                ? theme.isDark
                  ? '#6EE7B7'
                  : '#065F46'
                : theme.isDark
                  ? '#FCA5A5'
                  : '#991B1B',
            border: `1px solid ${statusMessage.type === 'ok' ? '#10B98155' : '#EF444455'}`,
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          {statusMessage.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: STUDENT ANALYTICS & PER-STUDENT DRILL-DOWN                     */}
      {/* ===================================================================== */}
      {teacherTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'TB Đọc hiểu TN', val: avgSkill('tbDocHieuTN') },
              { label: 'TB Đọc hiểu TL', val: avgSkill('tbDocHieuTL') },
              { label: 'TB Viết NLXH', val: avgSkill('tbNLXH') },
              { label: 'TB Viết NLVH', val: avgSkill('tbNLVH') },
            ].map((kpi) => (
              <StyledCard key={kpi.label} padding="md">
                <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
                  {kpi.label}
                </div>
                <div className="font-tabular text-2xl font-bold mt-1 mb-2.5" style={{ color: theme.palette.primary }}>
                  {kpi.val.toFixed(2)}
                  <span className="text-xs font-normal ml-1" style={{ color: theme.palette.textMuted }}>
                    /10
                  </span>
                </div>
                <AnimatedProgressBar value={kpi.val * 10} height={7} />
              </StyledCard>
            ))}
          </div>

          <StyledCard padding="lg">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <div>
                  <h2 className="font-theme-heading text-lg font-bold">
                    Giám sát tiến độ &amp; điểm yếu từng học sinh
                  </h2>
                  <p className="text-xs" style={{ color: theme.palette.textMuted }}>
                    Nhấn &ldquo;Chi tiết&rdquo; để xem lịch sử làm bài và phần hay sai của từng em
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: theme.palette.textMuted }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên học sinh..."
                    className="pl-8 pr-3 py-1.5 text-xs outline-none w-44 sm:w-52"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      border: `1px solid ${theme.palette.borderStrong}`,
                      color: theme.palette.text,
                      borderRadius: `${theme.radius.input}px`,
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {classes.map((cls) => (
                    <button
                      key={cls}
                      onClick={() => setClassFilter(cls)}
                      className="px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{
                        borderRadius: `${theme.radius.input}px`,
                        backgroundColor:
                          classFilter === cls ? theme.palette.primary : theme.palette.surfaceAlt,
                        color:
                          classFilter === cls
                            ? theme.id === 'lien_quan'
                              ? '#0B1120'
                              : '#FFFFFF'
                            : theme.palette.text,
                      }}
                    >
                      {cls === 'ALL' ? 'Tất cả lớp' : `Lớp ${cls}`}
                    </button>
                  ))}
                </div>

                <TactileButton size="sm" onClick={handleDownloadCsv}>
                  <Download className="w-4 h-4" />
                  Xuất Excel / CSV
                </TactileButton>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs"
                    style={{ borderColor: theme.palette.border, color: theme.palette.textMuted }}
                  >
                    <th className="py-3 pr-2 font-semibold">Hạng</th>
                    <th className="py-3 px-2 font-semibold">Họ tên &amp; Cấp độ</th>
                    <th className="py-3 px-2 font-semibold">Lớp</th>
                    <th className="py-3 px-2 font-semibold text-right">Tổng XP</th>
                    <th className="py-3 px-2 font-semibold text-right">Số đề</th>
                    <th className="py-3 px-2 font-semibold text-right">Điểm TB</th>
                    <th className="py-3 px-2 font-semibold">Phần hay sai nhất</th>
                    <th className="py-3 px-2 font-semibold whitespace-nowrap">Lần học gần nhất</th>
                    <th className="py-3 pl-2 font-semibold text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: theme.palette.border }}>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-xs"
                        style={{ color: theme.palette.textMuted }}
                      >
                        Không tìm thấy học sinh nào khớp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s, idx) => {
                      const rank = getRankInfo(theme, s.xp);
                      return (
                        <tr key={s.id}>
                          <td className="py-3 pr-2 font-tabular font-bold">#{idx + 1}</td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleInspectStudent(s.id)}
                              className="text-left font-semibold hover:underline cursor-pointer"
                              style={{ color: theme.palette.text }}
                            >
                              {s.fullName}
                            </button>
                            <div className="text-[11px]" style={{ color: rank.current.accentColor }}>
                              {rank.current.name}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-xs whitespace-nowrap">{s.className}</td>
                          <td className="py-3 px-2 font-tabular text-right font-semibold">{s.xp}</td>
                          <td className="py-3 px-2 font-tabular text-right">{s.completedCount}</td>
                          <td
                            className="py-3 px-2 font-tabular font-bold text-right"
                            style={{ color: theme.palette.primary }}
                          >
                            {s.avgScore.toFixed(1)}
                          </td>
                          <td className="py-3 px-2 text-xs text-amber-700 dark:text-amber-400">
                            {s.weakestSkill}
                          </td>
                          <td
                            className="py-3 px-2 text-xs whitespace-nowrap font-tabular"
                            style={{ color: theme.palette.textMuted }}
                          >
                            {s.lastActive || 'Hôm nay'}
                          </td>
                          <td className="py-3 pl-2 text-right whitespace-nowrap">
                            <TactileButton
                              size="sm"
                              variant="outline"
                              disabled={inspectLoading}
                              onClick={() => handleInspectStudent(s.id)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Chi tiết
                            </TactileButton>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </StyledCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: GOOGLE DRIVE SYNC + FILE UPLOAD PARSER + DGNL FEW-SHOT         */}
      {/* ===================================================================== */}
      {teacherTab === 'sync_upload' && (
        <div className="space-y-6">
          {/* Google Apps Script URL & 1-Click Drive Sync Panel */}
          <StyledCard padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-theme-heading text-lg font-bold flex items-center gap-2">
                  <CloudDownload className="w-5 h-5" style={{ color: theme.palette.primary }} />
                  <span>Đồng bộ tự động từ thư mục Google Drive (Apps Script)</span>
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                  Cấu hình đường dẫn Web App Google Apps Script (<code>APPS_SCRIPT_URL</code>) rồi bấm đồng bộ để quét file đề <code>.docx</code> mới trên Drive và đẩy thẳng vào App Học sinh.
                </p>
              </div>
              <TactileButton
                variant="secondary"
                disabled={syncingDrive}
                onClick={handleSyncDriveNow}
              >
                {syncingDrive ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang quét Google Drive...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Đồng bộ Drive ngay
                  </>
                )}
              </TactileButton>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={APPS_SCRIPT_URL}
                  className="flex-1 px-3.5 py-2.5 text-xs font-tabular border outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    color: theme.palette.text,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                />
                <TactileButton size="sm" variant="outline" onClick={handleSaveAppsUrl}>
                  <Save className="w-4 h-4" />
                  Lưu cấu hình
                </TactileButton>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <FolderOpen
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: theme.palette.textMuted }}
                  />
                  <input
                    type="text"
                    value={driveFolderInput}
                    onChange={(e) => setDriveFolderInput(e.target.value)}
                    placeholder={`ID thư mục Drive mặc định: ${DEFAULT_DRIVE_FOLDER_ID}`}
                    className="w-full pl-8 pr-3.5 py-2 text-xs font-tabular border outline-none"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderColor: theme.palette.borderStrong,
                      color: theme.palette.text,
                      borderRadius: `${theme.radius.input}px`,
                    }}
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={forceDriveResync}
                    onChange={(e) => setForceDriveResync(e.target.checked)}
                    className="accent-current"
                    style={{ color: theme.palette.primary }}
                  />
                  <span>Quét lại cả file đã đồng bộ</span>
                </label>
              </div>
            </div>

            {driveSyncResult && (
              <div
                className="p-3.5 text-xs space-y-1.5"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderRadius: `${theme.radius.input}px`,
                  border: `1px solid ${driveSyncResult.type === 'ok' ? '#10B981' : '#EF4444'}`,
                }}
              >
                <p className="font-semibold">{driveSyncResult.message}</p>
                {driveSyncResult.details?.map((line, i) => (
                  <p key={i} className="opacity-85">
                    {line}
                  </p>
                ))}
                {driveSyncResult.files && driveSyncResult.files.length > 0 && (
                  <ul className="list-disc pl-5 opacity-85">
                    {driveSyncResult.files.map((fname, idx) => (
                      <li key={idx}>{fname}</li>
                    ))}
                  </ul>
                )}
                {driveSyncResult.errors && driveSyncResult.errors.length > 0 && (
                  <ul className="list-disc pl-5 text-red-600 dark:text-red-400">
                    {driveSyncResult.errors.map((e, idx) => (
                      <li key={idx}>
                        <strong>{e.file_name || 'File'}:</strong> {e.error}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </StyledCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Panel 1: File / Text Exam Extractor -> Literature OR DGNL */}
            <StyledCard padding="lg" className="space-y-4">
              <div>
                <h2 className="font-theme-heading text-lg font-bold">
                  1. Nạp đề từ file (.docx, .pdf, .txt) hoặc dán văn bản
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                  Đọc trực tiếp file <code>.docx</code> trên trình duyệt (mammoth.js) hoặc gửi <code>.pdf</code> dạng base64 (inlineData) tới Gemini AI để tách ngữ liệu, câu hỏi &amp; đáp án chuẩn.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <TactileButton
                  size="sm"
                  variant={parseTargetMode === 'Literature' ? 'primary' : 'outline'}
                  onClick={() => setParseTargetMode('Literature')}
                >
                  Đề Ngữ văn (ĐH + Viết)
                </TactileButton>
                <TactileButton
                  size="sm"
                  variant={parseTargetMode === 'DGNL' ? 'primary' : 'outline'}
                  onClick={() => setParseTargetMode('DGNL')}
                >
                  Bài thi đánh giá năng lực quốc gia
                </TactileButton>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Tên bộ đề (tùy chọn)</label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="VD: Đề kiểm tra HK2 Khối 11 — Truyện ngắn hiện đại"
                  className="w-full px-3.5 py-2.5 text-sm focus:outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    border: `1px solid ${theme.palette.borderStrong}`,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Tải lên file .docx / .pdf / .txt</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={handleFileChange}
                  className="w-full text-xs p-2.5 cursor-pointer"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    border: `1px dashed ${theme.palette.borderStrong}`,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                />
                {fileReadStatus && (
                  <div
                    className="mt-2 px-3 py-2 text-xs flex items-start gap-2"
                    style={{
                      borderRadius: `${theme.radius.input}px`,
                      backgroundColor:
                        fileReadStatus.type === 'err'
                          ? theme.isDark
                            ? 'rgba(239,68,68,0.14)'
                            : '#FEF2F2'
                          : fileReadStatus.type === 'ok'
                            ? theme.isDark
                              ? 'rgba(16,185,129,0.14)'
                              : '#ECFDF5'
                            : theme.palette.surfaceAlt,
                      color:
                        fileReadStatus.type === 'err'
                          ? theme.isDark
                            ? '#FCA5A5'
                            : '#991B1B'
                          : fileReadStatus.type === 'ok'
                            ? theme.isDark
                              ? '#6EE7B7'
                              : '#065F46'
                            : theme.palette.text,
                      border: `1px solid ${
                        fileReadStatus.type === 'err'
                          ? '#EF444455'
                          : fileReadStatus.type === 'ok'
                            ? '#10B98155'
                            : theme.palette.border
                      }`,
                    }}
                  >
                    {fileReadStatus.type === 'loading' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 mt-0.5" />
                    ) : fileReadStatus.type === 'ok' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{fileReadStatus.text}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Nội dung văn bản đề thi {preparedFilePayload?.kind === 'docx' ? '(đã trích từ file .docx — có thể chỉnh sửa)' : '(hoặc dán trực tiếp)'}
                </label>
                <textarea
                  rows={5}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Dán nội dung đề thi kèm hướng dẫn chấm tại đây (hoặc tải file .docx / .txt ở trên để tự điền)..."
                  className="w-full p-3 text-xs leading-relaxed focus:outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    border: `1px solid ${theme.palette.borderStrong}`,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                />
              </div>

              {parseStepStatus && (
                <div
                  role="status"
                  className="px-3.5 py-2.5 text-xs flex items-start gap-2"
                  style={{
                    borderRadius: `${theme.radius.input}px`,
                    backgroundColor:
                      parseStepStatus.type === 'err'
                        ? theme.isDark
                          ? 'rgba(239,68,68,0.16)'
                          : '#FEF2F2'
                        : parseStepStatus.type === 'ok'
                          ? theme.isDark
                            ? 'rgba(16,185,129,0.16)'
                            : '#ECFDF5'
                          : theme.palette.surfaceAlt,
                    color:
                      parseStepStatus.type === 'err'
                        ? theme.isDark
                          ? '#FCA5A5'
                          : '#991B1B'
                        : parseStepStatus.type === 'ok'
                          ? theme.isDark
                            ? '#6EE7B7'
                            : '#065F46'
                          : theme.palette.text,
                    border: `1px solid ${
                      parseStepStatus.type === 'err'
                        ? '#EF444466'
                        : parseStepStatus.type === 'ok'
                          ? '#10B98166'
                          : theme.palette.borderStrong
                    }`,
                  }}
                >
                  {parseStepStatus.type === 'loading' ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5" />
                  ) : parseStepStatus.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="font-medium leading-relaxed">{parseStepStatus.text}</span>
                </div>
              )}

              <TactileButton onClick={handleParseExam} disabled={parsing || readingFile} className="w-full">
                {parsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang đọc &amp; trích xuất đề bằng Gemini...
                  </>
                ) : readingFile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang đọc tệp...
                  </>
                ) : (
                  <>
                    <FileUp className="w-4 h-4" />
                    Trích xuất thành Đề tương tác
                  </>
                )}
              </TactileButton>
            </StyledCard>

            {/* Panel 2: AI Auto-Generator (Few-shot from DGNL_Bank) */}
            <StyledCard padding="lg" className="space-y-4">
              <div>
                <h2 className="font-theme-heading text-lg font-bold">
                  2. AI Tự động sinh Bài thi đánh giá năng lực quốc gia (Few-shot)
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                  Dựa trên khung chuẩn trong <code>DGNL_Bank</code> để sáng tạo đề mới đủ 5 dạng bài kèm sẵn đáp án và gợi ý tư duy khi sai.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['10', '11', '12'] as GradeLevel[]).map((g) => (
                  <TactileButton
                    key={g}
                    size="sm"
                    variant={genGrade === g ? 'primary' : 'outline'}
                    onClick={() => setGenGrade(g)}
                  >
                    Khối {g}
                  </TactileButton>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Chủ đề / Trọng tâm kiến thức</label>
                <input
                  type="text"
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm focus:outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    border: `1px solid ${theme.palette.borderStrong}`,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label className="font-medium">Số lượng câu hỏi</label>
                  <span className="font-tabular font-bold" style={{ color: theme.palette.primary }}>
                    {genCount} câu
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={15}
                  step={1}
                  value={genCount}
                  onChange={(e) => setGenCount(Number(e.target.value))}
                  className="w-full accent-current"
                  style={{ color: theme.palette.primary }}
                />
              </div>

              <TactileButton
                variant="secondary"
                onClick={handleGenerateDgnl}
                disabled={generating}
                className="w-full"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    AI đang biên soạn đề mới...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    AI Tạo Bài thi đánh giá năng lực quốc gia mới
                  </>
                )}
              </TactileButton>

              <div className="pt-3 border-t text-xs space-y-1.5" style={{ borderColor: theme.palette.border }}>
                <div className="font-semibold">
                  Kho đề đang phát hành: {literatureExams.length} đề Ngữ văn · {dgnlExams.length} Bài thi đánh giá năng lực quốc gia
                </div>
              </div>
            </StyledCard>
          </div>

          {/* Preview Parsed Literature Exam */}
          {previewLit && (
            <StyledCard padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: theme.palette.border }}>
                <div>
                  <div className="text-xs font-semibold" style={{ color: theme.palette.secondary }}>
                    Bản xem trước Đề Ngữ văn Khối {previewLit.grade}
                  </div>
                  <h3 className="font-theme-heading text-lg font-bold">{previewLit.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <TactileButton
                    size="sm"
                    variant="outline"
                    onClick={() => downloadLiteratureExamAsWord(previewLit)}
                  >
                    <FileText className="w-4 h-4" />
                    Tải file Word (.doc)
                  </TactileButton>
                  <TactileButton
                    size="sm"
                    disabled={publishing}
                    onClick={() => handlePublishLiterature(previewLit)}
                  >
                    {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Đẩy lên App Học sinh ngay
                  </TactileButton>
                </div>
              </div>
              <p className="text-xs leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto p-3" style={{ backgroundColor: theme.palette.surfaceAlt, borderRadius: `${theme.radius.input}px` }}>
                <strong>{previewLit.passageTitle}</strong>
                {'\n'}
                {previewLit.passageText}
              </p>
              <div className="text-xs space-y-1">
                <div>• Trắc nghiệm Đọc hiểu: <strong>{previewLit.mcqQuestions.length} câu</strong></div>
                <div>• Tự luận Đọc hiểu: <strong>{previewLit.shortAnswerQuestions.length} câu</strong></div>
                <div>• Đề Làm văn ({previewLit.essayPrompt.type}): <strong>{previewLit.essayPrompt.prompt}</strong></div>
              </div>
            </StyledCard>
          )}

          {/* Preview Parsed / Generated DGNL Exam */}
          {previewDgnl && (
            <StyledCard padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: theme.palette.border }}>
                <div>
                  <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
                    Bản xem trước Bài thi đánh giá năng lực quốc gia Khối {previewDgnl.grade ?? '10'} ({previewDgnl.nguon})
                  </div>
                  <h3 className="font-theme-heading text-lg font-bold">{previewDgnl.ten_de}</h3>
                </div>
                <TactileButton onClick={() => handlePublishDgnl(previewDgnl)} disabled={publishing}>
                  {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Đẩy lên App Học sinh ngay
                </TactileButton>
              </div>
              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-2">
                {previewDgnl.cau_hoi.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className="p-3.5 text-xs space-y-1"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderRadius: `${theme.radius.input}px`,
                      border: `1px solid ${theme.palette.border}`,
                    }}
                  >
                    <div className="flex justify-between font-bold">
                      <span>Câu {idx + 1} · {q.dang_cau}</span>
                      <span style={{ color: theme.palette.primary }}>Đáp án: {q.dap_an_dung}</span>
                    </div>
                    <p className="font-semibold text-sm">{q.cau_hoi}</p>
                    <p style={{ color: theme.palette.textMuted }}>Gợi ý: {q.goi_y_khi_sai}</p>
                  </div>
                ))}
              </div>
            </StyledCard>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: TEACHER AI EXAM DESIGNER (MATRIX + WORD .DOC EXPORT)           */}
      {/* ===================================================================== */}
      {teacherTab === 'ai_designer' && (
        <div className="space-y-6">
          <StyledCard padding="lg" className="space-y-4">
            <div>
              <h2 className="font-theme-heading text-xl font-bold flex items-center gap-2">
                <Wand2 className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <span>AI Hỗ trợ Giáo viên thiết kế đề kiểm tra GDPT 2018</span>
              </h2>
              <p className="text-xs mt-1" style={{ color: theme.palette.textMuted }}>
                Chọn Khối lớp, Phân hệ, Thể loại và Mức độ — AI tạo đề ngữ liệu mở ngoài SGK kèm Ma trận đặc tả, Hướng dẫn chấm, nút Đẩy xuống App Học sinh và nút Tải file Word (.doc) in giấy.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Khối lớp</label>
                <select
                  value={designGrade}
                  onChange={(e) => {
                    const g = e.target.value as GradeLevel;
                    setDesignGrade(g);
                    setDesignGenre(getGenresForGradeSection(g, designSection)[0]);
                  }}
                  className="w-full px-3 py-2.5 text-sm border outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    color: theme.palette.text,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                >
                  <option value="10">Khối 10</option>
                  <option value="11">Khối 11</option>
                  <option value="12">Khối 12</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phân hệ</label>
                <select
                  value={designSection}
                  onChange={(e) => {
                    const s = e.target.value as ExamSection;
                    setDesignSection(s);
                    setDesignGenre(getGenresForGradeSection(designGrade, s)[0]);
                  }}
                  className="w-full px-3 py-2.5 text-sm border outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    color: theme.palette.text,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                >
                  <option value="DocHieu">Đọc hiểu + Làm văn</option>
                  <option value="NLXH">Nghị luận Xã hội</option>
                  <option value="NLVH">Nghị luận Văn học</option>
                  <option value="DGNL">Bài thi đánh giá năng lực quốc gia</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Thể loại / Dạng bài</label>
                <select
                  value={designGenre}
                  onChange={(e) => setDesignGenre(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    color: theme.palette.text,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                >
                  {getGenresForGradeSection(designGrade, designSection).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mức độ</label>
                <select
                  value={designDifficulty}
                  onChange={(e) => setDesignDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full px-3 py-2.5 text-sm border outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    color: theme.palette.text,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                >
                  <option value="CoBan">Cơ bản</option>
                  <option value="VanDung">Vận dụng (Chuẩn kiểm tra)</option>
                  <option value="NangCao">Nâng cao / Bồi dưỡng HSG</option>
                </select>
              </div>
            </div>

            <TactileButton onClick={handleTeacherDesignExam} disabled={designLoading}>
              {designLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  AI đang soạn đề + Ma trận đặc tả...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Thiết kế Đề kiểm tra &amp; Ma trận ngay
                </>
              )}
            </TactileButton>
          </StyledCard>

          {designedLit && (
            <StyledCard padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: theme.palette.border }}>
                <div>
                  <div className="text-xs font-semibold" style={{ color: theme.palette.secondary }}>
                    Đề kiểm tra hoàn chỉnh · Khối {designedLit.grade}
                  </div>
                  <h3 className="font-theme-heading text-xl font-bold">{designedLit.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <TactileButton
                    size="sm"
                    variant="outline"
                    onClick={() => downloadLiteratureExamAsWord(designedLit)}
                  >
                    <Download className="w-4 h-4" />
                    Tải file Word (.doc) in giấy
                  </TactileButton>
                  <TactileButton
                    size="sm"
                    disabled={publishing}
                    onClick={() => handlePublishLiterature(designedLit)}
                  >
                    <Send className="w-4 h-4" />
                    Lưu &amp; Đẩy xuống App Học sinh
                  </TactileButton>
                </div>
              </div>

              {designedLit.matrixNotes && (
                <div
                  className="p-4 text-xs leading-relaxed whitespace-pre-line"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                    border: `1px solid ${theme.palette.border}`,
                  }}
                >
                  <strong className="block mb-1">Ma trận đặc tả &amp; Hướng dẫn chấm:</strong>
                  {designedLit.matrixNotes}
                </div>
              )}

              <div className="space-y-2 text-sm">
                <div className="font-bold">Ngữ liệu: {designedLit.passageTitle}</div>
                <p className="font-literary text-sm leading-relaxed whitespace-pre-line p-3.5" style={{ backgroundColor: theme.palette.surfaceAlt, borderRadius: `${theme.radius.input}px` }}>
                  {designedLit.passageText}
                </p>
                <div className="font-bold pt-2">Đề Làm văn ({designedLit.essayPrompt.type}):</div>
                <p className="text-sm">{designedLit.essayPrompt.prompt}</p>
              </div>
            </StyledCard>
          )}

          {designedDgnl && (
            <StyledCard padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-theme-heading text-lg font-bold">{designedDgnl.ten_de}</h3>
                <TactileButton
                  size="sm"
                  disabled={publishing}
                  onClick={() => handlePublishDgnl(designedDgnl)}
                >
                  <Send className="w-4 h-4" />
                  Đẩy xuống App Học sinh
                </TactileButton>
              </div>
              <p className="text-xs" style={{ color: theme.palette.textMuted }}>
                Gồm {designedDgnl.cau_hoi.length} câu hỏi chuẩn Bài thi đánh giá năng lực quốc gia Khối {designedDgnl.grade}.
              </p>
            </StyledCard>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: SOURCE CODE EXPLORER                                           */}
      {/* ===================================================================== */}
      {teacherTab === 'source' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <StyledCard className="lg:col-span-4" padding="sm">
            <div className="flex items-center gap-2 text-xs font-bold mb-3 px-1">
              <Code2 className="w-4 h-4" style={{ color: theme.palette.primary }} />
              <span>Tệp mã nguồn hệ sinh thái ({sourceFiles.length} tệp)</span>
            </div>
            <div className="space-y-1 max-h-[540px] overflow-y-auto">
              {sourceFiles.map((file) => {
                const active = file.path === selectedSourcePath;
                return (
                  <button
                    key={file.path}
                    onClick={() => setSelectedSourcePath(file.path)}
                    className="w-full text-left px-3 py-2 text-xs font-tabular truncate cursor-pointer transition-colors"
                    style={{
                      borderRadius: `${theme.radius.input}px`,
                      backgroundColor: active ? theme.palette.primary : 'transparent',
                      color:
                        active
                          ? theme.id === 'lien_quan'
                            ? '#0B1120'
                            : '#FFFFFF'
                          : theme.palette.text,
                    }}
                    title={file.path}
                  >
                    {file.path}
                  </button>
                );
              })}
            </div>
          </StyledCard>

          <StyledCard className="lg:col-span-8" padding="md">
            {activeSourceFile ? (
              <div>
                <div className="flex items-center justify-between gap-3 mb-3 pb-2.5 border-b" style={{ borderColor: theme.palette.border }}>
                  <span className="font-tabular text-xs font-bold truncate">
                    {activeSourceFile.path}
                  </span>
                  <TactileButton size="sm" variant="outline" onClick={handleCopySource}>
                    <Copy className="w-3.5 h-3.5" />
                    {copiedPath === activeSourceFile.path ? 'Đã sao chép' : 'Sao chép mã'}
                  </TactileButton>
                </div>
                <pre
                  className="font-tabular text-xs leading-relaxed p-4 overflow-x-auto max-h-[540px] overflow-y-auto"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                >
                  <code>{activeSourceFile.content}</code>
                </pre>
              </div>
            ) : (
              <div className="py-12 text-center text-sm" style={{ color: theme.palette.textMuted }}>
                Chọn một tệp mã nguồn bên trái để xem chi tiết.
              </div>
            )}
          </StyledCard>
        </div>
      )}

      {/* Per-Student Detail Inspector Modal */}
      {inspectedData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => setInspectedData(null)}
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <StyledCard padding="lg" className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b" style={{ borderColor: theme.palette.border }}>
                <div>
                  <div className="text-xs font-semibold" style={{ color: theme.palette.secondary }}>
                    Hồ sơ chi tiết học sinh · Lớp {inspectedData.student.className} (Khối {inspectedData.student.grade})
                  </div>
                  <h3 className="font-theme-heading text-xl font-bold mt-0.5">
                    {inspectedData.student.fullName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedData(null)}
                  className="p-1.5 rounded-lg cursor-pointer"
                  style={{ color: theme.palette.textMuted }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  { label: 'Tổng XP', val: `${inspectedData.student.xp}` },
                  { label: 'TB Ngữ văn', val: `${inspectedData.student.avgScore.toFixed(1)}/10` },
                  { label: 'Bài đã làm', val: `${inspectedData.student.completedCount}` },
                  { label: 'TB Trò chơi', val: `${inspectedData.student.tbGame.toFixed(1)}/10` },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderRadius: `${theme.radius.input}px`,
                    }}
                  >
                    <div className="text-[11px]" style={{ color: theme.palette.textMuted }}>
                      {m.label}
                    </div>
                    <div className="font-tabular text-lg font-bold mt-0.5">{m.val}</div>
                  </div>
                ))}
              </div>

              <div
                className="p-3.5 text-xs flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderRadius: `${theme.radius.input}px`,
                  border: `1px solid ${theme.palette.border}`,
                }}
              >
                <div>
                  <strong>Điểm yếu cần kèm thêm: </strong>
                  <span className="text-amber-700 dark:text-amber-400 font-semibold">
                    {inspectedData.student.weakestSkill}
                  </span>
                </div>
                <div style={{ color: theme.palette.textMuted }}>
                  Lần học gần nhất:{' '}
                  <strong className="font-tabular">
                    {inspectedData.student.lastActive || 'Hôm nay'}
                  </strong>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold mb-2">
                  Lịch sử bài nộp gần nhất ({inspectedData.submissions.length} bài)
                </h4>
                {inspectedData.submissions.length === 0 ? (
                  <p className="text-xs" style={{ color: theme.palette.textMuted }}>
                    Học sinh này chưa có bài nộp chi tiết mới trong phiên hiện tại.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {inspectedData.submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 text-xs space-y-1.5"
                        style={{
                          backgroundColor: theme.palette.surfaceAlt,
                          borderRadius: `${theme.radius.input}px`,
                          border: `1px solid ${theme.palette.border}`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span>{sub.title}</span>
                          <span className="font-tabular" style={{ color: theme.palette.primary }}>
                            {sub.score10.toFixed(1)}/10 · +{sub.xpEarned} XP
                          </span>
                        </div>
                        {sub.loiSaiChinh && (
                          <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            Lỗi sai chính: {sub.loiSaiChinh}
                          </div>
                        )}
                        <p style={{ color: theme.palette.textMuted }}>{sub.aiSummary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </StyledCard>
          </div>
        </div>
      )}
    </div>
  );
}
