import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app_custom_theme.dart';

class ThemeController extends ChangeNotifier {
  static const String _prefKey = 'van10_selected_theme_key';

  AppThemeKey _currentKey = AppThemeKey.traditional;

  AppThemeKey get currentKey => _currentKey;
  ThemeData get themeData => AppCustomTheme.buildThemeData(_currentKey);
  AppCustomTheme get customTheme => AppCustomTheme.presetFor(_currentKey);

  Future<void> loadSavedTheme() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_prefKey);
    if (saved != null) {
      for (final item in AppThemeKey.values) {
        if (item.name == saved) {
          _currentKey = item;
          notifyListeners();
          break;
        }
      }
    }
  }

  Future<void> setTheme(AppThemeKey key) async {
    if (_currentKey == key) return;
    _currentKey = key;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefKey, key.name);
  }
}
