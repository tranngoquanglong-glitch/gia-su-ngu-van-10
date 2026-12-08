import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  Loader2,
  Lock,
  MessageSquareText,
  PenTool,
  RotateCcw,
  Send,
  Sparkles,
  TrendingUp,
  Unlock,
  Wand2,
} from 'lucide-react';
import type {
  CognitiveLevel,
  ExamSection,
  GradeLevel,
  GraduationExamReport,
  LiteratureExam,
  RubricCriterionScore,
  SkillCategory,
  SubmissionRecord,
} from '../../types/app.ts';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { useSoundEffects } from '../../utils/soundAndEffects.ts';
import { isValidAppsScriptUrl, postAppsScript } from '../../services/appsScriptClient.ts';
import { AnimatedProgressBar, StyledCard, TactileButton } from '../shared/ThemeWidgets.tsx';
import { CountdownTimer } from '../shared/CountdownTimer.tsx';
import { CelebrationBanner, FloatingPointsBadge } from '../shared/ScoreEffects.tsx';

type PracticeTabId = 'mcq' | 'short' | 'nlxh' | 'nlvh';

interface LiteraturePracticeViewProps {
  exams: LiteratureExam[];
  initialSubTab?: 'mcq' | 'short' | 'essay' | 'nlxh' | 'nlvh';
  activeExamId?: string;
  submissions?: SubmissionRecord[];
  appsScriptUrl?: string;
  studentId?: string;
  onActiveExamChange?: (exam: LiteratureExam) => void;
  onExamTransformed?: (exam: LiteratureExam) => void;
  onOpenAiDesigner?: (section: ExamSection) => void;
  onExitToList?: () => void;
  onRecordSubmission: (payload: {
    title: string;
    category: SkillCategory;
    score10: number;
    score4?: number;
    xpEarned: number;
    aiSummary: string;
    rubricBreakdown: RubricCriterionScore[];
    loiSaiChinh?: string;
  }) => Promise<void>;
}

const NLXH_200_CHECKLIST = [
  'Viết đúng hình thức MỘT đoạn văn hoàn chỉnh (không xuống dòng tách thành nhiều đoạn).',
  'Câu mở đoạn nêu trúng vấn đề nghị luận xã hội cần bàn luận.',
  'Giải thích ngắn gọn, chính xác khái niệm cốt lõi của vấn đề.',
  'Trình bày ít nhất 2 lí lẽ thuyết phục kết hợp 1 bằng chứng thực tế tiêu biểu.',
  'Áp dụng công thức lập luận: Bằng chứng -> Phân tích -> Ý nghĩa.',
  'Có ý phản đề/mở rộng ngắn gọn và rút ra bài học nhận thức – hành động.',
  'Đảm bảo dung lượng khoảng 200 chữ (không vượt quá giới hạn tối đa 300 chữ).',
  'Không mắc lỗi chính tả, diễn đạt cô đọng, giàu sức thuyết phục.',
];

const NLVH_600_CHECKLIST = [
  'Mở bài giới thiệu đúng tác giả, tác phẩm và vấn đề nghị luận trọng tâm.',
  'Khái quát được bối cảnh, mạch cảm xúc hoặc cốt truyện trước khi phân tích.',
  'Phân tích sâu giá trị nội dung gắn chặt với trích dẫn ngữ liệu chính xác.',
  'Chỉ rõ và phân tích tác dụng các tín hiệu nghệ thuật (thể loại, tu từ, hình ảnh, ngôn ngữ).',
  'Áp dụng công thức Bằng chứng (trích dẫn) -> Phân tích tín hiệu -> Ý nghĩa thẩm mĩ.',
  'Tránh kể lể hoặc diễn xuôi nội dung văn bản một cách khô khan.',
  'Có đoạn đánh giá khái quát đóng góp nghệ thuật và liên hệ mở rộng.',
  'Bố cục 3 phần cân đối, dung lượng khoảng 600 chữ (tối đa 800 chữ), đúng chính tả.',
];

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function trimToMaxWords(text: string, maxWords: number): string {
  const tokens = text.match(/\S+|\s+/g);
  if (!tokens) return '';
  let wordCount = 0;
  let result = '';
  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      if (wordCount < maxWords) {
        result += tok;
      }
    } else {
      if (wordCount >= maxWords) break;
      result += tok;
      wordCount += 1;
    }
  }
  return result.trimEnd();
}

function levelDisplayLabel(level?: CognitiveLevel): string {
  if (level === 'NhanBiet') return 'Nhận biết';
  if (level === 'VanDung') return 'Vận dụng';
  return 'Thông hiểu';
}

export function LiteraturePracticeView({
  exams,
  initialSubTab = 'mcq',
  activeExamId,
  submissions = [],
  appsScriptUrl = '',
  studentId = '',
  onActiveExamChange,
  onExamTransformed,
  onOpenAiDesigner,
  onExitToList,
  onRecordSubmission,
}: LiteraturePracticeViewProps) {
  const { theme } = useAppTheme();
  const { playCorrect, playWrong, playVictory, playSendOrSubmit } = useSoundEffects();

  const [gradeFilter, setGradeFilter] = useState<'ALL' | GradeLevel>('ALL');
  const [showExamPicker, setShowExamPicker] = useState(true);
  const filteredExams = useMemo(
    () => (gradeFilter === 'ALL' ? exams : exams.filter((e) => (e.grade ?? '10') === gradeFilter)),
    [exams, gradeFilter],
  );

  const [selectedExamId, setSelectedExamId] = useState<string>(activeExamId || exams[0]?.id || '');
  const selectedExam = useMemo(
    () =>
      filteredExams.find((e) => e.id === selectedExamId) ??
      exams.find((e) => e.id === selectedExamId) ??
      filteredExams[0] ??
      exams[0],
    [exams, filteredExams, selectedExamId],
  );

  const resolveTab = (tab: LiteraturePracticeViewProps['initialSubTab']): PracticeTabId => {
    if (tab === 'mcq' || tab === 'short' || tab === 'nlxh' || tab === 'nlvh') return tab;
    if (tab === 'essay') return 'nlvh';
    return 'mcq';
  };

  const [subTab, setSubTab] = useState<PracticeTabId>(() => resolveTab(initialSubTab));

  useEffect(() => {
    setSubTab(resolveTab(initialSubTab));
  }, [initialSubTab]);

  useEffect(() => {
    if (activeExamId) {
      setSelectedExamId(activeExamId);
      setGradeFilter('ALL');
      setShowExamPicker(true);
    }
  }, [activeExamId]);

  useEffect(() => {
    if (selectedExam) {
      onActiveExamChange?.(selectedExam);
    }
  }, [selectedExam, onActiveExamChange]);

  // Auto-transform any imported/custom exam lacking 10 MCQs + 5 SA + NLXH 200w + NLVH 600w
  const [transformingId, setTransformingId] = useState<string | null>(null);
  const [transformError, setTransformError] = useState<string | null>(null);
  const transformedAttemptRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!selectedExam) return;
    const needsUpgrade =
      selectedExam.mcqQuestions.length < 10 ||
      selectedExam.shortAnswerQuestions.length < 5 ||
      !selectedExam.nlxhPrompt?.prompt ||
      !selectedExam.nlvhPrompt?.prompt;
    if (!needsUpgrade || transformedAttemptRef.current.has(selectedExam.id)) return;

    transformedAttemptRef.current.add(selectedExam.id);
    setTransformingId(selectedExam.id);
    setTransformError(null);

    fetch('/api/ai/transform-exam-gdpt2018', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exam: selectedExam }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && data?.exam) {
          onExamTransformed?.(data.exam as LiteratureExam);
        } else if (!res.ok) {
          setTransformError(data?.error || 'Không thể tự động bổ sung câu hỏi cho đề này.');
        }
      })
      .catch(() => {
        setTransformError('Kết nối AI tạm gián đoạn khi chuẩn hóa đề 2018.');
      })
      .finally(() => {
        setTransformingId((prev) => (prev === selectedExam.id ? null : prev));
      });
  }, [selectedExam, onExamTransformed]);

  // Exam Workspace Answers (All 4 parts kept cleanly together in 1 unified graduation exam attempt)
  const [mcqViewMode, setMcqViewMode] = useState<'sheet' | 'focus'>('sheet');
  const [focusMcqIndex, setFocusMcqIndex] = useState(0);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});

  // Essays with HARD word caps (300 words for NLXH 200w, 800 words for NLVH 600w)
  const [nlxhText, setNlxhText] = useState('');
  const [nlxhCapWarning, setNlxhCapWarning] = useState(false);
  const [nlvhText, setNlvhText] = useState('');
  const [nlvhCapWarning, setNlvhCapWarning] = useState(false);

  // Checklists & Socratic Assistant
  const [showChecklist, setShowChecklist] = useState(true);
  const [nlxhChecked, setNlxhChecked] = useState<Record<number, boolean>>({});
  const [nlvhChecked, setNlvhChecked] = useState<Record<number, boolean>>({});
  const [showSocratic, setShowSocratic] = useState(false);
  const [socraticMessages, setSocraticMessages] = useState<
    Array<{ role: 'user' | 'ai'; text: string; isError?: boolean }>
  >([]);
  const [socraticInput, setSocraticInput] = useState('');
  const [socraticLoading, setSocraticLoading] = useState(false);
  const socraticListRef = useRef<HTMLDivElement | null>(null);

  // Unified Graduation Exam Submission & 5-Part Report State
  const [submitting, setSubmitting] = useState(false);
  const [gradingStageText, setGradingStageText] = useState('');
  const [gradingProgressPct, setGradingProgressPct] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [examReport, setExamReport] = useState<GraduationExamReport | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [scoreBurstKey, setScoreBurstKey] = useState(0);
  const [celebrationInfo, setCelebrationInfo] = useState<{
    title: string;
    subtitle: string;
    score10: number;
  } | null>(null);

  const reportAnchorRef = useRef<HTMLDivElement | null>(null);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (socraticListRef.current) {
      socraticListRef.current.scrollTop = socraticListRef.current.scrollHeight;
    }
  }, [socraticMessages, socraticLoading]);

  if (!selectedExam) return null;

  const examSubmitted = Boolean(examReport);
  const mcqList = selectedExam.mcqQuestions;
  const saList = selectedExam.shortAnswerQuestions.slice(0, 5);
  const nlxhPrompt = selectedExam.nlxhPrompt ?? {
    id: `${selectedExam.id}-nlxh-200`,
    type: 'NLXH' as const,
    title: 'Viết đoạn văn nghị luận xã hội 200 chữ',
    prompt: selectedExam.essayPrompt.prompt,
    maxPoints: 2.0,
    keyPoints: selectedExam.essayPrompt.keyPoints,
  };
  const nlvhPrompt = selectedExam.nlvhPrompt ?? {
    id: `${selectedExam.id}-nlvh-600`,
    type: 'NLVH' as const,
    title: 'Viết bài văn nghị luận văn học 600 chữ',
    prompt: selectedExam.essayPrompt.prompt,
    excerpt: selectedExam.essayPrompt.excerpt,
    maxPoints: 4.0,
    keyPoints: selectedExam.essayPrompt.keyPoints,
  };

  const nlxhWordCount = countWords(nlxhText);
  const nlvhWordCount = countWords(nlvhText);
  const mcqAnsweredCount = mcqList.filter((q) => Boolean(mcqAnswers[q.id])).length;
  const saAnsweredCount = saList.filter((q) => (shortAnswers[q.id] || '').trim().length > 0).length;

  const resetAttempt = () => {
    setMcqAnswers({});
    setFocusMcqIndex(0);
    setShortAnswers({});
    setNlxhText('');
    setNlxhCapWarning(false);
    setNlvhText('');
    setNlvhCapWarning(false);
    setNlxhChecked({});
    setNlvhChecked({});
    setSubmitError(null);
    setExamReport(null);
    setSavedNotice(null);
    setCelebrationInfo(null);
    setSocraticMessages([]);
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectExam = (id: string) => {
    setSelectedExamId(id);
    setMcqAnswers({});
    setFocusMcqIndex(0);
    setShortAnswers({});
    setNlxhText('');
    setNlxhCapWarning(false);
    setNlvhText('');
    setNlvhCapWarning(false);
    setNlxhChecked({});
    setNlvhChecked({});
    setSubmitError(null);
    setExamReport(null);
    setSavedNotice(null);
    setCelebrationInfo(null);
    setSocraticMessages([]);
    setShowExamPicker(true);
  };

  const handleNlxhChange = (rawNext: string) => {
    if (examSubmitted) return;
    const nextWords = countWords(rawNext);
    if (nextWords > 300) {
      if (nextWords <= nlxhWordCount) {
        setNlxhText(rawNext);
        setNlxhCapWarning(nextWords >= 300);
        return;
      }
      setNlxhText(trimToMaxWords(rawNext, 300));
      setNlxhCapWarning(true);
      return;
    }
    setNlxhText(rawNext);
    setNlxhCapWarning(nextWords >= 300);
  };

  const handleNlvhChange = (rawNext: string) => {
    if (examSubmitted) return;
    const nextWords = countWords(rawNext);
    if (nextWords > 800) {
      if (nextWords <= nlvhWordCount) {
        setNlvhText(rawNext);
        setNlvhCapWarning(nextWords >= 800);
        return;
      }
      setNlvhText(trimToMaxWords(rawNext, 800));
      setNlvhCapWarning(true);
      return;
    }
    setNlvhText(rawNext);
    setNlvhCapWarning(nextWords >= 800);
  };

  const handleAskSocratic = async (
    essayType: 'NLXH' | 'NLVH',
    customText?: string,
    event?: React.MouseEvent<HTMLElement>,
  ) => {
    const msg = (customText ?? socraticInput).trim();
    if (!msg || socraticLoading) return;
    playSendOrSubmit(event);
    const nextHistory = [...socraticMessages.filter((m) => !m.isError), { role: 'user' as const, text: msg }];
    setSocraticMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setSocraticInput('');
    setSocraticLoading(true);
    try {
      const res = await fetch('/api/ai/socratic-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          essayType,
          prompt: essayType === 'NLXH' ? nlxhPrompt.prompt : nlvhPrompt.prompt,
          draftText: essayType === 'NLXH' ? nlxhText : nlvhText,
          history: nextHistory,
          message: msg,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể kết nối Gia sư AI.');
      const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
      if (!reply) throw new Error('Gia sư AI chưa trả về nội dung gợi mở. Vui lòng thử lại.');
      setSocraticMessages((prev) => [...prev, { role: 'ai', text: reply }]);
    } catch (err) {
      setSocraticMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: err instanceof Error ? err.message : 'Gia sư AI tạm bận, thử lại sau ít giây nhé.',
          isError: true,
        },
      ]);
    } finally {
      setSocraticLoading(false);
    }
  };

  const handleSubmitFullGraduationExam = async (event?: React.MouseEvent<HTMLElement>) => {
    if (submitting || examSubmitted) return;
    if (mcqAnsweredCount === 0 && saAnsweredCount === 0 && !nlxhText.trim() && !nlvhText.trim()) {
      setSubmitError('Bạn chưa trả lời câu hỏi nào. Hãy hoàn thành ít nhất một phần trước khi bấm Nộp bài nhé!');
      playWrong();
      return;
    }

    playSendOrSubmit(event);
    setSubmitting(true);
    setSubmitError(null);
    setSavedNotice(null);
    setGradingProgressPct(18);
    setGradingStageText('Đang tổng hợp ngữ liệu & toàn bộ 4 phần bài làm...');

    const stageTimer1 = window.setTimeout(() => {
      setGradingProgressPct(48);
      setGradingStageText('Giám khảo AI đang đối chiếu ngữ nghĩa 5 câu Đọc hiểu Tự luận (4,0 điểm)...');
    }, 1100);
    const stageTimer2 = window.setTimeout(() => {
      setGradingProgressPct(78);
      setGradingStageText('Đang chấm Rubric Bộ GD&ĐT cho Đoạn 200 chữ (2,0đ), Bài 600 chữ (4,0đ) & lập 5 phần báo cáo...');
    }, 2600);

    try {
      const res = await fetch('/api/ai/grade-graduation-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam: selectedExam,
          mcqAnswers,
          shortAnswers,
          nlxhText,
          nlvhText,
          previousSubmissions: submissions,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.report) {
        throw new Error(data?.error || 'Hệ thống AI chưa thể hoàn tất chấm điểm. Vui lòng thử lại.');
      }

      const report = data.report as GraduationExamReport;
      setGradingProgressPct(96);
      setGradingStageText('Đang lưu kết quả & đồng bộ lên hệ thống Giáo viên...');
      setExamReport(report);

      const xpEarned = Math.max(80, Math.round(report.scores.total10 * 28 + report.scores.mcqCorrectCount * 5));
      const mainWeakness =
        report.analysis.limitations[0] ||
        `Cần củng cố ${report.learningProgressMatrix.slice().sort((a, b) => a.currentScore - b.currentScore)[0]?.skillLabel || 'kỹ năng làm bài'}`;

      // Record unified scores to local server state
      const docHieuTL10 = Number(((report.scores.docHieuTuLuan / 4.0) * 10).toFixed(2));
      const nlxh10 = Number(((report.scores.nlxh200 / 2.0) * 10).toFixed(2));
      const nlvh10 = Number(((report.scores.nlvh600 / 4.0) * 10).toFixed(2));

      await onRecordSubmission({
        title: `Đề Tốt nghiệp 2018 — ${selectedExam.passageTitle.slice(0, 42)}`,
        category: 'NLVH',
        score10: report.scores.total10,
        score4: report.scores.nlvh600,
        xpEarned,
        aiSummary: `Tổng ${report.scores.total10.toFixed(2)}/10 (ĐH Tự luận ${report.scores.docHieuTuLuan.toFixed(2)}/4 · Đoạn 200 chữ ${report.scores.nlxh200.toFixed(2)}/2 · Bài 600 chữ ${report.scores.nlvh600.toFixed(2)}/4 · Bổ trợ TN ${report.scores.mcqCorrectCount}/${report.scores.mcqTotalCount}). ${report.analysis.overallSummary}`,
        rubricBreakdown: [
          {
            name: 'Đọc hiểu tự luận (4,0 điểm)',
            score: report.scores.docHieuTuLuan,
            maxScore: 4.0,
            comment: `${report.scores.shortAnswerDetails.filter((s) => s.earnedPoints > 0).length}/${report.scores.shortAnswerDetails.length} câu đạt điểm.`,
          },
          {
            name: 'Viết đoạn văn NLXH 200 chữ (2,0 điểm)',
            score: report.scores.nlxh200,
            maxScore: 2.0,
            comment: `Quy đổi: ${nlxh10}/10 điểm.`,
          },
          {
            name: 'Viết bài văn NLVH 600 chữ (4,0 điểm)',
            score: report.scores.nlvh600,
            maxScore: 4.0,
            comment: `Quy đổi: ${nlvh10}/10 điểm.`,
          },
          {
            name: 'Bổ trợ Đọc hiểu trắc nghiệm',
            score: report.scores.mcqCorrectCount,
            maxScore: Math.max(1, report.scores.mcqTotalCount),
            comment: `Đúng ${report.scores.mcqCorrectCount}/${report.scores.mcqTotalCount} câu (${report.scores.mcqBonus10}/10).`,
          },
        ],
        loiSaiChinh: mainWeakness.slice(0, 150),
      });

      // Mirror extra skill records for DocHieuTN, DocHieuTL, NLXH if completed so dashboard averages update accurately
      const extraSyncs: Array<{ title: string; category: SkillCategory; score10: number; score4?: number }> = [];
      if (mcqAnsweredCount > 0) {
        extraSyncs.push({
          title: `Đọc hiểu trắc nghiệm — ${selectedExam.passageTitle.slice(0, 38)}`,
          category: 'DocHieuTN',
          score10: report.scores.mcqBonus10,
        });
      }
      if (saAnsweredCount > 0) {
        extraSyncs.push({
          title: `Đọc hiểu tự luận — ${selectedExam.passageTitle.slice(0, 38)}`,
          category: 'DocHieuTL',
          score10: docHieuTL10,
        });
      }
      if (nlxhText.trim()) {
        extraSyncs.push({
          title: `Đoạn NLXH 200 chữ — ${selectedExam.passageTitle.slice(0, 36)}`,
          category: 'NLXH',
          score10: nlxh10,
          score4: Number((report.scores.nlxh200 * 2).toFixed(2)),
        });
      }

      for (const ex of extraSyncs) {
        await fetch('/api/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...ex,
            xpEarned: 25,
            aiSummary: report.analysis.overallSummary.slice(0, 300),
            rubricBreakdown: [],
            loi_sai_chinh: mainWeakness.slice(0, 140),
          }),
        }).catch(() => {});
      }

      // Sync complete 2018 Graduation Exam breakdown directly to Google Apps Script (text/plain CORS-safe)
      if (isValidAppsScriptUrl(appsScriptUrl)) {
        postAppsScript(
          'submit_result',
          {
            userId: studentId,
            id_hoc_sinh: studentId,
            title: `Đề 2018: ${selectedExam.title.slice(0, 90)}`,
            PhanHe: 'TotNghiep2018',
            category: 'NLVH',
            score10: report.scores.total10,
            docHieuTuLuan: report.scores.docHieuTuLuan,
            nlxh200: report.scores.nlxh200,
            nlvh600: report.scores.nlvh600,
            mcqBonus10: report.scores.mcqBonus10,
            xpEarned,
            aiSummary: report.analysis.overallSummary,
            loi_sai_chinh: mainWeakness.slice(0, 140),
          },
          appsScriptUrl,
        ).catch(() => {});
      }

      setGradingProgressPct(100);
      if (report.scores.total10 >= 7.5) {
        playVictory();
        setCelebrationInfo({
          title: 'Hoàn thành xuất sắc Đề thi Tốt nghiệp THPT!',
          subtitle: `Tổng điểm ${report.scores.total10.toFixed(2)}/10 · Phần bổ trợ Trắc nghiệm ${report.scores.mcqCorrectCount}/${report.scores.mcqTotalCount} câu · +${xpEarned} XP`,
          score10: report.scores.total10,
        });
      } else {
        playCorrect();
        setScoreBurstKey((k) => k + 1);
      }

      setSavedNotice(
        `Đã nộp bài & đồng bộ báo cáo 5 phần (${report.scores.total10.toFixed(2)}/10 điểm) · Đáp án chuẩn đã được mở khóa!`,
      );
      window.setTimeout(() => {
        reportAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Không thể hoàn tất chấm điểm. Bạn có thể bấm "Nộp bài & Chấm điểm AI" để thử lại.',
      );
      playWrong();
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: PracticeTabId; label: string; badge: string }> = [
    {
      id: 'mcq',
      label: 'Đọc hiểu trắc nghiệm',
      badge: `${mcqAnsweredCount}/${mcqList.length}`,
    },
    {
      id: 'short',
      label: 'Đọc hiểu tự luận',
      badge: `${saAnsweredCount}/${saList.length}`,
    },
    {
      id: 'nlxh',
      label: 'Viết đoạn văn nghị luận xã hội 200 chữ',
      badge: `${nlxhWordCount}/300`,
    },
    {
      id: 'nlvh',
      label: 'Viết bài văn nghị luận văn học 600 chữ',
      badge: `${nlvhWordCount}/800`,
    },
  ];

  return (
    <div ref={topAnchorRef} className="space-y-6">
      {/* Top Header + Exam Structure Descriptor */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Học tập Ngữ văn · Chuẩn Đề Tốt nghiệp THPT 2018
          </h1>
          <p className="text-sm mt-1" style={{ color: theme.palette.textMuted }}>
            Thang 10,0 điểm (Đọc hiểu tự luận 4,0đ · Đoạn nghị luận xã hội 200 chữ 2,0đ · Bài nghị luận văn học 600 chữ 4,0đ) + Phần bổ trợ Đọc hiểu trắc nghiệm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TactileButton
            size="sm"
            variant="outline"
            onClick={() => setShowExamPicker((v) => !v)}
          >
            <Layers className="w-4 h-4" />
            {showExamPicker ? 'Thu gọn kho đề' : `Chọn đề (${exams.length})`}
          </TactileButton>
          {onOpenAiDesigner && (
            <TactileButton
              size="sm"
              variant="secondary"
              onClick={() =>
                onOpenAiDesigner(subTab === 'nlxh' ? 'NLXH' : subTab === 'nlvh' ? 'NLVH' : 'DocHieu')
              }
            >
              <Wand2 className="w-4 h-4" />
              AI Thiết kế đề mới
            </TactileButton>
          )}
        </div>
      </div>

      {/* Grade Filter & Exam Picker */}
      {showExamPicker && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', '10', '11', '12'] as const).map((g) => {
              const active = gradeFilter === g;
              return (
                <button
                  key={g}
                  onClick={() => setGradeFilter(g)}
                  className="px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    borderRadius: `${theme.radius.input}px`,
                    backgroundColor: active ? theme.palette.primary : theme.palette.surface,
                    color:
                      active
                        ? theme.id === 'lien_quan'
                          ? '#0B1120'
                          : '#FFFFFF'
                        : theme.palette.textMuted,
                    border: `1px solid ${active ? theme.palette.primary : theme.palette.border}`,
                  }}
                >
                  {g === 'ALL' ? `Tất cả (${exams.length})` : `Khối ${g}`}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredExams.map((exam, idx) => {
              const isSelected = exam.id === selectedExam.id;
              return (
                <button
                  key={exam.id}
                  onClick={() => handleSelectExam(exam.id)}
                  className="text-left p-3.5 transition-all cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? theme.palette.surface : theme.palette.surfaceAlt,
                    border: `${isSelected ? '2px' : '1px'} solid ${isSelected ? theme.palette.primary : theme.palette.border}`,
                    borderRadius: `${theme.radius.card}px`,
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-2 text-xs mb-1"
                    style={{ color: theme.palette.textMuted }}
                  >
                    <span
                      className="font-tabular font-semibold"
                      style={{ color: isSelected ? theme.palette.primary : theme.palette.textMuted }}
                    >
                      Khối {exam.grade ?? '10'} · Đề {idx + 1}
                    </span>
                    {exam.isNew ? (
                      <span className="font-bold" style={{ color: theme.palette.primary }}>
                        MỚI
                      </span>
                    ) : (
                      <span className="truncate">{exam.genre}</span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold line-clamp-2 leading-snug">
                    {exam.passageTitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Auto-Upgrade Notice for Synced / Custom Exams */}
      {transformingId === selectedExam.id && (
        <div
          className="px-4 py-3 text-xs font-semibold flex items-center gap-2.5"
          style={{
            backgroundColor: theme.palette.surfaceAlt,
            border: `1px solid ${theme.palette.primary}`,
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: theme.palette.primary }} />
          <span>
            Đang chuẩn hóa đề thi theo ma trận Tốt nghiệp THPT 2018 (tối thiểu 10 câu Đọc hiểu trắc nghiệm + 5 câu Đọc hiểu tự luận + Đoạn 200 chữ + Bài 600 chữ)...
          </span>
        </div>
      )}
      {transformError && (
        <div className="px-4 py-2.5 text-xs flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{transformError}</span>
        </div>
      )}

      {/* Unified 120-Minute Exam Timer + Security Lock Status */}
      <div className="space-y-3">
        <CountdownTimer
          defaultSeconds={7200}
          presetMinutes={[30, 60, 120]}
          resetKey={selectedExam.id}
          label="Đồng hồ thi chuẩn 120 phút (GDPT 2018)"
          stopped={examSubmitted}
        />

        <div
          className="px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: theme.palette.surfaceAlt,
            border: `1px solid ${theme.palette.border}`,
            borderRadius: `${theme.radius.input}px`,
            color: theme.palette.textMuted,
          }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            {examSubmitted ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                <strong className="text-emerald-700 dark:text-emerald-400">
                  Đã nộp bài: Đáp án chuẩn &amp; Hướng dẫn chấm đã được mở khóa để đối chiếu.
                </strong>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" style={{ color: theme.palette.primary }} />
                <span>
                  Chế độ làm bài nghiêm túc: Đáp án &amp; hướng dẫn chấm được khóa tuyệt đối cho đến khi bạn bấm{' '}
                  <strong style={{ color: theme.palette.text }}>Nộp bài &amp; Chấm điểm AI</strong>.
                </span>
              </>
            )}
          </span>
          <span className="font-tabular font-semibold" style={{ color: theme.palette.primary }}>
            {mcqAnsweredCount}/{mcqList.length} TN · {saAnsweredCount}/{saList.length} TL · {nlxhWordCount} chữ NLXH · {nlvhWordCount} chữ NLVH
          </span>
        </div>
      </div>

      {/* Exact 4 Sub-Tabs Bar (No Abbreviations) */}
      <div
        className="flex flex-wrap items-stretch gap-1.5 p-1.5"
        style={{
          backgroundColor: theme.palette.surfaceAlt,
          borderRadius: `${theme.radius.card}px`,
          border: `1px solid ${theme.palette.border}`,
        }}
      >
        {tabs.map((tab, idx) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="flex-1 min-w-[200px] px-3 py-2.5 text-left transition-all cursor-pointer flex items-center justify-between gap-2"
              style={{
                borderRadius: `${Math.max(8, theme.radius.button - 2)}px`,
                backgroundColor: active ? theme.palette.surface : 'transparent',
                color: active ? theme.palette.primary : theme.palette.textMuted,
                border: `1px solid ${active ? theme.palette.primary : 'transparent'}`,
                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <span className="text-xs font-semibold leading-snug">
                <span className="opacity-70 mr-1">{idx + 1}.</span>
                {tab.label}
              </span>
              <span
                className="font-tabular text-[11px] font-bold px-2 py-0.5 shrink-0"
                style={{
                  backgroundColor: active ? theme.palette.primary : theme.palette.surface,
                  color: active ? (theme.id === 'lien_quan' ? '#0B1120' : '#FFFFFF') : theme.palette.textMuted,
                  borderRadius: `${theme.radius.input}px`,
                }}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {celebrationInfo && (
        <CelebrationBanner
          title={celebrationInfo.title}
          subtitle={celebrationInfo.subtitle}
          score10={celebrationInfo.score10}
          onClose={() => setCelebrationInfo(null)}
        />
      )}

      {savedNotice && (
        <div
          className="flex items-center justify-between gap-2.5 px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
            color: theme.isDark ? '#6EE7B7' : '#065F46',
            border: `1px solid ${theme.isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0'}`,
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
          <FloatingPointsBadge burstKey={scoreBurstKey} label="+XP" />
        </div>
      )}

      {/* Two-Zone Exam Sandbox (Sticky Passage Left + 4-Part Workspace Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Literary Passage */}
        <StyledCard className="lg:col-span-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
              {selectedExam.sourceLabel}
            </div>
            {selectedExam.pdfAssetPath && (
              <a
                href={selectedExam.pdfAssetPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline whitespace-nowrap shrink-0"
                style={{ color: theme.palette.primary }}
              >
                <FileText className="w-3.5 h-3.5" />
                Đề PDF gốc
              </a>
            )}
          </div>
          <h2 className="font-theme-heading text-lg font-bold mb-3 leading-snug">
            {selectedExam.passageTitle}
          </h2>
          <div
            className="font-literary text-[15px] leading-relaxed whitespace-pre-line max-h-[560px] overflow-y-auto pr-2"
            style={{ color: theme.palette.text }}
          >
            {selectedExam.passageText}
          </div>
          {selectedExam.passageFootnote && (
            <p
              className="text-xs italic mt-4 pt-3 border-t"
              style={{ color: theme.palette.textMuted, borderColor: theme.palette.border }}
            >
              {selectedExam.passageFootnote}
            </p>
          )}
        </StyledCard>

        {/* Right Zone: Active Exam Tab */}
        <div className="lg:col-span-7 space-y-5">
          {/* =============================================================== */}
          {/* TAB 1: ĐỌC HIỂU TRẮC NGHIỆM (PHẦN BỔ TRỢ >= 10 CÂU, KHÔNG LỘ) */}
          {/* =============================================================== */}
          {subTab === 'mcq' && (
            <StyledCard>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.palette.primary }}>
                    Phần bổ trợ · Thang điểm riêng
                  </div>
                  <h3 className="font-theme-heading text-lg font-bold">
                    Đọc hiểu trắc nghiệm ({mcqList.length} câu · 3 mức độ nhận thức)
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                    Chọn đáp án A/B/C/D cho từng câu. Đáp án và giải thích chỉ mở khóa sau khi bấm Nộp bài.
                  </p>
                </div>

                {mcqList.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <TactileButton
                      size="sm"
                      variant={mcqViewMode === 'sheet' ? 'primary' : 'outline'}
                      onClick={() => setMcqViewMode('sheet')}
                    >
                      Toàn bộ {mcqList.length} câu
                    </TactileButton>
                    <TactileButton
                      size="sm"
                      variant={mcqViewMode === 'focus' ? 'primary' : 'outline'}
                      onClick={() => setMcqViewMode('focus')}
                    >
                      Từng câu một
                    </TactileButton>
                  </div>
                )}
              </div>

              {mcqList.length === 0 ? (
                <div className="py-8 text-center text-sm" style={{ color: theme.palette.textMuted }}>
                  Đang khởi tạo tối thiểu 10 câu Đọc hiểu trắc nghiệm cho đề thi này...
                </div>
              ) : mcqViewMode === 'focus' ? (
                (() => {
                  const q = mcqList[focusMcqIndex] ?? mcqList[0];
                  const picked = mcqAnswers[q.id];
                  return (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold" style={{ color: theme.palette.primary }}>
                          Câu {q.number}/{mcqList.length} · Mức độ: {levelDisplayLabel(q.level)}
                        </span>
                        <span className="font-tabular" style={{ color: theme.palette.textMuted }}>
                          Đã chọn {mcqAnsweredCount}/{mcqList.length}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {mcqList.map((item, idx) => {
                          const isCurrent = idx === focusMcqIndex;
                          const isAnswered = Boolean(mcqAnswers[item.id]);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setFocusMcqIndex(idx)}
                              className="w-8 h-8 text-xs font-tabular font-bold cursor-pointer transition-colors"
                              style={{
                                borderRadius: `${theme.radius.input}px`,
                                backgroundColor: isCurrent
                                  ? theme.palette.primary
                                  : isAnswered
                                    ? theme.palette.surfaceAlt
                                    : theme.palette.surface,
                                color: isCurrent
                                  ? theme.id === 'lien_quan'
                                    ? '#0B1120'
                                    : '#FFFFFF'
                                  : isAnswered
                                    ? theme.palette.primary
                                    : theme.palette.textMuted,
                                border: `1px solid ${isCurrent || isAnswered ? theme.palette.primary : theme.palette.border}`,
                              }}
                            >
                              {item.number}
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-base font-semibold leading-relaxed pt-1">
                        Câu {q.number}. {q.question}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {q.options.map((opt) => {
                          const isPicked = picked === opt.key;
                          const isCorrect = opt.key === q.correctKey;
                          let borderCol = theme.palette.borderStrong;
                          let bgCol = theme.palette.surface;
                          if (examSubmitted) {
                            if (isCorrect) {
                              borderCol = '#10B981';
                              bgCol = theme.isDark ? 'rgba(16,185,129,0.18)' : '#ECFDF5';
                            } else if (isPicked && !isCorrect) {
                              borderCol = '#EF4444';
                              bgCol = theme.isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2';
                            }
                          } else if (isPicked) {
                            borderCol = theme.palette.primary;
                            bgCol = theme.palette.surfaceAlt;
                          }
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={examSubmitted}
                              onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                              className="text-left p-3.5 text-sm transition-all cursor-pointer disabled:cursor-default"
                              style={{
                                borderRadius: `${theme.radius.input}px`,
                                border: `1.5px solid ${borderCol}`,
                                backgroundColor: bgCol,
                              }}
                            >
                              <span className="font-tabular font-bold mr-2">{opt.key}.</span>
                              <span>{opt.text}</span>
                            </button>
                          );
                        })}
                      </div>

                      {examSubmitted && (
                        <div
                          className="p-3.5 text-xs leading-relaxed"
                          style={{
                            backgroundColor: theme.palette.surfaceAlt,
                            borderRadius: `${theme.radius.input}px`,
                            border: `1px solid ${theme.palette.border}`,
                          }}
                        >
                          <div className="font-bold mb-1" style={{ color: picked === q.correctKey ? '#059669' : '#DC2626' }}>
                            Đáp án đúng: {q.correctKey} {picked === q.correctKey ? '· Bạn làm chính xác!' : ''}
                          </div>
                          <p style={{ color: theme.palette.textMuted }}>{q.explanation}</p>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2">
                        <TactileButton
                          size="sm"
                          variant="outline"
                          disabled={focusMcqIndex <= 0}
                          onClick={() => setFocusMcqIndex((i) => Math.max(0, i - 1))}
                        >
                          Câu trước
                        </TactileButton>
                        {focusMcqIndex < mcqList.length - 1 ? (
                          <TactileButton
                            size="sm"
                            onClick={() => setFocusMcqIndex((i) => Math.min(mcqList.length - 1, i + 1))}
                          >
                            Câu tiếp theo
                          </TactileButton>
                        ) : (
                          <TactileButton size="sm" variant="secondary" onClick={() => setSubTab('short')}>
                            Sang phần Đọc hiểu tự luận →
                          </TactileButton>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-5">
                  {mcqList.map((q) => {
                    const picked = mcqAnswers[q.id];
                    return (
                      <div
                        key={q.id}
                        className="pb-5 border-b last:border-b-0 last:pb-0"
                        style={{ borderColor: theme.palette.border }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[11px] font-semibold" style={{ color: theme.palette.primary }}>
                            Mức độ: {levelDisplayLabel(q.level)}
                          </span>
                          {picked && !examSubmitted && (
                            <span className="text-[11px] font-medium" style={{ color: theme.palette.textMuted }}>
                              Đã chọn: {picked}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold mb-3 leading-relaxed">
                          Câu {q.number}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {q.options.map((opt) => {
                            const isPicked = picked === opt.key;
                            const isCorrect = opt.key === q.correctKey;
                            let borderCol = theme.palette.border;
                            let bgCol = theme.palette.surfaceAlt;
                            if (examSubmitted) {
                              if (isCorrect) {
                                borderCol = '#10B981';
                                bgCol = theme.isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5';
                              } else if (isPicked && !isCorrect) {
                                borderCol = '#EF4444';
                                bgCol = theme.isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2';
                              }
                            } else if (isPicked) {
                              borderCol = theme.palette.primary;
                              bgCol = theme.palette.surface;
                            }
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                disabled={examSubmitted}
                                onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                                className="text-left px-3.5 py-2.5 text-sm transition-all cursor-pointer disabled:cursor-default"
                                style={{
                                  borderRadius: `${theme.radius.input}px`,
                                  border: `1.5px solid ${borderCol}`,
                                  backgroundColor: bgCol,
                                }}
                              >
                                <span className="font-tabular font-bold mr-2">{opt.key}.</span>
                                <span>{opt.text}</span>
                              </button>
                            );
                          })}
                        </div>
                        {examSubmitted && (
                          <p className="text-xs mt-2.5 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                            <strong style={{ color: picked === q.correctKey ? '#059669' : '#DC2626' }}>
                              Đáp án đúng: {q.correctKey} ·{' '}
                            </strong>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  <div className="flex justify-end pt-2">
                    <TactileButton size="sm" variant="secondary" onClick={() => setSubTab('short')}>
                      Tiếp tục: Đọc hiểu tự luận (4,0đ) →
                    </TactileButton>
                  </div>
                </div>
              )}
            </StyledCard>
          )}

          {/* =============================================================== */}
          {/* TAB 2: ĐỌC HIỂU TỰ LUẬN (5 CÂU = 4,0 ĐIỂM, KHÓA HƯỚNG DẪN CHẤM) */}
          {/* =============================================================== */}
          {subTab === 'short' && (
            <StyledCard>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.palette.primary }}>
                    Phần I · 4,0 / 10,0 điểm
                  </div>
                  <h3 className="font-theme-heading text-lg font-bold">
                    Đọc hiểu tự luận (5 câu hỏi chuẩn ma trận 2018)
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                    Hoàn thành lần lượt 5 câu hỏi (Nhận biết 0,5đ · 0,5đ · Thông hiểu 1,0đ · 1,0đ · Vận dụng 1,0đ). Không giới hạn diễn đạt học thuộc — AI chấm theo ngữ nghĩa.
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                {saList.map((q, idx) => {
                  const ans = shortAnswers[q.id] || '';
                  const gradedDetail = examReport?.scores.shortAnswerDetails.find(
                    (d) => d.questionId === q.id || d.number === q.number,
                  );
                  return (
                    <div
                      key={q.id}
                      className="p-4 space-y-3"
                      style={{
                        backgroundColor: theme.palette.surfaceAlt,
                        borderRadius: `${theme.radius.input}px`,
                        border: `1px solid ${theme.palette.border}`,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold" style={{ color: theme.palette.primary }}>
                          Câu {q.number || idx + 1} · {levelDisplayLabel(q.level)}
                        </span>
                        <span className="font-tabular font-semibold" style={{ color: theme.palette.textMuted }}>
                          Tối đa {q.maxPoints.toFixed(1)} điểm
                        </span>
                      </div>

                      <p className="text-sm font-semibold leading-relaxed">{q.question}</p>

                      <textarea
                        rows={idx >= 2 ? 4 : 3}
                        disabled={examSubmitted}
                        value={ans}
                        onChange={(e) =>
                          setShortAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Nhập câu trả lời bằng ngôn ngữ hiểu của bạn..."
                        className="w-full p-3 text-sm leading-relaxed focus:outline-none overflow-y-auto disabled:opacity-80"
                        style={{
                          backgroundColor: theme.palette.surface,
                          color: theme.palette.text,
                          border: `1.5px solid ${theme.palette.borderStrong}`,
                          borderRadius: `${theme.radius.input}px`,
                        }}
                      />

                      {/* STRICT LOCK: NEVER show scoringGuide or teacherAnswerKey while !examSubmitted */}
                      {examSubmitted && (
                        <div
                          className="p-3.5 text-xs space-y-2 border"
                          style={{
                            backgroundColor: theme.palette.surface,
                            borderColor: theme.palette.primary,
                            borderRadius: `${theme.radius.input}px`,
                          }}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span style={{ color: theme.palette.primary }}>Đáp án chuẩn &amp; Hướng dẫn chấm</span>
                            {gradedDetail && (
                              <span className="font-tabular text-sm" style={{ color: '#059669' }}>
                                Đạt {gradedDetail.earnedPoints}/{gradedDetail.maxPoints} điểm
                              </span>
                            )}
                          </div>
                          <p className="whitespace-pre-line leading-relaxed">{q.teacherAnswerKey}</p>
                          <p className="italic" style={{ color: theme.palette.textMuted }}>
                            Tiêu chí chấm: {q.scoringGuide}
                          </p>
                          {gradedDetail && (
                            <p className="pt-1 font-medium" style={{ color: theme.palette.text }}>
                              Nhận xét bài làm: {gradedDetail.comment}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-4">
                <TactileButton size="sm" variant="secondary" onClick={() => setSubTab('nlxh')}>
                  Tiếp tục: Viết đoạn văn nghị luận xã hội 200 chữ (2,0đ) →
                </TactileButton>
              </div>
            </StyledCard>
          )}

          {/* =============================================================== */}
          {/* TAB 3: VIẾT ĐOẠN VĂN NLXH 200 CHỮ (2,0đ, CỨNG TỐI ĐA 300 CHỮ) */}
          {/* =============================================================== */}
          {subTab === 'nlxh' && (
            <StyledCard>
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.palette.primary }}>
                    Phần II - Câu 1 · 2,0 / 10,0 điểm
                  </div>
                  <h3 className="font-theme-heading text-lg font-bold">
                    {nlxhPrompt.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TactileButton
                    variant={showSocratic ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setShowSocratic((v) => !v)}
                  >
                    <MessageSquareText className="w-4 h-4" />
                    Gia sư AI Socratic
                  </TactileButton>
                  <TactileButton
                    variant="outline"
                    size="sm"
                    onClick={() => setShowChecklist((v) => !v)}
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    Bảng kiểm ({Object.values(nlxhChecked).filter(Boolean).length}/{NLXH_200_CHECKLIST.length})
                  </TactileButton>
                </div>
              </div>

              {showSocratic && (
                <div
                  className="p-4 mb-5 space-y-3"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                    border: `1.5px solid ${theme.palette.secondary}`,
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-bold" style={{ color: theme.palette.secondary }}>
                    <Sparkles className="w-4 h-4" />
                    <span>Gia sư AI Socratic — Gợi mở dàn ý Đoạn văn 200 chữ (Không viết hộ)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Gợi ý câu mở đoạn ngắn gọn đúng trọng tâm',
                      'Gợi ý 1 dẫn chứng thực tế tiêu biểu (~200 chữ)',
                      'Cách viết phản đề trong 2 câu cô đọng',
                    ].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={(e) => handleAskSocratic('NLXH', quick, e)}
                        disabled={socraticLoading}
                        className="px-2.5 py-1 text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: theme.palette.surface,
                          border: `1px solid ${theme.palette.borderStrong}`,
                          borderRadius: `${theme.radius.input}px`,
                          color: theme.palette.text,
                        }}
                      >
                        {quick}
                      </button>
                    ))}
                  </div>
                  {(socraticMessages.length > 0 || socraticLoading) && (
                    <div ref={socraticListRef} className="max-h-52 overflow-y-auto space-y-2 pr-1">
                      {socraticMessages.map((m, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 text-xs leading-relaxed whitespace-pre-line"
                          style={{
                            backgroundColor: m.isError
                              ? theme.isDark
                                ? 'rgba(239,68,68,0.14)'
                                : '#FEF2F2'
                              : m.role === 'user'
                                ? theme.palette.surface
                                : 'transparent',
                            border: m.isError
                              ? '1px solid #EF4444'
                              : m.role === 'user'
                                ? `1px solid ${theme.palette.border}`
                                : `1px solid ${theme.palette.secondary}`,
                            borderRadius: `${theme.radius.input}px`,
                          }}
                        >
                          <strong>{m.role === 'user' ? 'Bạn: ' : 'Gia sư AI: '}</strong>
                          {m.text}
                        </div>
                      ))}
                      {socraticLoading && (
                        <div className="p-2.5 text-xs flex items-center gap-2" style={{ color: theme.palette.secondary }}>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>Gia sư AI đang suy nghĩ gợi ý...</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={socraticInput}
                      onChange={(e) => setSocraticInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAskSocratic('NLXH');
                        }
                      }}
                      placeholder="Hỏi cách lập luận đoạn văn 200 chữ..."
                      className="flex-1 px-3 py-2 text-xs border outline-none"
                      style={{
                        backgroundColor: theme.palette.surface,
                        borderColor: theme.palette.borderStrong,
                        color: theme.palette.text,
                        borderRadius: `${theme.radius.input}px`,
                      }}
                    />
                    <TactileButton
                      size="sm"
                      disabled={socraticLoading || !socraticInput.trim()}
                      onClick={(e) => handleAskSocratic('NLXH', undefined, e)}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Hỏi
                    </TactileButton>
                  </div>
                </div>
              )}

              <div
                className="p-4 mb-4 text-sm leading-relaxed"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderRadius: `${theme.radius.input}px`,
                  border: `1px solid ${theme.palette.border}`,
                }}
              >
                <p className="font-semibold">{nlxhPrompt.prompt}</p>
              </div>

              {showChecklist && (
                <div
                  className="p-4 mb-4 space-y-2"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                    border: `1px solid ${theme.palette.border}`,
                  }}
                >
                  <div className="text-xs font-bold mb-1">Bảng kiểm tự rà soát đoạn văn 200 chữ</div>
                  {NLXH_200_CHECKLIST.map((item, idx) => {
                    const done = Boolean(nlxhChecked[idx]);
                    return (
                      <label key={idx} className="flex items-start gap-2.5 text-xs cursor-pointer select-none leading-relaxed">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => setNlxhChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className="mt-0.5 w-4 h-4 accent-current shrink-0"
                          style={{ color: theme.palette.primary }}
                        />
                        <span style={{ color: done ? theme.palette.textMuted : theme.palette.text, textDecoration: done ? 'line-through' : 'none' }}>
                          {item}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: theme.palette.textMuted }}>
                <span>Mục tiêu ~200 chữ (Cho phép tối đa 300 chữ · Cuộn dọc mượt mà)</span>
                <span
                  className="font-tabular font-bold"
                  style={{
                    color:
                      nlxhWordCount >= 300
                        ? '#DC2626'
                        : nlxhWordCount >= 160 && nlxhWordCount <= 260
                          ? '#059669'
                          : theme.palette.text,
                  }}
                >
                  {nlxhWordCount} / 300 chữ
                </span>
              </div>

              <textarea
                rows={9}
                disabled={examSubmitted}
                value={nlxhText}
                onChange={(e) => handleNlxhChange(e.target.value)}
                placeholder="Viết thành một đoạn văn nghị luận xã hội hoàn chỉnh (khoảng 200 chữ)..."
                className="w-full h-60 p-4 font-literary text-[15px] leading-relaxed focus:outline-none overflow-y-auto resize-y disabled:opacity-80"
                style={{
                  backgroundColor: theme.palette.surface,
                  color: theme.palette.text,
                  border: `1.5px solid ${nlxhCapWarning ? '#EF4444' : theme.palette.borderStrong}`,
                  borderRadius: `${theme.radius.input}px`,
                }}
              />

              {nlxhCapWarning && (
                <div className="mt-2 px-3 py-2 text-xs font-semibold flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Đã đạt giới hạn tối đa 300 chữ. Hãy tinh gọn câu từ để đảm bảo chuẩn đoạn văn 200 chữ.</span>
                </div>
              )}

              <div className="flex justify-end pt-4">
                <TactileButton size="sm" variant="secondary" onClick={() => setSubTab('nlvh')}>
                  Tiếp tục: Viết bài văn nghị luận văn học 600 chữ (4,0đ) →
                </TactileButton>
              </div>
            </StyledCard>
          )}

          {/* =============================================================== */}
          {/* TAB 4: VIẾT BÀI VĂN NLVH 600 CHỮ (4,0đ, CỨNG TỐI ĐA 800 CHỮ) */}
          {/* =============================================================== */}
          {subTab === 'nlvh' && (
            <StyledCard>
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.palette.primary }}>
                    Phần II - Câu 2 · 4,0 / 10,0 điểm
                  </div>
                  <h3 className="font-theme-heading text-lg font-bold">
                    {nlvhPrompt.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TactileButton
                    variant={showSocratic ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setShowSocratic((v) => !v)}
                  >
                    <MessageSquareText className="w-4 h-4" />
                    Gia sư AI Socratic
                  </TactileButton>
                  <TactileButton
                    variant="outline"
                    size="sm"
                    onClick={() => setShowChecklist((v) => !v)}
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    Bảng kiểm ({Object.values(nlvhChecked).filter(Boolean).length}/{NLVH_600_CHECKLIST.length})
                  </TactileButton>
                </div>
              </div>

              {showSocratic && (
                <div
                  className="p-4 mb-5 space-y-3"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                    border: `1.5px solid ${theme.palette.secondary}`,
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-bold" style={{ color: theme.palette.secondary }}>
                    <Sparkles className="w-4 h-4" />
                    <span>Gia sư AI Socratic — Gợi mở dàn ý Bài văn 600 chữ (Không viết hộ)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Gợi ý cách mở bài tự nhiên cho bài NLVH',
                      'Lập khung dàn ý 3 phần phân tích nội dung & nghệ thuật',
                      'Cách phân tích tín hiệu nghệ thuật theo Bằng chứng -> Phân tích -> Ý nghĩa',
                    ].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={(e) => handleAskSocratic('NLVH', quick, e)}
                        disabled={socraticLoading}
                        className="px-2.5 py-1 text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: theme.palette.surface,
                          border: `1px solid ${theme.palette.borderStrong}`,
                          borderRadius: `${theme.radius.input}px`,
                          color: theme.palette.text,
                        }}
                      >
                        {quick}
                      </button>
                    ))}
                  </div>
                  {(socraticMessages.length > 0 || socraticLoading) && (
                    <div ref={socraticListRef} className="max-h-52 overflow-y-auto space-y-2 pr-1">
                      {socraticMessages.map((m, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 text-xs leading-relaxed whitespace-pre-line"
                          style={{
                            backgroundColor: m.isError
                              ? theme.isDark
                                ? 'rgba(239,68,68,0.14)'
                                : '#FEF2F2'
                              : m.role === 'user'
                                ? theme.palette.surface
                                : 'transparent',
                            border: m.isError
                              ? '1px solid #EF4444'
                              : m.role === 'user'
                                ? `1px solid ${theme.palette.border}`
                                : `1px solid ${theme.palette.secondary}`,
                            borderRadius: `${theme.radius.input}px`,
                          }}
                        >
                          <strong>{m.role === 'user' ? 'Bạn: ' : 'Gia sư AI: '}</strong>
                          {m.text}
                        </div>
                      ))}
                      {socraticLoading && (
                        <div className="p-2.5 text-xs flex items-center gap-2" style={{ color: theme.palette.secondary }}>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>Gia sư AI đang suy nghĩ gợi ý...</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={socraticInput}
                      onChange={(e) => setSocraticInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAskSocratic('NLVH');
                        }
                      }}
                      placeholder="Hỏi cách triển khai luận điểm phân tích tác phẩm..."
                      className="flex-1 px-3 py-2 text-xs border outline-none"
                      style={{
                        backgroundColor: theme.palette.surface,
                        borderColor: theme.palette.borderStrong,
                        color: theme.palette.text,
                        borderRadius: `${theme.radius.input}px`,
                      }}
                    />
                    <TactileButton
                      size="sm"
                      disabled={socraticLoading || !socraticInput.trim()}
                      onClick={(e) => handleAskSocratic('NLVH', undefined, e)}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Hỏi
                    </TactileButton>
                  </div>
                </div>
              )}

              <div
                className="p-4 mb-4 text-sm leading-relaxed"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderRadius: `${theme.radius.input}px`,
                  border: `1px solid ${theme.palette.border}`,
                }}
              >
                <p className="font-semibold">{nlvhPrompt.prompt}</p>
                {nlvhPrompt.excerpt && (
                  <pre className="font-literary text-sm italic mt-3 whitespace-pre-wrap">
                    {nlvhPrompt.excerpt}
                  </pre>
                )}
              </div>

              {showChecklist && (
                <div
                  className="p-4 mb-4 space-y-2"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                    border: `1px solid ${theme.palette.border}`,
                  }}
                >
                  <div className="text-xs font-bold mb-1">Bảng kiểm tự rà soát bài văn 600 chữ</div>
                  {NLVH_600_CHECKLIST.map((item, idx) => {
                    const done = Boolean(nlvhChecked[idx]);
                    return (
                      <label key={idx} className="flex items-start gap-2.5 text-xs cursor-pointer select-none leading-relaxed">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => setNlvhChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className="mt-0.5 w-4 h-4 accent-current shrink-0"
                          style={{ color: theme.palette.primary }}
                        />
                        <span style={{ color: done ? theme.palette.textMuted : theme.palette.text, textDecoration: done ? 'line-through' : 'none' }}>
                          {item}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: theme.palette.textMuted }}>
                <span>Mục tiêu ~600 chữ (Cho phép tối đa 800 chữ · Cuộn dọc mượt mà)</span>
                <span
                  className="font-tabular font-bold"
                  style={{
                    color:
                      nlvhWordCount >= 800
                        ? '#DC2626'
                        : nlvhWordCount >= 480 && nlvhWordCount <= 750
                          ? '#059669'
                          : theme.palette.text,
                  }}
                >
                  {nlvhWordCount} / 800 chữ
                </span>
              </div>

              <textarea
                rows={12}
                disabled={examSubmitted}
                value={nlvhText}
                onChange={(e) => handleNlvhChange(e.target.value)}
                placeholder="Viết bài văn nghị luận văn học đảm bảo bố cục Mở bài – Thân bài – Kết bài (khoảng 600 chữ)..."
                className="w-full h-80 p-4 font-literary text-[15px] leading-relaxed focus:outline-none overflow-y-auto resize-y disabled:opacity-80"
                style={{
                  backgroundColor: theme.palette.surface,
                  color: theme.palette.text,
                  border: `1.5px solid ${nlvhCapWarning ? '#EF4444' : theme.palette.borderStrong}`,
                  borderRadius: `${theme.radius.input}px`,
                }}
              />

              {nlvhCapWarning && (
                <div className="mt-2 px-3 py-2 text-xs font-semibold flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Đã đạt giới hạn tối đa 800 chữ. Hãy rà soát, cô đọng lập luận cho súc tích hơn.</span>
                </div>
              )}
            </StyledCard>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* PERSISTENT UNIFIED SUBMIT BAR & MULTI-STEP PROGRESS INDICATOR       */}
      {/* =================================================================== */}
      {!examSubmitted && (
        <StyledCard padding="md" className="border-2" style={{ borderColor: theme.palette.primary }}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-theme-heading text-base font-bold">
                Hoàn thành &amp; Nộp toàn bộ đề thi Tốt nghiệp THPT 2018
              </div>
              <div className="text-xs flex flex-wrap items-center gap-3" style={{ color: theme.palette.textMuted }}>
                <span>Trắc nghiệm (bổ trợ): <strong>{mcqAnsweredCount}/{mcqList.length}</strong></span>
                <span>Đọc hiểu tự luận: <strong>{saAnsweredCount}/{saList.length}</strong></span>
                <span>Đoạn NLXH 200 chữ: <strong>{nlxhWordCount} chữ</strong></span>
                <span>Bài NLVH 600 chữ: <strong>{nlvhWordCount} chữ</strong></span>
              </div>
            </div>

            <TactileButton
              size="lg"
              disabled={submitting}
              onClick={(e) => handleSubmitFullGraduationExam(e)}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang chấm bài AI...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Nộp bài &amp; Chấm điểm AI
                </>
              )}
            </TactileButton>
          </div>

          {submitting && (
            <div className="mt-4 pt-4 border-t space-y-2" style={{ borderColor: theme.palette.border }}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span style={{ color: theme.palette.primary }}>{gradingStageText}</span>
                <span className="font-tabular">{gradingProgressPct}%</span>
              </div>
              <AnimatedProgressBar value={gradingProgressPct} height={10} />
            </div>
          )}

          {submitError && (
            <div className="mt-4 p-3.5 text-xs flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}
        </StyledCard>
      )}

      {/* =================================================================== */}
      {/* 5-PART DEEP ANALYSIS REPORT (SHOWN ONLY AFTER CLICKING NỘP BÀI)     */}
      {/* =================================================================== */}
      {examReport && (
        <div ref={reportAnchorRef} className="space-y-6 pt-2">
          <StyledCard padding="lg" className="border-2" style={{ borderColor: theme.palette.primary }}>
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b" style={{ borderColor: theme.palette.border }}>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: theme.palette.primary }}>
                  Báo cáo Đánh giá Chuyên sâu 5 Phần · Chuẩn GDPT 2018
                </div>
                <h2 className="font-theme-heading text-xl sm:text-2xl font-bold">
                  {examReport.examTitle}
                </h2>
              </div>
              <div className="text-right">
                <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                  Tổng điểm bài thi chuẩn (4 + 2 + 4)
                </div>
                <div className="font-tabular text-3xl sm:text-4xl font-extrabold" style={{ color: theme.palette.primary }}>
                  {examReport.scores.total10.toFixed(2)} / 10,0
                </div>
              </div>
            </div>

            {/* PHẦN 1: ĐIỂM CHI TIẾT & MỞ KHÓA ĐÁP ÁN */}
            <div className="py-5 border-b space-y-5" style={{ borderColor: theme.palette.border }}>
              <div className="flex items-center gap-2 font-theme-heading text-lg font-bold">
                <Award className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <span>1. Điểm chi tiết từng phần &amp; Đáp án chuẩn đã mở khóa</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 border" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>Phần I. Đọc hiểu tự luận</div>
                  <div className="font-tabular text-2xl font-bold mt-1" style={{ color: theme.palette.primary }}>
                    {examReport.scores.docHieuTuLuan.toFixed(2)} / 4,0đ
                  </div>
                </div>
                <div className="p-4 border" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>Phần II (1). Đoạn NLXH 200 chữ</div>
                  <div className="font-tabular text-2xl font-bold mt-1" style={{ color: theme.palette.primary }}>
                    {examReport.scores.nlxh200.toFixed(2)} / 2,0đ
                  </div>
                </div>
                <div className="p-4 border" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>Phần II (2). Bài NLVH 600 chữ</div>
                  <div className="font-tabular text-2xl font-bold mt-1" style={{ color: theme.palette.primary }}>
                    {examReport.scores.nlvh600.toFixed(2)} / 4,0đ
                  </div>
                </div>
                <div className="p-4 border" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.secondary, borderRadius: `${theme.radius.input}px` }}>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>Bổ trợ. Đọc hiểu trắc nghiệm</div>
                  <div className="font-tabular text-2xl font-bold mt-1" style={{ color: theme.palette.secondary }}>
                    {examReport.scores.mcqCorrectCount}/{examReport.scores.mcqTotalCount} ({examReport.scores.mcqBonus10.toFixed(1)}đ)
                  </div>
                </div>
              </div>

              {/* Short-Answer Detailed Key Comparison */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide" style={{ color: theme.palette.textMuted }}>
                  Đối chiếu 5 câu Đọc hiểu tự luận (Đáp án chuẩn Giáo viên &amp; Điểm AI)
                </div>
                {examReport.scores.shortAnswerDetails.map((item) => (
                  <div
                    key={item.questionId}
                    className="p-4 border space-y-2 text-xs"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderColor: theme.palette.border,
                      borderRadius: `${theme.radius.input}px`,
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-sm">
                        Câu {item.number} ({levelDisplayLabel(item.level)})
                      </span>
                      <span className="font-tabular font-bold text-sm" style={{ color: theme.palette.primary }}>
                        {item.earnedPoints.toFixed(2)} / {item.maxPoints.toFixed(2)} điểm
                      </span>
                    </div>
                    <p className="font-medium" style={{ color: theme.palette.text }}>{item.question}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div className="p-3 border" style={{ backgroundColor: theme.palette.surface, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                        <div className="font-semibold mb-1" style={{ color: theme.palette.textMuted }}>Bài làm của bạn:</div>
                        <p className="whitespace-pre-line leading-relaxed">{item.studentAnswer || '(Bỏ trống)'}</p>
                      </div>
                      <div className="p-3 border" style={{ backgroundColor: theme.palette.surface, borderColor: theme.palette.primary, borderRadius: `${theme.radius.input}px` }}>
                        <div className="font-semibold mb-1" style={{ color: theme.palette.primary }}>Đáp án chuẩn &amp; Thang điểm:</div>
                        <p className="whitespace-pre-line leading-relaxed">{item.teacherAnswerKey}</p>
                        <p className="italic mt-1" style={{ color: theme.palette.textMuted }}>{item.scoringGuide}</p>
                      </div>
                    </div>
                    <p className="leading-relaxed" style={{ color: theme.palette.textMuted }}>
                      <strong style={{ color: theme.palette.text }}>Nhận xét AI: </strong>{item.comment}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* PHẦN 2: ƯU ĐIỂM, HẠN CHẾ & SỬA CÂU CỤ THỂ */}
            <div className="py-5 border-b space-y-4" style={{ borderColor: theme.palette.border }}>
              <div className="flex items-center gap-2 font-theme-heading text-lg font-bold">
                <PenTool className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <span>2. Ưu điểm, hạn chế &amp; Hướng dẫn sửa câu cụ thể</span>
              </div>

              <p className="text-sm leading-relaxed">{examReport.analysis.overallSummary}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 border space-y-2" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">Ưu điểm nổi bật</div>
                  <ul className="space-y-1.5 leading-relaxed">
                    {examReport.analysis.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 mt-0.5 text-emerald-600 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 border space-y-2" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="font-bold text-amber-700 dark:text-amber-400">Hạn chế cần khắc phục</div>
                  <ul className="space-y-1.5 leading-relaxed">
                    {examReport.analysis.limitations.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertCircle className="w-3.5 h-3.5 mt-0.5 text-amber-600 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {examReport.analysis.sentenceFixes.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wide" style={{ color: theme.palette.textMuted }}>
                    Trích dẫn câu viết cần chỉnh sửa &amp; Gợi ý cải thiện (không viết hộ bài)
                  </div>
                  {examReport.analysis.sentenceFixes.map((fix, i) => (
                    <div
                      key={i}
                      className="p-3.5 border text-xs space-y-1.5"
                      style={{
                        backgroundColor: theme.palette.surfaceAlt,
                        borderColor: theme.palette.border,
                        borderRadius: `${theme.radius.input}px`,
                      }}
                    >
                      <div className="font-semibold italic" style={{ color: theme.palette.text }}>
                        [{fix.section === 'NLXH200' ? 'Đoạn 200 chữ' : fix.section === 'DocHieuTL' ? 'Đọc hiểu tự luận' : 'Bài 600 chữ'}] “{fix.originalSentence}”
                      </div>
                      <div className="text-amber-700 dark:text-amber-400">
                        <strong>Lỗi gặp phải:</strong> {fix.issue}
                      </div>
                      <div className="text-emerald-700 dark:text-emerald-400">
                        <strong>Hướng tự sửa:</strong> {fix.suggestedRewriteDirection}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PHẦN 3: BẢNG RUBRIC CHUẨN BỘ GD&ĐT (ĐOẠN 200 CHỮ & BÀI 600 CHỮ) */}
            <div className="py-5 border-b space-y-4" style={{ borderColor: theme.palette.border }}>
              <div className="flex items-center gap-2 font-theme-heading text-lg font-bold">
                <ClipboardCheck className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <span>3. Bảng Rubric Bộ GD&amp;ĐT (Đoạn văn 200 chữ &amp; Bài văn 600 chữ)</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: theme.palette.borderStrong, backgroundColor: theme.palette.surfaceAlt }}>
                      <th className="text-left p-2.5 font-bold">Tiêu chí đánh giá</th>
                      <th className="text-left p-2.5 font-bold">Đoạn NLXH 200 chữ (2,0đ)</th>
                      <th className="text-left p-2.5 font-bold">Bài NLVH 600 chữ (4,0đ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examReport.rubricTable.map((row, i) => (
                      <tr key={i} className="border-b" style={{ borderColor: theme.palette.border }}>
                        <td className="p-2.5 font-semibold align-top">{row.criterionName}</td>
                        <td className="p-2.5 align-top">
                          <div className="font-tabular font-bold" style={{ color: theme.palette.primary }}>
                            {row.nlxhScore.toFixed(2)} / {row.nlxhMax.toFixed(2)}đ
                          </div>
                          <div style={{ color: theme.palette.textMuted }}>{row.nlxhComment}</div>
                        </td>
                        <td className="p-2.5 align-top">
                          <div className="font-tabular font-bold" style={{ color: theme.palette.primary }}>
                            {row.nlvhScore.toFixed(2)} / {row.nlvhMax.toFixed(2)}đ
                          </div>
                          <div style={{ color: theme.palette.textMuted }}>{row.nlvhComment}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* PHẦN 4: 3 MA TRẬN CHI TIẾT (ĐỌC HIỂU 3 MỨC ĐỘ + NLXH + NLVH) */}
            <div className="py-5 border-b space-y-5" style={{ borderColor: theme.palette.border }}>
              <div className="flex items-center gap-2 font-theme-heading text-lg font-bold">
                <BookOpen className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <span>4. Ma trận Đọc hiểu theo mức độ nhận thức, Ma trận NLXH &amp; Ma trận NLVH</span>
              </div>

              {/* 4a. Ma trận Đọc hiểu */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide" style={{ color: theme.palette.textMuted }}>
                  4a. Ma trận Đọc hiểu (Nhận biết – Thông hiểu – Vận dụng)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b" style={{ borderColor: theme.palette.borderStrong, backgroundColor: theme.palette.surfaceAlt }}>
                        <th className="text-left p-2.5 font-bold">Mức độ</th>
                        <th className="text-left p-2.5 font-bold">Trắc nghiệm bổ trợ</th>
                        <th className="text-left p-2.5 font-bold">Tự luận Đọc hiểu</th>
                        <th className="text-left p-2.5 font-bold">Tỷ lệ làm chủ</th>
                        <th className="text-left p-2.5 font-bold">Đánh giá chi tiết</th>
                      </tr>
                    </thead>
                    <tbody>
                      {examReport.matrices.docHieuCognitiveMatrix.map((row) => (
                        <tr key={row.level} className="border-b" style={{ borderColor: theme.palette.border }}>
                          <td className="p-2.5 font-bold">{row.levelLabel}</td>
                          <td className="p-2.5 font-tabular">{row.mcqCorrect}/{row.mcqTotal} câu</td>
                          <td className="p-2.5 font-tabular">{row.shortEarned.toFixed(2)}/{row.shortMax.toFixed(2)}đ</td>
                          <td className="p-2.5 font-tabular font-bold" style={{ color: theme.palette.primary }}>{row.masteryPercent}%</td>
                          <td className="p-2.5" style={{ color: theme.palette.textMuted }}>{row.assessment}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 4b & 4c. Ma trận NLXH 2.0 & Ma trận NLVH 4.0 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 border space-y-2.5" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="text-xs font-bold" style={{ color: theme.palette.primary }}>
                    4b. Ma trận đánh giá Đoạn văn NLXH 200 chữ (2,0 điểm)
                  </div>
                  {examReport.matrices.nlxhMatrix.map((r, i) => (
                    <div key={i} className="text-xs pb-2 border-b last:border-b-0 last:pb-0" style={{ borderColor: theme.palette.border }}>
                      <div className="flex items-center justify-between font-semibold">
                        <span>{r.criterion}</span>
                        <span className="font-tabular">{r.earnedPoints.toFixed(2)}/{r.maxPoints.toFixed(2)}đ · {r.levelAchieved}</span>
                      </div>
                      <p className="mt-0.5" style={{ color: theme.palette.textMuted }}>{r.evidenceNote}</p>
                    </div>
                  ))}
                </div>

                <div className="p-4 border space-y-2.5" style={{ backgroundColor: theme.palette.surfaceAlt, borderColor: theme.palette.border, borderRadius: `${theme.radius.input}px` }}>
                  <div className="text-xs font-bold" style={{ color: theme.palette.primary }}>
                    4c. Ma trận đánh giá Bài văn NLVH 600 chữ (4,0 điểm)
                  </div>
                  {examReport.matrices.nlvhMatrix.map((r, i) => (
                    <div key={i} className="text-xs pb-2 border-b last:border-b-0 last:pb-0" style={{ borderColor: theme.palette.border }}>
                      <div className="flex items-center justify-between font-semibold">
                        <span>{r.criterion}</span>
                        <span className="font-tabular">{r.earnedPoints.toFixed(2)}/{r.maxPoints.toFixed(2)}đ · {r.levelAchieved}</span>
                      </div>
                      <p className="mt-0.5" style={{ color: theme.palette.textMuted }}>{r.evidenceNote}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* PHẦN 5: MA TRẬN TIẾN TRÌNH HỌC TẬP CÁ NHÂN */}
            <div className="py-5 space-y-4">
              <div className="flex items-center gap-2 font-theme-heading text-lg font-bold">
                <TrendingUp className="w-5 h-5" style={{ color: theme.palette.primary }} />
                <span>5. Ma trận Tiến trình Học tập Cá nhân (So sánh &amp; Định hướng ôn luyện)</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: theme.palette.borderStrong, backgroundColor: theme.palette.surfaceAlt }}>
                      <th className="text-left p-2.5 font-bold">Kỹ năng / Phần thi</th>
                      <th className="text-left p-2.5 font-bold">Lần trước (Thang 10)</th>
                      <th className="text-left p-2.5 font-bold">Hiện tại (Thang 10)</th>
                      <th className="text-left p-2.5 font-bold">Biến động</th>
                      <th className="text-left p-2.5 font-bold">Bước cải thiện tiếp theo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examReport.learningProgressMatrix.map((pt, i) => (
                      <tr key={i} className="border-b" style={{ borderColor: theme.palette.border }}>
                        <td className="p-2.5 font-semibold">{pt.skillLabel}</td>
                        <td className="p-2.5 font-tabular">{pt.previousScore.toFixed(2)}đ</td>
                        <td className="p-2.5 font-tabular font-bold" style={{ color: theme.palette.primary }}>{pt.currentScore.toFixed(2)}đ</td>
                        <td className="p-2.5 font-tabular font-bold" style={{ color: pt.delta > 0 ? '#059669' : pt.delta < 0 ? '#DC2626' : theme.palette.textMuted }}>
                          {pt.delta > 0 ? `+${pt.delta.toFixed(2)}` : pt.delta.toFixed(2)}
                        </td>
                        <td className="p-2.5" style={{ color: theme.palette.textMuted }}>{pt.nextStepHint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom 2 Post-Submit Decision Buttons */}
            <div
              className="pt-5 border-t flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: theme.palette.border }}
            >
              <span className="text-xs" style={{ color: theme.palette.textMuted }}>
                Kết quả đã được lưu vào Bảng điểm cá nhân &amp; gửi đồng bộ lên Bảng điểm Giáo viên.
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <TactileButton variant="outline" onClick={resetAttempt}>
                  <RotateCcw className="w-4 h-4" />
                  Làm lại bài này
                </TactileButton>
                <TactileButton
                  variant="primary"
                  onClick={() => {
                    if (onExitToList) {
                      onExitToList();
                    } else {
                      setShowExamPicker(true);
                      topAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Hoàn thành / Không làm lại
                </TactileButton>
              </div>
            </div>
          </StyledCard>
        </div>
      )}
    </div>
  );
}
