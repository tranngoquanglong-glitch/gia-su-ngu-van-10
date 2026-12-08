import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'data/curriculum_gdpt2018.dart';
import 'screens/dgnl/dgnl_screen.dart';
import 'screens/games/game_hub_screen.dart';
import 'screens/reading/short_answer_grading_screen.dart';
import 'screens/scoreboard/scoreboard_screen.dart';
import 'screens/theme_store_screen.dart';
import 'screens/writing/essay_rubric_screen.dart';
import 'theme/app_custom_theme.dart';
import 'theme/theme_controller.dart';
import 'widgets/ai_exam_designer_sheet.dart';
import 'widgets/shared_widgets.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final themeController = ThemeController();
  await themeController.loadSavedTheme();
  await CurriculumGdpt2018.ensureLoaded();

  runApp(
    ChangeNotifierProvider<ThemeController>.value(
      value: themeController,
      child: const Van10StudentApp(),
    ),
  );
}

class Van10StudentApp extends StatelessWidget {
  const Van10StudentApp({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<ThemeController>();
    return MaterialApp(
      title: 'Gia Sư Ngữ Văn THPT',
      debugShowCheckedModeBanner: false,
      theme: controller.themeData,
      home: const HomeDashboardScreen(),
    );
  }
}

class HomeDashboardScreen extends StatefulWidget {
  const HomeDashboardScreen({super.key});

  @override
  State<HomeDashboardScreen> createState() => _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends State<HomeDashboardScreen> {
  String _studentGrade = '10';
  int _xp = 1520;

  void _addXp(int delta) {
    if (!mounted || delta <= 0) return;
    setState(() => _xp += delta);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.customTheme;
    final rank = t.rankForXp(_xp);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Gia Sư Ngữ Văn THPT'),
        actions: [
          DropdownButton<String>(
            value: _studentGrade,
            underline: const SizedBox.shrink(),
            items: const [
              DropdownMenuItem(value: '10', child: Text('Lớp 10')),
              DropdownMenuItem(value: '11', child: Text('Lớp 11')),
              DropdownMenuItem(value: '12', child: Text('Lớp 12')),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _studentGrade = v);
            },
          ),
          IconButton(
            tooltip: 'Kho Giao Diện',
            icon: const Icon(Icons.palette_outlined),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ThemeStoreScreen()),
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: t.heroGradient,
              borderRadius: BorderRadius.circular(t.cardRadius),
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    RankBadge(
                      themeKey: t.themeKey,
                      accentColor: rank.color,
                      size: 60,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            rank.title,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '$_xp XP · Lớp $_studentGrade · ${t.displayName}',
                            style: const TextStyle(color: Colors.white70),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: TactileButton(
                    label: '✨ AI Thiết kế đề kiểm tra',
                    icon: Icons.auto_awesome,
                    isSecondary: true,
                    onPressed: () => showAiExamDesignerSheet(
                      context,
                      defaultGrade: _studentGrade,
                      initialSection: 'DocHieu',
                      onXpEarned: _addXp,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          _moduleTile(
            context,
            title: '1. Đọc hiểu Tự luận (AI Chấm Tương Đối)',
            subtitle: 'Đánh giá ngữ nghĩa % ý chuẩn với đáp án giáo viên',
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => ShortAnswerGradingScreen(
                  defaultGrade: _studentGrade,
                  onXpEarned: _addXp,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          _moduleTile(
            context,
            title: '2. Luyện viết NLXH (Rubric 4.0)',
            subtitle: 'Bảng kiểm Checklist & trích dẫn câu cần tự sửa',
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => EssayRubricScreen(
                  essayType: 'NLXH',
                  defaultGrade: _studentGrade,
                  onXpEarned: _addXp,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          _moduleTile(
            context,
            title: '3. Luyện viết NLVH (Rubric 4.0)',
            subtitle: 'Phân tích tác phẩm theo Khối $_studentGrade GDPT 2018',
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => EssayRubricScreen(
                  essayType: 'NLVH',
                  defaultGrade: _studentGrade,
                  onXpEarned: _addXp,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          _moduleTile(
            context,
            title: '4. Luyện thi ĐGNL Ngữ văn (MỚI)',
            subtitle: 'Tự động đồng bộ DGNL_Bank · Gợi ý tư duy khi chọn sai',
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => DgnlScreen(
                  defaultGrade: _studentGrade,
                  onXpEarned: _addXp,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          _moduleTile(
            context,
            title: '5. Trò chơi Văn học (Trúc Xinh · Đoán Chữ · Ghép Cặp)',
            subtitle: '3 trò chơi tương tác đồng bộ 4 Theme + AI tạo màn chơi mới',
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => GameHubScreen(
                  initialGrade: _studentGrade,
                  onXpEarned: _addXp,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          _moduleTile(
            context,
            title: 'Bảng điểm & Xếp hạng lớp',
            subtitle: 'Biểu đồ 4 kỹ năng & Bục vinh quang Top 3',
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ScoreboardScreen()),
            ),
          ),
        ],
      ),
    );
  }

  Widget _moduleTile(
    BuildContext context, {
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return StyledCard(
      onTap: onTap,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                      fontWeight: FontWeight.w800, fontSize: 15),
                ),
                const SizedBox(height: 4),
                Text(subtitle, style: const TextStyle(fontSize: 12)),
              ],
            ),
          ),
          const Icon(Icons.chevron_right),
        ],
      ),
    );
  }
}
