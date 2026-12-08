import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../theme/app_custom_theme.dart';
import '../theme/theme_controller.dart';
import '../widgets/shared_widgets.dart';

class ThemeStoreScreen extends StatelessWidget {
  const ThemeStoreScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<ThemeController>();
    final activeKey = controller.currentKey;

    return Scaffold(
      appBar: AppBar(title: const Text('Kho Giao Diện (Theme Store)')),
      body: GridView.builder(
        padding: const EdgeInsets.all(16),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          crossAxisSpacing: 14,
          mainAxisSpacing: 14,
          childAspectRatio: 0.78,
        ),
        itemCount: AppThemeKey.values.length,
        itemBuilder: (context, index) {
          final key = AppThemeKey.values[index];
          final preset = AppCustomTheme.presetFor(key);
          final isSelected = key == activeKey;
          final topRank = preset.rankLadder.last;

          return StyledCard(
            overrideTheme: preset,
            onTap: () => controller.setTheme(key),
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    RankBadge(
                      themeKey: key,
                      accentColor: topRank.color,
                      size: 44,
                    ),
                    if (isSelected)
                      Icon(Icons.check_circle, color: preset.primaryColor),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  preset.displayName,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: key == AppThemeKey.lienQuan
                        ? Colors.white
                        : const Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  preset.subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    color: key == AppThemeKey.lienQuan
                        ? Colors.white70
                        : const Color(0xFF475569),
                  ),
                ),
                const Spacer(),
                Text(
                  preset.rankLadder.map((e) => e.title).join(' → '),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    color: preset.primaryColor,
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: TactileButton(
                    label: isSelected ? 'Đang dùng' : 'Áp dụng',
                    overrideTheme: preset,
                    onPressed: () => controller.setTheme(key),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
