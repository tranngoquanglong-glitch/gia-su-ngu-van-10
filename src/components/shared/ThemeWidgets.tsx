import React from 'react';
import type { ThemeId, ThemeSpec } from '../../types/app.ts';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { triggerButtonRipple } from '../../utils/soundAndEffects.ts';

interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  overrideTheme?: ThemeSpec;
  disableRipple?: boolean;
}

export function TactileButton({
  variant = 'primary',
  size = 'md',
  className = '',
  overrideTheme,
  disableRipple = false,
  disabled,
  style,
  onClick,
  children,
  ...rest
}: TactileButtonProps) {
  const { theme: ctxTheme } = useAppTheme();
  const activeTheme = overrideTheme ?? ctxTheme;

  const sizeClass =
    size === 'sm'
      ? 'px-3.5 py-2 text-xs min-h-[36px]'
      : size === 'lg'
        ? 'px-6 py-3 text-sm min-h-[46px]'
        : 'px-4 py-2.5 text-sm min-h-[42px]';

  let styleClass = '';
  let inlineStyle: React.CSSProperties = {
    borderRadius: `${activeTheme.radius.button}px`,
    borderStyle: 'solid',
    borderTopWidth: '0px',
    borderRightWidth: '0px',
    borderLeftWidth: '0px',
    borderBottomWidth: '0px',
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
  };

  if (variant === 'primary') {
    const isLightPrimary = activeTheme.id === 'lien_quan';
    styleClass = 'tactile-btn tactile-btn-primary font-semibold';
    inlineStyle = {
      ...inlineStyle,
      backgroundColor: activeTheme.palette.primary,
      color: isLightPrimary ? '#0B1120' : '#FFFFFF',
      borderBottomWidth:
        activeTheme.buttonStyle === 'tactile3d'
          ? '4px'
          : activeTheme.buttonStyle === 'bouncy'
            ? '3px'
            : '1px',
      borderBottomColor: activeTheme.palette.primaryShadow,
    };
  } else if (variant === 'secondary') {
    styleClass = 'tactile-btn font-semibold';
    inlineStyle = {
      ...inlineStyle,
      backgroundColor: activeTheme.palette.secondary,
      color: activeTheme.id === 'lien_quan' ? '#0B1120' : '#FFFFFF',
      borderBottomWidth: activeTheme.buttonStyle === 'tactile3d' ? '4px' : '0px',
      borderBottomColor:
        activeTheme.buttonStyle === 'tactile3d' ? 'rgba(15,23,42,0.28)' : 'transparent',
    };
  } else if (variant === 'outline') {
    const edgeWidth = activeTheme.buttonStyle === 'tactile3d' ? '2px' : '1px';
    styleClass = 'tactile-btn font-medium';
    inlineStyle = {
      ...inlineStyle,
      backgroundColor: activeTheme.palette.surface,
      color: activeTheme.palette.text,
      borderTopWidth: edgeWidth,
      borderRightWidth: edgeWidth,
      borderLeftWidth: edgeWidth,
      borderBottomWidth: activeTheme.buttonStyle === 'tactile3d' ? '4px' : edgeWidth,
      borderTopColor: activeTheme.palette.borderStrong,
      borderRightColor: activeTheme.palette.borderStrong,
      borderLeftColor: activeTheme.palette.borderStrong,
      borderBottomColor: activeTheme.palette.borderStrong,
    };
  } else {
    styleClass = 'tactile-btn font-medium hover:opacity-80';
    inlineStyle = {
      ...inlineStyle,
      backgroundColor: 'transparent',
      color: activeTheme.palette.textMuted,
    };
  }

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !disableRipple) {
      triggerButtonRipple(e);
    }
    onClick?.(e);
  };

  return (
    <button
      disabled={disabled}
      onClick={handleClick}
      style={style ? { ...inlineStyle, ...style } : inlineStyle}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${styleClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

interface StyledCardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  overrideTheme?: ThemeSpec;
  style?: React.CSSProperties;
  onClick?: () => void;
}

export function StyledCard({
  children,
  className = '',
  padding = 'md',
  overrideTheme,
  style,
  onClick,
}: StyledCardProps) {
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6 sm:p-7'
          : 'p-5 sm:p-6';

  const overrideStyle: React.CSSProperties | undefined = overrideTheme
    ? {
        backgroundColor: overrideTheme.palette.surface,
        borderColor:
          overrideTheme.id === 'pokemon'
            ? overrideTheme.palette.borderStrong
            : overrideTheme.id === 'lien_quan'
              ? 'rgba(234, 179, 8, 0.35)'
              : overrideTheme.palette.border,
        borderWidth: overrideTheme.id === 'pokemon' ? '2px' : '1px',
        borderRadius: `${overrideTheme.radius.card}px`,
        color: overrideTheme.palette.text,
      }
    : undefined;

  const mergedStyle =
    overrideStyle || style ? { ...(overrideStyle ?? {}), ...(style ?? {}) } : undefined;

  return (
    <div
      onClick={onClick}
      style={mergedStyle}
      className={`theme-card ${padClass} ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

interface AnimatedProgressBarProps {
  value: number;
  label?: string;
  sublabel?: string;
  color?: string;
  height?: number;
}

export function AnimatedProgressBar({
  value,
  label,
  sublabel,
  color,
  height = 10,
}: AnimatedProgressBarProps) {
  const { theme } = useAppTheme();
  const clamped = Math.max(0, Math.min(100, value));
  const fill = color ?? theme.palette.primary;

  return (
    <div className="w-full">
      {(label || sublabel) && (
        <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
          <span style={{ color: theme.palette.text }} className="font-medium truncate">
            {label}
          </span>
          <span style={{ color: theme.palette.textMuted }} className="font-tabular shrink-0">
            {sublabel ?? `${clamped}%`}
          </span>
        </div>
      )}
      <div
        className="w-full overflow-hidden"
        style={{
          height: `${height}px`,
          borderRadius: theme.id === 'lien_quan' ? '3px' : '999px',
          backgroundColor: theme.palette.surfaceAlt,
          border: `1px solid ${theme.palette.border}`,
        }}
      >
        <div
          className="h-full origin-left transition-transform duration-300 ease-out"
          style={{
            transform: `scaleX(${clamped / 100})`,
            backgroundColor: fill,
            borderRadius: theme.id === 'lien_quan' ? '2px' : '999px',
          }}
        />
      </div>
    </div>
  );
}

interface RankBadgeProps {
  themeId: ThemeId;
  rankName: string;
  accentColor: string;
  size?: number;
  tierLevel?: number;
}

/**
 * Custom-drawn Vector Rank Emblem (zero external image URLs).
 * Adapts geometry to Traditional Seal, Pokémon Gym Crest, Liên Quân Arena Shield, or Doraemon Bell.
 */
export function RankBadge({
  themeId,
  rankName,
  accentColor,
  size = 56,
  tierLevel = 3,
}: RankBadgeProps) {
  const starsCount = Math.min(5, Math.max(1, tierLevel + 1));

  if (themeId === 'traditional') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-label={`Huy hiệu ${rankName}`}
        className="shrink-0"
      >
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#FEF3C7" stroke={accentColor} strokeWidth="2.5" />
        <rect x="11" y="11" width="42" height="42" rx="6" fill="none" stroke="#B91C1C" strokeWidth="1.2" strokeDasharray="3 2" />
        <path d="M32 16L39 24H25L32 16Z" fill="#B91C1C" />
        <circle cx="32" cy="34" r="10" fill={accentColor} fillOpacity="0.16" stroke={accentColor} strokeWidth="2" />
        <path d="M27 34L31 38L38 29" stroke="#B91C1C" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <text x="32" y="51" textAnchor="middle" fill="#991B1B" fontSize="7" fontWeight="700">
          VĂN 10
        </text>
      </svg>
    );
  }

  if (themeId === 'pokemon') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-label={`Huy hiệu ${rankName}`}
        className="shrink-0"
      >
        <circle cx="32" cy="32" r="27" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
        <path d="M5 32C5 17.088 17.088 5 32 5C46.912 5 59 17.088 59 32H5Z" fill="#EF4444" stroke="#0F172A" strokeWidth="3" />
        <rect x="5" y="29" width="54" height="6" fill="#0F172A" />
        <circle cx="32" cy="32" r="10" fill="#FACC15" stroke="#0F172A" strokeWidth="3" />
        <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" stroke={accentColor} strokeWidth="2" />
        <path d="M18 14L21 19L26 17" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (themeId === 'lien_quan') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-label={`Huy hiệu ${rankName}`}
        className="shrink-0"
      >
        <polygon
          points="32,4 56,16 52,44 32,60 12,44 8,16"
          fill="#111827"
          stroke={accentColor}
          strokeWidth="2.5"
        />
        <polygon
          points="32,10 49,19 46,41 32,53 18,41 15,19"
          fill={accentColor}
          fillOpacity="0.16"
          stroke="#06B6D4"
          strokeWidth="1.2"
        />
        <polygon points="32,19 36,28 45,29 38,35 40,44 32,39 24,44 26,35 19,29 28,28" fill="#EAB308" />
        <circle cx="32" cy="11" r="2.2" fill="#06B6D4" />
      </svg>
    );
  }

  // Doraemon Golden Bell Crest
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label={`Huy hiệu ${rankName}`}
      className="shrink-0"
    >
      <circle cx="32" cy="32" r="27" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.5" />
      <rect x="13" y="17" width="38" height="7" rx="3.5" fill="#E11D48" />
      <circle cx="32" cy="37" r="14" fill="#FBBF24" stroke="#B45309" strokeWidth="2" />
      <line x1="19" y1="34" x2="45" y2="34" stroke="#B45309" strokeWidth="2" />
      <circle cx="32" cy="40" r="3" fill="#B45309" />
      <line x1="32" y1="43" x2="32" y2="51" stroke="#B45309" strokeWidth="2" />
      {Array.from({ length: Math.min(3, starsCount) }).map((_, i) => (
        <circle key={i} cx={24 + i * 8} cy="11" r="2" fill="#0284C7" />
      ))}
    </svg>
  );
}
