import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../data/game_seed_data.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/shared_widgets.dart';

/// GAME 3: GHÉP CẶP CHỮ TỐC ĐỘ — 2 cột thẻ + Đếm ngược 60 giây + Combo + Shake animation màu cam đất (-2s khi sai).
class GhepCapGameScreen extends StatefulWidget {
  final GhepCapSet gameSet;
  final void Function(String title, double score10, int xp)? onWin;

  const GhepCapGameScreen({
    super.key,
    required this.gameSet,
    this.onWin,
  });

  @override
  State<GhepCapGameScreen> createState() => _GhepCapGameScreenState();
}

class _GhepCapGameScreenState extends State<GhepCapGameScreen>
    with SingleTickerProviderStateMixin {
  static const Color _terracotta = Color(0xFFC2410C);

  late List<GhepCapPair> _leftCards;
  late List<GhepCapPair> _rightCards;
  final Set<String> _matchedIds = {};
  final Set<String> _flashingGreenIds = {};
  String? _selectedLeftId;
  String? _selectedRightId;
  String? _wrongLeftId;
  String? _wrongRightId;

  int _secondsLeft = 60;
  int _combo = 0;
  int _maxCombo = 0;
  bool _finished = false;
  Timer? _timer;
  late final AnimationController _shakeController;

  @override
  void initState() {
    super.initState();
    _shakeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 360),
    );
    _resetGame();
  }

  void _resetGame() {
    _timer?.cancel();
    _leftCards = List<GhepCapPair>.from(widget.gameSet.pairs)..shuffle();
    _rightCards = List<GhepCapPair>.from(widget.gameSet.pairs)..shuffle();
    _matchedIds.clear();
    _flashingGreenIds.clear();
    _selectedLeftId = null;
    _selectedRightId = null;
    _wrongLeftId = null;
    _wrongRightId = null;
    _secondsLeft = 60;
    _combo = 0;
    _maxCombo = 0;
    _finished = false;

    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) return;
      if (_secondsLeft <= 1) {
        timer.cancel();
        setState(() {
          _secondsLeft = 0;
          _finished = true;
        });
      } else {
        setState(() => _secondsLeft--);
      }
    });
  }

  void _evaluateSelection() {
    if (_selectedLeftId == null || _selectedRightId == null || _finished) return;
    final leftId = _selectedLeftId!;
    final rightId = _selectedRightId!;

    if (leftId == rightId) {
      setState(() {
        _flashingGreenIds.add(leftId);
        _combo++;
        if (_combo > _maxCombo) _maxCombo = _combo;
        _selectedLeftId = null;
        _selectedRightId = null;
      });
      Future.delayed(const Duration(milliseconds: 280), () {
        if (!mounted) return;
        setState(() {
          _flashingGreenIds.remove(leftId);
          _matchedIds.add(leftId);
        });
        if (_matchedIds.length == widget.gameSet.pairs.length) {
          _timer?.cancel();
          setState(() => _finished = true);
          final xp = 120 + _secondsLeft * 2 + _maxCombo * 15;
          widget.onWin?.call(
            'Ghép Cặp · ${widget.gameSet.title}',
            10.0,
            xp,
          );
        }
      });
    } else {
      // Nối sai -> rung màu cam đất + trừ 2 giây
      setState(() {
        _wrongLeftId = leftId;
        _wrongRightId = rightId;
        _combo = 0;
        _secondsLeft = math.max(0, _secondsLeft - 2);
      });
      _shakeController.forward(from: 0);
      Future.delayed(const Duration(milliseconds: 420), () {
        if (!mounted) return;
        setState(() {
          _wrongLeftId = null;
          _wrongRightId = null;
          _selectedLeftId = null;
          _selectedRightId = null;
        });
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _shakeController.dispose();
    super.dispose();
  }

  Widget _buildCard({
    required String id,
    required String text,
    required bool isLeft,
    required AppCustomTheme t,
  }) {
    if (_matchedIds.contains(id)) {
      return const SizedBox.shrink();
    }
    final isSelected = isLeft ? _selectedLeftId == id : _selectedRightId == id;
    final isGreen = _flashingGreenIds.contains(id);
    final isWrong = isLeft ? _wrongLeftId == id : _wrongRightId == id;

    Color bg = t.cardColor;
    Color border = t.borderColor;
    if (isGreen) {
      bg = Colors.green.withValues(alpha: 0.22);
      border = Colors.green;
    } else if (isWrong) {
      bg = _terracotta.withValues(alpha: 0.18);
      border = _terracotta;
    } else if (isSelected) {
      bg = t.primaryColor.withValues(alpha: 0.16);
      border = t.primaryColor;
    }

    final cardWidget = InkWell(
      onTap: _finished
          ? null
          : () {
              setState(() {
                if (isLeft) {
                  _selectedLeftId = id;
                } else {
                  _selectedRightId = id;
                }
              });
              _evaluateSelection();
            },
      borderRadius: BorderRadius.circular(t.buttonRadius),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 14),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(t.buttonRadius),
          border: Border.all(color: border, width: isSelected || isGreen || isWrong ? 2.2 : 1.2),
        ),
        child: Text(
          text,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ),
    );

    if (!isWrong) return cardWidget;

    return AnimatedBuilder(
      animation: _shakeController,
      builder: (context, child) {
        final offset = math.sin(_shakeController.value * math.pi * 4) * 8;
        return Transform.translate(offset: Offset(offset, 0), child: child);
      },
      child: cardWidget,
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final allCleared = _matchedIds.length == widget.gameSet.pairs.length;

    return Scaffold(
      appBar: AppBar(
        title: Text('Ghép Cặp 60s · Khối ${widget.gameSet.grade}'),
        actions: [
          IconButton(
            tooltip: 'Chơi lại',
            icon: const Icon(Icons.refresh),
            onPressed: () => setState(_resetGame),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          StyledCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Còn ${_secondsLeft}s',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: _secondsLeft <= 12 ? _terracotta : t.primaryColor,
                      ),
                    ),
                    Text(
                      'Combo x$_combo (Max: $_maxCombo)',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        color: t.secondaryColor,
                      ),
                    ),
                    Text(
                      '${_matchedIds.length}/${widget.gameSet.pairs.length} cặp',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                AnimatedProgressBar(
                  progress: _secondsLeft / 60.0,
                  fillColor: _secondsLeft <= 12 ? _terracotta : t.primaryColor,
                  height: 10,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (_finished)
            StyledCard(
              child: Column(
                children: [
                  Text(
                    allCleared
                        ? 'Hoàn thành xuất sắc trong ${60 - _secondsLeft} giây!'
                        : 'Hết thời gian! Em đã ghép đúng ${_matchedIds.length}/${widget.gameSet.pairs.length} cặp.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: allCleared ? Colors.green.shade700 : _terracotta,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text('Combo cao nhất: x$_maxCombo'),
                  const SizedBox(height: 14),
                  TactileButton(
                    label: 'Chơi lại vòng mới',
                    icon: Icons.replay,
                    onPressed: () => setState(_resetGame),
                  ),
                ],
              ),
            )
          else
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    children: [
                      Text('Tác giả / Khái niệm',
                          style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: t.primaryColor)),
                      const SizedBox(height: 8),
                      ..._leftCards.map((p) => _buildCard(
                            id: p.id,
                            text: p.left,
                            isLeft: true,
                            t: t,
                          )),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    children: [
                      Text('Tác phẩm / Đặc điểm',
                          style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: t.secondaryColor)),
                      const SizedBox(height: 8),
                      ..._rightCards.map((p) => _buildCard(
                            id: p.id,
                            text: p.right,
                            isLeft: false,
                            t: t,
                          )),
                    ],
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
