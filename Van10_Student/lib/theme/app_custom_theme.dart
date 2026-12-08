import 'dart:ui' show lerpDouble;
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

enum AppThemeKey { traditional, pokemon, lienQuan, doraemon }

class RankStage {
  final String title;
  final int minXp;
  final Color color;

  const RankStage({
    required this.title,
    required this.minXp,
    required this.color,
  });
}

@immutable
class AppCustomTheme extends ThemeExtension<AppCustomTheme> {
  final AppThemeKey themeKey;
  final String displayName;
  final String subtitle;
  final Color canvasColor;
  final Color cardColor;
  final Color primaryColor;
  final Color secondaryColor;
  final Color accentColor;
  final Color borderColor;
  final Color primaryShadowColor;
  final double cardRadius;
  final double buttonRadius;
  final double tactileBottomBorderWidth;
  final bool useChamferGlow;
  final Gradient heroGradient;
  final List<RankStage> rankLadder;

  const AppCustomTheme({
    required this.themeKey,
    required this.displayName,
    required this.subtitle,
    required this.canvasColor,
    required this.cardColor,
    required this.primaryColor,
    required this.secondaryColor,
    required this.accentColor,
    required this.borderColor,
    required this.primaryShadowColor,
    required this.cardRadius,
    required this.buttonRadius,
    required this.tactileBottomBorderWidth,
    required this.useChamferGlow,
    required this.heroGradient,
    required this.rankLadder,
  });

  RankStage rankForXp(int xp) {
    RankStage current = rankLadder.first;
    for (final stage in rankLadder) {
      if (xp >= stage.minXp) {
        current = stage;
      }
    }
    return current;
  }

  RankStage? nextRankForXp(int xp) {
    for (final stage in rankLadder) {
      if (stage.minXp > xp) return stage;
    }
    return null;
  }

  double progressToNextRank(int xp) {
    final current = rankForXp(xp);
    final next = nextRankForXp(xp);
    if (next == null) return 1.0;
    final span = (next.minXp - current.minXp).clamp(1, 1000000);
    return ((xp - current.minXp) / span).clamp(0.0, 1.0);
  }

  @override
  AppCustomTheme copyWith({
    AppThemeKey? themeKey,
    String? displayName,
    String? subtitle,
    Color? canvasColor,
    Color? cardColor,
    Color? primaryColor,
    Color? secondaryColor,
    Color? accentColor,
    Color? borderColor,
    Color? primaryShadowColor,
    double? cardRadius,
    double? buttonRadius,
    double? tactileBottomBorderWidth,
    bool? useChamferGlow,
    Gradient? heroGradient,
    List<RankStage>? rankLadder,
  }) {
    return AppCustomTheme(
      themeKey: themeKey ?? this.themeKey,
      displayName: displayName ?? this.displayName,
      subtitle: subtitle ?? this.subtitle,
      canvasColor: canvasColor ?? this.canvasColor,
      cardColor: cardColor ?? this.cardColor,
      primaryColor: primaryColor ?? this.primaryColor,
      secondaryColor: secondaryColor ?? this.secondaryColor,
      accentColor: accentColor ?? this.accentColor,
      borderColor: borderColor ?? this.borderColor,
      primaryShadowColor: primaryShadowColor ?? this.primaryShadowColor,
      cardRadius: cardRadius ?? this.cardRadius,
      buttonRadius: buttonRadius ?? this.buttonRadius,
      tactileBottomBorderWidth:
          tactileBottomBorderWidth ?? this.tactileBottomBorderWidth,
      useChamferGlow: useChamferGlow ?? this.useChamferGlow,
      heroGradient: heroGradient ?? this.heroGradient,
      rankLadder: rankLadder ?? this.rankLadder,
    );
  }

  @override
  AppCustomTheme lerp(ThemeExtension<AppCustomTheme>? other, double t) {
    if (other is! AppCustomTheme) return this;
    return AppCustomTheme(
      themeKey: t < 0.5 ? themeKey : other.themeKey,
      displayName: t < 0.5 ? displayName : other.displayName,
      subtitle: t < 0.5 ? subtitle : other.subtitle,
      canvasColor: Color.lerp(canvasColor, other.canvasColor, t) ?? canvasColor,
      cardColor: Color.lerp(cardColor, other.cardColor, t) ?? cardColor,
      primaryColor:
          Color.lerp(primaryColor, other.primaryColor, t) ?? primaryColor,
      secondaryColor:
          Color.lerp(secondaryColor, other.secondaryColor, t) ?? secondaryColor,
      accentColor: Color.lerp(accentColor, other.accentColor, t) ?? accentColor,
      borderColor: Color.lerp(borderColor, other.borderColor, t) ?? borderColor,
      primaryShadowColor:
          Color.lerp(primaryShadowColor, other.primaryShadowColor, t) ??
              primaryShadowColor,
      cardRadius: lerpDouble(cardRadius, other.cardRadius, t) ?? cardRadius,
      buttonRadius:
          lerpDouble(buttonRadius, other.buttonRadius, t) ?? buttonRadius,
      tactileBottomBorderWidth: lerpDouble(
              tactileBottomBorderWidth, other.tactileBottomBorderWidth, t) ??
          tactileBottomBorderWidth,
      useChamferGlow: t < 0.5 ? useChamferGlow : other.useChamferGlow,
      heroGradient: t < 0.5 ? heroGradient : other.heroGradient,
      rankLadder: t < 0.5 ? rankLadder : other.rankLadder,
    );
  }

  static ThemeData buildThemeData(AppThemeKey key) {
    final ext = presetFor(key);
    final isDark = key == AppThemeKey.lienQuan;
    final baseText = isDark
        ? GoogleFonts.beVietnamProTextTheme(ThemeData.dark().textTheme)
        : GoogleFonts.beVietnamProTextTheme(ThemeData.light().textTheme);

    final headingText = key == AppThemeKey.traditional
        ? baseText.copyWith(
            headlineMedium: GoogleFonts.lora(
              fontWeight: FontWeight.w700,
              color: const Color(0xFF1C1917),
            ),
            titleLarge: GoogleFonts.lora(
              fontWeight: FontWeight.w700,
              color: const Color(0xFF1C1917),
            ),
          )
        : baseText;

    return ThemeData(
      useMaterial3: true,
      brightness: isDark ? Brightness.dark : Brightness.light,
      scaffoldBackgroundColor: ext.canvasColor,
      colorScheme: ColorScheme.fromSeed(
        seedColor: ext.primaryColor,
        primary: ext.primaryColor,
        secondary: ext.secondaryColor,
        surface: ext.cardColor,
        brightness: isDark ? Brightness.dark : Brightness.light,
      ),
      textTheme: headingText,
      extensions: [ext],
    );
  }

  static AppCustomTheme presetFor(AppThemeKey key) {
    switch (key) {
      case AppThemeKey.traditional:
        return const AppCustomTheme(
          themeKey: AppThemeKey.traditional,
          displayName: 'Truyền Thống',
          subtitle: 'Giấy dó · Đỏ son · Vàng đồng',
          canvasColor: Color(0xFFFDFBF7),
          cardColor: Color(0xFFFFFFFF),
          primaryColor: Color(0xFFB91C1C),
          secondaryColor: Color(0xFFD97706),
          accentColor: Color(0xFFD97706),
          borderColor: Color(0xFFE7DEC8),
          primaryShadowColor: Color(0xFF7F1D1D),
          cardRadius: 12,
          buttonRadius: 12,
          tactileBottomBorderWidth: 2,
          useChamferGlow: false,
          heroGradient: LinearGradient(
            colors: [Color(0xFF991B1B), Color(0xFFB91C1C), Color(0xFFD97706)],
          ),
          rankLadder: [
            RankStage(title: 'Đồng Ấu', minXp: 0, color: Color(0xFF78716C)),
            RankStage(title: 'Tú Tài', minXp: 350, color: Color(0xFF047857)),
            RankStage(title: 'Cử Nhân', minXp: 750, color: Color(0xFF1D4ED8)),
            RankStage(title: 'Tiến Sĩ', minXp: 1250, color: Color(0xFFB91C1C)),
            RankStage(
                title: 'Trạng Nguyên', minXp: 1750, color: Color(0xFFD97706)),
          ],
        );

      case AppThemeKey.pokemon:
        return const AppCustomTheme(
          themeKey: AppThemeKey.pokemon,
          displayName: 'Pokémon',
          subtitle: 'Nút 3D viền đáy 4px · Đỏ · Vàng · Xanh',
          canvasColor: Color(0xFFF8FAFC),
          cardColor: Color(0xFFFFFFFF),
          primaryColor: Color(0xFFEF4444),
          secondaryColor: Color(0xFF2563EB),
          accentColor: Color(0xFFFACC15),
          borderColor: Color(0xFF94A3B8),
          primaryShadowColor: Color(0xFFB91C1C),
          cardRadius: 18,
          buttonRadius: 18,
          tactileBottomBorderWidth: 4,
          useChamferGlow: false,
          heroGradient: LinearGradient(
            colors: [Color(0xFFEF4444), Color(0xFFDC2626), Color(0xFF2563EB)],
          ),
          rankLadder: [
            RankStage(title: 'Tân Binh', minXp: 0, color: Color(0xFF64748B)),
            RankStage(
                title: 'Huấn Luyện Viên', minXp: 350, color: Color(0xFF2563EB)),
            RankStage(
                title: 'Thủ Lĩnh Gym', minXp: 750, color: Color(0xFFEA580C)),
            RankStage(
                title: 'Tứ Đại Thiên Vương',
                minXp: 1250,
                color: Color(0xFFEF4444)),
            RankStage(
                title: 'Nhà Vô Địch', minXp: 1750, color: Color(0xFFEAB308)),
          ],
        );

      case AppThemeKey.lienQuan:
        return const AppCustomTheme(
          themeKey: AppThemeKey.lienQuan,
          displayName: 'Liên Quân',
          subtitle: 'Dark Mode · Vàng Kim · Cyan · Vát góc phát sáng',
          canvasColor: Color(0xFF0B1120),
          cardColor: Color(0xFF111827),
          primaryColor: Color(0xFFEAB308),
          secondaryColor: Color(0xFF06B6D4),
          accentColor: Color(0xFF06B6D4),
          borderColor: Color(0xFF334155),
          primaryShadowColor: Color(0xFFA16207),
          cardRadius: 10,
          buttonRadius: 8,
          tactileBottomBorderWidth: 2,
          useChamferGlow: true,
          heroGradient: LinearGradient(
            colors: [Color(0xFF0F172A), Color(0xFF1E293B), Color(0xFF164E63)],
          ),
          rankLadder: [
            RankStage(title: 'Đồng', minXp: 0, color: Color(0xFFB45309)),
            RankStage(title: 'Bạc', minXp: 250, color: Color(0xFF94A3B8)),
            RankStage(title: 'Vàng', minXp: 550, color: Color(0xFFEAB308)),
            RankStage(title: 'Bạch Kim', minXp: 900, color: Color(0xFF22D3EE)),
            RankStage(title: 'Kim Cương', minXp: 1250, color: Color(0xFF3B82F6)),
            RankStage(title: 'Tinh Anh', minXp: 1600, color: Color(0xFFC084FC)),
            RankStage(
                title: 'Chiến Tướng', minXp: 1820, color: Color(0xFFF59E0B)),
          ],
        );

      case AppThemeKey.doraemon:
        return const AppCustomTheme(
          themeKey: AppThemeKey.doraemon,
          displayName: 'Doraemon',
          subtitle: 'Xanh da trời · Đỏ chuông · Siêu bo tròn 24px',
          canvasColor: Color(0xFFF0F9FF),
          cardColor: Color(0xFFFFFFFF),
          primaryColor: Color(0xFF0284C7),
          secondaryColor: Color(0xFFE11D48),
          accentColor: Color(0xFFFBBF24),
          borderColor: Color(0xFFBAE6FD),
          primaryShadowColor: Color(0xFF0369A1),
          cardRadius: 24,
          buttonRadius: 24,
          tactileBottomBorderWidth: 3,
          useChamferGlow: false,
          heroGradient: LinearGradient(
            colors: [Color(0xFF0284C7), Color(0xFF0EA5E9), Color(0xFFE11D48)],
          ),
          rankLadder: [
            RankStage(
                title: 'Bảo Bối Tập Sự', minXp: 0, color: Color(0xFF38BDF8)),
            RankStage(
                title: 'Túi Thần Kỳ', minXp: 500, color: Color(0xFF0284C7)),
            RankStage(
                title: 'Cánh Cửa Thần Kỳ',
                minXp: 1100,
                color: Color(0xFFE11D48)),
            RankStage(
                title: 'Siêu Robot Thế Kỷ 22',
                minXp: 1700,
                color: Color(0xFFF59E0B)),
          ],
        );
    }
  }
}

extension AppThemeLookup on BuildContext {
  AppCustomTheme get customTheme =>
      Theme.of(this).extension<AppCustomTheme>() ??
      AppCustomTheme.presetFor(AppThemeKey.traditional);
}
