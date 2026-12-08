import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { TactileButton } from './ThemeWidgets.tsx';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { theme } = useAppTheme();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <TactileButton size="sm" variant="outline" onClick={install}>
        <Download className="w-3.5 h-3.5" />
        {compact ? 'Cài App' : 'Cài đặt ứng dụng (PWA)'}
      </TactileButton>
    );
  }

  return (
    <>
      <TactileButton size="sm" variant="outline" onClick={() => setShowGuide(true)}>
        <Smartphone className="w-3.5 h-3.5" />
        {compact ? 'Cài App' : isIOS ? 'Cài trên iPhone' : 'Cài đặt / Xuất APK'}
      </TactileButton>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.palette.surface,
              color: theme.palette.text,
              borderRadius: `${theme.radius.card}px`,
              border: `1.5px solid ${theme.palette.borderStrong}`,
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-theme-heading text-lg font-bold">
                Cài đặt Gia Sư Ngữ Văn lên điện thoại
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1 cursor-pointer"
                aria-label="Đóng hướng dẫn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <div className="text-sm space-y-2 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                <p>
                  1. Chạm biểu tượng <strong style={{ color: theme.palette.text }}>Chia sẻ (Share)</strong> trên thanh công cụ Safari.
                </p>
                <p>
                  2. Kéo xuống và chọn <strong style={{ color: theme.palette.text }}>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
                </p>
              </div>
            ) : (
              <div className="text-sm space-y-2 leading-relaxed" style={{ color: theme.palette.textMuted }}>
                <p>
                  <strong style={{ color: theme.palette.text }}>Cài nhanh trên Android / Chrome:</strong> Mở menu trình duyệt (⋮) → chọn <em>Cài đặt ứng dụng</em> hoặc <em>Thêm vào màn hình chính</em>.
                </p>
                <p>
                  <strong style={{ color: theme.palette.text }}>Đóng gói tệp APK:</strong> Ứng dụng đã đạt chuẩn PWA đầy đủ (Manifest + Service Worker + Icon 192/512/Maskable). Chỉ cần dán URL ứng dụng đã chia sẻ vào <strong>PWABuilder.com</strong> để xuất ngay tệp <code>.apk</code> cho học sinh cài đặt.
                </p>
              </div>
            )}
            <TactileButton onClick={() => setShowGuide(false)} className="w-full">
              Đã hiểu
            </TactileButton>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Chế độ ngoại tuyến — Đang dùng dữ liệu đề thi đã lưu</span>
    </div>
  );
}
