import 'dart:convert';
import 'package:http/http.dart' as http;

/// Service giao tiếp với Van10_Backend (Code.gs) và AI Proxy Server.
/// Không hardcode API key trong mã nguồn client; truyền qua --dart-define khi build.
class Van10ApiService {
  static const String appsScriptUrl = String.fromEnvironment(
    'APPS_SCRIPT_URL',
    defaultValue:
        'https://script.google.com/macros/s/AKfycbzrwohl4kzt9sQfIzu7lgGbG0wxASzhcuBwgZmE7Ls6CHTKZOSSquYw4-NoIAbKEAbGXA/exec',
  );
  static const String aiProxyUrl = String.fromEnvironment(
    'AI_PROXY_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  Future<List<Map<String, dynamic>>> fetchLeaderboard() async {
    if (appsScriptUrl.isEmpty) {
      return [
        {
          'ID_HS': 'HS01',
          'HoTen': 'Nguyễn Minh Khôi',
          'Lop': '10A1',
          'XP_TichLuy': 1840,
          'TB_DocHieuTN': 9.2,
          'TB_DocHieuTL': 8.8,
          'TB_NLXH': 8.9,
          'TB_NLVH': 9.0,
          'Diem_TB': 9.0,
        },
        {
          'ID_HS': 'HS02',
          'HoTen': 'Trần Gia Hân',
          'Lop': '10A1',
          'XP_TichLuy': 1520,
          'TB_DocHieuTN': 8.8,
          'TB_DocHieuTL': 8.5,
          'TB_NLXH': 8.6,
          'TB_NLVH': 8.4,
          'Diem_TB': 8.6,
        },
        {
          'ID_HS': 'HS03',
          'HoTen': 'Lê Hoàng Bảo Nam',
          'Lop': '10A1',
          'XP_TichLuy': 1390,
          'TB_DocHieuTN': 8.5,
          'TB_DocHieuTL': 8.0,
          'TB_NLXH': 8.2,
          'TB_NLVH': 8.1,
          'Diem_TB': 8.2,
        },
        {
          'ID_HS': 'HS04',
          'HoTen': 'Phạm Quỳnh Anh',
          'Lop': '10A1',
          'XP_TichLuy': 1120,
          'TB_DocHieuTN': 8.0,
          'TB_DocHieuTL': 7.9,
          'TB_NLXH': 8.3,
          'TB_NLVH': 8.5,
          'Diem_TB': 8.1,
        },
      ];
    }
    final uri = Uri.parse('$appsScriptUrl?action=get_leaderboard');
    final resp = await http.get(uri).timeout(const Duration(seconds: 20));
    final data = jsonDecode(resp.body) as Map<String, dynamic>;
    return List<Map<String, dynamic>>.from(data['leaderboard'] ?? []);
  }

  Future<List<Map<String, dynamic>>> fetchDgnlExams({String? grade}) async {
    if (appsScriptUrl.isEmpty) return [];
    final q = grade != null && grade.isNotEmpty ? '&khoi=$grade' : '';
    final uri = Uri.parse('$appsScriptUrl?action=get_dgnl_exams$q');
    final resp = await http.get(uri).timeout(const Duration(seconds: 20));
    final data = jsonDecode(resp.body) as Map<String, dynamic>;
    return List<Map<String, dynamic>>.from(data['exams'] ?? []);
  }

  /// Tải danh sách màn chơi Văn học mới nhất từ Game_VanHoc theo khối lớp.
  Future<List<Map<String, dynamic>>> fetchGames({String? grade}) async {
    if (appsScriptUrl.isEmpty) return [];
    final q = grade != null && grade.isNotEmpty ? '&khoi=$grade' : '';
    final uri = Uri.parse('$appsScriptUrl?action=get_games$q');
    final resp = await http.get(uri).timeout(const Duration(seconds: 20));
    final data = jsonDecode(resp.body) as Map<String, dynamic>;
    return List<Map<String, dynamic>>.from(data['games'] ?? []);
  }

  /// Ép đồng bộ kho đề Google Drive (.docx) từ Code.gs (action=trigger_sync).
  Future<Map<String, dynamic>> triggerDriveSync() async {
    if (appsScriptUrl.isEmpty) {
      return {'status': 'error', 'message': 'Chưa cấu hình APPS_SCRIPT_URL.'};
    }
    final resp = await http
        .post(
          Uri.parse(appsScriptUrl),
          headers: {'Content-Type': 'text/plain;charset=utf-8'},
          body: jsonEncode({'action': 'trigger_sync'}),
        )
        .timeout(const Duration(seconds: 60));
    return jsonDecode(resp.body) as Map<String, dynamic>;
  }

  /// Ghi nhận điểm & cộng XP vào KetQua_HocTap + Users (hỗ trợ PhanHe="Game", "DocHieuTL", "NLXH", "NLVH", "DGNL").
  Future<Map<String, dynamic>> submitResult({
    required String userId,
    required String title,
    required String phanHe,
    required double score10,
    required int xpEarned,
    String aiSummary = '',
  }) async {
    if (appsScriptUrl.isEmpty) {
      return {'status': 'ok', 'local': true, 'xp_total': xpEarned};
    }
    try {
      final resp = await http
          .post(
            Uri.parse(appsScriptUrl),
            headers: {'Content-Type': 'text/plain;charset=utf-8'},
            body: jsonEncode({
              'action': 'submit_result',
              'userId': userId,
              'title': title,
              'PhanHe': phanHe,
              'category': phanHe,
              'score10': score10,
              'xpEarned': xpEarned,
              'aiSummary': aiSummary,
            }),
          )
          .timeout(const Duration(seconds: 20));
      return jsonDecode(resp.body) as Map<String, dynamic>;
    } catch (_) {
      return {'status': 'offline', 'xp_total': xpEarned};
    }
  }

  /// AI Thiết kế đề kiểm tra hoàn chỉnh chuẩn GDPT 2018 (ngữ liệu ngoài SGK + câu hỏi + đáp án ẩn).
  Future<Map<String, dynamic>> designAiExam({
    required String grade,
    required String section,
    required String genre,
    required String difficulty,
  }) async {
    final uri = Uri.parse('$aiProxyUrl/api/ai/design-exam');
    final resp = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'grade': grade,
            'section': section,
            'genre': genre,
            'difficulty': difficulty,
          }),
        )
        .timeout(const Duration(seconds: 45));
    if (resp.statusCode >= 400) {
      throw Exception('Không thể gọi AI thiết kế đề (${resp.statusCode}).');
    }
    return jsonDecode(resp.body) as Map<String, dynamic>;
  }

  /// AI Tạo màn chơi mới (5 câu Đoán chữ hoặc 8 cặp Ghép chữ theo khối 10/11/12).
  Future<Map<String, dynamic>> generateAiGame({
    required String grade,
    required String gameType,
  }) async {
    final uri = Uri.parse('$aiProxyUrl/api/ai/generate-game');
    final resp = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'grade': grade,
            'gameType': gameType,
          }),
        )
        .timeout(const Duration(seconds: 35));
    if (resp.statusCode >= 400) {
      throw Exception('Không thể sinh màn chơi AI (${resp.statusCode}).');
    }
    return jsonDecode(resp.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> gradeShortAnswerSemantic({
    required String passage,
    required String question,
    required String teacherAnswerKey,
    required double maxPoints,
    required String studentAnswer,
  }) async {
    final uri = Uri.parse('$aiProxyUrl/api/ai/grade-short-answer');
    final resp = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'passage': passage,
            'question': question,
            'teacherAnswerKey': teacherAnswerKey,
            'maxPoints': maxPoints,
            'studentAnswer': studentAnswer,
          }),
        )
        .timeout(const Duration(seconds: 30));
    return jsonDecode(resp.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> gradeEssayRubric4({
    required String essayType,
    required String prompt,
    required String essayText,
    required int checklistCompletedCount,
    required int checklistTotal,
  }) async {
    final uri = Uri.parse('$aiProxyUrl/api/ai/grade-essay');
    final resp = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'essayType': essayType,
            'prompt': prompt,
            'essayText': essayText,
            'checklistCompletedCount': checklistCompletedCount,
            'checklistTotal': checklistTotal,
          }),
        )
        .timeout(const Duration(seconds: 40));
    return jsonDecode(resp.body) as Map<String, dynamic>;
  }
}
