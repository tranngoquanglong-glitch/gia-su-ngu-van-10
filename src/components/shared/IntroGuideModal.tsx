import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { TactileButton } from './ThemeWidgets.tsx';

interface IntroGuideModalProps {
  open: boolean;
  onClose: () => void;
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function IntroGuideModal({ open, onClose }: IntroGuideModalProps) {
  const { theme } = useAppTheme();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeTab, setActiveTab] = useState<'intro' | 'guide'>('intro');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  // Auto-play /audio/intro.mp3 whenever the modal opens; pause & reset when closed
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (open) {
      setAutoplayBlocked(false);
      try {
        audio.currentTime = 0;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              setIsPlaying(true);
              setAutoplayBlocked(false);
            })
            .catch(() => {
              setIsPlaying(false);
              setAutoplayBlocked(true);
            });
        }
      } catch {
        setIsPlaying(false);
        setAutoplayBlocked(true);
      }
    } else {
      audio.pause();
      audio.currentTime = 0;
      setIsPlaying(false);
      setCurrentTime(0);
    }
  }, [open]);

  if (!open) {
    return <audio ref={audioRef} src="/audio/intro.mp3" preload="auto" className="hidden" />;
  }

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    try {
      await audio.play();
      setIsPlaying(true);
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const handleReplay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    try {
      await audio.play();
      setIsPlaying(true);
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(val)) return;
    audio.currentTime = val;
    setCurrentTime(val);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-guide-modal-title"
    >
      <audio
        ref={audioRef}
        src="/audio/intro.mp3"
        preload="auto"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-pop-in"
        style={{
          backgroundColor: theme.palette.surface,
          color: theme.palette.text,
          border: `2px solid ${theme.palette.borderStrong}`,
          borderRadius: `${theme.radius.card}px`,
        }}
      >
        {/* Top Modal Header */}
        <div
          className="px-5 py-4 flex items-center justify-between gap-3 text-white shrink-0"
          style={{ background: theme.palette.heroGradient }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Sản phẩm Nghiên cứu Khoa học Kỹ thuật · THPT Châu Phú
              </div>
              <h2 id="intro-guide-modal-title" className="font-theme-heading text-lg sm:text-xl font-bold truncate">
                Giới thiệu &amp; Hướng dẫn sử dụng
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại giới thiệu"
            className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audio Player Bar */}
        <div
          className="px-5 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: theme.palette.surfaceAlt,
            borderColor: theme.palette.border,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Volume2 className="w-4 h-4 shrink-0" style={{ color: theme.palette.primary }} />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">
                Audio thuyết minh: Lời giới thiệu Gia sư Ngữ văn
              </div>
              <div className="text-[11px]" style={{ color: theme.palette.textMuted }}>
                {autoplayBlocked
                  ? 'Trình duyệt cần xác nhận âm thanh — bấm "Phát giới thiệu" để nghe.'
                  : isPlaying
                    ? 'Đang phát lời giới thiệu...'
                    : 'Sẵn sàng phát âm thanh giới thiệu.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <TactileButton size="sm" onClick={handleTogglePlay}>
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Tạm dừng' : 'Phát giới thiệu'}
            </TactileButton>
            <TactileButton size="sm" variant="outline" onClick={handleReplay}>
              <RotateCcw className="w-3.5 h-3.5" />
              Phát lại
            </TactileButton>
          </div>
        </div>

        {/* Progress Scrubber */}
        <div
          className="px-5 py-1.5 border-b flex items-center gap-3 text-[11px] font-tabular shrink-0"
          style={{ borderColor: theme.palette.border, color: theme.palette.textMuted }}
        >
          <span className="w-10">{formatAudioTime(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            onChange={handleSeek}
            aria-label="Tiến độ audio giới thiệu"
            className="flex-1 h-1.5 cursor-pointer accent-current"
            style={{ color: theme.palette.primary }}
          />
          <span className="w-10 text-right">{formatAudioTime(duration)}</span>
        </div>

        {/* Modal Sub-Tabs */}
        <div
          className="px-5 pt-3 border-b flex items-center gap-2 shrink-0"
          style={{ borderColor: theme.palette.border }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('intro')}
            className="px-4 py-2 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer"
            style={{
              borderColor: activeTab === 'intro' ? theme.palette.primary : 'transparent',
              color: activeTab === 'intro' ? theme.palette.primary : theme.palette.textMuted,
            }}
          >
            Lời giới thiệu &amp; Nhóm tác giả
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className="px-4 py-2 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer"
            style={{
              borderColor: activeTab === 'guide' ? theme.palette.primary : 'transparent',
              color: activeTab === 'guide' ? theme.palette.primary : theme.palette.textMuted,
            }}
          >
            Hướng dẫn sử dụng (HS &amp; GV)
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-sm leading-relaxed">
          {activeTab === 'intro' ? (
            <>
              {/* Lời giới thiệu */}
              <section className="space-y-2.5">
                <h3
                  className="font-theme-heading text-lg font-bold flex items-center gap-2"
                  style={{ color: theme.palette.primary }}
                >
                  <BookOpen className="w-5 h-5" />
                  Lời giới thiệu: Gia sư Ngữ văn
                </h3>
                <p>
                  <strong>Gia Sư Ngữ văn</strong> là nền tảng học tập thông minh ứng dụng trí tuệ nhân tạo, được xây
                  dựng nhằm đồng hành cùng học sinh trung học phổ thông <strong>Châu Phú</strong> và các bạn có niềm
                  đam mê học Ngữ văn trong việc tự học, tự luyện tập và phát triển toàn diện năng lực môn Ngữ văn. Ứng
                  dụng hỗ trợ rèn luyện chuyên sâu <strong>4 kỹ năng cốt lõi</strong>:
                </p>
              </section>

              {/* 4 kỹ năng cốt lõi */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  {
                    icon: GraduationCap,
                    title: '1. Luyện tập Đọc hiểu',
                    desc: 'Hệ thống câu hỏi trắc nghiệm và tự luận bám sát ngữ liệu văn học (văn bản văn học, văn bản nghị luận, văn bản thông tin).',
                  },
                  {
                    icon: PenTool,
                    title: '2. Luyện viết NLXH & NLVH',
                    desc: 'Tích hợp gia sư trí tuệ nhân tạo theo phương pháp đối thoại gợi mở tư duy, dàn ý (không làm hộ bài) cùng giám khảo trí tuệ nhân tạo chấm điểm chi tiết theo chuẩn thang đánh giá của Bộ Giáo dục và Đào tạo, rubric.',
                  },
                  {
                    icon: Compass,
                    title: '3. Thi Đánh giá năng lực',
                    desc: 'Cấu trúc Thi thử theo cấu trúc đề thi tốt nghiệp trung học phổ thông mới, có đồng hồ bấm giờ thực tế.',
                  },
                  {
                    icon: Gamepad2,
                    title: '4. Trò chơi văn học',
                    desc: 'Ôn tập kiến thức qua hình thức vượt trạm, giải đố tương tác sinh động.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-4 border"
                      style={{
                        backgroundColor: theme.palette.surfaceAlt,
                        borderColor: theme.palette.border,
                        borderRadius: `${theme.radius.input}px`,
                      }}
                    >
                      <div className="flex items-center gap-2 font-bold mb-1.5" style={{ color: theme.palette.primary }}>
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: theme.palette.text }}>
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </section>

              {/* Nhóm tác giả */}
              <section
                className="p-4 sm:p-5 border space-y-2.5"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderColor: theme.palette.primary,
                  borderRadius: `${theme.radius.card}px`,
                }}
              >
                <div className="flex items-center gap-2 font-theme-heading text-base font-bold" style={{ color: theme.palette.primary }}>
                  <Award className="w-5 h-5" />
                  Nhóm tác giả và đơn vị thực hiện
                </div>
                <ul className="space-y-1.5 text-xs sm:text-sm">
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.palette.secondary }} />
                    <span>
                      <strong>Sản phẩm Nghiên cứu Khoa học Kỹ thuật</strong> — Trường THPT Châu Phú
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Users className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.palette.primary }} />
                    <span>
                      <strong>Giáo viên hướng dẫn và đồng phát triển:</strong> Thạc sĩ Trần Ngô Quang Long
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Users className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.palette.primary }} />
                    <span>
                      <strong>Nhóm học sinh nghiên cứu:</strong> Nguyên Thịnh – Thuận Phát
                    </span>
                  </li>
                </ul>
                <div
                  className="pt-2.5 mt-2 border-t text-xs sm:text-sm leading-relaxed"
                  style={{ borderColor: theme.palette.border }}
                >
                  <strong>Mục tiêu dự án:</strong> Kiến tạo trợ lý ảo cá nhân hóa việc học Ngữ văn, giúp học sinh xóa bỏ
                  nỗi sợ &ldquo;viết văn&rdquo;, chủ động ôn luyện mọi lúc mọi nơi và tối ưu hóa quá trình kiểm tra, đánh
                  giá cho giáo viên.
                </div>
              </section>
            </>
          ) : (
            <div className="space-y-4">
              {/* Hướng dẫn học sinh */}
              <section
                className="p-4 border space-y-2.5"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderColor: theme.palette.border,
                  borderRadius: `${theme.radius.input}px`,
                }}
              >
                <h3 className="font-theme-heading text-base font-bold flex items-center gap-2" style={{ color: theme.palette.primary }}>
                  <GraduationCap className="w-5 h-5" />
                  Hướng dẫn dành cho Học sinh
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    <strong>Luyện Đọc hiểu Trắc nghiệm &amp; Tự luận:</strong> Chọn Khối (10, 11, 12) và đề từ thư viện
                    hoặc đề giáo viên vừa đồng bộ từ Google Drive. Dùng đồng hồ đếm ngược để tập quản lý thời gian.
                  </li>
                  <li>
                    <strong>Luyện Viết NLXH / NLVH:</strong> Soạn bài và nhấn <em>&ldquo;Chấm bài theo Rubric 4.0&rdquo;</em>{' '}
                    để nhận điểm quy đổi, nhận xét chi tiết và từng câu cần tự sửa.
                  </li>
                  <li>
                    <strong>Gia sư AI Socratic &amp; Trợ lý Thần Đèn:</strong> Bấm nút <strong>Thần Đèn</strong> ở góc
                    dưới phải màn hình bất cứ lúc nào để hỏi khái niệm văn học, tìm từ khóa hoặc gợi ý lập dàn ý (Thần Đèn
                    chỉ gợi mở tư duy, không làm hộ bài hay cho đáp án trực tiếp).
                  </li>
                  <li>
                    <strong>Bài thi đánh giá năng lực quốc gia &amp; Trò chơi Văn học:</strong> Chuyển sang chế độ Thi
                    thử bấm giờ hoặc tham gia Trúc Xinh, Đoán Chữ, Ghép Cặp 60s để tích lũy XP thăng hạng.
                  </li>
                  <li>
                    <strong>Cá nhân hóa &amp; Âm thanh:</strong> Đổi 4 giao diện (Truyền thống, Pokémon, Liên Quân,
                    Doraemon) và bật/tắt âm thanh phản hồi ở góc trên bên phải thanh tiêu đề.
                  </li>
                </ol>
              </section>

              {/* Hướng dẫn giáo viên */}
              <section
                className="p-4 border space-y-2.5"
                style={{
                  backgroundColor: theme.palette.surfaceAlt,
                  borderColor: theme.palette.border,
                  borderRadius: `${theme.radius.input}px`,
                }}
              >
                <h3 className="font-theme-heading text-base font-bold flex items-center gap-2" style={{ color: theme.palette.secondary }}>
                  <HelpCircle className="w-5 h-5" />
                  Hướng dẫn dành cho Giáo viên
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    <strong>Đăng nhập Cổng Giáo viên:</strong> Dùng tài khoản giáo viên (<code>QuangLong</code> hoặc{' '}
                    <code>Admin</code>) để truy cập bảng phân tích điểm số, lỗ hổng kiến thức của lớp và kho đề.
                  </li>
                  <li>
                    <strong>Đồng bộ tự động từ Google Drive:</strong> Tải file đề định dạng <code>.docx</code>, Google
                    Docs hoặc <code>.pdf</code> vào thư mục Drive đã liên kết. Ứng dụng tự động kiểm tra đồng bộ khi mở,
                    hoặc thầy/cô bấm <em>&ldquo;Đồng bộ Drive ngay&rdquo;</em> trong tab Nạp &amp; Quản trị Đề.
                  </li>
                  <li>
                    <strong>Nạp đề thủ công &amp; AI Thiết kế đề:</strong> Tải trực tiếp file <code>.docx</code> /{' '}
                    <code>.pdf</code> / <code>.txt</code> để AI bóc tách thành đề tương tác, hoặc tạo đề mới kèm ma trận
                    đặc tả và xuất file Word in giấy.
                  </li>
                </ol>
              </section>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2 shrink-0"
          style={{ borderColor: theme.palette.border, backgroundColor: theme.palette.surface }}
        >
          <TactileButton size="sm" onClick={onClose}>
            Đóng lại
          </TactileButton>
        </div>
      </div>
    </div>
  );
}
