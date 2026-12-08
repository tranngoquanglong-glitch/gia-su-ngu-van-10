import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  Home,
  Info,
  Loader2,
  LogOut,
  Palette,
  PenTool,
  RefreshCw,
  ShieldCheck,
  Trophy,
  UserCircle2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type {
  AppStatePayload,
  AuthSession,
  DgnlExam,
  ExamSection,
  LiteratureExam,
  RubricCriterionScore,
  SkillCategory,
} from './types/app.ts';
import { ThemeProvider, useAppTheme } from './theme/ThemeContext.tsx';
import { getRankInfo } from './theme/themePresets.ts';
import { SoundEffectsProvider, useSoundEffects } from './utils/soundAndEffects.ts';
import {
  normalizeRemoteDgnlExam,
  normalizeRemoteLiteratureExam,
  type RemoteAppsScriptExamItem,
} from './utils/examNormalizer.ts';
import {
  AnimatedProgressBar,
  RankBadge,
  StyledCard,
  TactileButton,
} from './components/shared/ThemeWidgets.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/shared/PWAControls.tsx';
import { AuthModal } from './components/shared/AuthModal.tsx';
import { AiExamDesignerModal } from './components/shared/AiExamDesignerModal.tsx';
import { IntroGuideModal } from './components/shared/IntroGuideModal.tsx';
import { ThanDenDrawer, type ThanDenLearningContext } from './components/shared/ThanDenDrawer.tsx';
import { LiteraturePracticeView } from './components/student/LiteraturePracticeView.tsx';
import { DgnlPracticeView } from './components/student/DgnlPracticeView.tsx';
import { ScoreboardView } from './components/student/ScoreboardView.tsx';
import { ThemeStoreView } from './components/student/ThemeStoreView.tsx';
import { GamesHubView } from './components/games/GamesHubView.tsx';
import { TeacherPortalView } from './components/teacher/TeacherPortalView.tsx';

import {
  DEFAULT_DRIVE_FOLDER_ID,
  getAppsScript,
  getSavedAppsScriptUrl,
  isValidAppsScriptUrl,
  postAppsScript,
  saveAppsScriptUrl,
} from './services/appsScriptClient.ts';

type NavPage = 'home' | 'practice' | 'dgnl' | 'games' | 'scoreboard' | 'themes' | 'teacher';

const OFFLINE_CACHE_KEY = 'giasuvan_offline_exams_v1';
const SESSION_PROFILE_STORAGE_KEY = 'giasuvan_user_profile_v1';
const SESSION_TOKEN_STORAGE_KEY = 'giasuvan_session_token_v1';

function loadSavedProfile(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      (parsed.role === 'student' || parsed.role === 'teacher') &&
      typeof parsed.userId === 'string' &&
      typeof parsed.fullName === 'string'
    ) {
      let token = '';
      try {
        token = sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY) ?? '';
      } catch {
        token = '';
      }
      return {
        token,
        role: parsed.role,
        userId: parsed.userId,
        username: String(parsed.username || ''),
        fullName: parsed.fullName,
        className: typeof parsed.className === 'string' ? parsed.className : undefined,
        grade: parsed.grade === '11' || parsed.grade === '12' ? parsed.grade : '10',
      };
    }
  } catch {
    // Ignore malformed storage
  }
  return null;
}

function saveProfileToStorage(sess: AuthSession | null) {
  try {
    if (!sess) {
      localStorage.removeItem(SESSION_PROFILE_STORAGE_KEY);
      try {
        sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
      } catch {
        // Ignore sessionStorage error
      }
      return;
    }
    try {
      if (sess.token) {
        sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, sess.token);
      } else {
        sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore sessionStorage error
    }
    // Persist strictly non-secret profile identity in localStorage
    localStorage.setItem(
      SESSION_PROFILE_STORAGE_KEY,
      JSON.stringify({
        role: sess.role,
        userId: sess.userId,
        username: sess.username,
        fullName: sess.fullName,
        className: sess.className,
        grade: sess.grade,
      }),
    );
  } catch {
    // Ignore storage error
  }
}

function MainAppShell() {
  const { theme } = useAppTheme();
  const { soundEnabled, toggleSound } = useSoundEffects();
  const [page, setPage] = useState<NavPage>(() => {
    const saved = loadSavedProfile();
    return saved?.role === 'teacher' ? 'teacher' : 'home';
  });
  const [practiceTab, setPracticeTab] = useState<'mcq' | 'short' | 'essay' | 'nlxh' | 'nlvh'>('short');
  const [activeLitExamId, setActiveLitExamId] = useState<string | undefined>(undefined);
  const [activeDgnlExamId, setActiveDgnlExamId] = useState<string | undefined>(undefined);
  const [currentLitExam, setCurrentLitExam] = useState<LiteratureExam | null>(null);
  const [currentDgnlExam, setCurrentDgnlExam] = useState<DgnlExam | null>(null);

  // Restore saved user profile from localStorage so returning users stay signed in
  const [session, setSession] = useState<AuthSession | null>(() => loadSavedProfile());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalRole, setAuthModalRole] = useState<'student' | 'teacher'>('student');

  // Intro & Guide Modal
  const [introModalOpen, setIntroModalOpen] = useState(false);

  // AI Exam Designer modal
  const [designerOpen, setDesignerOpen] = useState(false);
  const [designerSection, setDesignerSection] = useState<ExamSection>('DocHieu');

  // Configurable Apps Script URL (defaults to APPS_SCRIPT_URL constant)
  const [appsScriptUrl, setAppsScriptUrl] = useState<string>(() => getSavedAppsScriptUrl());

  const [appState, setAppState] = useState<AppStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncingExams, setSyncingExams] = useState(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const startupDriveSyncedRef = useRef(false);

  const mergeRemoteExamsIntoState = useCallback(
    (incomingLit: LiteratureExam[], incomingDgnl: DgnlExam[]) => {
      if (incomingLit.length === 0 && incomingDgnl.length === 0) return;
      setAppState((prev) => {
        if (!prev) return prev;
        const mergedLit = [
          ...incomingLit,
          ...prev.literatureExams.filter(
            (localExam) =>
              !incomingLit.some(
                (r) => r.id === localExam.id || r.title.trim() === localExam.title.trim(),
              ),
          ),
        ];
        const mergedDgnl = [
          ...incomingDgnl,
          ...prev.dgnlExams.filter(
            (localExam) =>
              !incomingDgnl.some(
                (r) => r.id === localExam.id || r.ten_de.trim() === localExam.ten_de.trim(),
              ),
          ),
        ];
        try {
          localStorage.setItem(
            OFFLINE_CACHE_KEY,
            JSON.stringify({
              literatureExams: mergedLit,
              dgnlExams: mergedDgnl,
              cachedAt: new Date().toISOString(),
            }),
          );
        } catch {
          // Ignore storage quota errors
        }
        return {
          ...prev,
          literatureExams: mergedLit,
          dgnlExams: mergedDgnl,
        };
      });
    },
    [],
  );

  const syncRemoteExamsAndDrive = useCallback(
    async (showAlwaysBanner = false): Promise<number> => {
      if (!isValidAppsScriptUrl(appsScriptUrl)) return 0;

      const pullSheetsExams = async () => {
        const [litRes, dgnlRes] = await Promise.all([
          getAppsScript<{ exams?: RemoteAppsScriptExamItem[] }>('get_exams', {}, appsScriptUrl).catch(
            () => null,
          ),
          getAppsScript<{ exams?: DgnlExam[] }>('get_dgnl_exams', {}, appsScriptUrl).catch(
            () => null,
          ),
        ]);
        const normalizedLit = Array.isArray(litRes?.exams)
          ? litRes!.exams
              .map(normalizeRemoteLiteratureExam)
              .filter((e): e is LiteratureExam => Boolean(e))
          : [];
        const normalizedDgnl = Array.isArray(dgnlRes?.exams)
          ? dgnlRes!.exams
              .map(normalizeRemoteDgnlExam)
              .filter((e): e is DgnlExam => Boolean(e))
          : [];
        mergeRemoteExamsIntoState(normalizedLit, normalizedDgnl);
        return normalizedLit.length + normalizedDgnl.length;
      };

      let totalSynced = await pullSheetsExams();

      try {
        const folderId = (() => {
          try {
            const stored = localStorage.getItem('giasuvan_drive_folder_id');
            if (!stored || stored === '1kAINhLh8v3VnlDnFtoroOrSG_zFli8JK') {
              localStorage.setItem('giasuvan_drive_folder_id', DEFAULT_DRIVE_FOLDER_ID);
              return DEFAULT_DRIVE_FOLDER_ID;
            }
            return stored;
          } catch {
            return DEFAULT_DRIVE_FOLDER_ID;
          }
        })();

        const driveRes = await postAppsScript<{
          status?: string;
          message?: string;
          ok?: boolean;
          synced_count?: number;
          needs_ai_parse?: boolean;
          extracted_files?: Array<{
            file_id: string;
            file_name: string;
            mime_type?: string;
            raw_text?: string;
            pdf_base64?: string;
          }>;
        }>('trigger_sync', { folderId, driveFolderId: folderId, DRIVE_FOLDER_ID: folderId }, appsScriptUrl).catch(
          () => null,
        );

        const isAppsScriptDriveErr =
          !driveRes ||
          (driveRes.status === 'error' && !driveRes.needs_ai_parse);

        if (isAppsScriptDriveErr) {
          // Automatic fallback: scan public Drive folder directly via server + Gemini AI
          const directRes = await fetch('/api/drive/sync-public-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderId }),
          });
          if (directRes.ok) {
            const directData = await directRes.json();
            if (Array.isArray(directData?.literatureExams) || Array.isArray(directData?.dgnlExams)) {
              setAppState((prev) =>
                prev
                  ? {
                      ...prev,
                      literatureExams: directData.literatureExams ?? prev.literatureExams,
                      dgnlExams: directData.dgnlExams ?? prev.dgnlExams,
                    }
                  : prev,
              );
            }
            totalSynced += Number(directData?.syncedCount || 0);
          }
        } else if (Number(driveRes.synced_count || 0) > 0) {
          totalSynced += Number(driveRes.synced_count || 0);
          await pullSheetsExams();
        } else if (
          driveRes.needs_ai_parse &&
          Array.isArray(driveRes.extracted_files) &&
          driveRes.extracted_files.length > 0
        ) {
          const fallbackRes = await fetch('/api/drive/sync-extracted', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ extractedFiles: driveRes.extracted_files }),
          });
          if (fallbackRes.ok) {
            const parsedData = await fallbackRes.json();
            const syncedItems = Array.isArray(parsedData?.syncedItems) ? parsedData.syncedItems : [];
            if (Array.isArray(parsedData?.literatureExams) || Array.isArray(parsedData?.dgnlExams)) {
              setAppState((prev) =>
                prev
                  ? {
                      ...prev,
                      literatureExams: parsedData.literatureExams ?? prev.literatureExams,
                      dgnlExams: parsedData.dgnlExams ?? prev.dgnlExams,
                    }
                  : prev,
              );
            }
            for (const sItem of syncedItems) {
              try {
                if (sItem.loai_de === 'DGNL' && sItem.dgnlExam) {
                  await postAppsScript(
                    'upload_dgnl_exam',
                    { exam: sItem.dgnlExam },
                    appsScriptUrl,
                  );
                } else if (sItem.literatureExam) {
                  await postAppsScript(
                    'upload_exam',
                    {
                      id: sItem.literatureExam.id,
                      grade: sItem.literatureExam.grade || '10',
                      loai_de: sItem.literatureExam.essayPrompt?.type || 'DocHieu',
                      the_loai: sItem.literatureExam.genre || 'Ngữ văn',
                      title: sItem.literatureExam.title,
                      source: 'GoogleDrive',
                      data: sItem.literatureExam,
                    },
                    appsScriptUrl,
                  );
                }
                await postAppsScript(
                  'mark_drive_file_synced',
                  { file_id: sItem.file_id, file_name: sItem.file_name },
                  appsScriptUrl,
                );
              } catch {
                // Non-fatal mirror error
              }
            }
            totalSynced += syncedItems.length;
          }
        }
      } catch {
        // Non-fatal Drive background sync error
      }

      if (showAlwaysBanner) {
        setSyncBanner(
          totalSynced > 0
            ? `Đã đồng bộ ${totalSynced} đề từ Google Drive & Google Sheets vào kho đề học sinh!`
            : 'Đã kiểm tra Google Drive & cập nhật kho đề mới nhất (sẵn sàng học offline).',
        );
        window.setTimeout(() => setSyncBanner(null), 4500);
      }

      return totalSynced;
    },
    [appsScriptUrl, mergeRemoteExamsIntoState],
  );

  const loadState = useCallback(
    async (overrideToken?: string) => {
      const token = overrideToken ?? session?.token;
      try {
        const res = await fetch('/api/state', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = (await res.json()) as AppStatePayload;
        setAppState(data);
        // Cache non-sensitive exam banks offline
        try {
          localStorage.setItem(
            OFFLINE_CACHE_KEY,
            JSON.stringify({
              literatureExams: data.literatureExams,
              dgnlExams: data.dgnlExams,
              cachedAt: new Date().toISOString(),
            }),
          );
        } catch {
          // Ignore storage quota errors
        }
      } catch {
        // Offline fallback for exams if state was previously cached
        try {
          const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached);
            setAppState((prev) =>
              prev
                ? {
                    ...prev,
                    literatureExams: parsed.literatureExams ?? prev.literatureExams,
                    dgnlExams: parsed.dgnlExams ?? prev.dgnlExams,
                  }
                : prev,
            );
          }
        } catch {
          // Ignore malformed cache
        }
      } finally {
        setLoading(false);
      }
    },
    [session?.token],
  );

  useEffect(() => {
    loadState();
  }, [loadState]);

  // Automatically sync Google Drive folder (1kAINhLh8v3VnlDnFtoroOrSG_zFli8JK) & Sheets once when app opens
  useEffect(() => {
    if (loading || !appState || startupDriveSyncedRef.current) return;
    startupDriveSyncedRef.current = true;
    syncRemoteExamsAndDrive(false).catch(() => {
      // Non-fatal startup Drive sync
    });
  }, [loading, appState, syncRemoteExamsAndDrive]);

  const handleManualSyncExams = async () => {
    setSyncingExams(true);
    setSyncBanner(null);
    try {
      await loadState();
      await syncRemoteExamsAndDrive(true);
    } catch {
      setSyncBanner('Đang sử dụng bộ đề lưu ngoại tuyến (Offline Cache).');
      window.setTimeout(() => setSyncBanner(null), 4000);
    } finally {
      setSyncingExams(false);
    }
  };

  const handleSaveAppsScriptUrl = (url: string) => {
    const cleaned = saveAppsScriptUrl(url);
    setAppsScriptUrl(cleaned);
  };

  const handleAuthenticated = async (newSession: AuthSession) => {
    setSession(newSession);
    saveProfileToStorage(newSession);
    await loadState(newSession.token);
    // If remote APPS_SCRIPT_URL is configured and student logged in, pull their personal results
    if (newSession.role === 'student' && isValidAppsScriptUrl(appsScriptUrl)) {
      try {
        const remote = await getAppsScript<{ results?: AppStatePayload['submissions'] }>(
          'get_results',
          { id_hoc_sinh: newSession.userId },
          appsScriptUrl,
        );
        if (remote && Array.isArray(remote.results) && remote.results.length > 0) {
          setAppState((prev) =>
            prev
              ? {
                  ...prev,
                  submissions: [
                    ...remote.results!.map((r) => ({
                      ...r,
                      rubricBreakdown: Array.isArray(r.rubricBreakdown) ? r.rubricBreakdown : [],
                    })),
                    ...prev.submissions.filter(
                      (localSub) => !remote.results!.some((r) => r.id === localSub.id),
                    ),
                  ],
                }
              : prev,
          );
        }
      } catch {
        // Non-fatal remote sync error
      }
    }
    if (newSession.role === 'teacher') {
      setPage('teacher');
    } else {
      setPage('home');
    }
  };

  const handleQuickDemoStudent = () => {
    if (!appState) return;
    const demo = appState.currentUser;
    const demoSession: AuthSession = {
      token: '',
      role: 'student',
      userId: demo.id,
      username: demo.username || 'giahan10a1',
      fullName: demo.fullName,
      className: demo.className,
      grade: demo.grade,
    };
    setSession(demoSession);
    saveProfileToStorage(demoSession);
    setPage('home');
  };

  const handleLogout = async () => {
    if (session?.token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.token}` },
        });
      } catch {
        // Ignore network error
      }
    }
    setSession(null);
    saveProfileToStorage(null);
    setPage('home');
    await loadState('');
  };

  const handleRecordSubmission = async (payload: {
    title: string;
    category: SkillCategory;
    score10: number;
    score4?: number;
    xpEarned: number;
    aiSummary: string;
    rubricBreakdown: RubricCriterionScore[];
    loiSaiChinh?: string;
  }) => {
    // Automatically derive loi_sai_chinh from lowest rubric criterion or category if not provided
    let derivedLoiSai = payload.loiSaiChinh?.trim() || '';
    if (!derivedLoiSai && payload.rubricBreakdown.length > 0) {
      const sorted = [...payload.rubricBreakdown].sort(
        (a, b) => a.score / Math.max(0.1, a.maxScore) - b.score / Math.max(0.1, b.maxScore),
      );
      const lowest = sorted[0];
      if (lowest && lowest.score / Math.max(0.1, lowest.maxScore) < 0.85) {
        derivedLoiSai = `${lowest.name} (${payload.category})`;
      }
    }
    if (!derivedLoiSai && payload.score10 < 8.0) {
      derivedLoiSai =
        payload.category === 'DGNL'
          ? 'Tìm lỗi sai & Đọc hiểu cụm Bài thi đánh giá năng lực quốc gia'
          : payload.category === 'NLXH'
            ? 'Thiếu dẫn chứng & lập luận NLXH'
            : payload.category === 'NLVH'
              ? 'Phân tích nghệ thuật NLVH'
              : payload.category === 'DocHieuTL'
                ? 'Diễn đạt ý đọc hiểu tự luận'
                : 'Củng cố tốc độ đọc hiểu';
    }

    const res = await fetch('/api/submissions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
      },
      body: JSON.stringify({
        ...payload,
        loi_sai_chinh: derivedLoiSai,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setAppState((prev) =>
        prev
          ? {
              ...prev,
              currentUser: data.currentUser,
              leaderboard: data.leaderboard,
              submissions: data.submissions,
            }
          : prev,
      );
    }

    // Mirror submission to Google Apps Script using CORS-safe text/plain;charset=utf-8
    if (isValidAppsScriptUrl(appsScriptUrl)) {
      try {
        await postAppsScript(
          'submit_result',
          {
            userId: session?.userId || appState?.currentUser.id || '',
            id_hoc_sinh: session?.userId || appState?.currentUser.id || '',
            title: payload.title,
            PhanHe: payload.category,
            category: payload.category,
            score10: payload.score10,
            xpEarned: payload.xpEarned,
            aiSummary: payload.aiSummary,
            loi_sai_chinh: derivedLoiSai,
          },
          appsScriptUrl,
        );
      } catch {
        // Non-fatal Apps Script sync error
      }
    }
  };

  const handleExamPublished = (updatedExams: DgnlExam[]) => {
    setAppState((prev) => (prev ? { ...prev, dgnlExams: updatedExams } : prev));
  };

  const handleLiteratureExamPublished = (updatedExams: LiteratureExam[]) => {
    setAppState((prev) => (prev ? { ...prev, literatureExams: updatedExams } : prev));
  };

  const handleAiLiteratureCreated = (exam: LiteratureExam, section: ExamSection) => {
    setAppState((prev) =>
      prev ? { ...prev, literatureExams: [exam, ...prev.literatureExams] } : prev,
    );
    setActiveLitExamId(exam.id);
    setPracticeTab(section === 'NLXH' || section === 'NLVH' ? 'essay' : 'mcq');
    setPage('practice');
  };

  const handleAiDgnlCreated = (exam: DgnlExam) => {
    setAppState((prev) =>
      prev ? { ...prev, dgnlExams: [exam, ...prev.dgnlExams] } : prev,
    );
    setActiveDgnlExamId(exam.id);
    setPage('dgnl');
  };

  const thanDenContext: ThanDenLearningContext = useMemo(() => {
    if (page === 'practice' && currentLitExam) {
      return {
        pageLabel: `Học tập (${
          practiceTab === 'mcq'
            ? 'Đọc hiểu trắc nghiệm'
            : practiceTab === 'short'
              ? 'Đọc hiểu tự luận'
              : practiceTab === 'nlxh'
                ? 'Viết đoạn văn nghị luận xã hội 200 chữ'
                : 'Viết bài văn nghị luận văn học 600 chữ'
        })`,
        examTitle: currentLitExam.title,
        passageExcerpt: currentLitExam.passageText.slice(0, 1300),
        taskPrompt:
          practiceTab === 'nlxh'
            ? currentLitExam.nlxhPrompt?.prompt || currentLitExam.essayPrompt?.prompt
            : currentLitExam.nlvhPrompt?.prompt || currentLitExam.essayPrompt?.prompt,
      };
    }
    if (page === 'dgnl' && currentDgnlExam) {
      return {
        pageLabel: 'Bài thi đánh giá năng lực quốc gia',
        examTitle: currentDgnlExam.ten_de,
        currentQuestion: currentDgnlExam.cau_hoi?.[0]?.cau_hoi,
      };
    }
    const pageLabels: Record<NavPage, string> = {
      home: 'Trang chủ Gia Sư Ngữ Văn',
      practice: 'Phân hệ Đọc hiểu & Viết chuẩn Tốt nghiệp THPT 2018',
      dgnl: 'Bài thi đánh giá năng lực quốc gia',
      games: 'Trò chơi Văn học',
      scoreboard: 'Bảng điểm & Phân tích kỹ năng',
      themes: 'Kho giao diện học tập',
      teacher: 'Cổng Giáo viên',
    };
    return { pageLabel: pageLabels[page] };
  }, [page, practiceTab, currentLitExam, currentDgnlExam]);

  if (loading || !appState) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-3 text-sm">
        <Loader2 className="w-5 h-5 animate-spin" style={{ color: theme.palette.primary }} />
        <span>Đang tải Gia Sư Ngữ Văn THPT...</span>
      </div>
    );
  }

  const { currentUser, leaderboard, literatureExams, dgnlExams, submissions, teacherSetupRequired } =
    appState;

  // Show Login & Register Screen first when not logged in
  if (!session) {
    return (
      <AuthModal
        open={true}
        fullScreen={true}
        initialRole={authModalRole}
        teacherSetupRequired={teacherSetupRequired}
        appsScriptUrl={appsScriptUrl}
        onAuthenticated={handleAuthenticated}
        onQuickDemoStudent={handleQuickDemoStudent}
      />
    );
  }

  const activeUserProfile =
    session.role === 'student'
      ? leaderboard.find((s) => s.id === session.userId) ?? {
          ...currentUser,
          id: session.userId,
          fullName: session.fullName,
          className: session.className || currentUser.className,
          grade: session.grade || currentUser.grade,
        }
      : currentUser;

  const rankInfo = getRankInfo(theme, activeUserProfile.xp);
  const newDgnlCount = dgnlExams.filter((e) => e.isNew).length;

  return (
    <div className="min-h-screen flex flex-col">
      <OfflineIndicator />

      {/* Strict 3-Zone Top Bar (Compact 56px on Mobile, 64px on Desktop) */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: theme.isDark ? 'rgba(11, 17, 32, 0.92)' : 'rgba(255, 255, 255, 0.92)',
          borderColor: theme.palette.border,
        }}
      >
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => setPage('home')}
            className="font-theme-heading text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: theme.palette.primary }}
          >
            Gia Sư Ngữ Văn
          </button>

          {/* Zone 2: Concise Single-Line Desktop Nav */}
          <nav className="hidden md:flex items-center gap-3.5 lg:gap-5 text-xs lg:text-sm font-medium min-w-0">
            {(
              [
                { id: 'home', label: 'Trang chủ' },
                { id: 'practice', label: 'Học tập' },
                { id: 'dgnl', label: 'Bài thi đánh giá năng lực quốc gia' },
                { id: 'games', label: 'Trò chơi' },
                { id: 'scoreboard', label: 'Bảng điểm' },
                { id: 'teacher', label: 'Giáo viên' },
              ] as const
            ).map((link) => {
              const active = page === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => setPage(link.id)}
                  className="py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2"
                  style={{
                    color: active ? theme.palette.primary : theme.palette.textMuted,
                    borderColor: active ? theme.palette.primary : 'transparent',
                  }}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Intro Guide + Sound Toggle + Theme + Account */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIntroModalOpen(true)}
              title="Giới thiệu & Hướng dẫn"
              aria-label="Giới thiệu và Hướng dẫn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border transition-colors hover:opacity-85 cursor-pointer"
              style={{
                backgroundColor: theme.palette.surfaceAlt,
                borderColor: theme.palette.borderStrong,
                borderRadius: `${theme.radius.button}px`,
                color: theme.palette.primary,
              }}
            >
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Giới thiệu &amp; Hướng dẫn</span>
              <span className="hidden sm:inline xl:hidden">Giới thiệu</span>
            </button>

            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'Đang bật âm thanh (nhấn để tắt)' : 'Đang tắt âm thanh (nhấn để bật)'}
              aria-label={soundEnabled ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}
              className="p-2 rounded-lg cursor-pointer transition-colors"
              style={{
                color: soundEnabled ? theme.palette.primary : theme.palette.textMuted,
                backgroundColor: soundEnabled ? theme.palette.surfaceAlt : 'transparent',
              }}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setPage('themes')}
              title="Kho giao diện"
              className="p-2 rounded-lg cursor-pointer"
              style={{ color: theme.palette.textMuted }}
              aria-label="Kho giao diện"
            >
              <Palette className="w-4 h-4" />
            </button>

            {session ? (
              <div className="flex items-center gap-1.5">
                <TactileButton
                  size="sm"
                  variant="outline"
                  onClick={() => setPage(session.role === 'teacher' ? 'teacher' : 'scoreboard')}
                >
                  {session.role === 'teacher' ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <UserCircle2 className="w-4 h-4" />
                  )}
                  <span className="max-w-[76px] sm:max-w-[105px] truncate">{session.fullName}</span>
                </TactileButton>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                  className="p-2 rounded-lg cursor-pointer"
                  style={{ color: theme.palette.textMuted }}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <TactileButton
                size="sm"
                onClick={() => {
                  setAuthModalRole('student');
                  setAuthModalOpen(true);
                }}
              >
                <UserCircle2 className="w-4 h-4" />
                Đăng nhập
              </TactileButton>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Stage (extra bottom padding on mobile for Bottom Nav Bar) */}
      <main className="flex-1 max-w-[1220px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-9 pb-24 md:pb-10">
        {syncBanner && (
          <div
            className="mb-4 px-4 py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: theme.palette.surfaceAlt,
              border: `1px solid ${theme.palette.primary}`,
              borderRadius: `${theme.radius.input}px`,
              color: theme.palette.text,
            }}
          >
            {syncBanner}
          </div>
        )}

        {page === 'home' && (
          <div className="space-y-8">
            {/* Hero Overview Banner */}
            <div
              className="p-6 sm:p-8 text-white overflow-hidden relative"
              style={{
                background: theme.palette.heroGradient,
                borderRadius: `${theme.radius.card}px`,
              }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <div className="text-xs font-medium text-white/85">
                    Xin chào {activeUserProfile.fullName} · Lớp {activeUserProfile.className} (Khối {activeUserProfile.grade}) · Giao diện {theme.name}
                  </div>
                  <h1 className="font-theme-heading text-2xl sm:text-4xl font-bold leading-tight">
                    Chinh phục Ngữ văn THPT &amp; Bài thi đánh giá năng lực quốc gia với Gia Sư AI toàn diện
                  </h1>
                  <p className="text-sm text-white/90 max-w-2xl leading-relaxed">
                    Đủ 3 khối 10 · 11 · 12 chuẩn GDPT 2018: AI thiết kế đề mới ngoài SGK, Vượt Trạm Trắc nghiệm, AI chấm tương đối Tự luận, Rubric 4.0 kèm Gia sư Socratic và 3 Trò chơi Văn học.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <TactileButton
                      size="lg"
                      variant="outline"
                      onClick={() => {
                        setPracticeTab('mcq');
                        setPage('practice');
                      }}
                    >
                      Bắt đầu luyện tập
                      <ArrowRight className="w-4 h-4" />
                    </TactileButton>
                    <TactileButton
                      size="lg"
                      variant="secondary"
                      onClick={() => {
                        setDesignerSection('DocHieu');
                        setDesignerOpen(true);
                      }}
                    >
                      <Wand2 className="w-4 h-4" />
                      AI Thiết kế đề kiểm tra
                    </TactileButton>
                    <button
                      type="button"
                      onClick={handleManualSyncExams}
                      disabled={syncingExams}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white/95 hover:underline cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingExams ? 'animate-spin' : ''}`} />
                      Cập nhật đề mới
                    </button>
                  </div>
                </div>

                {/* Live Student Rank Emblem Card */}
                <div
                  className="lg:col-span-4 p-5 text-left"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.28)',
                    borderRadius: `${theme.radius.card}px`,
                    border: '1px solid rgba(255,255,255,0.22)',
                  }}
                >
                  <div className="flex items-center gap-3.5 mb-3">
                    <RankBadge
                      themeId={theme.id}
                      rankName={rankInfo.current.name}
                      accentColor={rankInfo.current.accentColor}
                      size={56}
                      tierLevel={rankInfo.tierIndex}
                    />
                    <div>
                      <div className="text-xs text-white/75">Danh hiệu · {activeUserProfile.completedCount} bài đã làm</div>
                      <div className="font-theme-heading text-xl font-bold">{rankInfo.current.name}</div>
                      <div className="font-tabular text-xs text-white/90">
                        {activeUserProfile.xp.toLocaleString('vi-VN')} XP · TB {activeUserProfile.avgScore.toFixed(1)}/10
                      </div>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-white transition-transform duration-300 origin-left"
                      style={{ transform: `scaleX(${rankInfo.progress / 100})` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-white/80 mt-1.5 font-tabular">
                    <span>{rankInfo.next ? `Lên ${rankInfo.next.name}` : 'Bậc tối đa'}</span>
                    <span>{rankInfo.next ? `Còn ${rankInfo.xpNeeded} XP` : '100%'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* PWA Install + Quick Access Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton />
                <TactileButton size="sm" variant="outline" onClick={() => setPage('themes')}>
                  <Palette className="w-4 h-4" />
                  Đổi giao diện ({theme.name})
                </TactileButton>
              </div>
              <button
                type="button"
                onClick={() => setPage('teacher')}
                className="text-xs font-semibold hover:underline cursor-pointer"
                style={{ color: theme.palette.primary }}
              >
                Vào Cổng Giáo viên (Đồng bộ Drive &amp; Quản trị lớp) →
              </button>
            </div>

            {/* 6 Core Learning Modules Grid */}
            <div>
              <div className="mb-4">
                <h2 className="font-theme-heading text-xl sm:text-2xl font-bold">
                  6 Phân hệ học tập &amp; Trò chơi trọng tâm
                </h2>
                <p className="text-xs sm:text-sm mt-0.5" style={{ color: theme.palette.textMuted }}>
                  Chuẩn chương trình GDPT 2018 (Khối 10 · 11 · 12) · Lưu tiến độ cá nhân &amp; phân tích phần cần cải thiện
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  {
                    index: '01',
                    title: 'Đọc hiểu Trắc nghiệm (Vượt Trạm)',
                    meta: `${literatureExams.length} đề Khối 10 · 11 · 12`,
                    desc: 'Chế độ Vượt Trạm 3 Tim – chuỗi Combo giúp luyện câu hỏi đọc hiểu thú vị kèm giải thích tức thì.',
                    icon: BookOpen,
                    action: () => {
                      setPracticeTab('mcq');
                      setPage('practice');
                    },
                  },
                  {
                    index: '02',
                    title: 'Đọc hiểu Tự luận (AI Chấm Tương Đối)',
                    meta: 'Semantic Matching · So sánh đáp án GV',
                    desc: 'Chấm điểm câu trả lời ngắn theo độ khớp ngữ nghĩa (%), chấp nhận diễn đạt linh hoạt đúng bản chất.',
                    icon: GraduationCap,
                    action: () => {
                      setPracticeTab('short');
                      setPage('practice');
                    },
                  },
                  {
                    index: '03',
                    title: 'Viết NLXH & NLVH (Rubric 4.0 + Socratic)',
                    meta: 'Bảng kiểm 8 tiêu chí · Gia sư AI gợi mở',
                    desc: 'Hỏi Gia sư AI Socratic gợi ý dàn ý không viết hộ, chấm Rubric 4.0 và trích dẫn từng câu cần sửa.',
                    icon: PenTool,
                    action: () => {
                      setPracticeTab('essay');
                      setPage('practice');
                    },
                  },
                  {
                    index: '04',
                    title: 'Bài thi đánh giá năng lực quốc gia',
                    meta: `${dgnlExams.length} đề · ${newDgnlCount > 0 ? 'MỚI CẬP NHẬT' : 'Đủ 5 dạng bài'}`,
                    desc: 'Thi thử trọn bộ hoặc luyện từng câu độc lập với khung Gợi ý tư duy thông minh không lộ đáp án.',
                    icon: Compass,
                    highlight: true,
                    action: () => setPage('dgnl'),
                  },
                  {
                    index: '05',
                    title: 'Trò chơi Văn học Tương tác',
                    meta: 'Trúc Xinh · Đoán Chữ · Ghép Cặp 60s',
                    desc: 'Ôn tác giả, tác phẩm, biện pháp tu từ Khối 10–12 qua 3 mini-game cộng XP và AI sinh màn chơi mới.',
                    icon: Gamepad2,
                    highlight: true,
                    action: () => setPage('games'),
                  },
                  {
                    index: '06',
                    title: 'Bảng điểm, Phân tích điểm yếu & Xếp hạng',
                    meta: `Cần ưu tiên: ${activeUserProfile.weakestSkill}`,
                    desc: 'Biểu đồ Radar/Cột kỹ năng, chi tiết Rubric từng bài đã làm và Bục vinh quang Top 3 toàn khối.',
                    icon: Trophy,
                    action: () => setPage('scoreboard'),
                  },
                ].map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <StyledCard
                      key={mod.index}
                      onClick={mod.action}
                      className="flex flex-col justify-between hover:-translate-y-0.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className="font-tabular text-xs font-bold"
                            style={{ color: mod.highlight ? theme.palette.primary : theme.palette.textMuted }}
                          >
                            Phân hệ {mod.index}
                          </span>
                          <Icon
                            className="w-5 h-5"
                            style={{ color: mod.highlight ? theme.palette.primary : theme.palette.secondary }}
                          />
                        </div>
                        <h3 className="font-theme-heading text-base font-bold leading-snug">
                          {mod.title}
                        </h3>
                        <div className="text-xs mt-1 mb-2.5 font-medium" style={{ color: theme.palette.primary }}>
                          {mod.meta}
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: theme.palette.textMuted }}>
                          {mod.desc}
                        </p>
                      </div>
                      <div
                        className="mt-4 pt-3 border-t flex items-center justify-between text-xs font-semibold"
                        style={{ borderColor: theme.palette.border, color: theme.palette.primary }}
                      >
                        <span>Mở phân hệ</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </StyledCard>
                  );
                })}
              </div>
            </div>

            {/* Quick Progress Snapshot */}
            <StyledCard padding="lg">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-theme-heading text-lg font-bold">
                    Tiến độ năng lực Ngữ văn của bạn
                  </h2>
                  <p className="text-xs" style={{ color: theme.palette.textMuted }}>
                    Phần ưu tiên ôn tập: <strong style={{ color: theme.palette.primary }}>{activeUserProfile.weakestSkill}</strong>
                  </p>
                </div>
                <TactileButton size="sm" variant="outline" onClick={() => setPage('scoreboard')}>
                  Xem Bảng điểm chi tiết
                </TactileButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <AnimatedProgressBar
                  value={activeUserProfile.tbDocHieuTN * 10}
                  label="Đọc hiểu Trắc nghiệm"
                  sublabel={`${activeUserProfile.tbDocHieuTN.toFixed(1)}/10`}
                />
                <AnimatedProgressBar
                  value={activeUserProfile.tbDocHieuTL * 10}
                  label="Đọc hiểu Tự luận"
                  sublabel={`${activeUserProfile.tbDocHieuTL.toFixed(1)}/10`}
                />
                <AnimatedProgressBar
                  value={activeUserProfile.tbNLXH * 10}
                  label="Viết NLXH"
                  sublabel={`${activeUserProfile.tbNLXH.toFixed(1)}/10`}
                />
                <AnimatedProgressBar
                  value={activeUserProfile.tbNLVH * 10}
                  label="Viết NLVH"
                  sublabel={`${activeUserProfile.tbNLVH.toFixed(1)}/10`}
                />
              </div>
            </StyledCard>
          </div>
        )}

        {page === 'practice' && (
          <LiteraturePracticeView
            exams={literatureExams}
            initialSubTab={practiceTab}
            activeExamId={activeLitExamId}
            submissions={submissions}
            appsScriptUrl={appsScriptUrl}
            studentId={activeUserProfile.id}
            onActiveExamChange={setCurrentLitExam}
            onExamTransformed={(updatedExam) => {
              setAppState((prev) =>
                prev
                  ? {
                      ...prev,
                      literatureExams: prev.literatureExams.map((e) =>
                        e.id === updatedExam.id ? updatedExam : e,
                      ),
                    }
                  : prev,
              );
              setCurrentLitExam(updatedExam);
            }}
            onOpenAiDesigner={(sec) => {
              setDesignerSection(sec);
              setDesignerOpen(true);
            }}
            onExitToList={() => setPage('home')}
            onRecordSubmission={handleRecordSubmission}
          />
        )}

        {page === 'dgnl' && (
          <DgnlPracticeView
            dgnlExams={dgnlExams}
            activeExamId={activeDgnlExamId}
            onActiveExamChange={setCurrentDgnlExam}
            onOpenAiDesigner={() => {
              setDesignerSection('DGNL');
              setDesignerOpen(true);
            }}
            onRecordSubmission={handleRecordSubmission}
          />
        )}

        {page === 'games' && (
          <GamesHubView
            defaultGrade={activeUserProfile.grade}
            onRecordSubmission={handleRecordSubmission}
          />
        )}

        {page === 'scoreboard' && (
          <ScoreboardView
            currentUser={activeUserProfile}
            leaderboard={leaderboard}
            submissions={submissions}
            onPracticeWeakness={(target) => {
              if (target === 'dgnl') {
                setPage('dgnl');
              } else if (target === 'games') {
                setPage('games');
              } else {
                setPracticeTab(target);
                setPage('practice');
              }
            }}
          />
        )}

        {page === 'themes' && <ThemeStoreView currentXp={activeUserProfile.xp} />}

        {page === 'teacher' && (
          <TeacherPortalView
            session={session}
            teacherSetupRequired={teacherSetupRequired}
            onOpenTeacherAuth={() => {
              setAuthModalRole('teacher');
              setAuthModalOpen(true);
            }}
            leaderboard={leaderboard}
            submissions={submissions}
            literatureExams={literatureExams}
            dgnlExams={dgnlExams}
            appsScriptUrl={appsScriptUrl}
            onSaveAppsScriptUrl={handleSaveAppsScriptUrl}
            onExamPublished={handleExamPublished}
            onLiteratureExamPublished={handleLiteratureExamPublished}
            onRefreshState={async () => {
              await loadState();
            }}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer
        className="hidden md:block border-t py-5 mt-8"
        style={{ borderColor: theme.palette.border }}
      >
        <div
          className="max-w-[1220px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 text-xs"
          style={{ color: theme.palette.textMuted }}
        >
          <span>Gia Sư Ngữ Văn THPT (GDPT 2018) · PWA sẵn sàng cài đặt &amp; đóng gói APK</span>
          <div className="flex items-center gap-4">
            <button onClick={() => setPage('themes')} className="hover:underline cursor-pointer">
              Đổi giao diện ({theme.name})
            </button>
            <button onClick={() => setPage('teacher')} className="hover:underline cursor-pointer">
              Cổng Giáo viên &amp; Mã nguồn
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile-First Bottom Navigation Bar (App-like thumb navigation, height 64px) */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t grid grid-cols-5"
        style={{
          backgroundColor: theme.isDark ? 'rgba(11, 17, 32, 0.96)' : 'rgba(255, 255, 255, 0.96)',
          borderColor: theme.palette.border,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {(
          [
            { id: 'home', label: 'Trang chủ', fullLabel: 'Trang chủ', icon: Home },
            { id: 'practice', label: 'Học tập', fullLabel: 'Học tập', icon: BookOpen },
            { id: 'dgnl', label: 'Đánh giá NL', fullLabel: 'Bài thi đánh giá năng lực quốc gia', icon: Compass },
            { id: 'games', label: 'Trò chơi', fullLabel: 'Trò chơi', icon: Gamepad2 },
            { id: 'scoreboard', label: 'Bảng điểm', fullLabel: 'Bảng điểm', icon: Trophy },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.fullLabel}
              aria-label={item.fullLabel}
              onClick={() => setPage(item.id)}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer min-h-[44px] px-0.5"
              style={{
                color: active ? theme.palette.primary : theme.palette.textMuted,
              }}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        initialRole={authModalRole}
        teacherSetupRequired={teacherSetupRequired}
        appsScriptUrl={appsScriptUrl}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <AiExamDesignerModal
        open={designerOpen}
        defaultGrade={activeUserProfile.grade}
        defaultSection={designerSection}
        onClose={() => setDesignerOpen(false)}
        onLiteratureExamCreated={handleAiLiteratureCreated}
        onDgnlExamCreated={handleAiDgnlCreated}
      />

      <IntroGuideModal
        open={introModalOpen}
        onClose={() => setIntroModalOpen(false)}
      />

      {page !== 'teacher' && <ThanDenDrawer context={thanDenContext} />}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SoundEffectsProvider>
        <MainAppShell />
      </SoundEffectsProvider>
    </ThemeProvider>
  );
}
