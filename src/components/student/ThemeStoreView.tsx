import React from 'react';
import { Check, Palette } from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { THEME_LIST } from '../../theme/themePresets.ts';
import { RankBadge, StyledCard, TactileButton } from '../shared/ThemeWidgets.tsx';

export function ThemeStoreView({ currentXp }: { currentXp: number }) {
  const { themeId, setThemeId, theme } = useAppTheme();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-theme-heading text-2xl sm:text-3xl font-bold tracking-tight">
          Kho Giao Diện (Multi-Theme Store)
        </h1>
        <p className="text-sm mt-1" style={{ color: theme.palette.textMuted }}>
          Chạm vào bất kỳ thẻ xem trước nào để đổi toàn bộ màu sắc, độ bo góc, vật lý nút bấm, nền và thang danh hiệu ngay lập tức
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {THEME_LIST.map((preset) => {
          const isActive = preset.id === themeId;
          const topRank = preset.ranks[preset.ranks.length - 1];
          const p = preset.palette;

          return (
            <div
              key={preset.id}
              onClick={() => setThemeId(preset.id)}
              className="transition-transform duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
              style={{
                backgroundColor: p.canvas,
                color: p.text,
                borderRadius: `${preset.radius.card}px`,
                border: `${isActive ? '3px' : '1.5px'} solid ${isActive ? p.primary : p.borderStrong}`,
                boxShadow: isActive
                  ? `0 18px 34px -14px ${p.primary}55`
                  : '0 6px 18px -10px rgba(0,0,0,0.12)',
              }}
            >
              {/* Live Mini-UI Preview Canvas */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium" style={{ color: p.textMuted }}>
                      {preset.subtitle} · Bo góc {preset.radius.card}px
                    </div>
                    <h2
                      className="text-xl font-bold mt-1"
                      style={{
                        fontFamily:
                          preset.headingFont === 'serif'
                            ? 'Lora, Georgia, serif'
                            : 'Be Vietnam Pro, sans-serif',
                      }}
                    >
                      {preset.name}
                    </h2>
                  </div>
                  <RankBadge
                    themeId={preset.id}
                    rankName={topRank.name}
                    accentColor={topRank.accentColor}
                    size={54}
                    tierLevel={preset.ranks.length - 1}
                  />
                </div>

                <p className="text-xs leading-relaxed" style={{ color: p.textMuted }}>
                  {preset.description}
                </p>

                {/* Live Mini Preview Surface inside the card */}
                <StyledCard overrideTheme={preset} padding="sm">
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="text-xs font-bold">Xem trước trực quan (Live Preview)</div>
                    <span className="font-tabular text-xs font-bold" style={{ color: p.primary }}>
                      {currentXp} XP
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-3">
                    <div
                      className="h-2.5 flex-1 overflow-hidden"
                      style={{
                        backgroundColor: p.surfaceAlt,
                        borderRadius: preset.id === 'lien_quan' ? '2px' : '999px',
                      }}
                    >
                      <div
                        className="h-full w-3/4"
                        style={{
                          backgroundColor: p.primary,
                          borderRadius: preset.id === 'lien_quan' ? '2px' : '999px',
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-tabular" style={{ color: p.textMuted }}>
                      75%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {[p.primary, p.secondary, p.accent, p.surfaceAlt].map((hex, i) => (
                        <span
                          key={i}
                          className="w-5 h-5 border"
                          style={{
                            backgroundColor: hex,
                            borderColor: p.borderStrong,
                            borderRadius: preset.id === 'doraemon' ? '999px' : '6px',
                          }}
                          title={hex}
                        />
                      ))}
                    </div>
                    <TactileButton
                      size="sm"
                      overrideTheme={preset}
                      onClick={(e) => {
                        e.stopPropagation();
                        setThemeId(preset.id);
                      }}
                    >
                      {isActive ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Đang áp dụng
                        </>
                      ) : (
                        <>
                          <Palette className="w-3.5 h-3.5" />
                          Áp dụng ngay
                        </>
                      )}
                    </TactileButton>
                  </div>
                </StyledCard>

                {/* Rank Ladder Preview */}
                <div className="pt-1">
                  <div className="text-[11px] font-semibold mb-1" style={{ color: p.textMuted }}>
                    Thang danh hiệu đặc trưng:
                  </div>
                  <div className="text-xs leading-relaxed font-medium">
                    {preset.ranks.map((r) => r.name).join(' → ')}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
