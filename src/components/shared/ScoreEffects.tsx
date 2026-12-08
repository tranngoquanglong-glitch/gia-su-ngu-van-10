import React from 'react';
import { Award, Sparkles, X } from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';

interface FloatingPointsBadgeProps {
  /** Incrementing trigger ID to re-play animation on each correct answer */
  burstKey: number;
  label?: string;
}

export function FloatingPointsBadge({ burstKey, label = '+10đ' }: FloatingPointsBadgeProps) {
  if (burstKey <= 0) return null;
  return (
    <span
      key={burstKey}
      className="animate-float-score pointer-events-none inline-flex items-center gap-1 px-2.5 py-1 text-xs font-tabular font-extrabold text-white shadow-md"
      style={{
        background: 'linear-gradient(135deg, #059669 0%, #0D9488 100%)',
        borderRadius: '9999px',
      }}
    >
      <Sparkles className="w-3 h-3" />
      {label}
    </span>
  );
}

interface CelebrationBannerProps {
  title: string;
  subtitle: string;
  score10?: number;
  onClose?: () => void;
}

export function CelebrationBanner({
  title,
  subtitle,
  score10,
  onClose,
}: CelebrationBannerProps) {
  const { theme } = useAppTheme();

  return (
    <div
      role="status"
      className="animate-pop-in p-4 flex items-center justify-between gap-4 shadow-sm"
      style={{
        background: theme.isDark
          ? 'linear-gradient(135deg, rgba(16,185,129,0.22), rgba(234,179,8,0.18))'
          : 'linear-gradient(135deg, #ECFDF5 0%, #FEF3C7 100%)',
        border: `1.5px solid ${theme.isDark ? '#10B981' : '#059669'}`,
        borderRadius: `${theme.radius.card}px`,
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="w-11 h-11 flex items-center justify-center shrink-0 text-white shadow-sm"
          style={{
            background: 'linear-gradient(135deg, #059669, #D97706)',
            borderRadius: `${theme.radius.input}px`,
          }}
        >
          <Award className="w-6 h-6" />
        </div>
        <div>
          <div className="font-theme-heading text-sm sm:text-base font-bold flex flex-wrap items-center gap-2">
            <span>{title}</span>
            {typeof score10 === 'number' && (
              <span className="font-tabular px-2 py-0.5 text-xs font-extrabold text-white bg-emerald-600 rounded-md">
                {score10.toFixed(1)}/10
              </span>
            )}
          </div>
          <p className="text-xs mt-0.5" style={{ color: theme.palette.textMuted }}>
            {subtitle}
          </p>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chúc mừng"
          className="p-1.5 opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          style={{ color: theme.palette.textMuted }}
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
