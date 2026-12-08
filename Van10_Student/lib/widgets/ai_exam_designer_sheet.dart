import 'package:flutter/material.dart';
import '../data/curriculum_gdpt2018.dart';
import '../screens/dgnl/dgnl_screen.dart';
import '../screens/reading/short_answer_grading_screen.dart';
import '../screens/writing/essay_rubric_screen.dart';
import '../services/api_service.dart';
import '../theme/app_custom_theme.dart';
import 'shared_widgets.dart';

/// Mở BottomSheet "✨ AI Thiết kế đề kiểm tra" chuẩn GDPT 2018, kế thừa đúng 4 Theme.
Future<void> showAiExamDesignerSheet(
  BuildContext context, {
  String defaultGrade = '10',
  String initialSection = 'DocHieu',
  void Function(int xp)? onXpEarned,
}) async {
  await CurriculumGdpt2018.ensureLoaded();
  if (!context.mounted) return;

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => _AiExamDesignerSheetBody(
      defaultGrade: defaultGrade,
      initialSection: initialSection,
      onXpEarned: onXpEarned,
    ),
  );
}

class _AiExamDesignerSheetBody extends StatefulWidget {
  final String defaultGrade;
  final String initialSection;
  final void Function(int xp)? onXpEarned;

  const _AiExamDesignerSheetBody({
    required this.defaultGrade,
    required this.initialSection,
    this.onXpEarned,
  });

  @override
  State<_AiExamDesignerSheetBody> createState() =>
      _AiExamDesignerSheetBodyState();
}

class _AiExamDesignerSheetBodyState extends State<_AiExamDesignerSheetBody> {
  final Van10ApiService _api = Van10ApiService();
  late String _grade;
  late String _section;
  late String _genre;
  String _difficulty = 'VanDung';
  bool _loading = false;
  String? _statusNote;

  static const _sections = [
    ('DocHieu', 'Đọc hiểu'),
    ('NLXH', 'NLXH'),
    ('NLVH', 'NLVH'),
    ('DGNL', 'ĐGNL'),
  ];

  static const _difficulties = [
    ('CoBan', 'Cơ bản'),
    ('VanDung', 'Vận dụng'),
    ('NangCao', 'Nâng cao'),
  ];

  @override
  void initState() {
    super.initState();
    _grade = widget.defaultGrade;
    _section = widget.initialSection;
    _genre = CurriculumGdpt2018.genresFor(_grade, _section).first;
  }

  void _syncGenre() {
    final genres = CurriculumGdpt2018.genresFor(_grade, _section);
    if (!genres.contains(_genre)) {
      _genre = genres.first;
    }
  }

  Future<void> _generateAndOpen() async {
    setState(() {
      _loading = true;
      _statusNote = null;
    });

    Map<String, dynamic>? result;
    try {
      result = await _api.designAiExam(
        grade: _grade,
        section: _section,
        genre: _genre,
        difficulty: _difficulty,
      );
    } catch (_) {
      // Dự phòng mượt mà nếu đang chạy offline / chưa bật proxy
      result = _buildOfflineFallbackExam();
    }

    if (!mounted) return;
    setState(() => _loading = false);

    final navigator = Navigator.of(context);
    navigator.pop();

    if (_section == 'DGNL') {
      final dgnlObj = (result['dgnlExam'] as Map<String, dynamic>?) ?? result;
      final rawQuestions = List<Map<String, dynamic>>.from(
        dgnlObj['cau_hoi'] ?? const [],
      );
      navigator.push(
        MaterialPageRoute(
          builder: (_) => DgnlScreen(
            initialExamTitle:
                dgnlObj['ten_de']?.toString() ?? 'Đề ĐGNL Khối $_grade · $_genre',
            initialQuestions: rawQuestions.isNotEmpty ? rawQuestions : null,
            defaultGrade: _grade,
            onXpEarned: widget.onXpEarned,
          ),
        ),
      );
      return;
    }

    final lit = (result['literatureExam'] as Map<String, dynamic>?) ?? result;

    if (_section == 'NLXH' || _section == 'NLVH') {
      final essay = (lit['essayPrompt'] as Map<String, dynamic>?) ?? {};
      navigator.push(
        MaterialPageRoute(
          builder: (_) => EssayRubricScreen(
            essayType: _section,
            customTitle:
                essay['title']?.toString() ?? 'Đề $_section Khối $_grade · $_genre',
            customPrompt: essay['prompt']?.toString() ??
                'Viết bài văn nghị luận (~600 chữ) về chủ đề $_genre (Khối $_grade).',
            defaultGrade: _grade,
            onXpEarned: widget.onXpEarned,
          ),
        ),
      );
      return;
    }

    // Đọc hiểu
    final shortAnswers = List<Map<String, dynamic>>.from(
      lit['shortAnswerQuestions'] ?? const [],
    );
    final firstSa = shortAnswers.isNotEmpty ? shortAnswers.first : <String, dynamic>{};
    navigator.push(
      MaterialPageRoute(
        builder: (_) => ShortAnswerGradingScreen(
          customTitle: lit['title']?.toString() ?? 'Đọc hiểu Khối $_grade · $_genre',
          customPassage: lit['passageText']?.toString(),
          customQuestion: firstSa['question']?.toString(),
          customTeacherKey: firstSa['teacherAnswerKey']?.toString(),
          customMaxPoints: ((firstSa['maxPoints'] as num?) ?? 1.0).toDouble(),
          defaultGrade: _grade,
          onXpEarned: widget.onXpEarned,
        ),
      ),
    );
  }

  Map<String, dynamic> _buildOfflineFallbackExam() {
    if (_section == 'DGNL') {
      return {
        'dgnlExam': {
          'ten_de': 'Đề ĐGNL Khối $_grade — $_genre (Chế độ Offline)',
          'cau_hoi': [
            {
              'dang_cau': 'DoanTrichDon',
              'ngu_lieu':
                  'Ngữ liệu luyện tập nhanh Khối $_grade thuộc chuyên đề $_genre: "Văn chương chân chính luôn bắt nguồn từ rung động sâu xa của trái tim và khát vọng nâng đỡ con người."',
              'cau_hoi': 'Ý chính nổi bật nhất của nhận định trên là gì?',
              'lua_chon': {
                'A': 'Văn chương chỉ nhằm mục đích giải trí thuần túy.',
                'B': 'Văn chương khởi nguồn từ cảm xúc chân thành và giá trị nhân văn.',
                'C': 'Văn chương tách rời hoàn toàn đời sống thực tại.',
                'D': 'Văn chương chỉ cần chú trọng hình thức cầu kì.',
              },
              'dap_an_dung': 'B',
              'goi_y_khi_sai':
                  'Hãy chú ý hai cụm từ khóa "rung động sâu xa của trái tim" và "nâng đỡ con người".',
              'giai_thich':
                  'Nhận định nhấn mạnh nguồn gốc cảm xúc chân thành và chức năng nhân đạo cao đẹp của văn chương.',
            },
          ],
        }
      };
    }
    return {
      'literatureExam': {
        'title': 'Đề $_section Khối $_grade — $_genre',
        'passageText':
            'Ngữ liệu mở chuẩn GDPT 2018 (Khối $_grade · $_genre): Đọc kĩ văn bản và vận dụng kiến thức thể loại để trả lời câu hỏi theo cách diễn đạt sâu sắc của riêng em.',
        'shortAnswerQuestions': [
          {
            'question':
                'Nêu đặc trưng nổi bật của thể loại $_genre thể hiện qua ngữ liệu và ý nghĩa nhân văn gợi ra cho người đọc hôm nay.',
            'maxPoints': 1.0,
            'teacherAnswerKey':
                '- Chỉ ra đúng đặc trưng nghệ thuật tiêu biểu của thể loại $_genre.\n- Rút ra thông điệp nhân văn giàu ý nghĩa với đời sống hiện đại.',
          }
        ],
        'essayPrompt': {
          'title': 'Đề $_section Khối $_grade — $_genre',
          'prompt':
              'Từ góc nhìn của học sinh Khối $_grade, hãy viết bài văn nghị luận (~600 chữ) thuộc kiểu bài $_genre, đảm bảo bố cục 3 phần và công thức Bằng chứng → Phân tích → Ý nghĩa.',
        }
      }
    };
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final genres = CurriculumGdpt2018.genresFor(_grade, _section);

    return Container(
      decoration: BoxDecoration(
        color: t.cardColor,
        borderRadius: BorderRadius.vertical(top: Radius.circular(t.cardRadius + 4)),
        border: Border.all(color: t.borderColor),
      ),
      padding: EdgeInsets.fromLTRB(
        18,
        14,
        18,
        MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 44,
                height: 4,
                decoration: BoxDecoration(
                  color: t.borderColor,
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Icon(Icons.auto_awesome, color: t.primaryColor),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    '✨ AI Thiết kế đề kiểm tra (GDPT 2018)',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
            const SizedBox(height: 12),
            const Text('1. Chọn Khối học',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Row(
              children: ['10', '11', '12'].map((g) {
                final selected = _grade == g;
                return Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(right: g == '12' ? 0 : 8),
                    child: ChoiceChip(
                      label: Center(child: Text('Lớp $g')),
                      selected: selected,
                      selectedColor: t.primaryColor.withValues(alpha: 0.2),
                      onSelected: (_) => setState(() {
                        _grade = g;
                        _syncGenre();
                      }),
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 14),
            const Text('2. Chọn Phần kiểm tra',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _sections.map((sec) {
                final selected = _section == sec.$1;
                return ChoiceChip(
                  label: Text(sec.$2),
                  selected: selected,
                  selectedColor: t.secondaryColor.withValues(alpha: 0.22),
                  onSelected: (_) => setState(() {
                    _section = sec.$1;
                    _syncGenre();
                  }),
                );
              }).toList(),
            ),
            const SizedBox(height: 14),
            const Text('3. Chọn Thể loại / Kiểu bài (tự lọc theo GDPT 2018)',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            DropdownButtonFormField<String>(
              value: genres.contains(_genre) ? _genre : genres.first,
              isExpanded: true,
              decoration: InputDecoration(
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(t.buttonRadius),
                ),
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              ),
              items: genres
                  .map((item) => DropdownMenuItem<String>(
                        value: item,
                        child: Text(item, overflow: TextOverflow.ellipsis),
                      ))
                  .toList(),
              onChanged: (val) {
                if (val != null) setState(() => _genre = val);
              },
            ),
            const SizedBox(height: 14),
            const Text('4. Chọn Mức độ',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Row(
              children: _difficulties.map((d) {
                final selected = _difficulty == d.$1;
                return Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(right: d.$1 == 'NangCao' ? 0 : 8),
                    child: ChoiceChip(
                      label: Center(child: Text(d.$2)),
                      selected: selected,
                      selectedColor: t.accentColor.withValues(alpha: 0.25),
                      onSelected: (_) => setState(() => _difficulty = d.$1),
                    ),
                  ),
                );
              }).toList(),
            ),
            if (_statusNote != null) ...[
              const SizedBox(height: 10),
              Text(_statusNote!, style: const TextStyle(color: Colors.red)),
            ],
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: TactileButton(
                label: _loading
                    ? 'AI đang biên soạn ngữ liệu & đề...'
                    : 'Tạo đề & Bắt đầu làm bài',
                icon: Icons.auto_awesome,
                onPressed: _loading ? null : _generateAndOpen,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
