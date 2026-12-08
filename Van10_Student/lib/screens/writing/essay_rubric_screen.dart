import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/ai_exam_designer_sheet.dart';
import '../../widgets/shared_widgets.dart';

class EssayRubricScreen extends StatefulWidget {
  final String essayType; // 'NLXH' hoặc 'NLVH'
  final String? customTitle;
  final String? customPrompt;
  final String defaultGrade;
  final void Function(int xp)? onXpEarned;

  const EssayRubricScreen({
    super.key,
    this.essayType = 'NLXH',
    this.customTitle,
    this.customPrompt,
    this.defaultGrade = '10',
    this.onXpEarned,
  });

  @override
  State<EssayRubricScreen> createState() => _EssayRubricScreenState();
}

class _EssayRubricScreenState extends State<EssayRubricScreen> {
  final TextEditingController _essayCtrl = TextEditingController();
  final Van10ApiService _api = Van10ApiService();
  bool _grading = false;
  Map<String, dynamic>? _rubricResult;

  final List<String> _checklistLabels = [
    'Mở bài nêu đúng vấn đề nghị luận',
    'Giải thích khái niệm / khái quát tác phẩm rõ ràng',
    'Áp dụng công thức Bằng chứng → Phân tích → Ý nghĩa',
    'Có mở rộng / phản đề hoặc đánh giá nghệ thuật',
    'Đủ bố cục 3 phần, dung lượng ~600 chữ, ít lỗi chính tả',
  ];
  late final List<bool> _checked =
      List<bool>.filled(_checklistLabels.length, false);

  String get _promptText =>
      widget.customPrompt ??
      (widget.essayType == 'NLXH'
          ? 'Suy nghĩ của anh/chị về sự cần thiết của lòng biết ơn trong cuộc sống.'
          : 'Phân tích nội dung và đặc sắc nghệ thuật hai khổ đầu bài thơ Trong lời mẹ hát.');

  void _openChecklistSheet() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Bảng kiểm (Checklist) tự rà soát theo Rubric 4.0',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 10),
              ...List.generate(_checklistLabels.length, (i) {
                return CheckboxListTile(
                  value: _checked[i],
                  title: Text(_checklistLabels[i],
                      style: const TextStyle(fontSize: 13)),
                  onChanged: (val) {
                    setSheetState(() => _checked[i] = val ?? false);
                    setState(() {});
                  },
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _gradeWithRubric() async {
    if (_essayCtrl.text.trim().length < 40) return;
    setState(() => _grading = true);
    try {
      final res = await _api.gradeEssayRubric4(
        essayType: widget.essayType,
        prompt: _promptText,
        essayText: _essayCtrl.text.trim(),
        checklistCompletedCount: _checked.where((e) => e).length,
        checklistTotal: _checked.length,
      );
      setState(() => _rubricResult = res);
      final score10 = ((res['diem_quy_doi_10'] as num?) ?? 7.5).toDouble();
      final xp = (score10 * 20).round().clamp(60, 220);
      widget.onXpEarned?.call(xp);
      await _api.submitResult(
        userId: 'HS02',
        title: widget.customTitle ?? 'Bài viết ${widget.essayType} Khối ${widget.defaultGrade}',
        phanHe: widget.essayType,
        score10: score10,
        xpEarned: xp,
        aiSummary: 'Tổng điểm Rubric 4.0: ${res['tong_diem_4']}/4.0',
      );
    } finally {
      if (mounted) setState(() => _grading = false);
    }
  }

  @override
  void dispose() {
    _essayCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final doneCount = _checked.where((e) => e).length;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.customTitle ?? 'Luyện viết ${widget.essayType} · Rubric 4.0',
        ),
        actions: [
          IconButton(
            tooltip: 'AI Thiết kế đề Viết mới',
            icon: const Icon(Icons.auto_awesome),
            onPressed: () => showAiExamDesignerSheet(
              context,
              defaultGrade: widget.defaultGrade,
              initialSection: widget.essayType,
              onXpEarned: widget.onXpEarned,
            ),
          ),
          TextButton.icon(
            onPressed: _openChecklistSheet,
            icon: const Icon(Icons.checklist),
            label: Text('($doneCount/${_checked.length})'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          StyledCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Đề bài ${widget.essayType} (4.0 điểm):',
                  style: TextStyle(
                      fontWeight: FontWeight.w800, color: t.primaryColor),
                ),
                const SizedBox(height: 6),
                Text(_promptText, style: const TextStyle(fontSize: 14)),
                const SizedBox(height: 14),
                TextField(
                  controller: _essayCtrl,
                  maxLines: 10,
                  decoration: const InputDecoration(
                    hintText:
                        'Viết bài nghị luận (~600 chữ) đảm bảo bố cục 3 phần và công thức Bằng chứng → Phân tích → Ý nghĩa...',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: TactileButton(
                    label: _grading
                        ? 'AI đang chấm Rubric 4.0...'
                        : 'AI Chấm điểm Rubric',
                    onPressed: _grading ? null : _gradeWithRubric,
                  ),
                ),
              ],
            ),
          ),
          if (_rubricResult != null) ...[
            const SizedBox(height: 16),
            StyledCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Tổng điểm: ${_rubricResult!['tong_diem_4']}/4.0 (Quy đổi: ${_rubricResult!['diem_quy_doi_10']}/10.0)',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: t.primaryColor,
                    ),
                  ),
                  const Divider(height: 20),
                  Text('I. Nội dung (2.5đ): ${_rubricResult!['muc_I_noi_dung']['diem']}đ'),
                  Text('II. Lập luận (0.75đ): ${_rubricResult!['muc_II_lap_luan']['diem']}đ'),
                  Text('III. Hình thức (0.75đ): ${_rubricResult!['muc_III_hinh_thuc']['diem']}đ'),
                  const SizedBox(height: 12),
                  const Text(
                    'Câu văn cần tự chỉnh sửa (AI không viết hộ toàn bài):',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  ...List<Map<String, dynamic>>.from(
                          _rubricResult!['cau_can_sua'] ?? [])
                      .map(
                    (fix) => Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        '• "${fix['cau_trich_dan']}" → ${fix['huong_tu_sua']}',
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
