import React, { useEffect, useRef, useState } from 'react';
import { Clock, Pause, Play, RotateCcw } from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { useSoundEffects } from '../../utils/soundAndEffects.ts';

interface CountdownTimerProps {
  /** Initial duration in seconds */
  defaultSeconds: number;
  /** Optional quick presets in minutes */
  presetMinutes?: number[];
  /** Key that resets timer when switching exam/tab */
  resetKey?: string;
  /** Label shown next to the timer */
  label?: string;
  /** Auto-start immediately when mounted/reset */
  autoStart?: boolean;
  /** Stop timer when task is submitted/completed */
  stopped?: boolean;
  /** Callback when timer hits 00:00 */
  onExpire?: () => void;
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CountdownTimer({
  defaultSeconds,
  presetMinutes = [15, 30, 45],
  resetKey,
  label = 'Thời gian làm bài',
  autoStart = false,
  stopped = false,
  onExpire,
}: CountdownTimerProps) {
  const { theme } = useAppTheme();
  const { playTick } = useSoundEffects();

  const [durationSeconds, setDurationSeconds] = useState(defaultSeconds);
  const [remaining, setRemaining] = useState(defaultSeconds);
  const [running, setRunning] = useState(autoStart);
  const [expired, setExpired] = useState(false);
  const [customMinsInput, setCustomMinsInput] = useState(
    String(Math.max(1, Math.round(defaultSeconds / 60))),
  );
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    setDurationSeconds(defaultSeconds);
    setRemaining(defaultSeconds);
    setRunning(autoStart);
    setExpired(false);
  }, [defaultSeconds, resetKey, autoStart]);

  useEffect(() => {
    if (stopped) {
      setRunning(false);
    }
  }, [stopped]);

  useEffect(() => {
    if (!running || stopped || expired) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setExpired(true);
          window.setTimeout(() => onExpireRef.current?.(), 50);
          return 0;
        }
        const nextVal = prev - 1;
        if (nextVal <= 10 && nextVal > 0) {
          playTick(nextVal % 2 === 0);
        }
        return nextVal;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, stopped, expired, playTick]);

  const isUrgent = remaining > 0 && remaining <= 10 && !stopped;
  const isFinished = remaining === 0;

  const handleSelectMinutes = (mins: number) => {
    const safeMins = Math.max(1, Math.min(180, Math.round(mins)));
    const secs = safeMins * 60;
    setDurationSeconds(secs);
    setRemaining(secs);
    setCustomMinsInput(String(safeMins));
    setExpired(false);
    setRunning(true);
  };

  const handleApplyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customMinsInput);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    handleSelectMinutes(parsed);
  };

  const handleReset = () => {
    setRemaining(durationSeconds);
    setExpired(false);
    setRunning(autoStart);
  };

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors ${
        isUrgent ? 'animate-timer-heartbeat' : ''
      }`}
      style={{
        borderRadius: `${theme.radius.input}px`,
        backgroundColor: isUrgent || isFinished
          ? theme.isDark
            ? 'rgba(239, 68, 68, 0.16)'
            : '#FEF2F2'
          : theme.palette.surfaceAlt,
        border: `1.5px solid ${
          isUrgent || isFinished ? '#EF4444' : running ? theme.palette.primary : theme.palette.border
        }`,
      }}
    >
      <div className="flex items-center gap-2.5">
        <Clock
          className={`w-4 h-4 shrink-0 ${isUrgent ? 'animate-pulse' : ''}`}
          style={{ color: isUrgent || isFinished ? '#DC2626' : theme.palette.primary }}
        />
        <div>
          <div className="text-[11px] font-medium leading-tight" style={{ color: theme.palette.textMuted }}>
            {label} {isUrgent ? '· Sắp hết giờ!' : isFinished ? '· Đã hết giờ!' : ''}
          </div>
          <div
            className="font-tabular text-base sm:text-lg font-extrabold leading-tight"
            style={{ color: isUrgent || isFinished ? '#DC2626' : theme.palette.text }}
          >
            {formatCountdownMMSS(remaining)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {presetMinutes.length > 0 && (
          <div className="flex items-center gap-1 mr-1">
            {presetMinutes.map((m) => {
              const active = durationSeconds === m * 60;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectMinutes(m)}
                  className="px-2 py-1 text-[11px] font-tabular font-semibold cursor-pointer transition-colors"
                  style={{
                    borderRadius: '6px',
                    backgroundColor: active ? theme.palette.primary : theme.palette.surface,
                    color: active
                      ? theme.id === 'lien_quan'
                        ? '#0B1120'
                        : '#FFFFFF'
                      : theme.palette.textMuted,
                    border: `1px solid ${active ? theme.palette.primary : theme.palette.border}`,
                  }}
                >
                  {m}p
                </button>
              );
            })}
            <form onSubmit={handleApplyCustomMinutes} className="hidden md:flex items-center gap-1 ml-1">
              <input
                type="number"
                min={1}
                max={180}
                value={customMinsInput}
                onChange={(e) => setCustomMinsInput(e.target.value)}
                aria-label="Số phút tự chỉnh"
                title="Nhập số phút tự chỉnh (1–180)"
                className="w-12 px-1.5 py-1 text-[11px] font-tabular text-center border outline-none"
                style={{
                  borderRadius: '6px',
                  backgroundColor: theme.palette.surface,
                  borderColor: theme.palette.border,
                  color: theme.palette.text,
                }}
              />
              <button
                type="submit"
                className="px-2 py-1 text-[11px] font-semibold cursor-pointer"
                style={{
                  borderRadius: '6px',
                  backgroundColor: theme.palette.surface,
                  border: `1px solid ${theme.palette.borderStrong}`,
                  color: theme.palette.text,
                }}
              >
                Đặt
              </button>
            </form>
          </div>
        )}

        <button
          type="button"
          disabled={stopped || isFinished}
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-45"
          style={{
            borderRadius: '8px',
            backgroundColor: running ? theme.palette.surface : theme.palette.primary,
            color: running
              ? theme.palette.text
              : theme.id === 'lien_quan'
                ? '#0B1120'
                : '#FFFFFF',
            border: `1px solid ${running ? theme.palette.borderStrong : theme.palette.primary}`,
          }}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{running ? 'Tạm dừng' : 'Bắt đầu'}</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          title="Đặt lại đồng hồ"
          aria-label="Đặt lại đồng hồ"
          className="p-1.5 cursor-pointer"
          style={{
            borderRadius: '8px',
            backgroundColor: theme.palette.surface,
            color: theme.palette.textMuted,
            border: `1px solid ${theme.palette.border}`,
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
