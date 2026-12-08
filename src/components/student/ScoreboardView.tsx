import React, { useState } from 'react';
import { AlertTriangle, Award, BarChart3, Crown, Eye, Radar, Trophy, X } from 'lucide-react';
import type { StudentLeaderboardEntry, SubmissionRecord } from '../../types/app.ts';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { getRankInfo } from '../../theme/themePresets.ts';
import {
  AnimatedProgressBar,
  RankBadge,
  StyledCard,
  TactileButton,
} from '../shared/ThemeWidgets.tsx';

interface ScoreboardViewProps {
  currentUser: StudentLeaderboardEntry;
  leaderboard: StudentLeaderboardEntry[];
  submissions: SubmissionRecord[];
  onPracticeWeakness?: (target: 'mcq' | 'short' | 'essay' | 'dgnl' | 'games') => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  DocHieuTN: 'Đọc hiểu TN',
  DocHieuTL: 'Đọc hiểu TL',
  NLXH: 'Viết NLXH',
  NLVH: 'Viết NLVH',
  DGNL: 'Bài thi đánh giá năng lực quốc gia',
  Game: 'Trò chơi Văn học',
};

function getMasteryTier(avgScore: number): {
  label: string;
  desc: string;
  color: string;
} {
  if (avgScore >= 8.5) {
    return {
      label: 'Xuất sắc',
      desc: 'Điểm TB ≥ 8.5 · Sẵn sàng chinh phục đề Nâng cao & Bài thi đánh giá năng lực quốc gia',
      color: '#059669',
    };
  }
  if (avgScore >= 7.0) {
    return {
      label: 'Khá',
      desc: 'Điểm TB 7.0 – 8.4 · Vững nền tảng GDPT 2018, hãy bứt phá thêm',
      color: '#2563EB',
    };
  }
  if (avgScore >= 5.0) {
    return {
      label: 'Đạt yêu cầu',
      desc: 'Điểm TB 5.0 – 6.9 · Cần củng cố phần hay sai để lên Khá',
      color: '#D97706',
    };
  }
  return {
    label: 'Cần cố gắng',
    desc: 'Điểm TB < 5.0 · Hãy bắt đầu luyện lại phần kiến thức nền tảng',
    color: '#DC2626',
  };
}

function SkillRadarChart({
  skills,
  primaryColor,
  textColor,
  mutedColor,
  borderColor,
}: {
  skills: { label: string; value: number }[];
  primaryColor: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
}) {
  const cx = 160;
  const cy = 140;
  const maxR = 92;
  const levels = [2, 4, 6, 8, 10];

  const getPoint = (index: number, val: number) => {
    const angle = (Math.PI * 2 * index) / skills.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(10, val)) / 10) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const dataPolygon = skills
    .map((s, i) => {
      const p = getPoint(i, s.value);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 320 280" className="w-full max-w-[340px] mx-auto overflow-visible">
      {/* Concentric grid polygons */}
      {levels.map((lvl) => {
        const pts = skills
          .map((_, i) => {
            const p = getPoint(i, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={lvl}
            points={pts}
            fill="none"
            stroke={borderColor}
            strokeWidth={lvl === 10 ? 1.5 : 1}
            strokeDasharray={lvl === 10 ? undefined : '3 3'}
          />
        );
      })}

      {/* Axes */}
      {skills.map((_, i) => {
        const outer = getPoint(i, 10);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={outer.x}
            y2={outer.y}
            stroke={borderColor}
            strokeWidth="1"
          />
        );
      })}

      {/* Data Area */}
      <polygon
        points={dataPolygon}
        fill={primaryColor}
        fillOpacity="0.22"
        stroke={primaryColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Data Nodes & Labels */}
      {skills.map((s, i) => {
        const pt = getPoint(i, s.value);
        const lblPt = getPoint(i, 12.1);
        const anchor =
          Math.abs(lblPt.x - cx) < 12 ? 'middle' : lblPt.x > cx ? 'start' : 'end';
        return (
          <g key={s.label}>
            <circle cx={pt.x} cy={pt.y} r="4.5" fill={primaryColor} stroke="#FFFFFF" strokeWidth="1.5" />
            <text
              x={lblPt.x}
              y={lblPt.y}
              textAnchor={anchor}
              fill={textColor}
              fontSize="11"
              fontWeight="600"
            >
              {s.label}
            </text>
            <text
              x={lblPt.x}
              y={lblPt.y + 14}
              textAnchor={anchor}
              fill={mutedColor}
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {s.value.toFixed(1)}/10
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ScoreboardView({
  currentUser,
  leaderboard,
  submissions,
  onPracticeWeakness,
}: ScoreboardViewProps) {
  const { theme } = useAppTheme();
  const [activeTab, setActiveTab] = useState<'personal' | 'leaderboard'>('personal');
  const [chartType, setChartType] = useState<'radar' | 'bar'>('radar');
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionRecord | null>(null);

  const userRank = getRankInfo(theme, currentUser.xp);
  const skills = [
    { label: 'Đọc hiểu TN', value: currentUser.tbDocHieuTN },
    { label: 'Đọc hiểu TL', value: currentUser.tbDocHieuTL },
    { label: 'Viết NLXH', value: currentUser.tbNLXH },
    { label: 'Viết NLVH', value: currentUser.tbNLVH },
  ];
  const mastery = getMasteryTier(currentUser.avgScore);

  // Filter strictly for currentUser and compute per-module counts
  const mySubmissions = submissions.filter((s) => s.studentId === currentUser.id);
  const countDocHieu = mySubmissions.filter(
    (s) => s.category === 'DocHieuTN' || s.category === 'DocHieuTL',
  ).length;
  const countNLXH = mySubmissions.filter((s) => s.category === 'NLXH').length;
  const countNLVH = mySubmissions.filter((s) => s.category === 'NLVH').length;
  const countDGNL = mySubmissions.filter((s) => s.category === 'DGNL').length;
  const countGame = mySubmissions.filter((s) => s.category === 'Game').length;
  const totalCompleted = Math.max(currentUser.completedCount, mySubmissions.length);

  // Aggregate LoiSai_Chinh + lowest average skill to pinpoint top weakness
  const weaknessFreq = new Map<string, number>();
  for (const sub of mySubmissions) {
    if (sub.loiSaiChinh && sub.loiSaiChinh.trim()) {
      const k = sub.loiSaiChinh.trim();
      weaknessFreq.set(k, (weaknessFreq.get(k) ?? 0) + 1);
    }
    if (Array.isArray(sub.weakTopics)) {
      for (const wt of sub.weakTopics) {
        if (wt.trim()) {
          weaknessFreq.set(wt.trim(), (weaknessFreq.get(wt.trim()) ?? 0) + 1);
        }
      }
    }
  }
  const topLoggedErrors = Array.from(weaknessFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([label]) => label);

  const weakestSummaryText =
    topLoggedErrors.length > 0
      ? `Bạn đang hay sai phần ${topLoggedErrors.join(' và ')} (ưu tiên: ${currentUser.weakestSkill}).`
      : `Bạn đang cần củng cố phần ${currentUser.weakestSkill}.`;

  const weaknessTarget: 'mcq' | 'short' | 'essay' | 'dgnl' | 'games' = (() => {
    const low = `${topLoggedErrors.join(' ')} ${currentUser.weakestSkill}`.toLowerCase();
    if (low.includes('đgnl') || low.includes('dgnl') || low.includes('đánh giá năng lực') || low.includes('lỗi sai')) return 'dgnl';
    if (low.includes('nlxh') || low.includes('nlvh') || low.includes('viết') || low.includes('dẫn chứng')) {
      return 'essay';
    }
    if (low.includes('trắc nghiệm') || low.includes('vượt trạm')) return 'mcq';
    if (low.includes('game') || low.includes('trò chơi')) return 'games';
    return 'short';
  })();

  const top3 = leaderboard.slice(0, 3);
  const restStudents = leaderboard.slice(3);

  return (
    <div className="space-y-6">
      {/* Header & 2-Tab Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Hồ sơ năng lực &amp; Bảng xếp hạng
          </h1>
          <p className="text-sm mt-1" style={{ color: theme.palette.textMuted }}>
            {currentUser.fullName} · Lớp {currentUser.className} (Khối {currentUser.grade}) · Danh hiệu đồng bộ giao diện {theme.name}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 self-start"
          style={{
            backgroundColor: theme.palette.surfaceAlt,
            borderRadius: `${theme.radius.button}px`,
            border: `1px solid ${theme.palette.border}`,
          }}
        >
          <button
            onClick={() => setActiveTab('personal')}
            className="px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderRadius: `${Math.max(6, theme.radius.button - 4)}px`,
              backgroundColor: activeTab === 'personal' ? theme.palette.surface : 'transparent',
              color: activeTab === 'personal' ? theme.palette.primary : theme.palette.textMuted,
            }}
          >
            Phân tích cá nhân
          </button>
          <button
            onClick={() => setActiveTab('leaderboard')}
            className="px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderRadius: `${Math.max(6, theme.radius.button - 4)}px`,
              backgroundColor: activeTab === 'leaderboard' ? theme.palette.surface : 'transparent',
              color: activeTab === 'leaderboard' ? theme.palette.primary : theme.palette.textMuted,
            }}
          >
            Bảng xếp hạng lớp
          </button>
        </div>
      </div>

      {/* TAB 1: PERSONAL SCOREBOARD */}
      {activeTab === 'personal' && (
        <div className="space-y-6">
          {/* Bảng Phân Tích Cá Nhân: 4 chỉ số trực quan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Chỉ số 1: Tổng số đề đã làm (tách rõ Đọc hiểu, NLXH, NLVH, ĐGNL, Game) */}
            <StyledCard padding="md" className="flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold" style={{ color: theme.palette.textMuted }}>
                  1. Tổng số đề đã làm
                </div>
                <div className="font-tabular text-3xl font-bold mt-1" style={{ color: theme.palette.primary }}>
                  {totalCompleted}
                  <span className="text-xs font-normal ml-1" style={{ color: theme.palette.textMuted }}>
                    bài hoàn thành
                  </span>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]" style={{ borderColor: theme.palette.border, color: theme.palette.textMuted }}>
                <span>Đọc hiểu: <strong style={{ color: theme.palette.text }}>{countDocHieu}</strong></span>
                <span>NLXH: <strong style={{ color: theme.palette.text }}>{countNLXH}</strong></span>
                <span>NLVH: <strong style={{ color: theme.palette.text }}>{countNLVH}</strong></span>
                <span title="Bài thi đánh giá năng lực quốc gia">Đánh giá NLQG: <strong style={{ color: theme.palette.text }}>{countDGNL}</strong></span>
                <span className="col-span-2">Trò chơi (Game): <strong style={{ color: theme.palette.text }}>{countGame}</strong></span>
              </div>
            </StyledCard>

            {/* Chỉ số 2: Cấp độ hiện tại & XP */}
            <StyledCard padding="md" className="flex flex-col justify-between">
              <div className="flex items-center gap-3">
                <RankBadge
                  themeId={theme.id}
                  rankName={userRank.current.name}
                  accentColor={userRank.current.accentColor}
                  size={50}
                  tierLevel={userRank.tierIndex}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: theme.palette.textMuted }}>
                    2. Cấp độ &amp; XP
                  </div>
                  <div className="font-theme-heading text-base font-bold truncate">
                    {userRank.current.name}
                  </div>
                  <div className="font-tabular text-xs font-bold" style={{ color: theme.palette.primary }}>
                    {currentUser.xp.toLocaleString('vi-VN')} XP
                  </div>
                </div>
              </div>
              <div className="mt-3">
                <AnimatedProgressBar
                  value={userRank.progress}
                  label={userRank.next ? `Lên ${userRank.next.name}` : 'Bậc tối đa'}
                  sublabel={userRank.next ? `Còn ${userRank.xpNeeded} XP` : '100%'}
                  height={8}
                />
              </div>
            </StyledCard>

            {/* Chỉ số 3: Mức độ năng lực hiện tại */}
            <StyledCard padding="md" className="flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold" style={{ color: theme.palette.textMuted }}>
                  3. Mức độ năng lực hiện tại
                </div>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="font-theme-heading text-2xl font-bold" style={{ color: mastery.color }}>
                    {mastery.label}
                  </span>
                  <span className="font-tabular text-sm font-bold">
                    {currentUser.avgScore.toFixed(1)}/10
                  </span>
                </div>
                <p className="text-xs mt-1.5 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                  {mastery.desc}
                </p>
              </div>
              <div className="mt-2.5 text-[11px] font-tabular" style={{ color: theme.palette.textMuted }}>
                TB Đánh giá năng lực quốc gia: <strong style={{ color: theme.palette.text }}>{currentUser.tbDGNL.toFixed(1)}/10</strong> · Game: <strong style={{ color: theme.palette.text }}>{currentUser.tbGame.toFixed(1)}/10</strong>
              </div>
            </StyledCard>

            {/* Chỉ số 4: Cảnh báo Phần sai nhiều nhất + Nút Luyện lại ngay */}
            <StyledCard padding="md" className="flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>4. Cảnh báo &ldquo;Phần sai nhiều nhất&rdquo;</span>
                </div>
                <p className="text-xs mt-2 leading-relaxed" style={{ color: theme.palette.text }}>
                  {weakestSummaryText}
                </p>
              </div>
              {onPracticeWeakness && (
                <div className="mt-3">
                  <TactileButton
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => onPracticeWeakness(weaknessTarget)}
                  >
                    Luyện lại phần này ngay
                  </TactileButton>
                </div>
              )}
            </StyledCard>
          </div>

          {/* Overview + Chart Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Personal Rank Summary Card */}
            <StyledCard className="lg:col-span-5 flex flex-col justify-between" padding="lg">
              <div>
                <div className="flex items-center gap-4 mb-5">
                  <RankBadge
                    themeId={theme.id}
                    rankName={userRank.current.name}
                    accentColor={userRank.current.accentColor}
                    size={68}
                    tierLevel={userRank.tierIndex}
                  />
                  <div>
                    <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
                      {currentUser.fullName} · Lớp {currentUser.className}
                    </div>
                    <h2 className="font-theme-heading text-2xl font-bold mt-0.5">
                      {userRank.current.name}
                    </h2>
                    <div className="text-xs font-tabular mt-1" style={{ color: theme.palette.primary }}>
                      {currentUser.xp.toLocaleString('vi-VN')} XP tích lũy
                    </div>
                  </div>
                </div>

                <AnimatedProgressBar
                  value={userRank.progress}
                  label={
                    userRank.next
                      ? `Tiến độ thăng cấp: ${userRank.next.name}`
                      : 'Đã chạm bậc danh hiệu tối đa'
                  }
                  sublabel={userRank.next ? `Còn ${userRank.xpNeeded} XP` : '100%'}
                  height={11}
                />
              </div>

              {/* Key Metrics Row */}
              <div
                className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t"
                style={{ borderColor: theme.palette.border }}
              >
                <div>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                    TB Ngữ văn
                  </div>
                  <div className="font-tabular text-2xl sm:text-3xl font-bold mt-1" style={{ color: theme.palette.primary }}>
                    {currentUser.avgScore.toFixed(1)}
                    <span className="text-xs font-normal" style={{ color: theme.palette.textMuted }}>
                      /10
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                    TB Đánh giá NLQG
                  </div>
                  <div className="font-tabular text-2xl sm:text-3xl font-bold mt-1">
                    {currentUser.tbDGNL.toFixed(1)}
                    <span className="text-xs font-normal" style={{ color: theme.palette.textMuted }}>
                      /10
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                    Bài đã làm
                  </div>
                  <div className="font-tabular text-2xl sm:text-3xl font-bold mt-1">
                    {totalCompleted}
                  </div>
                </div>
              </div>
            </StyledCard>

            {/* Skill Capability Chart (Radar / Bar Switch) */}
            <StyledCard className="lg:col-span-7 flex flex-col justify-between" padding="lg">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-theme-heading text-lg font-bold">
                    Biểu đồ năng lực 4 kỹ năng cốt lõi
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                    Phân tách Đọc hiểu TN · Đọc hiểu TL · Viết NLXH · Viết NLVH
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <TactileButton
                    size="sm"
                    variant={chartType === 'radar' ? 'primary' : 'outline'}
                    onClick={() => setChartType('radar')}
                  >
                    <Radar className="w-3.5 h-3.5" />
                    Radar
                  </TactileButton>
                  <TactileButton
                    size="sm"
                    variant={chartType === 'bar' ? 'primary' : 'outline'}
                    onClick={() => setChartType('bar')}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    Cột
                  </TactileButton>
                </div>
              </div>

              {chartType === 'radar' ? (
                <SkillRadarChart
                  skills={skills}
                  primaryColor={theme.palette.primary}
                  textColor={theme.palette.text}
                  mutedColor={theme.palette.textMuted}
                  borderColor={theme.palette.borderStrong}
                />
              ) : (
                <div className="space-y-3.5 py-2">
                  {[
                    ...skills,
                    { label: 'Bài thi đánh giá năng lực quốc gia', value: currentUser.tbDGNL },
                    { label: 'Trò chơi Văn học', value: currentUser.tbGame },
                  ].map((s) => (
                    <AnimatedProgressBar
                      key={s.label}
                      value={s.value * 10}
                      label={s.label}
                      sublabel={`${s.value.toFixed(1)} / 10.0`}
                      height={12}
                    />
                  ))}
                </div>
              )}
            </StyledCard>
          </div>

          {/* Detailed Score Table per Module */}
          <StyledCard padding="lg">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="font-theme-heading text-lg font-bold">
                  Bảng điểm chi tiết từng phân hệ
                </h3>
                <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                  Nhấn &ldquo;Xem chi tiết Rubric&rdquo; để kiểm tra điểm thành phần và nhận xét từ AI
                </p>
              </div>
              <span className="text-xs font-tabular" style={{ color: theme.palette.textMuted }}>
                {submissions.length} bài đã nộp
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs"
                    style={{ borderColor: theme.palette.border, color: theme.palette.textMuted }}
                  >
                    <th className="py-3 pr-4 font-semibold">Tên bài làm</th>
                    <th className="py-3 px-3 font-semibold">Phân hệ</th>
                    <th className="py-3 px-3 font-semibold">Ngày nộp</th>
                    <th className="py-3 px-3 font-semibold text-right">Điểm (Thang 10)</th>
                    <th className="py-3 px-3 font-semibold text-right">XP</th>
                    <th className="py-3 pl-4 font-semibold text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: theme.palette.border }}>
                  {submissions.map((sub) => (
                    <tr key={sub.id} className="hover:opacity-95">
                      <td className="py-3.5 pr-4 font-medium">{sub.title}</td>
                      <td className="py-3.5 px-3 text-xs whitespace-nowrap" style={{ color: theme.palette.textMuted }}>
                        {CATEGORY_LABELS[sub.category] ?? sub.category}
                      </td>
                      <td className="py-3.5 px-3 font-tabular text-xs whitespace-nowrap" style={{ color: theme.palette.textMuted }}>
                        {sub.submittedAt}
                      </td>
                      <td className="py-3.5 px-3 font-tabular font-bold text-right whitespace-nowrap" style={{ color: theme.palette.primary }}>
                        {sub.score10.toFixed(1)}
                        {sub.score4 !== undefined && (
                          <span className="text-xs font-normal ml-1" style={{ color: theme.palette.textMuted }}>
                            ({sub.score4.toFixed(2)}/4)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-tabular text-xs text-right whitespace-nowrap">
                        +{sub.xpEarned}
                      </td>
                      <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                        <TactileButton
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedSubmission(sub)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem chi tiết Rubric
                        </TactileButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </StyledCard>
        </div>
      )}

      {/* TAB 2: CLASS LEADERBOARD WITH TOP 3 PODIUM */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-6">
          {/* Podium Stage: 2nd Left, 1st Center Tallest, 3rd Right */}
          <StyledCard padding="lg">
            <div className="text-center mb-6">
              <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
                Đồng bộ từ bảng Users & KetQua_HocTap
              </div>
              <h2 className="font-theme-heading text-xl sm:text-2xl font-bold mt-1">
                Bục vinh quang Top 3 Học sinh xuất sắc
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto pt-4">
              {/* Rank 2 (Left) */}
              {top3[1] && (() => {
                const r2 = getRankInfo(theme, top3[1].xp);
                return (
                  <div
                    className="order-2 md:order-1 p-5 text-center flex flex-col items-center"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderRadius: `${theme.radius.card}px`,
                      border: `1.5px solid ${theme.palette.borderStrong}`,
                      minHeight: '230px',
                    }}
                  >
                    <div className="inline-flex items-center gap-1 text-xs font-tabular font-bold mb-2 text-slate-500 dark:text-slate-300">
                      <Award className="w-4 h-4" />
                      Hạng 2
                    </div>
                    <RankBadge
                      themeId={theme.id}
                      rankName={r2.current.name}
                      accentColor={r2.current.accentColor}
                      size={56}
                      tierLevel={r2.tierIndex}
                    />
                    <div className="font-bold text-base mt-3">
                      {top3[1].fullName} {top3[1].isCurrentUser ? '(Bạn)' : ''}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                      Lớp {top3[1].className} · {r2.current.name}
                    </div>
                    <div className="font-tabular font-bold text-lg mt-3" style={{ color: theme.palette.primary }}>
                      {top3[1].xp.toLocaleString('vi-VN')} XP
                    </div>
                    <div className="text-xs font-tabular mt-0.5" style={{ color: theme.palette.textMuted }}>
                      Điểm TB: {top3[1].avgScore.toFixed(1)}
                    </div>
                  </div>
                );
              })()}

              {/* Rank 1 (Center, Tallest) */}
              {top3[0] && (() => {
                const r1 = getRankInfo(theme, top3[0].xp);
                return (
                  <div
                    className="order-1 md:order-2 p-6 text-center flex flex-col items-center relative"
                    style={{
                      backgroundColor: theme.palette.surface,
                      borderRadius: `${theme.radius.card}px`,
                      border: `2px solid ${theme.palette.accent}`,
                      boxShadow: theme.isDark
                        ? '0 0 28px -6px rgba(234, 179, 8, 0.35)'
                        : '0 14px 32px -12px rgba(217, 119, 6, 0.28)',
                      minHeight: '275px',
                    }}
                  >
                    <div
                      className="inline-flex items-center gap-1.5 text-xs font-tabular font-bold mb-2"
                      style={{ color: theme.palette.accent }}
                    >
                      <Crown className="w-5 h-5" />
                      Hạng 1 · Quán quân
                    </div>
                    <RankBadge
                      themeId={theme.id}
                      rankName={r1.current.name}
                      accentColor={r1.current.accentColor}
                      size={74}
                      tierLevel={r1.tierIndex}
                    />
                    <div className="font-theme-heading font-bold text-lg mt-3">
                      {top3[0].fullName} {top3[0].isCurrentUser ? '(Bạn)' : ''}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                      Lớp {top3[0].className} · {r1.current.name}
                    </div>
                    <div className="font-tabular font-bold text-2xl mt-3" style={{ color: theme.palette.primary }}>
                      {top3[0].xp.toLocaleString('vi-VN')} XP
                    </div>
                    <div className="text-xs font-tabular mt-0.5" style={{ color: theme.palette.textMuted }}>
                      Điểm TB: {top3[0].avgScore.toFixed(1)}
                    </div>
                  </div>
                );
              })()}

              {/* Rank 3 (Right) */}
              {top3[2] && (() => {
                const r3 = getRankInfo(theme, top3[2].xp);
                return (
                  <div
                    className="order-3 p-5 text-center flex flex-col items-center"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderRadius: `${theme.radius.card}px`,
                      border: `1.5px solid ${theme.palette.border}`,
                      minHeight: '212px',
                    }}
                  >
                    <div className="inline-flex items-center gap-1 text-xs font-tabular font-bold mb-2 text-amber-700 dark:text-amber-400">
                      <Trophy className="w-4 h-4" />
                      Hạng 3
                    </div>
                    <RankBadge
                      themeId={theme.id}
                      rankName={r3.current.name}
                      accentColor={r3.current.accentColor}
                      size={52}
                      tierLevel={r3.tierIndex}
                    />
                    <div className="font-bold text-base mt-3">
                      {top3[2].fullName} {top3[2].isCurrentUser ? '(Bạn)' : ''}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                      Lớp {top3[2].className} · {r3.current.name}
                    </div>
                    <div className="font-tabular font-bold text-lg mt-3" style={{ color: theme.palette.primary }}>
                      {top3[2].xp.toLocaleString('vi-VN')} XP
                    </div>
                    <div className="text-xs font-tabular mt-0.5" style={{ color: theme.palette.textMuted }}>
                      Điểm TB: {top3[2].avgScore.toFixed(1)}
                    </div>
                  </div>
                );
              })()}
            </div>
          </StyledCard>

          {/* Remaining Students Ranking List */}
          <StyledCard padding="lg">
            <h3 className="font-theme-heading text-lg font-bold mb-4">
              Danh sách xếp hạng toàn khối
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs"
                    style={{ borderColor: theme.palette.border, color: theme.palette.textMuted }}
                  >
                    <th className="py-2.5 pr-3 font-semibold">Hạng</th>
                    <th className="py-2.5 px-3 font-semibold">Họ và tên</th>
                    <th className="py-2.5 px-3 font-semibold">Lớp</th>
                    <th className="py-2.5 px-3 font-semibold">Danh hiệu ({theme.name})</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Tổng XP</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Điểm TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: theme.palette.border }}>
                  {restStudents.map((stu, i) => {
                    const rankObj = getRankInfo(theme, stu.xp);
                    return (
                      <tr
                        key={stu.id}
                        style={{
                          backgroundColor: stu.isCurrentUser ? theme.palette.surfaceAlt : 'transparent',
                        }}
                      >
                        <td className="py-3 pr-3 font-tabular font-bold">#{i + 4}</td>
                        <td className="py-3 px-3 font-semibold">
                          {stu.fullName} {stu.isCurrentUser ? '(Bạn)' : ''}
                        </td>
                        <td className="py-3 px-3 text-xs" style={{ color: theme.palette.textMuted }}>
                          {stu.className}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold" style={{ color: rankObj.current.accentColor }}>
                          {rankObj.current.name}
                        </td>
                        <td className="py-3 px-3 font-tabular font-bold text-right" style={{ color: theme.palette.primary }}>
                          {stu.xp.toLocaleString('vi-VN')} XP
                        </td>
                        <td className="py-3 pl-3 font-tabular font-semibold text-right">
                          {stu.avgScore.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </StyledCard>
        </div>
      )}

      {/* Rubric Detail Modal */}
      {selectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setSelectedSubmission(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.palette.surface,
              color: theme.palette.text,
              borderRadius: `${theme.radius.card}px`,
              border: `1.5px solid ${theme.palette.borderStrong}`,
            }}
          >
            <div className="flex items-start justify-between gap-4 mb-4 pb-3 border-b" style={{ borderColor: theme.palette.border }}>
              <div>
                <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                  {CATEGORY_LABELS[selectedSubmission.category]} · Nộp ngày {selectedSubmission.submittedAt}
                </div>
                <h3 className="font-theme-heading text-lg font-bold mt-0.5">
                  {selectedSubmission.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                aria-label="Đóng chi tiết Rubric"
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
                style={{ color: theme.palette.textMuted }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 mb-5 p-4" style={{ backgroundColor: theme.palette.surfaceAlt, borderRadius: `${theme.radius.input}px` }}>
              <div>
                <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                  Nhận xét tổng quát từ AI
                </div>
                <p className="text-sm leading-relaxed mt-1">{selectedSubmission.aiSummary}</p>
              </div>
              <div className="text-right shrink-0 font-tabular pl-4 border-l" style={{ borderColor: theme.palette.border }}>
                <div className="text-2xl font-bold" style={{ color: theme.palette.primary }}>
                  {selectedSubmission.score10.toFixed(1)}/10
                </div>
                <div className="text-xs" style={{ color: theme.palette.textMuted }}>
                  +{selectedSubmission.xpEarned} XP
                </div>
              </div>
            </div>

            <h4 className="text-sm font-bold mb-3">Bảng điểm thành phần các tiêu chí</h4>
            <div className="space-y-3">
              {selectedSubmission.rubricBreakdown.map((item, i) => (
                <div
                  key={i}
                  className="p-3.5"
                  style={{
                    borderRadius: `${theme.radius.input}px`,
                    border: `1px solid ${theme.palette.border}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-sm font-semibold">{item.name}</span>
                    <span className="font-tabular text-xs font-bold" style={{ color: theme.palette.primary }}>
                      {item.score} / {item.maxScore}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: theme.palette.textMuted }}>
                    {item.comment}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
