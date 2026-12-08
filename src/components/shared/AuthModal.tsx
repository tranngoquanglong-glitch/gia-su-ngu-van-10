import React, { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import {
  isValidAppsScriptUrl,
  postAppsScript,
} from '../../services/appsScriptClient.ts';
import { StyledCard, TactileButton } from './ThemeWidgets.tsx';
import type { AuthSession, GradeLevel } from '../../types/app.ts';

interface AuthModalProps {
  open: boolean;
  fullScreen?: boolean;
  initialRole?: 'student' | 'teacher';
  teacherSetupRequired: boolean;
  appsScriptUrl: string;
  onClose?: () => void;
  onAuthenticated: (session: AuthSession) => void;
  onQuickDemoStudent?: () => void;
}

export function AuthModal({
  open,
  fullScreen = false,
  initialRole = 'student',
  teacherSetupRequired,
  appsScriptUrl,
  onClose,
  onAuthenticated,
  onQuickDemoStudent,
}: AuthModalProps) {
  const { theme } = useAppTheme();
  const [roleTab, setRoleTab] = useState<'student' | 'teacher'>(initialRole);
  const [studentMode, setStudentMode] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [className, setClassName] = useState('10A1');
  const [grade, setGrade] = useState<GradeLevel>('10');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRoleTab(initialRole);
  }, [initialRole]);

  if (!open && !fullScreen) return null;

  const inputStyle: React.CSSProperties = {
    backgroundColor: theme.palette.surfaceAlt,
    borderColor: theme.palette.borderStrong,
    color: theme.palette.text,
    borderRadius: `${theme.radius.input}px`,
  };

  const hasRemoteAppsScript = isValidAppsScriptUrl(appsScriptUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const cleanUsername = username.trim().toLowerCase();

      // 1. Authenticate or register via same-origin Express API first (fast, zero CORS issues).
      let endpoint = '/api/auth/login';
      let payload: Record<string, unknown> = { role: roleTab, username: cleanUsername, password };

      if (roleTab === 'student' && studentMode === 'register') {
        endpoint = '/api/auth/register';
        payload = {
          username: cleanUsername,
          password,
          fullName: fullName.trim(),
          className: className.trim().toUpperCase(),
          grade,
        };
      } else if (roleTab === 'teacher' && teacherSetupRequired) {
        endpoint = '/api/auth/teacher-setup';
        payload = {
          username: cleanUsername || 'giaovien',
          password,
          fullName: fullName.trim() || username.trim() || 'Giáo viên Ngữ văn THPT',
        };
      }

      let res: Response | null = null;
      let data: { session?: AuthSession; error?: string } = {};
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        data = (await res.json()) as { session?: AuthSession; error?: string };
      } catch {
        res = null;
      }

      if (res && res.ok && data.session) {
        // Best-effort non-blocking sync with Google Apps Script (never fails login on CORS/network errors)
        if (hasRemoteAppsScript) {
          if (roleTab === 'student' && studentMode === 'register') {
            void postAppsScript(
              'register_student',
              {
                username: cleanUsername,
                password,
                fullName: fullName.trim(),
                className: className.trim().toUpperCase(),
                grade,
              },
              appsScriptUrl,
            ).catch(() => {});
          } else {
            void postAppsScript(
              'login',
              { role: roleTab, username: cleanUsername, password },
              appsScriptUrl,
            ).catch(() => {});
          }
        }
        onAuthenticated(data.session);
        setPassword('');
        onClose?.();
        return;
      }

      // 2. If Express didn't authenticate (e.g., student registered previously on Google Sheets),
      //    try Google Apps Script via CORS-safe text/plain;charset=utf-8 without throwing "Failed fetch".
      if (hasRemoteAppsScript && !(roleTab === 'student' && studentMode === 'register')) {
        try {
          const remoteRes = await postAppsScript<{
            status?: string;
            message?: string;
            user?: Record<string, unknown>;
          }>(
            'login',
            { role: roleTab, username: cleanUsername, password },
            appsScriptUrl,
          );
          if (remoteRes && (remoteRes.status === 'ok' || remoteRes.status === 'success') && remoteRes.user) {
            const rUser = remoteRes.user;
            onAuthenticated({
              token: '',
              role: roleTab,
              userId: String(rUser.id ?? `stu-${Date.now()}`),
              username: cleanUsername,
              fullName: String(rUser.fullName ?? (username.trim() || cleanUsername)),
              className: rUser.className !== undefined ? String(rUser.className) : className,
              grade: rUser.grade === '11' || rUser.grade === '12' ? rUser.grade : grade,
            });
            setPassword('');
            onClose?.();
            return;
          }
        } catch {
          // Ignore Apps Script network/CORS error and fall back to Express error message
        }
      }

      throw new Error(
        data.error ||
          (res === null
            ? 'Không thể kết nối máy chủ xác thực. Vui lòng thử lại sau giây lát.'
            : 'Sai tên đăng nhập hoặc mật khẩu.'),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối xác thực.');
    } finally {
      setLoading(false);
    }
  };

  const formCard = (
    <StyledCard padding="lg" className="w-full max-w-md mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.palette.secondary }}
          >
            {hasRemoteAppsScript
              ? 'Kết nối đồng bộ Google Apps Script'
              : 'Hệ thống tài khoản Học sinh & Giáo viên'}
          </p>
          <h2
            className="font-theme-heading mt-1 text-xl font-bold"
            style={{ color: theme.palette.text }}
          >
            {roleTab === 'teacher'
              ? teacherSetupRequired
                ? 'Thiết lập tài khoản Giáo viên lần đầu'
                : 'Đăng nhập Giáo viên'
              : studentMode === 'register'
                ? 'Đăng ký tài khoản Học sinh'
                : 'Đăng nhập Học sinh'}
          </h2>
        </div>
        {!fullScreen && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: theme.palette.textMuted, backgroundColor: theme.palette.surfaceAlt }}
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* 2 Role Tabs: Học sinh | Giáo viên */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <TactileButton
          type="button"
          size="sm"
          variant={roleTab === 'student' ? 'primary' : 'outline'}
          onClick={() => {
            setRoleTab('student');
            setError(null);
          }}
        >
          <GraduationCap className="w-4 h-4" />
          Học sinh
        </TactileButton>
        <TactileButton
          type="button"
          size="sm"
          variant={roleTab === 'teacher' ? 'primary' : 'outline'}
          onClick={() => {
            setRoleTab('teacher');
            setError(null);
          }}
        >
          <ShieldCheck className="w-4 h-4" />
          Giáo viên
        </TactileButton>
      </div>

      {/* Student Sub-tabs: Đăng nhập | Đăng ký mới */}
      {roleTab === 'student' && (
        <div className="mt-3.5 flex items-center gap-5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setStudentMode('login');
              setError(null);
            }}
            className="cursor-pointer pb-1"
            style={{
              color: studentMode === 'login' ? theme.palette.primary : theme.palette.textMuted,
              borderBottomWidth: '2px',
              borderBottomStyle: 'solid',
              borderBottomColor:
                studentMode === 'login' ? theme.palette.primary : 'transparent',
            }}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setStudentMode('register');
              setError(null);
            }}
            className="cursor-pointer pb-1"
            style={{
              color: studentMode === 'register' ? theme.palette.primary : theme.palette.textMuted,
              borderBottomWidth: '2px',
              borderBottomStyle: 'solid',
              borderBottomColor:
                studentMode === 'register' ? theme.palette.primary : 'transparent',
            }}
          >
            Đăng ký mới
          </button>
        </div>
      )}

      {roleTab === 'teacher' && teacherSetupRequired && (
        <p
          className="mt-3 text-xs leading-relaxed p-3 rounded-lg"
          style={{
            backgroundColor: theme.palette.surfaceAlt,
            color: theme.palette.textMuted,
          }}
        >
          Lần đầu đăng nhập Cổng Giáo viên: nhập Tên tài khoản và Mật khẩu (tối thiểu 6 ký tự) để kích hoạt quyền Quản trị &amp; Đồng bộ Drive.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {((roleTab === 'student' && studentMode === 'register') ||
          (roleTab === 'teacher' && teacherSetupRequired)) && (
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: theme.palette.textMuted }}>
              {roleTab === 'teacher' ? 'Họ và tên Giáo viên (tùy chọn)' : 'Họ và tên Học sinh'}
            </label>
            <input
              type="text"
              required={roleTab === 'student'}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={roleTab === 'teacher' ? 'VD: Thầy Quang Long' : 'VD: Trần Gia Hân'}
              className="w-full px-3 py-2.5 text-sm border outline-none"
              style={inputStyle}
            />
          </div>
        )}

        {roleTab === 'student' && studentMode === 'register' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: theme.palette.textMuted }}>
                Lớp
              </label>
              <input
                type="text"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="VD: 10A1"
                className="w-full px-3 py-2.5 text-sm border outline-none"
                style={inputStyle}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: theme.palette.textMuted }}>
                Khối (10/11/12)
              </label>
              <select
                value={grade}
                onChange={(e) => {
                  const g = e.target.value as GradeLevel;
                  setGrade(g);
                  if (!className || /^(10|11|12)A\d$/i.test(className)) {
                    setClassName(`${g}A1`);
                  }
                }}
                className="w-full px-3 py-2.5 text-sm border outline-none"
                style={inputStyle}
              >
                <option value="10">Khối 10</option>
                <option value="11">Khối 11</option>
                <option value="12">Khối 12</option>
              </select>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: theme.palette.textMuted }}>
            {roleTab === 'teacher' ? 'Tài khoản giáo viên' : 'Tên đăng nhập'}
          </label>
          <input
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={roleTab === 'teacher' ? 'giaovien' : 'minhanh10a1'}
            className="w-full px-3 py-2.5 text-sm border outline-none"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: theme.palette.textMuted }}>
            Mật khẩu (tối thiểu 6 ký tự)
          </label>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={studentMode === 'register' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            className="w-full px-3 py-2.5 text-sm border outline-none"
            style={inputStyle}
          />
        </div>

        {error && (
          <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="pt-1">
          <TactileButton type="submit" className="w-full" disabled={loading}>
            {roleTab === 'student' && studentMode === 'register' ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            {loading
              ? 'Đang xác thực...'
              : roleTab === 'teacher'
                ? teacherSetupRequired
                  ? 'Kích hoạt & Vào Cổng Giáo viên'
                  : 'Đăng nhập Giáo viên'
                : studentMode === 'register'
                  ? 'Đăng ký & Bắt đầu học ngay'
                  : 'Đăng nhập Học sinh'}
          </TactileButton>
        </div>
      </form>

      {fullScreen && onQuickDemoStudent && (
        <div
          className="mt-4 pt-3.5 border-t text-center"
          style={{ borderColor: theme.palette.border }}
        >
          <button
            type="button"
            onClick={onQuickDemoStudent}
            className="text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: theme.palette.textMuted }}
          >
            Xem nhanh với hồ sơ Học sinh mẫu (Trần Gia Hân · 10A1) →
          </button>
        </div>
      )}
    </StyledCard>
  );

  if (fullScreen) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
        style={{ backgroundColor: theme.palette.canvas }}
      >
        <div className="w-full max-w-md mb-5 text-center space-y-2">
          <div
            className="w-12 h-12 mx-auto flex items-center justify-center text-white"
            style={{
              background: theme.palette.heroGradient,
              borderRadius: `${theme.radius.button}px`,
            }}
          >
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold">
            Gia Sư Ngữ Văn THPT
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: theme.palette.textMuted }}>
            Chuẩn chương trình GDPT 2018 (Khối 10 · 11 · 12) · Đăng nhập để lưu tiến độ &amp; phân tích năng lực cá nhân
          </p>
        </div>
        {formCard}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        {formCard}
      </div>
    </div>
  );
}
