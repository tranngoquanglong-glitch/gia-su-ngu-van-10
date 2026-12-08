import React, { useEffect, useState } from 'react';
import { Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { getGenresForGradeSection } from '../../data/curriculumGdpt2018.ts';
import { StyledCard, TactileButton } from './ThemeWidgets.tsx';
import type {
  DgnlExam,
  DifficultyLevel,
  ExamSection,
  GradeLevel,
  LiteratureExam,
} from '../../types/app.ts';

interface AiExamDesignerModalProps {
  open: boolean;
  defaultGrade?: GradeLevel;
  defaultSection?: ExamSection;
  onClose: () => void;
  onLiteratureExamCreated: (exam: LiteratureExam, section: ExamSection) => void;
  onDgnlExamCreated: (exam: DgnlExam) => void;
}

const SECTION_LABELS: { id: ExamSection; label: string }[] = [
  { id: 'DocHieu', label: 'Đọc hiểu' },
  { id: 'NLXH', label: 'Viết NLXH' },
  { id: 'NLVH', label: 'Viết NLVH' },
  { id: 'DGNL', label: 'Bài thi đánh giá năng lực quốc gia' },
];

const DIFFICULTY_OPTIONS: { id: DifficultyLevel; label: string }[] = [
  { id: 'CoBan', label: 'Cơ bản' },
  { id: 'VanDung', label: 'Vận dụng' },
  { id: 'NangCao', label: 'Nâng cao' },
];

export function AiExamDesignerModal({
  open,
  defaultGrade = '10',
  defaultSection = 'DocHieu',
  onClose,
  onLiteratureExamCreated,
  onDgnlExamCreated,
}: AiExamDesignerModalProps) {
  const { theme } = useAppTheme();
  const [grade, setGrade] = useState<GradeLevel>(defaultGrade);
  const [section, setSection] = useState<ExamSection>(defaultSection);
  const [genre, setGenre] = useState<string>(() => getGenresForGradeSection(defaultGrade, defaultSection)[0]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('VanDung');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setGrade(defaultGrade);
      setSection(defaultSection);
      setGenre(getGenresForGradeSection(defaultGrade, defaultSection)[0]);
      setError(null);
    }
  }, [open, defaultGrade, defaultSection]);

  const genres = getGenresForGradeSection(grade, section);

  const handleGradeChange = (g: GradeLevel) => {
    setGrade(g);
    setGenre(getGenresForGradeSection(g, section)[0]);
  };

  const handleSectionChange = (s: ExamSection) => {
    setSection(s);
    setGenre(getGenresForGradeSection(grade, s)[0]);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/design-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade, section, genre, difficulty, includeMatrix: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể thiết kế đề kiểm tra lúc này.');
      }
      if (data.examKind === 'DGNL' && data.dgnlExam) {
        onDgnlExamCreated(data.dgnlExam);
      } else if (data.literatureExam) {
        onLiteratureExamCreated(data.literatureExam, section);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối AI thiết kế đề.');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <StyledCard padding="lg">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div
                className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: theme.palette.secondary }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>GDPT 2018 · Ngữ liệu mới ngoài SGK</span>
              </div>
              <h2 className="font-theme-heading text-xl font-bold mt-1">
                AI Thiết kế đề kiểm tra tức thì
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: theme.palette.textMuted, backgroundColor: theme.palette.surfaceAlt }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {/* Step 1: Grade */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: theme.palette.textMuted }}>
                1. Chọn Khối lớp
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['10', '11', '12'] as GradeLevel[]).map((g) => (
                  <TactileButton
                    key={g}
                    type="button"
                    size="sm"
                    variant={grade === g ? 'primary' : 'outline'}
                    onClick={() => handleGradeChange(g)}
                  >
                    Khối {g}
                  </TactileButton>
                ))}
              </div>
            </div>

            {/* Step 2: Section */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: theme.palette.textMuted }}>
                2. Chọn Phân hệ luyện tập
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SECTION_LABELS.map((sec) => (
                  <TactileButton
                    key={sec.id}
                    type="button"
                    size="sm"
                    variant={section === sec.id ? 'primary' : 'outline'}
                    onClick={() => handleSectionChange(sec.id)}
                  >
                    {sec.label}
                  </TactileButton>
                ))}
              </div>
            </div>

            {/* Step 3: Genre */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: theme.palette.textMuted }}>
                3. Thể loại / Dạng bài (Khối {grade})
              </label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border outline-none"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderColor: theme.palette.borderStrong,
                  color: theme.palette.text,
                  borderRadius: `${theme.radius.input}px`,
                }}
              >
                {genres.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {/* Step 4: Difficulty */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: theme.palette.textMuted }}>
                4. Mức độ nhận thức
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <TactileButton
                    key={opt.id}
                    type="button"
                    size="sm"
                    variant={difficulty === opt.id ? 'secondary' : 'outline'}
                    onClick={() => setDifficulty(opt.id)}
                  >
                    {opt.label}
                  </TactileButton>
                ))}
              </div>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: theme.palette.textMuted }}>
              AI sẽ tự biên soạn ngữ liệu mới ngoài sách giáo khoa kèm câu hỏi tương tác, đáp án ẩn để chấm tự động và mở thẳng vào phòng làm bài.
            </p>

            {error && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}

            <TactileButton
              type="button"
              size="lg"
              className="w-full"
              disabled={loading}
              onClick={handleGenerate}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang thiết kế đề mới chuẩn GDPT 2018...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  Tạo đề & Bắt đầu làm bài ngay
                </>
              )}
            </TactileButton>
          </div>
        </StyledCard>
      </div>
    </div>
  );
}
