import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;

/// Tải cấu hình Khối học & Thể loại chuẩn GDPT 2018 từ assets/curriculum_gdpt2018.json
/// (có bản dự phòng tích hợp sẵn để hoạt động tức thì cả khi chạy test/offline).
class CurriculumGdpt2018 {
  static Map<String, Map<String, List<String>>> _grades = _defaultGrades;
  static bool _loaded = false;

  static const Map<String, Map<String, List<String>>> _defaultGrades = {
    '10': {
      'DocHieu': [
        'Thần thoại',
        'Sử thi',
        'Thơ Đường luật',
        'Thơ tự do',
        'Truyện ngắn',
        'Chèo / Tuồng',
        'Văn bản thông tin',
      ],
      'NLVH': [
        'Thần thoại',
        'Sử thi',
        'Thơ Đường luật',
        'Thơ tự do',
        'Truyện ngắn',
        'Chèo / Tuồng',
        'Văn bản thông tin',
      ],
      'NLXH': [
        'Nghị luận về một vấn đề xã hội',
        'Bài luận thuyết phục người khác từ bỏ một thói quen hay quan niệm',
      ],
      'DGNL': [
        'Đọc hiểu cụm (5 câu)',
        'Tìm lỗi sai (từ vựng / ngữ pháp)',
        'Từ không cùng nhóm',
        'Điền từ ngữ cảnh',
        'Đoạn trích đơn',
      ],
    },
    '11': {
      'DocHieu': [
        'Truyện thơ Nôm',
        'Thơ tượng trưng',
        'Truyện ngắn hiện đại',
        'Kí / Tùy bút / Tản văn',
        'Bi kịch',
      ],
      'NLVH': [
        'Truyện thơ Nôm',
        'Thơ tượng trưng',
        'Truyện ngắn hiện đại',
        'Kí / Tùy bút / Tản văn',
        'Bi kịch',
      ],
      'NLXH': [
        'Nghị luận về một hiện tượng đời sống',
        'Nghị luận về một tư tưởng, đạo lí',
      ],
      'DGNL': [
        'Đọc hiểu cụm (5 câu)',
        'Tìm lỗi sai (từ vựng / ngữ pháp)',
        'Từ không cùng nhóm',
        'Điền từ ngữ cảnh',
        'Đoạn trích đơn',
      ],
    },
    '12': {
      'DocHieu': [
        'Truyện truyền kì',
        'Tiểu thuyết hiện đại',
        'Thơ hiện đại',
        'Phóng sự / Hồi kí / Nhật kí',
        'Hài kịch',
        'So sánh, đánh giá hai tác phẩm',
      ],
      'NLVH': [
        'Truyện truyền kì',
        'Tiểu thuyết hiện đại',
        'Thơ hiện đại',
        'Phóng sự / Hồi kí / Nhật kí',
        'Hài kịch',
        'So sánh, đánh giá hai tác phẩm',
      ],
      'NLXH': [
        'Nghị luận về một vấn đề liên quan đến tuổi trẻ (~600 chữ)',
      ],
      'DGNL': [
        'Đọc hiểu cụm (5 câu)',
        'Tìm lỗi sai (từ vựng / ngữ pháp)',
        'Từ không cùng nhóm',
        'Điền từ ngữ cảnh',
        'Đoạn trích đơn',
      ],
    },
  };

  static Future<void> ensureLoaded() async {
    if (_loaded) return;
    try {
      final raw = await rootBundle.loadString('assets/curriculum_gdpt2018.json');
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      final gradesMap = decoded['grades'] as Map<String, dynamic>?;
      if (gradesMap != null) {
        final parsed = <String, Map<String, List<String>>>{};
        for (final entry in gradesMap.entries) {
          final gVal = entry.value as Map<String, dynamic>;
          parsed[entry.key] = {
            'DocHieu': List<String>.from(gVal['DocHieu'] ?? const []),
            'NLVH': List<String>.from(gVal['NLVH'] ?? const []),
            'NLXH': List<String>.from(gVal['NLXH'] ?? const []),
            'DGNL': List<String>.from(gVal['DGNL'] ?? const []),
          };
        }
        _grades = parsed;
      }
    } catch (_) {
      _grades = _defaultGrades;
    } finally {
      _loaded = true;
    }
  }

  static List<String> genresFor(String grade, String section) {
    final g = _grades[grade] ?? _defaultGrades['10']!;
    return g[section] ?? g['DocHieu'] ?? const ['Sử thi'];
  }

  static String sectionLabel(String section) {
    switch (section) {
      case 'DocHieu':
        return 'Đọc hiểu';
      case 'NLXH':
        return 'NLXH';
      case 'NLVH':
        return 'NLVH';
      case 'DGNL':
        return 'ĐGNL';
      default:
        return section;
    }
  }
}
