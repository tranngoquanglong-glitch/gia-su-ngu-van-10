import 'dart:math';
import 'package:flutter/material.dart';
import '../../data/game_seed_data.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/shared_widgets.dart';

/// GAME 2: ĐOÁN CHỮ VĂN HỌC — Gợi ý trích dẫn + hàng ô chữ + bàn phím tối giản + 5 trái tim + Giải mã kiến thức.
class DoanChuGameScreen extends StatefulWidget {
  final List<DoanChuQuestion> questions;
  final String grade;
  final void Function(String title, double score10, int xp)? onWin;

  const DoanChuGameScreen({
    super.key,
    required this.questions,
    required this.grade,
    this.onWin,
  });

  @override
  State<DoanChuGameScreen> createState() => _DoanChuGameScreenState();
}

class _DoanChuGameScreenState extends State<DoanChuGameScreen> {
  static const List<String> _keyboardRows = [
    'QWERTYUIOP',
    'ASDFGHJKL',
    'ZXCVBNM',
  ];

  int _index = 0;
  int _hearts = 5;
  int _hintsUsed = 0;
  int _totalXp = 0;
  final Set<String> _guessed = {};
  bool _reportedWin = false;

  DoanChuQuestion get _current => widget.questions[_index];
  String get _normalizedKeyword => normalizeVietnamese(_current.keyword);

  bool get _isSolved {
    for (final ch in _normalizedKeyword.split('')) {
      if (ch != ' ' && !_guessed.contains(ch)) return false;
    }
    return true;
  }

  bool get _isLost => _hearts <= 0 && !_isSolved;

  void _tapLetter(String letter) {
    if (_isSolved || _isLost || _guessed.contains(letter)) return;
    setState(() {
      _guessed.add(letter);
      if (!_normalizedKeyword.contains(letter)) {
        _hearts = max(0, _hearts - 1);
      }
    });
    if (_isSolved && !_reportedWin) {
      _reportedWin = true;
      final xp = max(40, 120 + _hearts * 15 - _hintsUsed * 20);
      _totalXp += xp;
      widget.onWin?.call(
        'Đoán Chữ · ${_current.keyword}',
        (_hearts / 5.0 * 10.0).clamp(6.0, 10.0),
        xp,
      );
    }
  }

  void _useHint() {
    if (_isSolved || _isLost) return;
    final hidden = _normalizedKeyword
        .split('')
        .where((c) => c != ' ' && !_guessed.contains(c))
        .toSet()
        .toList();
    if (hidden.isEmpty) return;
    final pick = hidden[Random().nextInt(hidden.length)];
    _hintsUsed++;
    _tapLetter(pick);
  }

  void _nextQuestion() {
    setState(() {
      _index = (_index + 1) % widget.questions.length;
      _hearts = 5;
      _hintsUsed = 0;
      _guessed.clear();
      _reportedWin = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final q = _current;

    return Scaffold(
      appBar: AppBar(
        title: Text('Đoán Chữ Văn Học · Khối ${widget.grade}'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 14),
            child: Center(
              child: Text(
                '+$_totalXp XP',
                style: TextStyle(
                    fontWeight: FontWeight.w800, color: t.primaryColor),
              ),
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Thanh 5 trái tim & nút Gợi ý
          Row(
            children: [
              Row(
                children: List.generate(5, (i) {
                  return Icon(
                    i < _hearts ? Icons.favorite : Icons.favorite_border,
                    color: i < _hearts ? Colors.redAccent : t.borderColor,
                    size: 24,
                  );
                }),
              ),
              const Spacer(),
              Text(
                'Câu ${_index + 1}/${widget.questions.length}',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              const SizedBox(width: 10),
              OutlinedButton.icon(
                onPressed: (_isSolved || _isLost) ? null : _useHint,
                icon: const Icon(Icons.tips_and_updates_outlined, size: 18),
                label: const Text('Gợi ý'),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Gợi ý + trích dẫn thơ khuyết chữ
          StyledCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (q.imageUrl.isNotEmpty) ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: Image.network(
                      q.imageUrl,
                      height: 130,
                      width: double.infinity,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                Row(
                  children: [
                    Icon(Icons.auto_stories, color: t.primaryColor, size: 20),
                    const SizedBox(width: 8),
                    const Text(
                      'Gợi ý từ khóa văn học:',
                      style:
                          TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(q.clue, style: const TextStyle(fontSize: 14)),
                const SizedBox(height: 8),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: t.primaryColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    q.quote,
                    style: const TextStyle(
                      fontStyle: FontStyle.italic,
                      fontSize: 13,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),

          // Hàng ô chữ biểu thị từ khóa
          Center(
            child: Wrap(
              spacing: 6,
              runSpacing: 8,
              alignment: WrapAlignment.center,
              children: _normalizedKeyword.split('').map((ch) {
                if (ch == ' ') {
                  return const SizedBox(width: 18);
                }
                final revealed = _guessed.contains(ch) || _isLost;
                return AnimatedContainer(
                  duration: const Duration(milliseconds: 220),
                  width: 34,
                  height: 42,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: revealed
                        ? t.primaryColor.withValues(alpha: 0.14)
                        : t.cardColor,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: revealed ? t.primaryColor : t.borderColor,
                      width: 2,
                    ),
                  ),
                  child: Text(
                    revealed ? ch : '',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: t.primaryColor,
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 20),

          // Thẻ Giải mã kiến thức khi hoàn thành hoặc hết tim
          if (_isSolved || _isLost)
            StyledCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _isSolved
                        ? 'Giải mã kiến thức: ${_current.keyword}'
                        : 'Hết tim rồi! Đáp án là: ${_current.keyword}',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: _isSolved ? Colors.green.shade700 : Colors.red,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(q.knowledgeCard, style: const TextStyle(fontSize: 14)),
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    child: TactileButton(
                      label: 'Câu Đoán Chữ tiếp theo',
                      icon: Icons.arrow_forward,
                      onPressed: _nextQuestion,
                    ),
                  ),
                ],
              ),
            )
          else
            // Bàn phím chữ cái tối giản cho điện thoại (đối chiếu không dấu linh hoạt)
            Column(
              children: _keyboardRows.map((row) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Wrap(
                    spacing: 5,
                    alignment: WrapAlignment.center,
                    children: row.split('').map((letter) {
                      final used = _guessed.contains(letter);
                      final hit = used && _normalizedKeyword.contains(letter);
                      return SizedBox(
                        width: 32,
                        height: 42,
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            padding: EdgeInsets.zero,
                            backgroundColor: !used
                                ? t.cardColor
                                : hit
                                    ? Colors.green
                                    : Colors.grey.shade400,
                            foregroundColor:
                                used ? Colors.white : t.primaryColor,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                              side: BorderSide(color: t.borderColor),
                            ),
                          ),
                          onPressed: used ? null : () => _tapLetter(letter),
                          child: Text(
                            letter,
                            style: const TextStyle(
                                fontWeight: FontWeight.w800, fontSize: 13),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                );
              }).toList(),
            ),
        ],
      ),
    );
  }
}
