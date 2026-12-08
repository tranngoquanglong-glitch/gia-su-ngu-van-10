import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  Grid3X3,
  Heart,
  HelpCircle,
  Lightbulb,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  Trophy,
  Type as TypeIcon,
} from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { useSoundEffects } from '../../utils/soundAndEffects.ts';
import {
  INITIAL_DOAN_CHU,
  INITIAL_GHEP_CAP,
  INITIAL_TRUC_XINH,
} from '../../data/curriculumGdpt2018.ts';
import { AnimatedProgressBar, StyledCard, TactileButton } from '../shared/ThemeWidgets.tsx';
import type {
  DoanChuItem,
  GhepCapSet,
  GradeLevel,
  RubricCriterionScore,
  SkillCategory,
  TrucXinhStage,
} from '../../types/app.ts';

interface GamesHubViewProps {
  defaultGrade?: GradeLevel;
  onRecordSubmission: (payload: {
    title: string;
    category: SkillCategory;
    score10: number;
    xpEarned: number;
    aiSummary: string;
    rubricBreakdown: RubricCriterionScore[];
  }) => Promise<void>;
}

function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Custom SVG literary artwork revealed behind Trúc Xinh 3x4 grid (zero external links) */
function LiteraryStageArtwork({
  artworkTheme,
  caption,
}: {
  artworkTheme: TrucXinhStage['artworkTheme'];
  caption: string;
}) {
  if (artworkTheme === 'dam_san') {
    return (
      <svg viewBox="0 0 600 420" className="w-full h-full object-cover" aria-label={caption}>
        <defs>
          <linearGradient id="dsSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C2D12" />
            <stop offset="55%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FEF3C7" />
          </linearGradient>
        </defs>
        <rect width="600" height="420" fill="url(#dsSky)" />
        <circle cx="465" cy="95" r="54" fill="#FDE68A" opacity="0.92" />
        <path d="M0 300 L120 185 L235 270 L365 160 L495 255 L600 200 L600 420 L0 420 Z" fill="#451A03" opacity="0.85" />
        <path d="M0 345 Q150 295 300 335 T600 325 L600 420 L0 420 Z" fill="#1C1917" />
        {/* Nhà dài silhouette */}
        <path d="M40 315 L95 275 L230 275 L260 315 Z" fill="#292524" />
        <rect x="65" y="315" width="165" height="36" fill="#44403C" />
        {/* Hero with shield & sword */}
        <circle cx="345" cy="222" r="18" fill="#FEF3C7" />
        <path d="M345 242 L345 308 M345 262 L305 235 M345 262 L392 238 M345 308 L322 355 M345 308 L372 355" stroke="#FEF3C7" strokeWidth="8" strokeLinecap="round" />
        <circle cx="294" cy="240" r="24" fill="#B91C1C" stroke="#FDE68A" strokeWidth="4" />
        <line x1="392" y1="238" x2="435" y2="188" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" />
        <text x="300" y="394" textAnchor="middle" fill="#FEF3C7" fontSize="18" fontWeight="700" fontFamily="serif">
          SỬ THI ĐĂM SĂN · ĐẠI NGÀN TÂY NGUYÊN
        </text>
      </svg>
    );
  }

  if (artworkTheme === 'truyen_kieu') {
    return (
      <svg viewBox="0 0 600 420" className="w-full h-full object-cover" aria-label={caption}>
        <defs>
          <linearGradient id="tkSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="65%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect width="600" height="420" fill="url(#tkSky)" />
        <circle cx="445" cy="98" r="48" fill="#FEF9C3" />
        <path d="M0 320 Q180 285 360 318 T600 300 L600 420 L0 420 Z" fill="#0F172A" opacity="0.9" />
        {/* Willow branches */}
        <path d="M90 40 Q120 130 85 240 M135 30 Q165 130 140 250 M180 45 Q200 120 185 220" stroke="#93C5FD" strokeWidth="3" fill="none" opacity="0.65" />
        {/* Lầu Ngưng Bích pavilion */}
        <path d="M225 225 L345 190 L465 225 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="2" />
        <rect x="260" y="225" width="170" height="75" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
        {/* Golden đàn tỳ bà emblem */}
        <ellipse cx="345" cy="268" rx="18" ry="26" fill="#F59E0B" opacity="0.9" />
        <line x1="345" y1="226" x2="345" y2="294" stroke="#FEF3C7" strokeWidth="2" />
        <text x="300" y="392" textAnchor="middle" fill="#FEF9C3" fontSize="18" fontWeight="700" fontFamily="serif">
          TRUYỆN KIỀU · ĐẠI THI HÀO NGUYỄN DU
        </text>
      </svg>
    );
  }

  // Tây Tiến artwork
  return (
    <svg viewBox="0 0 600 420" className="w-full h-full object-cover" aria-label={caption}>
      <defs>
        <linearGradient id="ttSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>
      <rect width="600" height="420" fill="url(#ttSky)" />
      <ellipse cx="170" cy="125" rx="110" ry="24" fill="#F8FAFC" opacity="0.22" />
      <ellipse cx="445" cy="145" rx="125" ry="26" fill="#F8FAFC" opacity="0.22" />
      <path d="M0 290 L130 135 L240 245 L380 110 L515 240 L600 185 L600 420 L0 420 Z" fill="#0F172A" opacity="0.88" />
      {/* Sông Mã winding */}
      <path d="M0 365 Q180 315 320 355 T600 345" stroke="#5EEAD4" strokeWidth="10" fill="none" opacity="0.7" />
      {/* Marching silhouettes */}
      {[210, 265, 320].map((x, idx) => (
        <g key={x} transform={`translate(${x}, ${240 - idx * 8})`}>
          <circle cx="0" cy="0" r="8" fill="#F8FAFC" />
          <line x1="0" y1="8" x2="0" y2="38" stroke="#F8FAFC" strokeWidth="4" />
          <line x1="0" y1="18" x2="18" y2="-10" stroke="#FDE047" strokeWidth="3" />
        </g>
      ))}
      <text x="300" y="395" textAnchor="middle" fill="#F8FAFC" fontSize="18" fontWeight="700" fontFamily="serif">
        TÂY TIẾN · HÀO KHÍ NÚI RỪNG TÂY BẮC
      </text>
    </svg>
  );
}

interface TrucXinhTile {
  uid: string;
  pairId: string;
  text: string;
  tileNumber: number;
}

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

export function GamesHubView({
  defaultGrade = '10',
  onRecordSubmission,
}: GamesHubViewProps) {
  const { theme } = useAppTheme();
  const { playCorrect, playWrong, playVictory, playTick } = useSoundEffects();
  const [grade, setGrade] = useState<GradeLevel>(defaultGrade);
  const [activeGame, setActiveGame] = useState<'truc_xinh' | 'doan_chu' | 'ghep_cap'>('truc_xinh');
  const [toast, setToast] = useState<string | null>(null);
  const [aiGenerating, setAiGenerating] = useState(false);

  // Dynamic banks (seeded + AI generated)
  const [doanChuBank, setDoanChuBank] = useState<DoanChuItem[]>(INITIAL_DOAN_CHU);
  const [ghepCapBank, setGhepCapBank] = useState<GhepCapSet[]>(INITIAL_GHEP_CAP);

  // =========================================================================
  // GAME 1: TRÚC XINH STATE
  // =========================================================================
  const trucXinhStage = useMemo(
    () => INITIAL_TRUC_XINH.find((s) => s.grade === grade) ?? INITIAL_TRUC_XINH[0],
    [grade],
  );
  const [txTiles, setTxTiles] = useState<TrucXinhTile[]>([]);
  const [txFlipped, setTxFlipped] = useState<string[]>([]);
  const [txMatchedPairs, setTxMatchedPairs] = useState<string[]>([]);
  const [txLocked, setTxLocked] = useState(false);
  const [txMoves, setTxMoves] = useState(0);
  const [txSecretInput, setTxSecretInput] = useState('');
  const [txSecretSolved, setTxSecretSolved] = useState(false);
  const [txGuessFeedback, setTxGuessFeedback] = useState<string | null>(null);

  const initTrucXinh = (stage: TrucXinhStage) => {
    const raw: Array<{ uid: string; pairId: string; text: string }> = [];
    stage.pairs.forEach((p) => {
      raw.push({ uid: `${p.id}-L`, pairId: p.id, text: p.left });
      raw.push({ uid: `${p.id}-R`, pairId: p.id, text: p.right });
    });
    const shuffled = shuffleArray(raw).map((tile, idx) => ({
      ...tile,
      tileNumber: idx + 1,
    }));
    setTxTiles(shuffled);
    setTxFlipped([]);
    setTxMatchedPairs([]);
    setTxLocked(false);
    setTxMoves(0);
    setTxSecretInput('');
    setTxSecretSolved(false);
    setTxGuessFeedback(null);
  };

  useEffect(() => {
    initTrucXinh(trucXinhStage);
  }, [trucXinhStage]);

  const txAllCleared = txSecretSolved || txMatchedPairs.length === trucXinhStage.pairs.length;

  const handleTileClick = (tile: TrucXinhTile) => {
    if (txLocked || txAllCleared) return;
    if (txMatchedPairs.includes(tile.pairId) || txFlipped.includes(tile.uid)) return;

    const nextFlipped = [...txFlipped, tile.uid];
    setTxFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setTxLocked(true);
      setTxMoves((m) => m + 1);
      const first = txTiles.find((t) => t.uid === nextFlipped[0]);
      const second = txTiles.find((t) => t.uid === nextFlipped[1]);
      if (first && second && first.pairId === second.pairId) {
        playCorrect();
        const updatedMatched = [...txMatchedPairs, first.pairId];
        setTimeout(async () => {
          setTxMatchedPairs(updatedMatched);
          setTxFlipped([]);
          setTxLocked(false);
          if (updatedMatched.length === trucXinhStage.pairs.length) {
            playVictory();
            const score10 = Math.max(7.5, Math.min(10, Number((10 - Math.max(0, txMoves - 6) * 0.25).toFixed(1))));
            const xpEarned = Math.round(130 + score10 * 8);
            await onRecordSubmission({
              title: `Trúc Xinh — ${trucXinhStage.secretAnswer}`,
              category: 'Game',
              score10,
              xpEarned,
              aiSummary: `Mở trọn 12 ô tranh "${trucXinhStage.secretAnswer}" sau ${txMoves + 1} lượt lật.`,
              rubricBreakdown: [
                {
                  name: 'Hoàn thành 6 cặp kiến thức',
                  score: 6,
                  maxScore: 6,
                  comment: `Khớp đủ 6/6 cặp kiến thức Khối ${trucXinhStage.grade}.`,
                },
              ],
            });
            setToast(`Tuyệt vời! Đã mở toàn bộ bức tranh "${trucXinhStage.secretAnswer}" · +${xpEarned} XP`);
          }
        }, 420);
      } else {
        playWrong();
        setTimeout(() => {
          setTxFlipped([]);
          setTxLocked(false);
        }, 800);
      }
    }
  };

  const handleSecretGuess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txSecretInput.trim() || txAllCleared) return;
    const norm = normalizeVietnamese(txSecretInput);
    const validAnswers = [normalizeVietnamese(trucXinhStage.secretAnswer), ...trucXinhStage.secretAliases];
    if (validAnswers.some((ans) => norm.includes(ans) || ans.includes(norm))) {
      playVictory();
      setTxSecretSolved(true);
      setTxMatchedPairs(trucXinhStage.pairs.map((p) => p.id));
      const hiddenPairsLeft = trucXinhStage.pairs.length - txMatchedPairs.length;
      const bonusXp = 150 + hiddenPairsLeft * 20;
      setTxGuessFeedback(`Chính xác tuyệt đối! Bạn đoán sớm khi còn ${hiddenPairsLeft} cặp ẩn (+${bonusXp} XP thưởng).`);
      await onRecordSubmission({
        title: `Trúc Xinh (Đoán sớm) — ${trucXinhStage.secretAnswer}`,
        category: 'Game',
        score10: 10,
        xpEarned: bonusXp,
        aiSummary: `Đoán đúng bức tranh bí mật "${trucXinhStage.secretAnswer}" khi vẫn còn ${hiddenPairsLeft} cặp chưa mở!`,
        rubricBreakdown: [
          {
            name: 'Đoán tranh bí mật sớm',
            score: 10,
            maxScore: 10,
            comment: `Nhận thưởng +${bonusXp} XP cho tư duy nhận diện tác phẩm nhanh.`,
          },
        ],
      });
      setToast(`Đoán đúng bức tranh "${trucXinhStage.secretAnswer}" · +${bonusXp} XP!`);
    } else {
      playWrong();
      setTxGuessFeedback('Chưa chính xác! Hãy lật thêm vài ô để quan sát chi tiết bức tranh nhé.');
    }
  };

  // =========================================================================
  // GAME 2: ĐOÁN CHỮ VĂN HỌC STATE
  // =========================================================================
  const gradeDoanChu = useMemo(
    () => doanChuBank.filter((it) => it.grade === grade),
    [doanChuBank, grade],
  );
  const [dcIdx, setDcIdx] = useState(0);
  const [dcGuessed, setDcGuessed] = useState<string[]>([]);
  const [dcHearts, setDcHearts] = useState(5);
  const [dcRecorded, setDcRecorded] = useState(false);

  const currentDc = gradeDoanChu[dcIdx % Math.max(1, gradeDoanChu.length)] ?? doanChuBank[0];
  const dcLetters = useMemo(
    () =>
      Array.from(
        new Set(
          currentDc.keyword
            .toUpperCase()
            .replace(/[^A-Z]/g, '')
            .split(''),
        ),
      ),
    [currentDc],
  );
  const dcWon = dcLetters.length > 0 && dcLetters.every((ch) => dcGuessed.includes(ch));
  const dcLost = dcHearts <= 0 && !dcWon;

  const resetDoanChuRound = (nextIdx?: number) => {
    if (typeof nextIdx === 'number') setDcIdx(nextIdx);
    setDcGuessed([]);
    setDcHearts(5);
    setDcRecorded(false);
  };

  useEffect(() => {
    resetDoanChuRound(0);
  }, [grade]);

  const handleDcKey = async (letter: string) => {
    if (dcWon || dcLost || dcGuessed.includes(letter)) return;
    const nextGuessed = [...dcGuessed, letter];
    setDcGuessed(nextGuessed);

    if (!dcLetters.includes(letter)) {
      playWrong();
      setDcHearts((h) => Math.max(0, h - 1));
    } else if (dcLetters.every((ch) => nextGuessed.includes(ch)) && !dcRecorded) {
      playVictory();
      setDcRecorded(true);
      const score10 = Number((6 + (dcHearts / 5) * 4).toFixed(1));
      const xpEarned = Math.round(90 + dcHearts * 22);
      await onRecordSubmission({
        title: `Đoán Chữ Văn Học — ${currentDc.keyword}`,
        category: 'Game',
        score10,
        xpEarned,
        aiSummary: `Giải mã thành công từ khóa "${currentDc.keyword}" với ${dcHearts}/5 tim còn lại.`,
        rubricBreakdown: [
          {
            name: 'Độ chính xác đoán chữ',
            score: dcHearts,
            maxScore: 5,
            comment: currentDc.knowledgeCard,
          },
        ],
      });
      setToast(`Giải mã thành công "${currentDc.keyword}" · +${xpEarned} XP`);
    } else {
      playCorrect();
    }
  };

  const handleDcHint = () => {
    if (dcWon || dcLost) return;
    const missing = dcLetters.filter((ch) => !dcGuessed.includes(ch));
    if (missing.length === 0) return;
    handleDcKey(missing[0]);
  };

  // =========================================================================
  // GAME 3: GHÉP CẶP CHỮ TỐC ĐỘ STATE
  // =========================================================================
  const currentGcSet = useMemo(
    () => ghepCapBank.find((s) => s.grade === grade) ?? ghepCapBank[0],
    [ghepCapBank, grade],
  );
  const [gcLeftItems, setGcLeftItems] = useState<Array<{ id: string; text: string }>>([]);
  const [gcRightItems, setGcRightItems] = useState<Array<{ id: string; text: string }>>([]);
  const [gcSelectedLeft, setGcSelectedLeft] = useState<string | null>(null);
  const [gcMatched, setGcMatched] = useState<string[]>([]);
  const [gcWrongPair, setGcWrongPair] = useState<{ left: string; right: string } | null>(null);
  const [gcTimeLeft, setGcTimeLeft] = useState(60);
  const [gcRunning, setGcRunning] = useState(false);
  const [gcCombo, setGcCombo] = useState(0);
  const [gcMaxCombo, setGcMaxCombo] = useState(0);
  const [gcDone, setGcDone] = useState(false);

  const initGhepCap = (setObj: GhepCapSet) => {
    setGcLeftItems(shuffleArray(setObj.pairs.map((p) => ({ id: p.id, text: p.left }))));
    setGcRightItems(shuffleArray(setObj.pairs.map((p) => ({ id: p.id, text: p.right }))));
    setGcSelectedLeft(null);
    setGcMatched([]);
    setGcWrongPair(null);
    setGcTimeLeft(60);
    setGcRunning(false);
    setGcCombo(0);
    setGcMaxCombo(0);
    setGcDone(false);
  };

  useEffect(() => {
    initGhepCap(currentGcSet);
  }, [currentGcSet]);

  useEffect(() => {
    if (!gcRunning || gcDone || activeGame !== 'ghep_cap') return;
    const timer = window.setInterval(() => {
      setGcTimeLeft((prev) => {
        if (prev <= 1) {
          setGcRunning(false);
          setGcDone(true);
          return 0;
        }
        const nextVal = prev - 1;
        if (nextVal <= 10 && nextVal > 0) {
          playTick(nextVal % 2 === 0);
        }
        return nextVal;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gcRunning, gcDone, activeGame, playTick]);

  const handleGcPickRight = async (rightId: string, event?: React.MouseEvent<HTMLButtonElement>) => {
    if (!gcSelectedLeft || gcDone || gcMatched.includes(rightId)) return;
    if (!gcRunning) setGcRunning(true);

    if (gcSelectedLeft === rightId) {
      const nextMatched = [...gcMatched, rightId];
      const nextCombo = gcCombo + 1;
      setGcMatched(nextMatched);
      setGcCombo(nextCombo);
      setGcMaxCombo((m) => Math.max(m, nextCombo));
      setGcSelectedLeft(null);

      if (nextMatched.length === currentGcSet.pairs.length) {
        playVictory();
        setGcRunning(false);
        setGcDone(true);
        const score10 = Math.min(10, Number((7 + (gcTimeLeft / 60) * 3).toFixed(1)));
        const xpEarned = Math.round(110 + gcTimeLeft * 2 + nextCombo * 15);
        await onRecordSubmission({
          title: `Ghép Cặp Tốc Độ — ${currentGcSet.title}`,
          category: 'Game',
          score10,
          xpEarned,
          aiSummary: `Ghép đúng ${nextMatched.length}/${currentGcSet.pairs.length} cặp · Còn ${gcTimeLeft}s · Combo x${Math.max(gcMaxCombo, nextCombo)}.`,
          rubricBreakdown: [
            {
              name: 'Tốc độ ghép cặp kiến thức',
              score: nextMatched.length,
              maxScore: currentGcSet.pairs.length,
              comment: `Hoàn thành trong ${60 - gcTimeLeft} giây với Combo tối đa x${Math.max(gcMaxCombo, nextCombo)}.`,
            },
          ],
        });
        setToast(`Phá đảo Ghép Cặp Tốc Độ! Còn ${gcTimeLeft}s · +${xpEarned} XP`);
      } else {
        playCorrect(event?.currentTarget);
      }
    } else {
      playWrong();
      setGcCombo(0);
      setGcWrongPair({ left: gcSelectedLeft, right: rightId });
      setGcTimeLeft((t) => Math.max(0, t - 2));
      setTimeout(() => {
        setGcWrongPair(null);
        setGcSelectedLeft(null);
      }, 450);
    }
  };

  // =========================================================================
  // AI GENERATE NEW GAME ROUND
  // =========================================================================
  const handleAiGenerateGame = async () => {
    setAiGenerating(true);
    setToast(null);
    try {
      const gameType = activeGame === 'ghep_cap' ? 'GhepCap' : 'DoanChu';
      const res = await fetch('/api/ai/generate-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade, gameType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể sinh màn chơi mới.');

      if (data.gameType === 'DoanChu' && Array.isArray(data.items) && data.items.length > 0) {
        setDoanChuBank((prev) => [...data.items, ...prev]);
        setActiveGame('doan_chu');
        resetDoanChuRound(0);
        setToast(`AI đã tạo ${data.items.length} từ khóa Đoán Chữ mới cho Khối ${grade}!`);
      } else if (data.gameType === 'GhepCap' && data.set) {
        setGhepCapBank((prev) => [data.set, ...prev]);
        setActiveGame('ghep_cap');
        initGhepCap(data.set);
        setToast(`AI đã tạo bộ Ghép Cặp mới "${data.set.title}"!`);
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Lỗi kết nối AI tạo màn chơi.');
    } finally {
      setAiGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Phần 5 · Trò chơi Văn học Tương tác
          </h1>
          <p className="text-sm mt-1" style={{ color: theme.palette.textMuted }}>
            Học mà chơi chuẩn GDPT 2018 (Khối 10 · 11 · 12) · Ghi nhận XP trực tiếp vào Bảng xếp hạng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['10', '11', '12'] as GradeLevel[]).map((g) => (
            <TactileButton
              key={g}
              size="sm"
              variant={grade === g ? 'primary' : 'outline'}
              onClick={() => setGrade(g)}
            >
              Khối {g}
            </TactileButton>
          ))}
          <TactileButton
            size="sm"
            variant="secondary"
            disabled={aiGenerating}
            onClick={handleAiGenerateGame}
          >
            {aiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            AI Tạo màn chơi mới
          </TactileButton>
        </div>
      </div>

      {/* Game Switcher Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {[
          {
            id: 'truc_xinh' as const,
            title: 'Trúc Xinh',
            desc: 'Lật 12 ô số ghép cặp kiến thức · Mở bức tranh bí mật',
            icon: Grid3X3,
          },
          {
            id: 'doan_chu' as const,
            title: 'Đoán Chữ Văn Học',
            desc: 'Bàn phím cảm ứng · 5 tim · Giải mã từ khóa & kiến thức',
            icon: TypeIcon,
          },
          {
            id: 'ghep_cap' as const,
            title: 'Ghép Cặp Chữ Tốc Độ',
            desc: 'Đếm ngược 60s · Chuỗi Combo · Sai trừ 2 giây',
            icon: Link2,
          },
        ].map((g) => {
          const Icon = g.icon;
          const active = activeGame === g.id;
          return (
            <button
              key={g.id}
              onClick={() => setActiveGame(g.id)}
              className="text-left p-4 transition-all cursor-pointer flex items-start gap-3"
              style={{
                backgroundColor: active ? theme.palette.surface : theme.palette.surfaceAlt,
                border: `${active ? '2px' : '1px'} solid ${active ? theme.palette.primary : theme.palette.border}`,
                borderRadius: `${theme.radius.card}px`,
              }}
            >
              <div
                className="w-10 h-10 flex items-center justify-center shrink-0"
                style={{
                  borderRadius: `${theme.radius.input}px`,
                  backgroundColor: active ? theme.palette.primary : theme.palette.surface,
                  color:
                    active
                      ? theme.id === 'lien_quan'
                        ? '#0B1120'
                        : '#FFFFFF'
                      : theme.palette.primary,
                }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">{g.title}</div>
                <p className="text-xs mt-0.5 leading-snug" style={{ color: theme.palette.textMuted }}>
                  {g.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          className="flex items-center gap-2.5 px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
            color: theme.isDark ? '#6EE7B7' : '#065F46',
            border: `1px solid ${theme.isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0'}`,
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          <Trophy className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* GAME 1: TRÚC XINH (12 Ô LẬT MỞ TRANH BÍ MẬT)                         */}
      {/* ===================================================================== */}
      {activeGame === 'truc_xinh' && (
        <StyledCard padding="lg">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-theme-heading text-xl font-bold">{trucXinhStage.title}</h2>
              <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                Chọn 2 ô tương ứng (Tác giả – Tác phẩm / Đặc trưng nghệ thuật) để mở dần bức tranh ẩn phía sau.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-tabular">
              <span>Đã mở {txMatchedPairs.length}/6 cặp · {txMoves} lượt</span>
              <TactileButton size="sm" variant="outline" onClick={() => initTrucXinh(trucXinhStage)}>
                <RotateCcw className="w-3.5 h-3.5" />
                Chơi lại
              </TactileButton>
            </div>
          </div>

          {/* 3x4 Grid layered directly over Literary Artwork */}
          <div
            className="relative overflow-hidden mx-auto max-w-3xl"
            style={{
              borderRadius: `${theme.radius.card}px`,
              border: `2px solid ${theme.palette.borderStrong}`,
              aspectRatio: '600 / 420',
            }}
          >
            {/* Background Literary Illustration */}
            <div className="absolute inset-0">
              <LiteraryStageArtwork
                artworkTheme={trucXinhStage.artworkTheme}
                caption={trucXinhStage.artworkCaption}
              />
            </div>

            {/* 12 Interactive Numbered Tiles (4 cols x 3 rows) */}
            <div className="relative z-10 grid grid-cols-4 grid-rows-3 w-full h-full gap-1.5 p-2">
              {txTiles.map((tile) => {
                const isMatched = txMatchedPairs.includes(tile.pairId) || txAllCleared;
                const isFlipped = txFlipped.includes(tile.uid);

                if (isMatched) {
                  return <div key={tile.uid} className="pointer-events-none opacity-0 transition-opacity duration-500" />;
                }

                return (
                  <button
                    key={tile.uid}
                    type="button"
                    onClick={() => handleTileClick(tile)}
                    className="w-full h-full p-2 flex flex-col items-center justify-center text-center transition-all duration-300 cursor-pointer select-none"
                    style={{
                      borderRadius: `${Math.max(8, theme.radius.input)}px`,
                      backgroundColor: isFlipped ? theme.palette.surface : theme.palette.primary,
                      color: isFlipped
                        ? theme.palette.text
                        : theme.id === 'lien_quan'
                          ? '#0B1120'
                          : '#FFFFFF',
                      border: `2px solid ${isFlipped ? theme.palette.accent : theme.palette.primaryShadow}`,
                      transform: isFlipped ? 'rotateY(0deg) scale(0.98)' : 'rotateY(0deg)',
                    }}
                  >
                    {isFlipped ? (
                      <span className="text-[11px] sm:text-xs font-bold leading-snug line-clamp-3">
                        {tile.text}
                      </span>
                    ) : (
                      <>
                        <span className="font-tabular text-lg sm:text-2xl font-extrabold">
                          {tile.tileNumber}
                        </span>
                        <span className="text-[10px] opacity-85 hidden sm:inline">Chạm để lật</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secret Picture Early Guess Bar */}
          <div className="mt-5 max-w-3xl mx-auto">
            {txAllCleared ? (
              <div
                className="p-4 text-center space-y-1"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderRadius: `${theme.radius.input}px`,
                  border: `1px solid ${theme.palette.border}`,
                }}
              >
                <div className="font-theme-heading text-lg font-bold" style={{ color: theme.palette.primary }}>
                  Bức tranh bí mật: {trucXinhStage.secretAnswer}
                </div>
                <p className="text-xs" style={{ color: theme.palette.textMuted }}>
                  {trucXinhStage.artworkCaption}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSecretGuess} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={txSecretInput}
                  onChange={(e) => setTxSecretInput(e.target.value)}
                  placeholder="Nhận ra bức tranh bí mật rồi? Nhập tên tác phẩm để nhận thưởng XP sớm..."
                  className="flex-1 px-3.5 py-2.5 text-sm border outline-none"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    color: theme.palette.text,
                    borderRadius: `${theme.radius.input}px`,
                  }}
                />
                <TactileButton type="submit" variant="secondary">
                  <Sparkles className="w-4 h-4" />
                  Đoán bức tranh bí mật
                </TactileButton>
              </form>
            )}
            {txGuessFeedback && (
              <p className="text-xs font-semibold mt-2" style={{ color: theme.palette.primary }}>
                {txGuessFeedback}
              </p>
            )}
          </div>
        </StyledCard>
      )}

      {/* ===================================================================== */}
      {/* GAME 2: ĐOÁN CHỮ VĂN HỌC                                              */}
      {/* ===================================================================== */}
      {activeGame === 'doan_chu' && currentDc && (
        <StyledCard padding="lg">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <div className="text-xs font-medium" style={{ color: theme.palette.textMuted }}>
                Khối {currentDc.grade} · Câu {(dcIdx % Math.max(1, gradeDoanChu.length)) + 1}/{gradeDoanChu.length}
              </div>
              <h2 className="font-theme-heading text-xl font-bold mt-0.5">
                Đoán Chữ Văn Học
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1" aria-label={`Còn ${dcHearts} trên 5 tim`}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Heart
                    key={i}
                    className="w-5 h-5"
                    fill={i < dcHearts ? '#EF4444' : 'transparent'}
                    stroke={i < dcHearts ? '#EF4444' : theme.palette.textMuted}
                  />
                ))}
              </div>
              <TactileButton
                size="sm"
                variant="outline"
                disabled={dcWon || dcLost}
                onClick={handleDcHint}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Gợi ý (Mở 1 chữ)
              </TactileButton>
            </div>
          </div>

          {/* Clue & Quote */}
          <div
            className="p-4 mb-6 space-y-2"
            style={{
              backgroundColor: theme.palette.surfaceAlt,
              borderRadius: `${theme.radius.input}px`,
              border: `1px solid ${theme.palette.border}`,
            }}
          >
            <div className="flex items-start gap-2 text-sm font-semibold">
              <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.palette.primary }} />
              <span>{currentDc.clue}</span>
            </div>
            <p className="font-literary italic text-sm pl-6" style={{ color: theme.palette.textMuted }}>
              {currentDc.quote}
            </p>
          </div>

          {/* Letter Slots */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
            {currentDc.keyword.split('').map((ch, i) => {
              if (ch === ' ') {
                return <div key={i} className="w-4 sm:w-6" />;
              }
              const upper = ch.toUpperCase();
              const revealed = dcGuessed.includes(upper) || dcWon || dcLost;
              return (
                <div
                  key={i}
                  className="w-9 h-11 sm:w-11 sm:h-13 flex items-center justify-center font-tabular text-lg sm:text-xl font-extrabold"
                  style={{
                    borderRadius: `${theme.radius.input}px`,
                    backgroundColor: revealed ? theme.palette.surface : theme.palette.surfaceAlt,
                    border: `2px solid ${revealed ? theme.palette.primary : theme.palette.borderStrong}`,
                    color: revealed ? theme.palette.primary : 'transparent',
                  }}
                >
                  {revealed ? upper : '_'}
                </div>
              );
            })}
          </div>

          {/* Knowledge Card when finished */}
          {(dcWon || dcLost) ? (
            <div
              className="p-5 mb-4 space-y-3 text-center max-w-xl mx-auto"
              style={{
                backgroundColor: theme.palette.surfaceAlt,
                borderRadius: `${theme.radius.card}px`,
                border: `1.5px solid ${dcWon ? '#10B981' : theme.palette.borderStrong}`,
              }}
            >
              <div className="flex items-center justify-center gap-2 font-theme-heading text-lg font-bold">
                {dcWon ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Gamepad2 className="w-5 h-5" style={{ color: theme.palette.primary }} />
                )}
                <span>
                  {dcWon
                    ? `Giải mã thành công: ${currentDc.keyword}`
                    : `Đáp án chính xác: ${currentDc.keyword}`}
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: theme.palette.textMuted }}>
                <strong style={{ color: theme.palette.text }}>Giải mã kiến thức: </strong>
                {currentDc.knowledgeCard}
              </p>
              <div className="pt-1 flex justify-center gap-2">
                <TactileButton onClick={() => resetDoanChuRound(dcIdx + 1)}>
                  Câu tiếp theo
                </TactileButton>
              </div>
            </div>
          ) : (
            /* Minimalist Touch Keyboard (Accent-insensitive A-Z) */
            <div className="space-y-2 max-w-xl mx-auto">
              {KEYBOARD_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex justify-center gap-1 sm:gap-1.5">
                  {row.map((letter) => {
                    const used = dcGuessed.includes(letter);
                    const isHit = used && dcLetters.includes(letter);
                    const isMiss = used && !dcLetters.includes(letter);
                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={used}
                        onClick={() => handleDcKey(letter)}
                        className="min-w-[30px] sm:min-w-[40px] h-11 font-tabular text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:cursor-default"
                        style={{
                          borderRadius: `${Math.max(6, theme.radius.input - 2)}px`,
                          backgroundColor: isHit
                            ? '#10B981'
                            : isMiss
                              ? theme.palette.surfaceAlt
                              : theme.palette.surface,
                          color: isHit
                            ? '#FFFFFF'
                            : isMiss
                              ? theme.palette.textMuted
                              : theme.palette.text,
                          opacity: isMiss ? 0.4 : 1,
                          border: `1.5px solid ${isHit ? '#059669' : theme.palette.borderStrong}`,
                        }}
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
              ))}
              <p className="text-center text-[11px] pt-1" style={{ color: theme.palette.textMuted }}>
                Nhập chữ không dấu (VD: bấm A cho Á/À/Ă/Â, bấm D cho Đ).
              </p>
            </div>
          )}
        </StyledCard>
      )}

      {/* ===================================================================== */}
      {/* GAME 3: GHÉP CẶP CHỮ TỐC ĐỘ (60s · COMBO · -2s PENALTY)              */}
      {/* ===================================================================== */}
      {activeGame === 'ghep_cap' && currentGcSet && (
        <StyledCard padding="lg">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-theme-heading text-xl font-bold">{currentGcSet.title}</h2>
              <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
                Chọn 1 thẻ bên trái rồi chạm thẻ tương ứng bên phải · Ghép sai bị trừ 2 giây!
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center gap-1.5 font-tabular text-sm font-bold" style={{ color: theme.palette.accent }}>
                <Flame className="w-4 h-4" />
                Combo x{gcCombo}
              </div>
              <div
                className={`inline-flex items-center gap-1.5 font-tabular text-base font-extrabold px-2 py-0.5 rounded-md ${
                  gcTimeLeft <= 10 && gcTimeLeft > 0 ? 'animate-timer-heartbeat' : ''
                }`}
                style={{
                  color: gcTimeLeft <= 10 ? '#DC2626' : theme.palette.primary,
                  backgroundColor: gcTimeLeft <= 10 ? 'rgba(239,68,68,0.12)' : 'transparent',
                }}
              >
                <Clock className="w-4 h-4" />
                {gcTimeLeft}s
              </div>
              <TactileButton size="sm" variant="outline" onClick={() => initGhepCap(currentGcSet)}>
                <RotateCcw className="w-3.5 h-3.5" />
                Chơi lại
              </TactileButton>
            </div>
          </div>

          <div className="mb-5">
            <AnimatedProgressBar
              value={Math.round((gcMatched.length / Math.max(1, currentGcSet.pairs.length)) * 100)}
              label={`Đã ghép ${gcMatched.length}/${currentGcSet.pairs.length} cặp`}
              sublabel={`Thời gian còn ${gcTimeLeft}s`}
              height={9}
            />
          </div>

          {gcDone ? (
            <div className="text-center py-8 space-y-3">
              <div className="font-theme-heading text-2xl font-bold">
                {gcMatched.length === currentGcSet.pairs.length
                  ? 'Xuất sắc! Đã ghép trọn bộ kiến thức!'
                  : 'Hết thời gian 60 giây!'}
              </div>
              <p className="text-sm font-tabular" style={{ color: theme.palette.textMuted }}>
                Hoàn thành {gcMatched.length}/{currentGcSet.pairs.length} cặp · Combo cao nhất x{gcMaxCombo}
              </p>
              <TactileButton onClick={() => initGhepCap(currentGcSet)}>
                <RotateCcw className="w-4 h-4" />
                Thử phá kỷ lục mới
              </TactileButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left column */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.palette.textMuted }}>
                  Cột A · Tác giả / Tác phẩm / Khái niệm
                </div>
                {gcLeftItems.map((item) => {
                  const matched = gcMatched.includes(item.id);
                  const selected = gcSelectedLeft === item.id;
                  const isWrong = gcWrongPair?.left === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={matched}
                      onClick={() => {
                        if (!gcRunning) setGcRunning(true);
                        setGcSelectedLeft(item.id);
                      }}
                      className="w-full text-left p-3.5 text-sm font-semibold transition-all duration-300 cursor-pointer disabled:cursor-default"
                      style={{
                        borderRadius: `${theme.radius.input}px`,
                        opacity: matched ? 0.28 : 1,
                        transform: isWrong ? 'translateX(6px)' : 'none',
                        backgroundColor: matched
                          ? theme.isDark
                            ? 'rgba(16,185,129,0.2)'
                            : '#ECFDF5'
                          : isWrong
                            ? '#FEE2E2'
                            : selected
                              ? theme.palette.primary
                              : theme.palette.surfaceAlt,
                        color:
                          selected && !matched && !isWrong
                            ? theme.id === 'lien_quan'
                              ? '#0B1120'
                              : '#FFFFFF'
                            : isWrong
                              ? '#991B1B'
                              : theme.palette.text,
                        border: `1.5px solid ${
                          matched
                            ? '#10B981'
                            : isWrong
                              ? '#EF4444'
                              : selected
                                ? theme.palette.primary
                                : theme.palette.borderStrong
                        }`,
                      }}
                    >
                      {item.text}
                    </button>
                  );
                })}
              </div>

              {/* Right column */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.palette.textMuted }}>
                  Cột B · Đặc trưng / Phong cách / Nội dung
                </div>
                {gcRightItems.map((item) => {
                  const matched = gcMatched.includes(item.id);
                  const isWrong = gcWrongPair?.right === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={matched || !gcSelectedLeft}
                      onClick={(e) => handleGcPickRight(item.id, e)}
                      className={`w-full text-left p-3.5 text-sm transition-all duration-300 cursor-pointer disabled:cursor-default ${
                        isWrong ? 'animate-wrong-shake' : ''
                      }`}
                      style={{
                        borderRadius: `${theme.radius.input}px`,
                        opacity: matched ? 0.28 : 1,
                        transform: isWrong ? 'translateX(-6px)' : 'none',
                        backgroundColor: matched
                          ? theme.isDark
                            ? 'rgba(16,185,129,0.2)'
                            : '#ECFDF5'
                          : isWrong
                            ? '#FEE2E2'
                            : theme.palette.surface,
                        color: isWrong ? '#991B1B' : theme.palette.text,
                        border: `1.5px solid ${
                          matched
                            ? '#10B981'
                            : isWrong
                              ? '#EF4444'
                              : gcSelectedLeft
                                ? theme.palette.secondary
                                : theme.palette.border
                        }`,
                      }}
                    >
                      {item.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </StyledCard>
      )}
    </div>
  );
}
