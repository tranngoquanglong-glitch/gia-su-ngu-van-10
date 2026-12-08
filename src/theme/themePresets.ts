import type { RankTier, ThemeId, ThemeSpec } from '../types/app.ts';

export const THEME_PRESETS: Record<ThemeId, ThemeSpec> = {
  traditional: {
    id: 'traditional',
    name: 'Truyền Thống',
    subtitle: 'Giấy Dó · Đỏ Son · Vàng Đồng',
    description:
      'Cảm hứng thư viện văn chương cổ điển trên nền giấy dó ấm, sắc đỏ son ấn triện và kiểu chữ serif Lora trang trọng.',
    isDark: false,
    palette: {
      canvas: '#FDFBF7',
      surface: '#FFFFFF',
      surfaceAlt: '#F6F0E4',
      primary: '#B91C1C',
      primaryHover: '#991B1B',
      primaryShadow: '#7F1D1D',
      secondary: '#D97706',
      accent: '#D97706',
      text: '#1C1917',
      textMuted: '#57534E',
      border: '#E7DEC8',
      borderStrong: '#D2C19E',
      heroGradient: 'linear-gradient(135deg, #991B1B 0%, #B91C1C 55%, #B45309 100%)',
    },
    radius: { card: 12, button: 12, input: 10 },
    buttonStyle: 'traditional',
    cardStyle: 'paper',
    headingFont: 'serif',
    ranks: [
      { name: 'Đồng Ấu', minXp: 0, iconKey: 'tier1', accentColor: '#78716C' },
      { name: 'Tú Tài', minXp: 350, iconKey: 'tier2', accentColor: '#047857' },
      { name: 'Cử Nhân', minXp: 750, iconKey: 'tier3', accentColor: '#1D4ED8' },
      { name: 'Tiến Sĩ', minXp: 1250, iconKey: 'tier4', accentColor: '#B91C1C' },
      { name: 'Trạng Nguyên', minXp: 1750, iconKey: 'tier5', accentColor: '#D97706' },
    ],
  },
  pokemon: {
    id: 'pokemon',
    name: 'Pokémon',
    subtitle: 'Tactile 3D · Đỏ Poké · Xanh Dương',
    description:
      'Phong cách học tập tương tác nổi khối 3D với viền đáy dày 4px mang lại cảm giác bấm cực đã như Nintendo & Duolingo.',
    isDark: false,
    palette: {
      canvas: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceAlt: '#EFF6FF',
      primary: '#EF4444',
      primaryHover: '#DC2626',
      primaryShadow: '#B91C1C',
      secondary: '#2563EB',
      accent: '#FACC15',
      text: '#0F172A',
      textMuted: '#475569',
      border: '#CBD5E1',
      borderStrong: '#94A3B8',
      heroGradient: 'linear-gradient(135deg, #EF4444 0%, #DC2626 52%, #2563EB 100%)',
    },
    radius: { card: 18, button: 18, input: 14 },
    buttonStyle: 'tactile3d',
    cardStyle: 'crisp3d',
    headingFont: 'sans',
    ranks: [
      { name: 'Tân Binh', minXp: 0, iconKey: 'tier1', accentColor: '#64748B' },
      { name: 'Huấn Luyện Viên', minXp: 350, iconKey: 'tier2', accentColor: '#2563EB' },
      { name: 'Thủ Lĩnh Gym', minXp: 750, iconKey: 'tier3', accentColor: '#EA580C' },
      { name: 'Tứ Đại Thiên Vương', minXp: 1250, iconKey: 'tier4', accentColor: '#EF4444' },
      { name: 'Nhà Vô Địch', minXp: 1750, iconKey: 'tier5', accentColor: '#EAB308' },
    ],
  },
  lien_quan: {
    id: 'lien_quan',
    name: 'Liên Quân',
    subtitle: 'Dark Arena · Vàng Kim · Xanh Cyan',
    description:
      'Chế độ Dark Mode cao cấp mang phong thái đấu trường hạng sang, thẻ vát góc ánh kim cùng hệ thống 7 bậc xếp hạng danh giá.',
    isDark: true,
    palette: {
      canvas: '#0B1120',
      surface: '#111827',
      surfaceAlt: '#1E293B',
      primary: '#EAB308',
      primaryHover: '#CA8A04',
      primaryShadow: '#A16207',
      secondary: '#06B6D4',
      accent: '#06B6D4',
      text: '#F8FAFC',
      textMuted: '#94A3B8',
      border: '#1F2937',
      borderStrong: '#334155',
      heroGradient: 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #164E63 100%)',
    },
    radius: { card: 10, button: 8, input: 8 },
    buttonStyle: 'arena',
    cardStyle: 'chamfer',
    headingFont: 'sans',
    ranks: [
      { name: 'Đồng', minXp: 0, iconKey: 'tier1', accentColor: '#B45309' },
      { name: 'Bạc', minXp: 250, iconKey: 'tier2', accentColor: '#94A3B8' },
      { name: 'Vàng', minXp: 550, iconKey: 'tier3', accentColor: '#EAB308' },
      { name: 'Bạch Kim', minXp: 900, iconKey: 'tier4', accentColor: '#22D3EE' },
      { name: 'Kim Cương', minXp: 1250, iconKey: 'tier5', accentColor: '#3B82F6' },
      { name: 'Tinh Anh', minXp: 1600, iconKey: 'tier6', accentColor: '#C084FC' },
      { name: 'Chiến Tướng', minXp: 1820, iconKey: 'tier7', accentColor: '#F59E0B' },
    ],
  },
  doraemon: {
    id: 'doraemon',
    name: 'Doraemon',
    subtitle: 'Bầu Trời · Chuông Vàng · Siêu Bo Tròn',
    description:
      'Không gian học tập trong trẻo, vui tươi với bo góc 24px mềm mại, sắc xanh bầu trời và điểm nhấn đỏ chuông rực rỡ.',
    isDark: false,
    palette: {
      canvas: '#F0F9FF',
      surface: '#FFFFFF',
      surfaceAlt: '#E0F2FE',
      primary: '#0284C7',
      primaryHover: '#0369A1',
      primaryShadow: '#075985',
      secondary: '#E11D48',
      accent: '#FBBF24',
      text: '#0C4A6E',
      textMuted: '#475569',
      border: '#BAE6FD',
      borderStrong: '#7DD3FC',
      heroGradient: 'linear-gradient(135deg, #0284C7 0%, #0EA5E9 60%, #E11D48 100%)',
    },
    radius: { card: 24, button: 22, input: 16 },
    buttonStyle: 'bouncy',
    cardStyle: 'soft',
    headingFont: 'sans',
    ranks: [
      { name: 'Bảo Bối Tập Sự', minXp: 0, iconKey: 'tier1', accentColor: '#38BDF8' },
      { name: 'Túi Thần Kỳ', minXp: 500, iconKey: 'tier2', accentColor: '#0284C7' },
      { name: 'Cánh Cửa Thần Kỳ', minXp: 1100, iconKey: 'tier3', accentColor: '#E11D48' },
      { name: 'Siêu Robot Thế Kỷ 22', minXp: 1700, iconKey: 'tier4', accentColor: '#F59E0B' },
    ],
  },
};

export const THEME_LIST: ThemeSpec[] = [
  THEME_PRESETS.traditional,
  THEME_PRESETS.pokemon,
  THEME_PRESETS.lien_quan,
  THEME_PRESETS.doraemon,
];

export function getRankInfo(theme: ThemeSpec, xp: number): {
  current: RankTier;
  next: RankTier | null;
  progress: number;
  xpNeeded: number;
  tierIndex: number;
} {
  let idx = 0;
  for (let i = 0; i < theme.ranks.length; i++) {
    if (xp >= theme.ranks[i].minXp) {
      idx = i;
    }
  }
  const current = theme.ranks[idx];
  const next = idx < theme.ranks.length - 1 ? theme.ranks[idx + 1] : null;
  if (!next) {
    return { current, next: null, progress: 100, xpNeeded: 0, tierIndex: idx };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const gained = Math.max(0, xp - current.minXp);
  const progress = Math.min(100, Math.round((gained / span) * 100));
  return {
    current,
    next,
    progress,
    xpNeeded: Math.max(0, next.minXp - xp),
    tierIndex: idx,
  };
}
