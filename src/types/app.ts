export type ThemeId = 'traditional' | 'pokemon' | 'lien_quan' | 'doraemon';
export type GradeLevel = '10' | '11' | '12';
export type ExamSection = 'DocHieu' | 'NLXH' | 'NLVH' | 'DGNL';
export type DifficultyLevel = 'CoBan' | 'VanDung' | 'NangCao';
export type CognitiveLevel = 'NhanBiet' | 'ThongHieu' | 'VanDung';

export interface RankTier {
  name: string;
  minXp: number;
  iconKey: 'tier1' | 'tier2' | 'tier3' | 'tier4' | 'tier5' | 'tier6' | 'tier7';
  accentColor: string;
}

export interface ThemeSpec {
  id: ThemeId;
  name: string;
  subtitle: string;
  description: string;
  isDark: boolean;
  palette: {
    canvas: string;
    surface: string;
    surfaceAlt: string;
    primary: string;
    primaryHover: string;
    primaryShadow: string;
    secondary: string;
    accent: string;
    text: string;
    textMuted: string;
    border: string;
    borderStrong: string;
    heroGradient: string;
  };
  radius: {
    card: number;
    button: number;
    input: number;
  };
  buttonStyle: 'traditional' | 'tactile3d' | 'arena' | 'bouncy';
  cardStyle: 'paper' | 'crisp3d' | 'chamfer' | 'soft';
  headingFont: 'serif' | 'sans';
  ranks: RankTier[];
}

export interface McqQuestion {
  id: string;
  number: number;
  level?: CognitiveLevel;
  question: string;
  options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
  correctKey: 'A' | 'B' | 'C' | 'D';
  points: number;
  explanation: string;
}

export interface ShortAnswerQuestion {
  id: string;
  number: number;
  level?: CognitiveLevel;
  question: string;
  maxPoints: number;
  teacherAnswerKey: string;
  scoringGuide: string;
}

export interface EssayPrompt {
  id: string;
  type: 'NLXH' | 'NLVH';
  title: string;
  prompt: string;
  excerpt?: string;
  maxPoints: number;
  keyPoints: string[];
}

export interface LiteratureExam {
  id: string;
  grade?: GradeLevel;
  title: string;
  genre: string;
  sourceLabel: string;
  pdfAssetPath?: string;
  passageTitle: string;
  passageText: string;
  passageFootnote?: string;
  mcqQuestions: McqQuestion[];
  shortAnswerQuestions: ShortAnswerQuestion[];
  essayPrompt: EssayPrompt;
  nlxhPrompt?: EssayPrompt;
  nlvhPrompt?: EssayPrompt;
  updatedAt: string;
  isNew?: boolean;
  matrixNotes?: string;
}

export type DgnlQuestionType =
  | 'DocHieuCum'
  | 'TimLoiSai'
  | 'TuKhongCungNhom'
  | 'DienTu'
  | 'DoanTrichDon';

export interface DgnlQuestion {
  id: string;
  dang_cau: DgnlQuestionType;
  ngu_lieu: string;
  cau_hoi: string;
  lua_chon: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  dap_an_dung: 'A' | 'B' | 'C' | 'D';
  goi_y_khi_sai: string;
  giai_thich: string;
}

export interface DgnlExam {
  id: string;
  grade?: GradeLevel;
  ten_de: string;
  nguon: 'GiaoVien' | 'AI_TuTao' | 'GoogleDrive';
  ngay_cap_nhat: string;
  isNew?: boolean;
  cau_hoi: DgnlQuestion[];
}

export interface SemanticGradeResult {
  ti_le_phu_hop: number;
  diem_dat: number;
  diem_toi_da: number;
  y_da_dung: string[];
  y_con_thieu: string[];
  goi_y_hoan_thien: string;
}

export interface EssaySentenceFix {
  cau_trich_dan: string;
  loi_gap_phai: string;
  huong_tu_sua: string;
}

export interface EssayRubricResult {
  muc_I_noi_dung: {
    diem: number;
    toi_da: 2.5;
    muc_do: string;
    nhan_xet: string;
  };
  muc_II_lap_luan: {
    diem: number;
    toi_da: 0.75;
    nhan_xet: string;
  };
  muc_III_hinh_thuc: {
    diem: number;
    toi_da: 0.75;
    nhan_xet: string;
  };
  tong_diem_4: number;
  diem_quy_doi_10: number;
  diem_manh: string[];
  cau_can_sua: EssaySentenceFix[];
  nhan_xet_tong_quat: string;
}

export interface GraduationShortAnswerGrade {
  questionId: string;
  number: number;
  level: CognitiveLevel;
  question: string;
  studentAnswer: string;
  teacherAnswerKey: string;
  scoringGuide: string;
  earnedPoints: number;
  maxPoints: number;
  matchedPoints: string[];
  missingPoints: string[];
  comment: string;
}

export interface GraduationRubricCriterion {
  criterionName: string;
  nlxhScore: number;
  nlxhMax: number;
  nlxhComment: string;
  nlvhScore: number;
  nlvhMax: number;
  nlvhComment: string;
}

export interface GraduationSentenceFix {
  section: 'DocHieuTL' | 'NLXH200' | 'NLVH600';
  originalSentence: string;
  issue: string;
  suggestedRewriteDirection: string;
}

export interface CognitiveMatrixRow {
  level: CognitiveLevel;
  levelLabel: string;
  mcqCorrect: number;
  mcqTotal: number;
  shortEarned: number;
  shortMax: number;
  masteryPercent: number;
  assessment: string;
}

export interface EssayMatrixRow {
  criterion: string;
  levelAchieved: string;
  earnedPoints: number;
  maxPoints: number;
  evidenceNote: string;
}

export interface LearningProgressPoint {
  skillLabel: string;
  previousScore: number;
  currentScore: number;
  delta: number;
  trend: 'up' | 'stable' | 'needs_focus';
  nextStepHint: string;
}

export interface GraduationExamReport {
  examId: string;
  examTitle: string;
  gradedAt: string;
  // 1. Detailed Scores (4.0 + 2.0 + 4.0 = 10.0 + MCQ bonus)
  scores: {
    docHieuTuLuan: number;
    docHieuTuLuanMax: 4.0;
    nlxh200: number;
    nlxh200Max: 2.0;
    nlvh600: number;
    nlvh600Max: 4.0;
    total10: number;
    mcqBonus10: number;
    mcqCorrectCount: number;
    mcqTotalCount: number;
    shortAnswerDetails: GraduationShortAnswerGrade[];
  };
  // 2. Strengths, Limitations & Sentence-Level Revisions
  analysis: {
    overallSummary: string;
    strengths: string[];
    limitations: string[];
    sentenceFixes: GraduationSentenceFix[];
  };
  // 3. Official MOET Rubric Table for 200-word Paragraph & 600-word Essay
  rubricTable: GraduationRubricCriterion[];
  // 4. Detailed Matrices (Reading Comprehension by level + NLXH + NLVH)
  matrices: {
    docHieuCognitiveMatrix: CognitiveMatrixRow[];
    nlxhMatrix: EssayMatrixRow[];
    nlvhMatrix: EssayMatrixRow[];
  };
  // 5. Personal Learning Progression Matrix
  learningProgressMatrix: LearningProgressPoint[];
}

export type SkillCategory = 'DocHieuTN' | 'DocHieuTL' | 'NLXH' | 'NLVH' | 'DGNL' | 'Game';

export interface RubricCriterionScore {
  name: string;
  score: number;
  maxScore: number;
  comment: string;
}

export interface SubmissionRecord {
  id: string;
  studentId: string;
  title: string;
  category: SkillCategory;
  submittedAt: string;
  score10: number;
  score4?: number;
  xpEarned: number;
  aiSummary: string;
  rubricBreakdown: RubricCriterionScore[];
  weakTopics?: string[];
  loiSaiChinh?: string;
}

export interface StudentLeaderboardEntry {
  id: string;
  username?: string;
  fullName: string;
  className: string;
  grade: GradeLevel;
  xp: number;
  tbDocHieuTN: number;
  tbDocHieuTL: number;
  tbNLXH: number;
  tbNLVH: number;
  tbDGNL: number;
  tbGame: number;
  avgScore: number;
  completedCount: number;
  weakestSkill: string;
  lastActive?: string;
  isCurrentUser?: boolean;
}

export interface AuthSession {
  token: string;
  role: 'student' | 'teacher';
  userId: string;
  username: string;
  fullName: string;
  className?: string;
  grade?: GradeLevel;
}

export interface TrucXinhStage {
  id: string;
  grade: GradeLevel;
  title: string;
  secretAnswer: string;
  secretAliases: string[];
  artworkTheme: 'tay_tien' | 'dam_san' | 'trong_loi_me_hat' | 'truyen_kieu';
  artworkCaption: string;
  pairs: { id: string; left: string; right: string }[];
}

export interface DoanChuItem {
  id: string;
  grade: GradeLevel;
  keyword: string;
  clue: string;
  quote: string;
  knowledgeCard: string;
}

export interface GhepCapSet {
  id: string;
  grade: GradeLevel;
  title: string;
  pairs: { id: string; left: string; right: string }[];
}

export interface AppStatePayload {
  currentUser: StudentLeaderboardEntry;
  leaderboard: StudentLeaderboardEntry[];
  literatureExams: LiteratureExam[];
  dgnlExams: DgnlExam[];
  submissions: SubmissionRecord[];
  allSubmissionsCount?: number;
  teacherSetupRequired: boolean;
}
