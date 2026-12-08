import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../data/game_seed_data.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/shared_widgets.dart';

/// GAME 1: TRÚC XINH — Lật 12 ô (3x4) hiệu ứng 3D để mở bức tranh văn học ẩn phía sau.
class TrucXinhGameScreen extends StatefulWidget {
  final TrucXinhStage stage;
  final void Function(String title, double score10, int xp)? onWin;

  const TrucXinhGameScreen({
    super.key,
    required this.stage,
    this.onWin,
  });

  @override
  State<TrucXinhGameScreen> createState() => _TrucXinhGameScreenState();
}

class _TrucXinhGameScreenState extends State<TrucXinhGameScreen> {
  late List<_TileItem> _tiles;
  final List<int> _flippedIndices = [];
  final Set<int> _matchedPairIds = {};
  bool _locked = false;
  bool _completed = false;
  int _earnedXp = 0;

  @override
  void initState() {
    super.initState();
    _initBoard();
  }

  void _initBoard() {
    final pairs = widget.stage.pairs.take(6).toList();
    final generated = <_TileItem>[];
    for (int i = 0; i < pairs.length; i++) {
      generated.add(_TileItem(pairId: i, text: pairs[i].left));
      generated.add(_TileItem(pairId: i, text: pairs[i].right));
    }
    generated.shuffle();
    _tiles = generated;
    _flippedIndices.clear();
    _matchedPairIds.clear();
    _locked = false;
    _completed = false;
    _earnedXp = 0;
  }

  int get _unopenedTileCount =>
      _tiles.where((tile) => !_matchedPairIds.contains(tile.pairId)).length;

  void _onTileTap(int index) {
    if (_locked || _completed) return;
    final tile = _tiles[index];
    if (_matchedPairIds.contains(tile.pairId) ||
        _flippedIndices.contains(index)) {
      return;
    }

    setState(() => _flippedIndices.add(index));

    if (_flippedIndices.length == 2) {
      _locked = true;
      final first = _tiles[_flippedIndices[0]];
      final second = _tiles[_flippedIndices[1]];
      if (first.pairId == second.pairId) {
        Future.delayed(const Duration(milliseconds: 380), () {
          if (!mounted) return;
          setState(() {
            _matchedPairIds.add(first.pairId);
            _flippedIndices.clear();
            _locked = false;
            _earnedXp += 25;
          });
          if (_matchedPairIds.length >= _tiles.length ~/ 2) {
            _finishGame(bonusXp: 80, earlyGuess: false);
          }
        });
      } else {
        Future.delayed(const Duration(milliseconds: 800), () {
          if (!mounted) return;
          setState(() {
            _flippedIndices.clear();
            _locked = false;
          });
        });
      }
    }
  }

  void _finishGame({required int bonusXp, required bool earlyGuess}) {
    if (_completed) return;
    final totalXp = _earnedXp + bonusXp;
    setState(() {
      _completed = true;
      _earnedXp = totalXp;
      for (int i = 0; i < _tiles.length ~/ 2; i++) {
        _matchedPairIds.add(i);
      }
    });
    widget.onWin?.call(
      'Trúc Xinh · ${widget.stage.title}',
      earlyGuess ? 10.0 : 9.5,
      totalXp,
    );
  }

  Future<void> _openGuessSecretDialog() async {
    final ctrl = TextEditingController();
    final t = context.customTheme;
    String? errorMsg;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Đoán bức tranh bí mật'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Gợi ý: ${widget.stage.secretHint}',
                style: const TextStyle(fontSize: 13),
              ),
              const SizedBox(height: 8),
              Text(
                'Còn $_unopenedTileCount ô chưa mở — đoán đúng ngay nhận thưởng +${120 + _unopenedTileCount * 20} XP!',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: t.primaryColor,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: ctrl,
                autofocus: true,
                decoration: InputDecoration(
                  hintText: 'Nhập tên tác phẩm / nhân vật...',
                  border: const OutlineInputBorder(),
                  errorText: errorMsg,
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Hủy'),
            ),
            FilledButton(
              onPressed: () {
                final userAns = normalizeVietnamese(ctrl.text);
                final expected = normalizeVietnamese(widget.stage.secretAnswer);
                if (userAns.isNotEmpty &&
                    (userAns == expected ||
                        userAns.contains(expected) ||
                        expected.contains(userAns))) {
                  final bonus = 120 + _unopenedTileCount * 20;
                  Navigator.pop(ctx);
                  _finishGame(bonusXp: bonus, earlyGuess: true);
                } else {
                  setDialogState(() {
                    errorMsg = 'Chưa chính xác! Hãy lật thêm vài ô để quan sát nhé.';
                  });
                }
              },
              child: const Text('Xác nhận đoán'),
            ),
          ],
        ),
      ),
    );
    ctrl.dispose();
  }

  Widget _buildBackgroundArtwork(AppCustomTheme t) {
    final fallback = CustomPaint(
      painter: _LiteraryArtworkPainter(artTheme: widget.stage.artTheme),
      child: Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            color: Colors.black.withValues(alpha: 0.45),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            _completed ? widget.stage.secretAnswer : widget.stage.title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w800,
              fontSize: 16,
            ),
          ),
        ),
      ),
    );

    if (widget.stage.imageUrl.isEmpty) return fallback;
    return Image.network(
      widget.stage.imageUrl,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => fallback,
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;

    return Scaffold(
      appBar: AppBar(
        title: Text('Trúc Xinh · Khối ${widget.stage.grade}'),
        actions: [
          IconButton(
            tooltip: 'Chơi lại',
            icon: const Icon(Icons.refresh),
            onPressed: () => setState(_initBoard),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          StyledCard(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.stage.title,
                        style: const TextStyle(
                            fontWeight: FontWeight.w800, fontSize: 15),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Đã mở ${_matchedPairIds.length}/${_tiles.length ~/ 2} cặp · Thưởng hiện tại: +$_earnedXp XP',
                        style: TextStyle(
                            fontSize: 12,
                            color: t.primaryColor,
                            fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
                TactileButton(
                  label: 'Đoán tranh',
                  icon: Icons.lightbulb_outline,
                  isSecondary: true,
                  onPressed: _completed ? null : _openGuessSecretDialog,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          AspectRatio(
            aspectRatio: 0.92,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(t.cardRadius),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  _buildBackgroundArtwork(t),
                  Padding(
                    padding: const EdgeInsets.all(8),
                    child: GridView.builder(
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: _tiles.length,
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 3,
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 8,
                        childAspectRatio: 1.15,
                      ),
                      itemBuilder: (context, idx) {
                        final tile = _tiles[idx];
                        final matched = _matchedPairIds.contains(tile.pairId);
                        if (matched) {
                          return const SizedBox.shrink();
                        }
                        final isOpen = _flippedIndices.contains(idx);
                        return GestureDetector(
                          onTap: () => _onTileTap(idx),
                          child: AnimatedSwitcher(
                            duration: const Duration(milliseconds: 300),
                            transitionBuilder: (child, animation) {
                              final rotate = Tween(begin: math.pi, end: 0.0)
                                  .animate(animation);
                              return AnimatedBuilder(
                                animation: rotate,
                                child: child,
                                builder: (context, childWidget) {
                                  final value = math.min(rotate.value, math.pi / 2);
                                  return Transform(
                                    alignment: Alignment.center,
                                    transform: Matrix4.identity()
                                      ..setEntry(3, 2, 0.001)
                                      ..rotateY(value),
                                    child: childWidget,
                                  );
                                },
                              );
                            },
                            child: isOpen
                                ? Container(
                                    key: ValueKey('open_$idx'),
                                    alignment: Alignment.center,
                                    padding: const EdgeInsets.all(8),
                                    decoration: BoxDecoration(
                                      color: t.cardColor,
                                      borderRadius:
                                          BorderRadius.circular(t.buttonRadius),
                                      border: Border.all(
                                        color: t.accentColor,
                                        width: 2.2,
                                      ),
                                    ),
                                    child: Text(
                                      tile.text,
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 12,
                                      ),
                                    ),
                                  )
                                : Container(
                                    key: ValueKey('closed_$idx'),
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      gradient: t.heroGradient,
                                      borderRadius:
                                          BorderRadius.circular(t.buttonRadius),
                                      border: Border.all(
                                        color: Colors.white.withValues(alpha: 0.4),
                                        width: 1.5,
                                      ),
                                    ),
                                    child: Text(
                                      '${idx + 1}',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 22,
                                        fontWeight: FontWeight.w900,
                                      ),
                                    ),
                                  ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (_completed) ...[
            const SizedBox(height: 16),
            StyledCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Chúc mừng! Bức tranh bí mật: ${widget.stage.secretAnswer}',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: t.primaryColor,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(widget.stage.secretHint),
                  const SizedBox(height: 10),
                  Text(
                    'Đã cộng +$_earnedXp XP vào tài khoản & Bảng xếp hạng!',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: Colors.green,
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

class _TileItem {
  final int pairId;
  final String text;
  const _TileItem({required this.pairId, required this.text});
}

/// Bức tranh văn học vẽ bằng CustomPainter làm nền dự phòng khi offline/không có URL ảnh.
class _LiteraryArtworkPainter extends CustomPainter {
  final String artTheme;
  const _LiteraryArtworkPainter({required this.artTheme});

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final colors = artTheme == 'truyen_kieu'
        ? const [Color(0xFF1E1B4B), Color(0xFF4338CA), Color(0xFFF59E0B)]
        : artTheme == 'tay_tien'
            ? const [Color(0xFF0F172A), Color(0xFF155E75), Color(0xFF0EA5E9)]
            : const [Color(0xFF7C2D12), Color(0xFFB91C1C), Color(0xFFF59E0B)];

    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: colors,
        ).createShader(rect),
    );

    // Mặt trời / vầng trăng văn học
    canvas.drawCircle(
      Offset(size.width * 0.72, size.height * 0.28),
      size.width * 0.14,
      Paint()..color = const Color(0xFFFEF08A).withValues(alpha: 0.85),
    );

    // Dãy núi sử thi / sông Mã
    final mountain = Path()
      ..moveTo(0, size.height)
      ..lineTo(0, size.height * 0.68)
      ..lineTo(size.width * 0.28, size.height * 0.48)
      ..lineTo(size.width * 0.54, size.height * 0.66)
      ..lineTo(size.width * 0.82, size.height * 0.44)
      ..lineTo(size.width, size.height * 0.6)
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(
      mountain,
      Paint()..color = Colors.black.withValues(alpha: 0.32),
    );
  }

  @override
  bool shouldRepaint(covariant _LiteraryArtworkPainter oldDelegate) =>
      oldDelegate.artTheme != artTheme;
}
