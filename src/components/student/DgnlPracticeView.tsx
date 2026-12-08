import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  HelpCircle,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  DgnlExam,
  DgnlQuestion,
  DgnlQuestionType,
  RubricCriterionScore,
  SkillCategory,
} from '../../types/app.ts';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { useSoundEffects } from '../../utils/soundAndEffects.ts';
import { AnimatedProgressBar, StyledCard, TactileButton } from '../shared/ThemeWidgets.tsx';
import { CountdownTimer } from '../shared/CountdownTimer.tsx';
import { CelebrationBanner, FloatingPointsBadge } from '../shared/ScoreEffects.tsx';

interface DgnlPracticeViewProps {
  dgnlExams: DgnlExam[];
  activeExamId?: string;
  onActiveExamChange?: (exam: DgnlExam) => void;
  onOpenAiDesigner?: () => void;
  onRecordSubmission: (payload: {
    title: string;
    category: SkillCategory;
    score10: number;
    xpEarned: number;
    aiSummary: string;
    rubricBreakdown: RubricCriterionScore[];
  }) => Promise<void>;
}

const QUESTION_TYPE_LABELS: Record<DgnlQuestionType | 'ALL', string> = {
  ALL: 'Tất cả 5 dạng bài',
  DocHieuCum: 'Đọc hiểu cụm',
  TimLoiSai: 'Tìm lỗi sai',
  TuKhongCungNhom: 'Từ không cùng nhóm',
  DienTu: 'Điền từ ngữ cảnh',
  DoanTrichDon: 'Đoạn trích đơn',
};

export function DgnlPracticeView({
  dgnlExams,
  activeExamId,
  onActiveExamChange,
  onOpenAiDesigner,
  onRecordSubmission,
}: DgnlPracticeViewProps) {
  const { theme } = useAppTheme();
  const { playCorrect, playWrong, playVictory, playSendOrSubmit } = useSoundEffects();
  const [selectedExamId, setSelectedExamId] = useState<string>(activeExamId || dgnlExams[0]?.id || '');
  const selectedExam = useMemo(
    () => dgnlExams.find((e) => e.id === selectedExamId) ?? dgnlExams[0],
    [dgnlExams, selectedExamId],
  );

  useEffect(() => {
    if (activeExamId) {
      setSelectedExamId(activeExamId);
    }
  }, [activeExamId]);

  useEffect(() => {
    if (selectedExam) {
      onActiveExamChange?.(selectedExam);
    }
  }, [selectedExam, onActiveExamChange]);

  const [mode, setMode] = useState<'single' | 'mock'>('single');
  const [typeFilter, setTypeFilter] = useState<DgnlQuestionType | 'ALL'>('ALL');
  const [currentIndex, setCurrentIndex] = useState(0);

  // Single-question smart hint states
  const [wrongAttempts, setWrongAttempts] = useState<Record<string, ('A' | 'B' | 'C' | 'D')[]>>({});
  const [solvedMap, setSolvedMap] = useState<Record<string, boolean>>({});
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [aiHintMap, setAiHintMap] = useState<Record<string, string>>({});
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiHintError, setAiHintError] = useState<string | null>(null);

  // Interactive visual effects state
  const [scoreBurstKey, setScoreBurstKey] = useState(0);
  const [shakeWrongKey, setShakeWrongKey] = useState<string | null>(null);
  const [celebrationInfo, setCelebrationInfo] = useState<{
    title: string;
    subtitle: string;
    score10: number;
  } | null>(null);

  // Full Mock Exam states
  const [mockAnswers, setMockAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [mockSubmitted, setMockSubmitted] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!selectedExam) return null;

  const filteredQuestions: DgnlQuestion[] =
    mode === 'mock' || typeFilter === 'ALL'
      ? selectedExam.cau_hoi
      : selectedExam.cau_hoi.filter((q) => q.dang_cau === typeFilter);

  const safeIdx = Math.min(currentIndex, Math.max(0, filteredQuestions.length - 1));
  const currentQ = filteredQuestions[safeIdx];

  const handleExamChange = (examId: string) => {
    setSelectedExamId(examId);
    setCurrentIndex(0);
    setWrongAttempts({});
    setSolvedMap({});
    setRevealedMap({});
    setAiHintMap({});
    setMockAnswers({});
    setMockSubmitted(false);
    setSavedNotice(null);
    setCelebrationInfo(null);
  };

  const handleSingleChoice = (
    q: DgnlQuestion,
    optKey: 'A' | 'B' | 'C' | 'D',
    event?: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (solvedMap[q.id] || revealedMap[q.id]) return;
    setAiHintError(null);
    if (optKey === q.dap_an_dung) {
      const nextSolved = { ...solvedMap, [q.id]: true };
      setSolvedMap(nextSolved);
      setScoreBurstKey((k) => k + 1);
      playCorrect(event?.currentTarget);

      const solvedTotal = selectedExam.cau_hoi.filter((item) => nextSolved[item.id]).length;
      if (solvedTotal === selectedExam.cau_hoi.length && selectedExam.cau_hoi.length > 0) {
        playVictory();
        setCelebrationInfo({
          title: 'Hoàn thành toàn bộ câu hỏi Bài thi đánh giá năng lực quốc gia!',
          subtitle: `Bạn đã giải đúng ${solvedTotal}/${selectedExam.cau_hoi.length} câu trong đề "${selectedExam.ten_de}".`,
          score10: 10,
        });
      }
    } else {
      setWrongAttempts((prev) => {
        const list = prev[q.id] ?? [];
        if (list.includes(optKey)) return prev;
        return { ...prev, [q.id]: [...list, optKey] };
      });
      setShakeWrongKey(`${q.id}-${optKey}`);
      playWrong();
      window.setTimeout(() => setShakeWrongKey(null), 500);
    }
  };

  const handleAskAiHint = async (q: DgnlQuestion, event?: React.MouseEvent<HTMLElement>) => {
    playSendOrSubmit(event);
    const attempts = wrongAttempts[q.id] ?? [];
    const lastWrong = attempts[attempts.length - 1] ?? 'A';
    setAiHintLoading(true);
    setAiHintError(null);
    try {
      const res = await fetch('/api/ai/dgnl-hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ngu_lieu: q.ngu_lieu,
          cau_hoi: q.cau_hoi,
          selectedOption: lastWrong,
          selectedText: q.lua_chon[lastWrong],
          correctKey: q.dap_an_dung,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tạo gợi ý AI.');
      setAiHintMap((prev) => ({ ...prev, [q.id]: data.hint }));
    } catch (err) {
      setAiHintError(err instanceof Error ? err.message : 'Lỗi kết nối gợi ý AI.');
    } finally {
      setAiHintLoading(false);
    }
  };

  const handleFinishMock = async (event?: React.MouseEvent<HTMLElement>) => {
    if (mockSubmitted) return;
    playSendOrSubmit(event);
    setMockSubmitted(true);
    const total = selectedExam.cau_hoi.length;
    let correct = 0;
    const typeCounts: Record<string, { ok: number; total: number }> = {};

    for (const q of selectedExam.cau_hoi) {
      if (!typeCounts[q.dang_cau]) typeCounts[q.dang_cau] = { ok: 0, total: 0 };
      typeCounts[q.dang_cau].total++;
      if (mockAnswers[q.id] === q.dap_an_dung) {
        correct++;
        typeCounts[q.dang_cau].ok++;
      }
    }

    const score10 = Number(((correct / Math.max(1, total)) * 10).toFixed(2));
    const xpEarned = Math.max(50, Math.round(score10 * 18));

    if (score10 >= 8) {
      playVictory();
      setCelebrationInfo({
        title: 'Xuất sắc! Đạt điểm cao Bài thi đánh giá năng lực quốc gia!',
        subtitle: `Đúng ${correct}/${total} câu (${score10}/10đ) · +${xpEarned} XP`,
        score10,
      });
    } else {
      playVictory();
      setCelebrationInfo({
        title: 'Đã hoàn thành Bài thi đánh giá năng lực quốc gia!',
        subtitle: `Bạn trả lời đúng ${correct}/${total} câu · +${xpEarned} XP`,
        score10,
      });
    }

    const rubricBreakdown: RubricCriterionScore[] = Object.entries(typeCounts).map(
      ([key, stat]) => ({
        name: QUESTION_TYPE_LABELS[key as DgnlQuestionType] ?? key,
        score: stat.ok,
        maxScore: stat.total,
        comment: `Chính xác ${stat.ok}/${stat.total} câu dạng này.`,
      }),
    );

    await onRecordSubmission({
      title: `Bài thi đánh giá năng lực quốc gia — ${selectedExam.ten_de.slice(0, 48)}`,
      category: 'DGNL',
      score10,
      xpEarned,
      aiSummary: `Hoàn thành bộ đề Bài thi đánh giá năng lực quốc gia môn Ngữ văn: đúng ${correct}/${total} câu (${score10}/10 điểm).`,
      rubricBreakdown,
    });
    setSavedNotice(`Đã nộp Bài thi đánh giá năng lực quốc gia (${correct}/${total} câu · ${score10}/10đ) · +${xpEarned} XP`);
  };

  const solvedCount = selectedExam.cau_hoi.filter((q) => solvedMap[q.id]).length;

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Bài thi đánh giá năng lực quốc gia
          </h1>
          <p className="text-sm mt-1" style={{ color: theme.palette.textMuted }}>
            Tự động đồng bộ kho đề mới nhất · Gợi ý tư duy thông minh khi chọn sai (không lộ đáp án)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {onOpenAiDesigner && (
            <TactileButton size="sm" variant="secondary" onClick={onOpenAiDesigner}>
              <Wand2 className="w-4 h-4" />
              AI Thiết kế đề mới
            </TactileButton>
          )}
          <div
            className="inline-flex items-center gap-1 p-1"
            style={{
              backgroundColor: theme.palette.surfaceAlt,
              borderRadius: `${theme.radius.button}px`,
              border: `1px solid ${theme.palette.border}`,
            }}
          >
          <button
            onClick={() => {
              setMode('single');
              setCurrentIndex(0);
            }}
            className="px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderRadius: `${Math.max(6, theme.radius.button - 4)}px`,
              backgroundColor: mode === 'single' ? theme.palette.surface : 'transparent',
              color: mode === 'single' ? theme.palette.primary : theme.palette.textMuted,
            }}
          >
            Luyện từng câu (Gợi ý thông minh)
          </button>
          <button
            onClick={() => {
              setMode('mock');
              setCurrentIndex(0);
            }}
            className="px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderRadius: `${Math.max(6, theme.radius.button - 4)}px`,
              backgroundColor: mode === 'mock' ? theme.palette.surface : 'transparent',
              color: mode === 'mock' ? theme.palette.primary : theme.palette.textMuted,
            }}
          >
            Thi thử trọn bộ
          </button>
          </div>
        </div>
      </div>

      {/* Synced Exam Selector from DGNL_Bank */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {dgnlExams.map((exam) => {
          const active = exam.id === selectedExam.id;
          return (
            <button
              key={exam.id}
              onClick={() => handleExamChange(exam.id)}
              className="text-left p-4 transition-all cursor-pointer"
              style={{
                backgroundColor: active ? theme.palette.surface : theme.palette.surfaceAlt,
                border: `${active ? '2px' : '1px'} solid ${active ? theme.palette.primary : theme.palette.border}`,
                borderRadius: `${theme.radius.card}px`,
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5" style={{ color: theme.palette.textMuted }}>
                <span>
                  {exam.nguon === 'AI_TuTao' ? 'AI tự sinh' : 'Giáo viên biên soạn'} · {exam.ngay_cap_nhat}
                </span>
                {exam.isNew && (
                  <span className="font-bold tracking-wide" style={{ color: theme.palette.primary }}>
                    MỚI
                  </span>
                )}
              </div>
              <div className="text-sm font-bold leading-snug mb-1">{exam.ten_de}</div>
              <div className="text-xs font-tabular" style={{ color: theme.palette.textMuted }}>
                {exam.cau_hoi.length} câu hỏi chuẩn 5 dạng bài
              </div>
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
          className="flex items-center gap-2.5 px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
            color: theme.isDark ? '#6EE7B7' : '#065F46',
            border: `1px solid ${theme.isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0'}`,
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* MODE 1: SINGLE QUESTION WITH SMART HINTS */}
      {mode === 'single' && (
        <div className="space-y-4">
          {/* 5 Question Type Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              ['ALL', 'DocHieuCum', 'TimLoiSai', 'TuKhongCungNhom', 'DienTu', 'DoanTrichDon'] as const
            ).map((typeKey) => {
              const active = typeFilter === typeKey;
              return (
                <button
                  key={typeKey}
                  onClick={() => {
                    setTypeFilter(typeKey);
                    setCurrentIndex(0);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  {QUESTION_TYPE_LABELS[typeKey]}
                </button>
              );
            })}
          </div>

          <CountdownTimer
            defaultSeconds={900}
            presetMinutes={[15, 30, 45]}
            resetKey={`${selectedExam.id}-single`}
            label="Đồng hồ luyện Bài thi đánh giá năng lực quốc gia"
            stopped={solvedCount === selectedExam.cau_hoi.length && selectedExam.cau_hoi.length > 0}
          />

          {currentQ ? (
            <StyledCard padding="lg">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
                  Câu {safeIdx + 1} / {filteredQuestions.length} ·{' '}
                  <strong style={{ color: theme.palette.primary }}>
                    {QUESTION_TYPE_LABELS[currentQ.dang_cau] ?? currentQ.dang_cau}
                  </strong>
                </div>
                <div className="flex items-center gap-2.5">
                  {solvedMap[currentQ.id] && (
                    <FloatingPointsBadge burstKey={scoreBurstKey} label="+10đ" />
                  )}
                  <div className="w-44">
                    <AnimatedProgressBar
                      value={Math.round((solvedCount / Math.max(1, selectedExam.cau_hoi.length)) * 100)}
                      sublabel={`Đúng ${solvedCount}/${selectedExam.cau_hoi.length}`}
                      height={8}
                    />
                  </div>
                </div>
              </div>

              {/* Passage / Stimulus */}
              {currentQ.ngu_lieu && (
                <div
                  className="p-4 mb-5 font-literary text-[15px] leading-relaxed"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderRadius: `${theme.radius.input}px`,
                    border: `1px solid ${theme.palette.border}`,
                  }}
                >
                  {currentQ.ngu_lieu}
                </div>
              )}

              <h3 className="text-base font-bold leading-relaxed mb-4">{currentQ.cau_hoi}</h3>

              {/* Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5">
                {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                  const isSolved = Boolean(solvedMap[currentQ.id]);
                  const isRevealed = Boolean(revealedMap[currentQ.id]);
                  const wasWrong = (wrongAttempts[currentQ.id] ?? []).includes(optKey);
                  const isCorrectOpt = optKey === currentQ.dap_an_dung;
                  const isShaking = shakeWrongKey === `${currentQ.id}-${optKey}`;

                  let borderCol = theme.palette.borderStrong;
                  let bgCol = theme.palette.surface;
                  if ((isSolved || isRevealed) && isCorrectOpt) {
                    borderCol = '#10B981';
                    bgCol = theme.isDark ? 'rgba(16,185,129,0.18)' : '#ECFDF5';
                  } else if (wasWrong) {
                    borderCol = '#EF4444';
                    bgCol = theme.isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2';
                  }

                  return (
                    <button
                      key={optKey}
                      onClick={(e) => handleSingleChoice(currentQ, optKey, e)}
                      disabled={isSolved || isRevealed || wasWrong}
                      className={`text-left p-4 text-sm transition-all cursor-pointer disabled:cursor-default flex items-start gap-3 ${
                        isShaking ? 'animate-wrong-shake' : ''
                      }`}
                      style={{
                        borderRadius: `${theme.radius.input}px`,
                        border: `1.5px solid ${borderCol}`,
                        backgroundColor: bgCol,
                        boxShadow:
                          (isSolved || isRevealed) && isCorrectOpt
                            ? '0 0 0 2px rgba(16, 185, 129, 0.25)'
                            : undefined,
                      }}
                    >
                      <span
                        className="font-tabular font-bold w-6 h-6 flex items-center justify-center shrink-0 text-xs"
                        style={{
                          borderRadius: '6px',
                          backgroundColor: theme.palette.surfaceAlt,
                        }}
                      >
                        {optKey}
                      </span>
                      <span className="leading-snug">{currentQ.lua_chon[optKey]}</span>
                    </button>
                  );
                })}
              </div>

              {/* SMART THINKING HINT PANEL (Shown when wrong, WITHOUT revealing correct answer) */}
              {(wrongAttempts[currentQ.id]?.length ?? 0) > 0 &&
                !solvedMap[currentQ.id] &&
                !revealedMap[currentQ.id] && (
                  <div
                    className="p-4 mb-5 space-y-3"
                    style={{
                      backgroundColor: theme.isDark ? 'rgba(234, 179, 8, 0.1)' : '#FFFBEB',
                      border: `1px solid ${theme.isDark ? 'rgba(234, 179, 8, 0.35)' : '#FDE68A'}`,
                      borderRadius: `${theme.radius.input}px`,
                    }}
                  >
                    <div className="flex items-start gap-2.5">
                      <Lightbulb className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                      <div className="text-sm space-y-1">
                        <div className="font-bold text-amber-800 dark:text-amber-300">
                          Gợi ý tư duy (Chưa tiết lộ đáp án — hãy suy nghĩ và chọn lại)
                        </div>
                        <p className="leading-relaxed">{currentQ.goi_y_khi_sai}</p>
                        {aiHintMap[currentQ.id] && (
                          <p
                            className="pt-2 mt-2 border-t text-xs leading-relaxed"
                            style={{ borderColor: theme.palette.border }}
                          >
                            <strong>Gợi mở thêm từ Gia sư AI: </strong>
                            {aiHintMap[currentQ.id]}
                          </p>
                        )}
                      </div>
                    </div>

                    {aiHintError && (
                      <div className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{aiHintError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 pl-7">
                      <TactileButton
                        size="sm"
                        variant="outline"
                        onClick={(e) => handleAskAiHint(currentQ, e)}
                        disabled={aiHintLoading}
                      >
                        {aiHintLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Gợi ý sâu hơn từ AI
                      </TactileButton>
                      <TactileButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setRevealedMap((prev) => ({ ...prev, [currentQ.id]: true }))}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Xem giải thích
                      </TactileButton>
                    </div>
                  </div>
                )}

              {/* DETAILED EXPLANATION (Only after correct choice or clicking Xem giải thích) */}
              {(solvedMap[currentQ.id] || revealedMap[currentQ.id]) && (
                <div
                  className="p-4 mb-5 space-y-1.5 text-sm"
                  style={{
                    backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.12)' : '#ECFDF5',
                    border: `1px solid ${theme.isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0'}`,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                >
                  <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {solvedMap[currentQ.id]
                        ? `Chính xác! Đáp án đúng là ${currentQ.dap_an_dung}.`
                        : `Đáp án đúng là ${currentQ.dap_an_dung}.`}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed pl-6">{currentQ.giai_thich}</p>
                </div>
              )}

              {/* Navigation Footer */}
              <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: theme.palette.border }}>
                <TactileButton
                  variant="outline"
                  size="sm"
                  disabled={safeIdx === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                  Câu trước
                </TactileButton>
                <div className="text-xs font-tabular" style={{ color: theme.palette.textMuted }}>
                  {safeIdx + 1} / {filteredQuestions.length}
                </div>
                <TactileButton
                  size="sm"
                  disabled={safeIdx >= filteredQuestions.length - 1}
                  onClick={() =>
                    setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))
                  }
                >
                  Câu tiếp theo
                  <ChevronRight className="w-4 h-4" />
                </TactileButton>
              </div>
            </StyledCard>
          ) : (
            <StyledCard>
              <div className="text-center py-8 text-sm" style={{ color: theme.palette.textMuted }}>
                Chưa có câu hỏi thuộc dạng này trong đề đang chọn. Hãy chọn &ldquo;Tất cả 5 dạng bài&rdquo; hoặc tạo đề mới ở Cổng Giáo viên.
              </div>
            </StyledCard>
          )}
        </div>
      )}

      {/* MODE 2: FULL MOCK EXAM */}
      {mode === 'mock' && (
        <StyledCard padding="lg">
          <div className="mb-4">
            <CountdownTimer
              defaultSeconds={1800}
              presetMinutes={[15, 30, 45]}
              resetKey={`${selectedExam.id}-mock`}
              label="Đồng hồ Thi thử Bài thi đánh giá năng lực quốc gia"
              autoStart={true}
              stopped={mockSubmitted}
              onExpire={() => {
                if (!mockSubmitted) {
                  handleFinishMock();
                }
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b" style={{ borderColor: theme.palette.border }}>
            <div>
              <h2 className="font-theme-heading text-lg font-bold">{selectedExam.ten_de}</h2>
              <div className="flex items-center gap-3 text-xs mt-1" style={{ color: theme.palette.textMuted }}>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Chế độ thi thử trọn bộ
                </span>
                <span>·</span>
                <span className="font-tabular">
                  Đã trả lời {Object.keys(mockAnswers).length}/{selectedExam.cau_hoi.length} câu
                </span>
              </div>
            </div>

            {!mockSubmitted ? (
              <TactileButton
                onClick={(e) => handleFinishMock(e)}
                disabled={Object.keys(mockAnswers).length === 0}
              >
                <BookOpenCheck className="w-4 h-4" />
                Nộp bài thi thử
              </TactileButton>
            ) : (
              <TactileButton
                variant="outline"
                onClick={() => {
                  setMockAnswers({});
                  setMockSubmitted(false);
                  setSavedNotice(null);
                  setCelebrationInfo(null);
                }}
              >
                <RotateCcw className="w-4 h-4" />
                Thi lại bộ đề này
              </TactileButton>
            )}
          </div>

          <div className="space-y-6">
            {selectedExam.cau_hoi.map((q, idx) => {
              const picked = mockAnswers[q.id];
              return (
                <div
                  key={q.id}
                  className="pb-5 border-b last:border-b-0 last:pb-0"
                  style={{ borderColor: theme.palette.border }}
                >
                  <div className="text-xs font-medium mb-1.5" style={{ color: theme.palette.textMuted }}>
                    Câu {idx + 1} · {QUESTION_TYPE_LABELS[q.dang_cau] ?? q.dang_cau}
                  </div>
                  {q.ngu_lieu && (
                    <p
                      className="font-literary text-sm leading-relaxed p-3 mb-3"
                      style={{
                        backgroundColor: theme.palette.surfaceAlt,
                        borderRadius: `${theme.radius.input}px`,
                      }}
                    >
                      {q.ngu_lieu}
                    </p>
                  )}
                  <p className="text-sm font-semibold mb-3">{q.cau_hoi}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                      const isPicked = picked === optKey;
                      const isCorrect = optKey === q.dap_an_dung;
                      let borderCol = theme.palette.border;
                      let bgCol = theme.palette.surface;
                      if (mockSubmitted) {
                        if (isCorrect) {
                          borderCol = '#10B981';
                          bgCol = theme.isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5';
                        } else if (isPicked && !isCorrect) {
                          borderCol = '#EF4444';
                          bgCol = theme.isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2';
                        }
                      } else if (isPicked) {
                        borderCol = theme.palette.primary;
                        bgCol = theme.palette.surfaceAlt;
                      }

                      return (
                        <button
                          key={optKey}
                          disabled={mockSubmitted}
                          onClick={() => setMockAnswers((prev) => ({ ...prev, [q.id]: optKey }))}
                          className="text-left px-3.5 py-2.5 text-sm cursor-pointer disabled:cursor-default"
                          style={{
                            borderRadius: `${theme.radius.input}px`,
                            border: `1.5px solid ${borderCol}`,
                            backgroundColor: bgCol,
                          }}
                        >
                          <span className="font-tabular font-bold mr-2">{optKey}.</span>
                          <span>{q.lua_chon[optKey]}</span>
                        </button>
                      );
                    })}
                  </div>
                  {mockSubmitted && (
                    <p className="text-xs mt-2.5 flex items-start gap-1.5" style={{ color: theme.palette.textMuted }}>
                      <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: theme.palette.primary }} />
                      <span>
                        <strong style={{ color: theme.palette.text }}>Đáp án {q.dap_an_dung}: </strong>
                        {q.giai_thich}
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </StyledCard>
      )}
    </div>
  );
}
