import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/app_custom_theme.dart';

/// Nút bấm vật lý có hiệu ứng lún khi nhấn (Tactile Press Effect)
class TactileButton extends StatefulWidget {
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool isSecondary;
  final AppCustomTheme? overrideTheme;

  const TactileButton({
    super.key,
    required this.label,
    this.onPressed,
    this.icon,
    this.isSecondary = false,
    this.overrideTheme,
  });

  @override
  State<TactileButton> createState() => _TactileButtonState();
}

class _TactileButtonState extends State<TactileButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final t = widget.overrideTheme ?? context.customTheme;
    final bg = widget.isSecondary ? t.secondaryColor : t.primaryColor;
    final fg = t.themeKey == AppThemeKey.lienQuan
        ? const Color(0xFF0B1120)
        : Colors.white;
    final bottomHeight = _pressed ? 1.0 : t.tactileBottomBorderWidth;

    return GestureDetector(
      onTapDown: widget.onPressed == null
          ? null
          : (_) => setState(() => _pressed = true),
      onTapUp: widget.onPressed == null
          ? null
          : (_) {
              setState(() => _pressed = false);
              widget.onPressed?.call();
            },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 90),
        transform: Matrix4.translationValues(0, _pressed ? 2.5 : 0, 0),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        decoration: BoxDecoration(
          color: widget.onPressed == null ? bg.withValues(alpha: 0.45) : bg,
          borderRadius: BorderRadius.circular(t.buttonRadius),
          border: Border(
            bottom: BorderSide(
              color: t.primaryShadowColor,
              width: bottomHeight,
            ),
          ),
          boxShadow: t.useChamferGlow
              ? [
                  BoxShadow(
                    color: t.primaryColor.withValues(alpha: 0.35),
                    blurRadius: 14,
                    offset: const Offset(0, 4),
                  )
                ]
              : null,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (widget.icon != null) ...[
              Icon(widget.icon, color: fg, size: 18),
              const SizedBox(width: 8),
            ],
            Text(
              widget.label,
              style: TextStyle(
                color: fg,
                fontWeight: FontWeight.w700,
                fontSize: 14,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Thẻ giao diện chuẩn thích ứng hoàn toàn theo 4 Theme
class StyledCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final AppCustomTheme? overrideTheme;

  const StyledCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
    this.overrideTheme,
  });

  @override
  Widget build(BuildContext context) {
    final t = overrideTheme ?? context.customTheme;
    final ShapeBorder shape = t.useChamferGlow
        ? BeveledRectangleBorder(
            borderRadius: BorderRadius.circular(10),
            side: BorderSide(
              color: t.primaryColor.withValues(alpha: 0.4),
              width: 1.2,
            ),
          )
        : RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(t.cardRadius),
            side: BorderSide(
              color: t.borderColor,
              width: t.themeKey == AppThemeKey.pokemon ? 2.0 : 1.0,
            ),
          );

    return Material(
      color: t.cardColor,
      shape: shape,
      elevation: t.themeKey == AppThemeKey.doraemon ? 2 : 0,
      child: InkWell(
        onTap: onTap,
        customBorder: shape,
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// Thanh tiến độ hoạt ảnh mượt
class AnimatedProgressBar extends StatelessWidget {
  final double progress;
  final String? label;
  final String? trailingText;
  final Color? fillColor;
  final double height;

  const AnimatedProgressBar({
    super.key,
    required this.progress,
    this.label,
    this.trailingText,
    this.fillColor,
    this.height = 10,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final clamped = progress.clamp(0.0, 1.0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (label != null || trailingText != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                if (label != null)
                  Expanded(
                    child: Text(
                      label!,
                      style: const TextStyle(
                          fontSize: 12, fontWeight: FontWeight.w600),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                if (trailingText != null)
                  Text(
                    trailingText!,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: t.primaryColor,
                    ),
                  ),
              ],
            ),
          ),
        ClipRRect(
          borderRadius: BorderRadius.circular(t.useChamferGlow ? 3 : 999),
          child: Container(
            height: height,
            width: double.infinity,
            color: t.borderColor.withValues(alpha: 0.35),
            child: TweenAnimationBuilder<double>(
              tween: Tween<double>(begin: 0, end: clamped),
              duration: const Duration(milliseconds: 350),
              curve: Curves.easeOutCubic,
              builder: (context, value, _) {
                return FractionallySizedBox(
                  alignment: Alignment.centerLeft,
                  widthFactor: value,
                  child: Container(color: fillColor ?? t.primaryColor),
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

/// Huy hiệu Rank vẽ hoàn toàn bằng CustomPainter (không dùng ảnh mạng)
class RankBadge extends StatelessWidget {
  final AppThemeKey themeKey;
  final Color accentColor;
  final double size;

  const RankBadge({
    super.key,
    required this.themeKey,
    required this.accentColor,
    this.size = 56,
  });

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size.square(size),
      painter: _RankBadgePainter(themeKey: themeKey, accentColor: accentColor),
    );
  }
}

class _RankBadgePainter extends CustomPainter {
  final AppThemeKey themeKey;
  final Color accentColor;

  _RankBadgePainter({required this.themeKey, required this.accentColor});

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = size.width * 0.44;

    if (themeKey == AppThemeKey.pokemon) {
      final topPaint = Paint()..color = const Color(0xFFEF4444);
      final bottomPaint = Paint()..color = Colors.white;
      final stroke = Paint()
        ..color = const Color(0xFF0F172A)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.8;
      canvas.drawArc(
          Rect.fromCircle(center: c, radius: r), math.pi, math.pi, true, topPaint);
      canvas.drawArc(
          Rect.fromCircle(center: c, radius: r), 0, math.pi, true, bottomPaint);
      canvas.drawCircle(c, r, stroke);
      canvas.drawLine(Offset(c.dx - r, c.dy), Offset(c.dx + r, c.dy), stroke);
      canvas.drawCircle(c, r * 0.34, Paint()..color = const Color(0xFFFACC15));
      canvas.drawCircle(c, r * 0.34, stroke);
      return;
    }

    if (themeKey == AppThemeKey.lienQuan) {
      final path = Path()
        ..moveTo(c.dx, c.dy - r)
        ..lineTo(c.dx + r * 0.85, c.dy - r * 0.45)
        ..lineTo(c.dx + r * 0.72, c.dy + r * 0.48)
        ..lineTo(c.dx, c.dy + r)
        ..lineTo(c.dx - r * 0.72, c.dy + r * 0.48)
        ..lineTo(c.dx - r * 0.85, c.dy - r * 0.45)
        ..close();
      canvas.drawPath(path, Paint()..color = const Color(0xFF111827));
      canvas.drawPath(
        path,
        Paint()
          ..color = accentColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.6,
      );
      canvas.drawCircle(c, r * 0.32, Paint()..color = const Color(0xFFEAB308));
      return;
    }

    if (themeKey == AppThemeKey.doraemon) {
      canvas.drawCircle(c, r, Paint()..color = const Color(0xFFE0F2FE));
      canvas.drawCircle(
        c,
        r,
        Paint()
          ..color = const Color(0xFF0284C7)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset(c.dx, c.dy - r * 0.35), width: r * 1.3, height: r * 0.28),
          const Radius.circular(6),
        ),
        Paint()..color = const Color(0xFFE11D48),
      );
      canvas.drawCircle(Offset(c.dx, c.dy + r * 0.14), r * 0.45,
          Paint()..color = const Color(0xFFFBBF24));
      return;
    }

    // Traditional Imperial Seal
    final rect = Rect.fromCenter(center: c, width: r * 1.85, height: r * 1.85);
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, const Radius.circular(10)),
      Paint()..color = const Color(0xFFFEF3C7),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, const Radius.circular(10)),
      Paint()
        ..color = accentColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5,
    );
    canvas.drawCircle(
      c,
      r * 0.42,
      Paint()
        ..color = const Color(0xFFB91C1C)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.2,
    );
  }

  @override
  bool shouldRepaint(covariant _RankBadgePainter oldDelegate) =>
      oldDelegate.themeKey != themeKey || oldDelegate.accentColor != accentColor;
}
