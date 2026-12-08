import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../widgets/ai_exam_designer_sheet.dart';
import '../../widgets/shared_widgets.dart';

class ShortAnswerGradingScreen extends StatefulWidget {
  final String? customTitle;
  final String? customPassage;
  final String? customQuestion;
  final String? customTeacherKey;
  final double customMaxPoints;
  final String defaultGrade;
  final void Function(int xp)? onXpEarned;

  const ShortAnswerGradingScreen({
    super.key,
    this.customTitle,
    this.customPassage,
    this.customQuestion,
    this.customTeacherKey,
    this.customMaxPoints = 0.5,
    this.defaultGrade = '10',
    this.onXpEarned,
  });

  @override
  State<ShortAnswerGradingScreen> createState() =>
      _ShortAnswerGradingScreenState();
}

class _ShortAnswerGradingScreenState extends State<ShortAnswerGradingScreen> {
  final TextEditingController _controller = TextEditingController();
  final Van10ApiService _api = Van10ApiService();
  bool _grading = false;
  Map<String, dynamic>? _result;
  String? _error;

  String get _passage =>
      widget.customPassage ?? 'Trích sử thi M’Drong Dăm (Sử thi Ê-đê)';
  String get _question =>
      widget.customQuestion ??
      'Nêu tác dụng của biện pháp tu từ phóng đại trong câu: "Gặp bảy hòn núi chàng chỉ nhảy một cái là qua. Gặp bảy thác nước chàng chỉ nhún một lần là vượt qua".';
  String get _teacherKey =>
      widget.customTeacherKey ??
      '- Tăng sức gợi hình, gợi cảm, sinh động cho câu văn.\n- Tô đậm sức mạnh, tài năng phi thường của người anh hùng M’Drong Dăm.';

  Future<void> _submit() async {
    if (_controller.text.trim().isEmpty) return;
    setState(() {
      _grading = true;
      _error = null;
    });
    try {
      final res = await _api.gradeShortAnswerSemantic(
        passage: _passage,
        question: _question,
        teacherAnswerKey: _teacherKey,
        maxPoints: widget.customMaxPoints,
        studentAnswer: _controller.text.trim(),
      );
      setState(() => _result = res);
      final pct = ((res['ti_le_phu_hop'] as num?) ?? 70).toDouble();
      final xp = (pct * 1.2).round().clamp(30, 140);
      widget.onXpEarned?.call(xp);
      await _api.submitResult(
        userId: 'HS02',
        title: widget.customTitle ?? 'Đọc hiểu Tự luận Khối ${widget.defaultGrade}',
        phanHe: 'DocHieuTL',
        score10: double.parse((pct / 10.0).toStringAsFixed(1)),
        xpEarned: xp,
        aiSummary: '${res['goi_y_hoan_thien'] ?? ''}',
      );
    } catch (e) {
      setState(() => _error = 'Lỗi chấm điểm tương đối: $e');
    } finally {
      setState(() => _grading = false);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final matchPct = ((_result?['ti_le_phu_hop'] as num?) ?? 0).toInt();

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.customTitle ?? 'Đọc hiểu Tự luận · AI Chấm Tương Đối'),
        actions: [
          IconButton(
            tooltip: 'AI Thiết kế đề Đọc hiểu mới',
            icon: const Icon(Icons.auto_awesome),
            onPressed: () => showAiExamDesignerSheet(
              context,
              defaultGrade: widget.defaultGrade,
              initialSection: 'DocHieu',
              onXpEarned: widget.onXpEarned,
            ),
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
                if (widget.customPassage != null) ...[
                  const Text('Ngữ liệu (ngoài SGK chuẩn GDPT 2018):',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 6),
                  Text(_passage, style: const TextStyle(fontStyle: FontStyle.italic)),
                  const Divider(height: 20),
                ],
                Text('Câu hỏi (${widget.customMaxPoints} điểm):',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Text(_question),
                const SizedBox(height: 14),
                TextField(
                  controller: _controller,
                  maxLines: 5,
                  decoration: const InputDecoration(
                    hintText: 'Nhập câu trả lời theo cách diễn đạt của em...',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: TactileButton(
                    label: _grading
                        ? 'Đang chấm ngữ nghĩa...'
                        : 'Nộp bài & Chấm tương đối',
                    onPressed: _grading ? null : _submit,
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(_error!, style: const TextStyle(color: Colors.red)),
                ],
              ],
            ),
          ),
          if (_result != null) ...[
            const SizedBox(height: 16),
            StyledCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AnimatedProgressBar(
                    progress: matchPct / 100.0,
                    label: 'Đạt $matchPct% ý chuẩn ngữ nghĩa',
                    trailingText:
                        '${_result!['diem_dat']} / ${_result!['diem_toi_da']}đ',
                    height: 12,
                  ),
                  const SizedBox(height: 14),
                  const Text('Đáp án chuẩn của giáo viên:',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 4),
                  Text(_teacherKey),
                  const Divider(height: 22),
                  const Text('Gợi ý hoàn thiện:',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 4),
                  Text('${_result!['goi_y_hoan_thien'] ?? ''}'),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
