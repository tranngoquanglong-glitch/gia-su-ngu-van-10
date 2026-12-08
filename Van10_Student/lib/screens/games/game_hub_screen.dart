import 'package:flutter/material.dart';
import '../../data/game_seed_data.dart';
import '../../services/api_service.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/shared_widgets.dart';
import 'doan_chu_game.dart';
import 'ghep_cap_game.dart';
import 'truc_xinh_game.dart';

/// Phần 5: Trò chơi Văn học — Thẻ 3D đồng bộ 4 Theme, chọn Khối 10/11/12,
/// tự đồng bộ Game_VanHoc (get_games&khoi=...) & nút "✨ AI Tạo màn chơi mới".
class GameHubScreen extends StatefulWidget {
  final String initialGrade;
  final String userId;
  final void Function(int xp)? onXpEarned;

  const GameHubScreen({
    super.key,
    this.initialGrade = '10',
    this.userId = 'HS02',
    this.onXpEarned,
  });

  @override
  State<GameHubScreen> createState() => _GameHubScreenState();
}

class _GameHubScreenState extends State<GameHubScreen> {
  final Van10ApiService _api = Van10ApiService();
  late String _grade;
  bool _generatingAi = false;
  bool _syncingRemote = false;

  final List<TrucXinhStage> _remoteTrucXinh = [];
  final List<DoanChuQuestion> _remoteDoanChu = [];
  final List<GhepCapSet> _remoteGhepCap = [];

  @override
  void initState() {
    super.initState();
    _grade = widget.initialGrade;
    _syncGamesFromSheet();
  }

  Future<void> _syncGamesFromSheet() async {
    setState(() => _syncingRemote = true);
    try {
      final rows = await _api.fetchGames(grade: _grade);
      if (!mounted) return;
      final tx = <TrucXinhStage>[];
      final dc = <DoanChuQuestion>[];
      final gc = <GhepCapSet>[];

      for (final row in rows) {
        final type = row['loai_game']?.toString() ?? '';
        final title = row['tieu_de']?.toString() ?? 'Màn chơi mới';
        final imgUrl = row['hinh_anh_url']?.toString() ?? '';
        final data = (row['du_lieu'] is Map)
            ? Map<String, dynamic>.from(row['du_lieu'] as Map)
            : <String, dynamic>{};

        if (type == 'TrucXinh') {
          final rawPairs = List<Map<String, dynamic>>.from(
            data['cap_ghep'] ?? const [],
          );
          if (rawPairs.length >= 4) {
            tx.add(TrucXinhStage(
              id: row['id']?.toString() ?? 'remote-tx',
              grade: _grade,
              title: title,
              secretAnswer: data['dap_an_tranh']?.toString() ?? title,
              secretHint: data['goi_y_tranh']?.toString() ?? 'Tác phẩm Ngữ văn Khối $_grade',
              imageUrl: imgUrl,
              artTheme: _grade == '12'
                  ? 'tay_tien'
                  : _grade == '11'
                      ? 'truyen_kieu'
                      : 'tay_nguyen',
              pairs: rawPairs
                  .map((p) => TrucXinhPair(
                        p['trai']?.toString() ?? '',
                        p['phai']?.toString() ?? '',
                      ))
                  .toList(),
            ));
          }
        } else if (type == 'DoanChu') {
          final rawQs = List<Map<String, dynamic>>.from(
            data['cau_hoi'] ?? const [],
          );
          for (int i = 0; i < rawQs.length; i++) {
            final q = rawQs[i];
            dc.add(DoanChuQuestion(
              id: '${row['id']}_$i',
              grade: _grade,
              keyword: q['tu_khoa']?.toString() ?? 'VAN HOC',
              clue: q['goi_y']?.toString() ?? '',
              quote: q['trich_dan']?.toString() ?? '',
              knowledgeCard: q['giai_ma']?.toString() ?? '',
              imageUrl: imgUrl,
            ));
          }
        } else if (type == 'GhepCap') {
          final rawPairs = List<Map<String, dynamic>>.from(
            data['cap_ghep'] ?? const [],
          );
          if (rawPairs.isNotEmpty) {
            gc.add(GhepCapSet(
              id: row['id']?.toString() ?? 'remote-gc',
              grade: _grade,
              title: title,
              pairs: List.generate(
                rawPairs.length,
                (i) => GhepCapPair(
                  id: 'r-$i',
                  left: rawPairs[i]['trai']?.toString() ?? '',
                  right: rawPairs[i]['phai']?.toString() ?? '',
                ),
              ),
            ));
          }
        }
      }

      setState(() {
        _remoteTrucXinh
          ..clear()
          ..addAll(tx);
        _remoteDoanChu
          ..clear()
          ..addAll(dc);
        _remoteGhepCap
          ..clear()
          ..addAll(gc);
      });
    } catch (_) {
      // Dùng mượt Seed Data offline
    } finally {
      if (mounted) setState(() => _syncingRemote = false);
    }
  }

  Future<void> _handleGameWin(String title, double score10, int xp) async {
    widget.onXpEarned?.call(xp);
    await _api.submitResult(
      userId: widget.userId,
      title: title,
      phanHe: 'Game',
      score10: score10,
      xpEarned: xp,
      aiSummary: 'Hoàn thành $title (+$xp XP)',
    );
  }

  TrucXinhStage get _activeTrucXinh {
    if (_remoteTrucXinh.isNotEmpty) return _remoteTrucXinh.first;
    return kSeedTrucXinhStages.firstWhere(
      (s) => s.grade == _grade,
      orElse: () => kSeedTrucXinhStages.first,
    );
  }

  List<DoanChuQuestion> get _activeDoanChu {
    final merged = [
      ..._remoteDoanChu,
      ...kSeedDoanChuQuestions.where((q) => q.grade == _grade),
      ...kSeedDoanChuQuestions.where((q) => q.grade != _grade),
    ];
    return merged;
  }

  GhepCapSet get _activeGhepCap {
    if (_remoteGhepCap.isNotEmpty) return _remoteGhepCap.first;
    return kSeedGhepCapSets.firstWhere(
      (s) => s.grade == _grade,
      orElse: () => kSeedGhepCapSets.first,
    );
  }

  Future<void> _openAiGameGeneratorDialog() async {
    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '✨ AI Tạo màn chơi mới (Khối $_grade)',
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 12),
            ListTile(
              leading: const Icon(Icons.abc),
              title: const Text('Sinh 5 câu Đoán Chữ Văn Học mới'),
              subtitle: const Text('Từ khóa, trích dẫn và thẻ Giải mã kiến thức'),
              onTap: () => Navigator.pop(ctx, 'DoanChu'),
            ),
            ListTile(
              leading: const Icon(Icons.bolt),
              title: const Text('Sinh bộ Ghép Cặp Chữ Tốc Độ mới'),
              subtitle: const Text('Tác giả – Tác phẩm & Biện pháp tu từ chuẩn GDPT 2018'),
              onTap: () => Navigator.pop(ctx, 'GhepCap'),
            ),
          ],
        ),
      ),
    );

    if (choice == null || !mounted) return;
    setState(() => _generatingAi = true);

    try {
      final res = await _api.generateAiGame(grade: _grade, gameType: choice);
      if (!mounted) return;

      if (choice == 'DoanChu') {
        final rawItems = List<Map<String, dynamic>>.from(res['items'] ?? const []);
        final questions = rawItems.isNotEmpty
            ? List.generate(
                rawItems.length,
                (i) => DoanChuQuestion(
                  id: 'ai-dc-$i',
                  grade: _grade,
                  keyword: rawItems[i]['keyword']?.toString() ?? 'AN DU',
                  clue: rawItems[i]['clue']?.toString() ?? '',
                  quote: rawItems[i]['quote']?.toString() ?? '',
                  knowledgeCard: rawItems[i]['knowledgeCard']?.toString() ?? '',
                ),
              )
            : _activeDoanChu;
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => DoanChuGameScreen(
              questions: questions,
              grade: _grade,
              onWin: _handleGameWin,
            ),
          ),
        );
      } else {
        final setMap = (res['set'] as Map<String, dynamic>?) ?? {};
        final rawPairs = List<Map<String, dynamic>>.from(setMap['pairs'] ?? const []);
        final ghepSet = rawPairs.isNotEmpty
            ? GhepCapSet(
                id: 'ai-gc-${DateTime.now().millisecondsSinceEpoch}',
                grade: _grade,
                title: setMap['title']?.toString() ?? 'AI Tạo mới · Khối $_grade',
                pairs: List.generate(
                  rawPairs.length,
                  (i) => GhepCapPair(
                    id: 'ai-p-$i',
                    left: rawPairs[i]['left']?.toString() ?? '',
                    right: rawPairs[i]['right']?.toString() ?? '',
                  ),
                ),
              )
            : _activeGhepCap;
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => GhepCapGameScreen(
              gameSet: ghepSet,
              onWin: _handleGameWin,
            ),
          ),
        );
      }
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Đang mở bộ màn chơi mẫu ngoại tuyến của Khối đã chọn.'),
        ),
      );
      if (choice == 'DoanChu') {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => DoanChuGameScreen(
              questions: _activeDoanChu,
              grade: _grade,
              onWin: _handleGameWin,
            ),
          ),
        );
      } else {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => GhepCapGameScreen(
              gameSet: _activeGhepCap,
              onWin: _handleGameWin,
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _generatingAi = false);
    }
  }

  Widget _buildGameCard({
    required AppCustomTheme t,
    required IconData icon,
    required String badge,
    required String title,
    required String description,
    required String buttonLabel,
    required VoidCallback onPlay,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        color: t.cardColor,
        borderRadius: BorderRadius.circular(t.cardRadius),
        border: Border(
          top: BorderSide(color: t.borderColor, width: 1.4),
          left: BorderSide(color: t.borderColor, width: 1.4),
          right: BorderSide(color: t.borderColor, width: 1.4),
          bottom: BorderSide(
            color: t.primaryShadowColor,
            width: t.tactileBottomBorderWidth + 1.5,
          ),
        ),
        boxShadow: [
          BoxShadow(
            color: t.primaryColor.withValues(alpha: t.useChamferGlow ? 0.28 : 0.1),
            blurRadius: 12,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    gradient: t.heroGradient,
                    borderRadius: BorderRadius.circular(t.buttonRadius),
                  ),
                  child: Icon(icon, color: Colors.white),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        badge,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: t.secondaryColor,
                        ),
                      ),
                      Text(
                        title,
                        style: const TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(description, style: const TextStyle(fontSize: 13)),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: TactileButton(
                label: buttonLabel,
                icon: Icons.play_arrow_rounded,
                onPressed: onPlay,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Phần 5 · Trò chơi Văn học'),
        actions: [
          if (_syncingRemote)
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 12),
              child: Center(
                child: SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            )
          else
            IconButton(
              tooltip: 'Đồng bộ màn chơi từ Google Sheets',
              icon: const Icon(Icons.sync),
              onPressed: _syncGamesFromSheet,
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Thanh chọn Khối 10 / 11 / 12 & nút AI Tạo màn chơi mới
          StyledCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Chọn Khối lớp (GDPT 2018):',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                ),
                const SizedBox(height: 8),
                Row(
                  children: ['10', '11', '12'].map((g) {
                    return Expanded(
                      child: Padding(
                        padding: EdgeInsets.only(right: g == '12' ? 0 : 8),
                        child: ChoiceChip(
                          label: Center(child: Text('Khối $g')),
                          selected: _grade == g,
                          selectedColor: t.primaryColor.withValues(alpha: 0.2),
                          onSelected: (_) {
                            setState(() => _grade = g);
                            _syncGamesFromSheet();
                          },
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: TactileButton(
                    label: _generatingAi
                        ? 'AI đang sáng tạo màn chơi...'
                        : '✨ AI Tạo màn chơi mới',
                    icon: Icons.auto_awesome,
                    isSecondary: true,
                    onPressed: _generatingAi ? null : _openAiGameGeneratorDialog,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          _buildGameCard(
            t: t,
            icon: Icons.grid_view_rounded,
            badge: 'GAME 1 · LẬT 12 Ô 3D',
            title: 'Trúc Xinh — Mở Bức Tranh Văn Học',
            description:
                'Lật 2 ô tìm cặp tác giả – tác phẩm để mở bức tranh ẩn phía sau. Đoán đúng bức tranh bí mật càng sớm, thưởng XP càng cao!',
            buttonLabel: 'Chơi Trúc Xinh (Khối $_grade)',
            onPlay: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => TrucXinhGameScreen(
                  stage: _activeTrucXinh,
                  onWin: _handleGameWin,
                ),
              ),
            ),
          ),

          _buildGameCard(
            t: t,
            icon: Icons.spellcheck_rounded,
            badge: 'GAME 2 · 5 TRÁI TIM & GIẢI MÃ',
            title: 'Đoán Chữ Văn Học',
            description:
                'Dựa vào câu đố và trích dẫn thơ để tìm từ khóa văn học với bàn phím tiếng Việt tối giản. Hoàn thành để mở thẻ Giải mã kiến thức!',
            buttonLabel: 'Chơi Đoán Chữ (${_activeDoanChu.length} câu)',
            onPlay: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => DoanChuGameScreen(
                  questions: _activeDoanChu,
                  grade: _grade,
                  onWin: _handleGameWin,
                ),
              ),
            ),
          ),

          _buildGameCard(
            t: t,
            icon: Icons.bolt_rounded,
            badge: 'GAME 3 · 60 GIÂY COMBO',
            title: 'Ghép Cặp Chữ Tốc Độ',
            description:
                'Nối nhanh 2 cột Tác giả / Biện pháp tu từ với Tác phẩm / Đặc điểm trong 60 giây. Chuỗi Combo cộng XP lớn, nối sai trừ 2 giây!',
            buttonLabel: 'Chơi Ghép Cặp 60s (Khối $_grade)',
            onPlay: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => GhepCapGameScreen(
                  gameSet: _activeGhepCap,
                  onWin: _handleGameWin,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
