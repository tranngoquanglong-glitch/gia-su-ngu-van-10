import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/ai_exam_designer_sheet.dart';
import '../../widgets/shared_widgets.dart';

class DgnlScreen extends StatefulWidget {
  final String? initialExamTitle;
  final List<Map<String, dynamic>>? initialQuestions;
  final String defaultGrade;
  final void Function(int xp)? onXpEarned;

  const DgnlScreen({
    super.key,
    this.initialExamTitle,
    this.initialQuestions,
    this.defaultGrade = '10',
    this.onXpEarned,
  });

  @override
  State<DgnlScreen> createState() => _DgnlScreenState();
}

class _DgnlScreenState extends State<DgnlScreen> {
  final Van10ApiService _api = Van10ApiService();
  bool _singleMode = true;
  int _index = 0;
  int _correctCount = 0;
  final Set<String> _wrongOptions = {};
  bool _solved = false;
  bool _revealExplanation = false;
  late List<Map<String, dynamic>> _questions;
  late String _examTitle;

  static final List<Map<String, dynamic>> _defaultQuestions = [
    {
      'dang_cau': 'TimLoiSai',
      'ngu_lieu':
          '"Qua tác phẩm Trong lời mẹ hát đã cho chúng ta thấy vẻ đẹp bình dị của tình mẫu tử thiêng liêng."',
      'cau_hoi': 'Câu văn trên mắc lỗi ngữ pháp nào?',
      'lua_chon': {
        'A': 'Thiếu vị ngữ.',
        'B': 'Thiếu chủ ngữ do dùng thừa quan hệ từ "Qua".',
        'C': 'Sai quy chiếu đại từ.',
        'D': 'Dùng từ sai nghĩa Hán Việt.',
      },
      'dap_an_dung': 'B',
      'goi_y_khi_sai':
          'Hãy tìm thành phần chủ ngữ đứng trước cụm vị ngữ "đã cho chúng ta thấy...". Cụm "Qua tác phẩm..." hiện đang làm trạng ngữ!',
      'giai_thich':
          'Do dùng từ "Qua", cả cụm đầu câu trở thành trạng ngữ nên câu bị thiếu chủ ngữ. Cần bỏ "Qua" hoặc thêm chủ ngữ "tác giả".',
    },
    {
      'dang_cau': 'DienTu',
      'ngu_lieu':
          '"Kiểm soát cảm xúc không có nghĩa là _____ cảm xúc một cách gượng ép, mà là nhận diện và _____ chúng theo hướng tích cực."',
      'cau_hoi': 'Chọn cặp từ phù hợp nhất điền vào chỗ trống:',
      'lua_chon': {
        'A': 'kìm nén / điều tiết',
        'B': 'giải phóng / xóa bỏ',
        'C': 'phớt lờ / kích động',
        'D': 'tán dương / che giấu',
      },
      'dap_an_dung': 'A',
      'goi_y_khi_sai':
          'Chú ý quan hệ tương phản "không có nghĩa là ... gượng ép, mà là ... theo hướng tích cực".',
      'giai_thich':
          'Cặp từ "kìm nén / điều tiết" diễn tả chính xác tinh thần làm chủ cảm xúc lành mạnh.',
    },
  ];

  @override
  void initState() {
    super.initState();
    _examTitle = widget.initialExamTitle ?? 'Luyện thi ĐGNL Ngữ văn';
    _questions = widget.initialQuestions != null && widget.initialQuestions!.isNotEmpty
        ? widget.initialQuestions!
        : List<Map<String, dynamic>>.from(_defaultQuestions);
    if (widget.initialQuestions == null) {
      _syncLatestDgnl();
    }
  }

  Future<void> _syncLatestDgnl() async {
    try {
      final remote = await _api.fetchDgnlExams(grade: widget.defaultGrade);
      if (!mounted || remote.isEmpty) return;
      final newest = remote.first;
      final qs = List<Map<String, dynamic>>.from(newest['cau_hoi'] ?? const []);
      if (qs.isNotEmpty) {
        setState(() {
          _examTitle = newest['ten_de']?.toString() ?? _examTitle;
          _questions = qs;
          _index = 0;
          _wrongOptions.clear();
          _solved = false;
          _revealExplanation = false;
        });
      }
    } catch (_) {}
  }

  void _pickOption(String key) {
    final q = _questions[_index];
    if (_solved || _revealExplanation) return;
    if (key == q['dap_an_dung']) {
      setState(() {
        _solved = true;
        _correctCount++;
      });
      widget.onXpEarned?.call(25);
      if (_index == _questions.length - 1) {
        final score10 =
            double.parse(((_correctCount / _questions.length) * 10).toStringAsFixed(1));
        _api.submitResult(
          userId: 'HS02',
          title: _examTitle,
          phanHe: 'DGNL',
          score10: score10,
          xpEarned: _correctCount * 25,
          aiSummary: 'Hoàn thành $_correctCount/${_questions.length} câu ĐGNL',
        );
      }
    } else {
      setState(() => _wrongOptions.add(key));
    }
  }

  void _goNext() {
    if (_index >= _questions.length - 1) return;
    setState(() {
      _index++;
      _wrongOptions.clear();
      _solved = false;
      _revealExplanation = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final q = _questions[_index];
    final choices = Map<String, String>.from(q['lua_chon'] as Map);

    return Scaffold(
      appBar: AppBar(
        title: Text(_examTitle, overflow: TextOverflow.ellipsis),
        actions: [
          IconButton(
            tooltip: 'AI Thiết kế đề ĐGNL mới',
            icon: const Icon(Icons.auto_awesome),
            onPressed: () => showAiExamDesignerSheet(
              context,
              defaultGrade: widget.defaultGrade,
              initialSection: 'DGNL',
              onXpEarned: widget.onXpEarned,
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Expanded(
                child: TactileButton(
                  label: 'Luyện từng câu (Gợi ý)',
                  isSecondary: !_singleMode,
                  onPressed: () => setState(() => _singleMode = true),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TactileButton(
                  label: 'Thi thử 50 câu',
                  isSecondary: _singleMode,
                  onPressed: () => setState(() => _singleMode = false),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          StyledCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Câu ${_index + 1}/${_questions.length} · ${q['dang_cau']}',
                  style: TextStyle(
                      color: t.primaryColor, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 10),
                Text(q['ngu_lieu'] as String,
                    style: const TextStyle(fontStyle: FontStyle.italic)),
                const SizedBox(height: 12),
                Text(
                  q['cau_hoi'] as String,
                  style: const TextStyle(
                      fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 14),
                ...choices.entries.map((entry) {
                  final isCorrect = entry.key == q['dap_an_dung'];
                  final wasWrong = _wrongOptions.contains(entry.key);
                  Color? tileColor;
                  if ((_solved || _revealExplanation) && isCorrect) {
                    tileColor = Colors.green.withValues(alpha: 0.16);
                  } else if (wasWrong) {
                    tileColor = Colors.red.withValues(alpha: 0.14);
                  }
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: InkWell(
                      onTap: () => _pickOption(entry.key),
                      borderRadius: BorderRadius.circular(t.buttonRadius),
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: tileColor,
                          borderRadius: BorderRadius.circular(t.buttonRadius),
                          border: Border.all(color: t.borderColor),
                        ),
                        child: Text('${entry.key}. ${entry.value}'),
                      ),
                    ),
                  );
                }),
                if (_wrongOptions.isNotEmpty && !_solved && !_revealExplanation)
                  Container(
                    padding: const EdgeInsets.all(14),
                    margin: const EdgeInsets.only(top: 6),
                    decoration: BoxDecoration(
                      color: Colors.amber.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(t.buttonRadius),
                      border: Border.all(color: Colors.amber.shade700),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Gợi ý tư duy (Chưa lộ đáp án — hãy thử chọn lại):',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 6),
                        Text(q['goi_y_khi_sai'] as String),
                        const SizedBox(height: 8),
                        TextButton(
                          onPressed: () =>
                              setState(() => _revealExplanation = true),
                          child: const Text('Xem giải thích chi tiết'),
                        ),
                      ],
                    ),
                  ),
                if (_solved || _revealExplanation)
                  Container(
                    padding: const EdgeInsets.all(14),
                    margin: const EdgeInsets.only(top: 8),
                    decoration: BoxDecoration(
                      color: Colors.green.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(t.buttonRadius),
                      border: Border.all(color: Colors.green),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Đáp án đúng: ${q['dap_an_dung']}',
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 6),
                        Text(q['giai_thich'] as String),
                      ],
                    ),
                  ),
                const SizedBox(height: 14),
                Align(
                  alignment: Alignment.centerRight,
                  child: TactileButton(
                    label: 'Câu tiếp theo',
                    onPressed: _index < _questions.length - 1 ? _goNext : null,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
