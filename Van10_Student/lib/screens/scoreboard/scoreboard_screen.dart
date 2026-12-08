import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../theme/app_custom_theme.dart';
import '../../widgets/shared_widgets.dart';

class ScoreboardScreen extends StatefulWidget {
  const ScoreboardScreen({super.key});

  @override
  State<ScoreboardScreen> createState() => _ScoreboardScreenState();
}

class _ScoreboardScreenState extends State<ScoreboardScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final Van10ApiService _api = Van10ApiService();
  List<Map<String, dynamic>> _leaderboard = [];
  bool _loading = true;

  final List<Map<String, dynamic>> _submissions = [
    {
      'title': 'Đọc hiểu TN — Sử thi M’Drong Dăm',
      'date': '2026-12-05',
      'score': 9.0,
      'aiComment': 'Nắm chắc đặc trưng sử thi anh hùng và lời người kể chuyện.',
      'rubric': [
        {'name': 'Nhận biết thể loại & PTBĐ', 'score': '2.0/2.0'},
        {'name': 'Thông hiểu chi tiết nghệ thuật', 'score': '2.0/2.0'},
        {'name': 'Xác định mục đích chiến đấu', 'score': '1.5/2.0'},
        {'name': 'Tốc độ hoàn thành', 'score': '2.0/2.0'},
        {'name': 'Độ chính xác tổng thể', 'score': '1.5/2.0'},
      ],
    },
    {
      'title': 'Viết NLXH — Lòng biết ơn (Rubric 4.0)',
      'date': '2026-12-03',
      'score': 8.75,
      'aiComment': 'Đạt 3.5/4.0. Lập luận chắc theo Bằng chứng → Phân tích → Ý nghĩa.',
      'rubric': [
        {'name': 'I. Nội dung kiến thức', 'score': '2.25/2.50'},
        {'name': 'II. Kĩ năng phân tích & lập luận', 'score': '0.65/0.75'},
        {'name': 'III. Hình thức & ngôn ngữ', 'score': '0.60/0.75'},
        {'name': 'Chính tả & ngữ pháp', 'score': '0.50/0.50'},
        {'name': 'Sáng tạo & liên hệ', 'score': '0.50/0.50'},
      ],
    },
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadData();
  }

  Future<void> _loadData() async {
    final data = await _api.fetchLeaderboard();
    if (!mounted) return;
    setState(() {
      _leaderboard = data;
      _loading = false;
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  void _showRubricSheet(Map<String, dynamic> sub) {
    final rubricList = List<Map<String, dynamic>>.from(sub['rubric'] ?? []);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              sub['title'] as String,
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            Text(sub['aiComment'] as String),
            const Divider(height: 24),
            ...rubricList.map(
              (item) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(child: Text(item['name'] as String)),
                    Text(
                      item['score'] as String,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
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
    const int userXp = 1520;
    final rank = t.rankForXp(userXp);
    final nextRank = t.nextRankForXp(userXp);
    final progress = t.progressToNextRank(userXp);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Bảng điểm & Xếp hạng'),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: 'Bảng điểm cá nhân'),
            Tab(text: 'Bảng xếp hạng lớp'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          // TAB 1: PERSONAL SCOREBOARD
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              StyledCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        RankBadge(
                          themeKey: t.themeKey,
                          accentColor: rank.color,
                          size: 62,
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                rank.title,
                                style: const TextStyle(
                                    fontSize: 20, fontWeight: FontWeight.w800),
                              ),
                              Text(
                                '$userXp XP · Điểm TB Văn: 8.6/10',
                                style: TextStyle(
                                  color: t.primaryColor,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    AnimatedProgressBar(
                      progress: progress,
                      label: nextRank != null
                          ? 'Tiến độ lên bậc: ${nextRank.title}'
                          : 'Đã đạt bậc tối đa',
                      trailingText: '${(progress * 100).round()}%',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              StyledCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Biểu đồ năng lực 4 kỹ năng',
                      style:
                          TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      height: 200,
                      child: BarChart(
                        BarChartData(
                          maxY: 10,
                          borderData: FlBorderData(show: false),
                          gridData: const FlGridData(show: true),
                          titlesData: FlTitlesData(
                            topTitles: const AxisTitles(
                                sideTitles: SideTitles(showTitles: false)),
                            rightTitles: const AxisTitles(
                                sideTitles: SideTitles(showTitles: false)),
                            bottomTitles: AxisTitles(
                              sideTitles: SideTitles(
                                showTitles: true,
                                getTitlesWidget: (val, _) {
                                  const labels = ['ĐH TN', 'ĐH TL', 'NLXH', 'NLVH'];
                                  final i = val.toInt();
                                  if (i < 0 || i >= labels.length) {
                                    return const SizedBox.shrink();
                                  }
                                  return Text(labels[i],
                                      style: const TextStyle(fontSize: 11));
                                },
                              ),
                            ),
                          ),
                          barGroups: [
                            BarChartGroupData(x: 0, barRods: [
                              BarChartRodData(
                                  toY: 8.8, color: t.primaryColor, width: 22)
                            ]),
                            BarChartGroupData(x: 1, barRods: [
                              BarChartRodData(
                                  toY: 8.5, color: t.secondaryColor, width: 22)
                            ]),
                            BarChartGroupData(x: 2, barRods: [
                              BarChartRodData(
                                  toY: 8.6, color: t.primaryColor, width: 22)
                            ]),
                            BarChartGroupData(x: 3, barRods: [
                              BarChartRodData(
                                  toY: 8.4, color: t.secondaryColor, width: 22)
                            ]),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              ..._submissions.map(
                (sub) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: StyledCard(
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                sub['title'] as String,
                                style: const TextStyle(
                                    fontWeight: FontWeight.w700),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Ngày nộp: ${sub['date']} · Điểm: ${sub['score']}/10',
                                style: const TextStyle(fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                        TactileButton(
                          label: 'Rubric',
                          onPressed: () => _showRubricSheet(sub),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),

          // TAB 2: CLASS LEADERBOARD PODIUM
          _loading
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    if (_leaderboard.length >= 3)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                              child: _buildPodiumCard(t, _leaderboard[1], 2, 165)),
                          const SizedBox(width: 8),
                          Expanded(
                              child: _buildPodiumCard(t, _leaderboard[0], 1, 200)),
                          const SizedBox(width: 8),
                          Expanded(
                              child: _buildPodiumCard(t, _leaderboard[2], 3, 150)),
                        ],
                      ),
                    const SizedBox(height: 18),
                    ..._leaderboard.skip(3).toList().asMap().entries.map((entry) {
                      final rankPos = entry.key + 4;
                      final stu = entry.value;
                      final xp = (stu['XP_TichLuy'] as num).toInt();
                      final r = t.rankForXp(xp);
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: StyledCard(
                          child: Row(
                            children: [
                              Text('#$rankPos',
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w800)),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(stu['HoTen'] as String,
                                        style: const TextStyle(
                                            fontWeight: FontWeight.w700)),
                                    Text(
                                      'Lớp ${stu['Lop']} · ${r.title}',
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                  ],
                                ),
                              ),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text('$xp XP',
                                      style: TextStyle(
                                          color: t.primaryColor,
                                          fontWeight: FontWeight.w800)),
                                  Text('TB ${stu['Diem_TB']}',
                                      style: const TextStyle(fontSize: 11)),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    }),
                  ],
                ),
        ],
      ),
    );
  }

  Widget _buildPodiumCard(
    AppCustomTheme t,
    Map<String, dynamic> student,
    int place,
    double height,
  ) {
    final xp = (student['XP_TichLuy'] as num).toInt();
    final rank = t.rankForXp(xp);
    return StyledCard(
      padding: const EdgeInsets.all(10),
      child: SizedBox(
        height: height,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (place == 1)
              Icon(Icons.workspace_premium, color: t.accentColor, size: 26),
            Text('Hạng $place',
                style:
                    const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
            const SizedBox(height: 6),
            RankBadge(
                themeKey: t.themeKey,
                accentColor: rank.color,
                size: place == 1 ? 48 : 38),
            const SizedBox(height: 8),
            Text(
              student['HoTen'] as String,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
            ),
            Text(
              '$xp XP',
              style: TextStyle(
                  color: t.primaryColor,
                  fontWeight: FontWeight.w800,
                  fontSize: 13),
            ),
          ],
        ),
      ),
    );
  }
}
