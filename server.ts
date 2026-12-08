import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import mammoth from 'mammoth';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_DGNL_EXAMS,
  INITIAL_LEADERBOARD,
  INITIAL_LITERATURE_EXAMS,
  INITIAL_SUBMISSIONS,
} from './src/data/curriculumData.ts';
import { enhanceGraduationExam } from './src/data/graduationExamDefaults.ts';
import type {
  AuthSession,
  CognitiveLevel,
  CognitiveMatrixRow,
  DgnlExam,
  DifficultyLevel,
  EssayMatrixRow,
  ExamSection,
  GradeLevel,
  GraduationExamReport,
  GraduationRubricCriterion,
  GraduationSentenceFix,
  GraduationShortAnswerGrade,
  LearningProgressPoint,
  LiteratureExam,
  SkillCategory,
  StudentLeaderboardEntry,
  SubmissionRecord,
} from './src/types/app.ts';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.1-flash-lite';
const FAST_CHAT_MODEL = 'gemini-2.5-flash';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('504') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('overloaded') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripJsonFences(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  const stripped = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return stripped || '{}';
}

type GenerateParams = Omit<Parameters<typeof ai.models.generateContent>[0], 'model'>;

async function generateContentWithRetry(params: GenerateParams) {
  const modelsToTry = [MODEL_NAME, FALLBACK_MODEL_NAME, FAST_CHAT_MODEL];
  let lastError: unknown;

  for (const model of modelsToTry) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model,
        });
      } catch (err) {
        lastError = err;
        if (!isTransientGeminiError(err)) {
          throw err;
        }
        if (attempt < maxAttempts) {
          await sleep(500 * attempt);
        }
      }
    }
  }

  throw lastError;
}

async function generateJsonWithRetry<T = Record<string, unknown>>(params: GenerateParams): Promise<T> {
  const modelsToTry = [MODEL_NAME, FALLBACK_MODEL_NAME, FAST_CHAT_MODEL];
  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          ...params,
          model,
        });
        const cleaned = stripJsonFences(res.text);
        return JSON.parse(cleaned) as T;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isRetryable =
          isTransientGeminiError(err) ||
          err instanceof SyntaxError ||
          msg.includes('JSON') ||
          msg.includes('Unexpected');
        if (!isRetryable) {
          throw err;
        }
        await sleep(550 * attempt);
      }
    }
  }

  throw lastError;
}

async function generateFastChat(params: {
  contents: GenerateParams['contents'];
  systemInstruction: string;
}) {
  try {
    return await ai.models.generateContent({
      model: FAST_CHAT_MODEL,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const shouldFallback =
      isTransientGeminiError(err) ||
      msg.includes('404') ||
      msg.includes('NOT_FOUND') ||
      msg.includes('not found') ||
      msg.includes('INVALID_ARGUMENT');
    if (!shouldFallback) throw err;
    return await ai.models.generateContent({
      model: FALLBACK_MODEL_NAME,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
  }
}

async function generateFastChatStream(params: {
  contents: GenerateParams['contents'];
  systemInstruction: string;
}) {
  try {
    return await ai.models.generateContentStream({
      model: FAST_CHAT_MODEL,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const shouldFallback =
      isTransientGeminiError(err) ||
      msg.includes('404') ||
      msg.includes('NOT_FOUND') ||
      msg.includes('not found') ||
      msg.includes('INVALID_ARGUMENT');
    if (!shouldFallback) throw err;
    return await ai.models.generateContentStream({
      model: FALLBACK_MODEL_NAME,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

// =========================================================================
// SECURE PASSWORD HASHING & SERVER-SIDE BEARER SESSIONS
// =========================================================================
interface HashedSecret {
  salt: string;
  hash: string;
}

interface StoredStudentAccount {
  userId: string;
  username: string;
  password: HashedSecret;
}

interface StoredTeacherAccount {
  username: string;
  fullName: string;
  password: HashedSecret;
}

function hashPassword(plain: string): HashedSecret {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(plain: string, secret: HashedSecret): boolean {
  const candidate = crypto.scryptSync(plain, secret.salt, 64);
  const expected = Buffer.from(secret.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

// Teacher accounts: seeded with precomputed salted scrypt hashes + optional process.env credentials
const teacherAccounts = new Map<string, StoredTeacherAccount>([
  [
    'quanglong',
    {
      username: 'quanglong',
      fullName: 'Thầy Quang Long',
      password: {
        salt: 'a95bcfc9d21977095799437fffc0dc95',
        hash: '70e32b429178fe2fdd148959a5fd9dfc91884324b24b4531ad71a230aac4db12a2b5e212cbb7dd50dd32e64b7561911d8c7aa7a7756ba0c5c6e6372f8241ebf0',
      },
    },
  ],
  [
    'admin',
    {
      username: 'admin',
      fullName: 'Quản trị viên Admin',
      password: {
        salt: '5c4601efd14dde696c9a2cba0d2aa42c',
        hash: '39404f51e2fe37260c9c1b519a07296d682aef898dcb5cfc5b351fa7529e44603d8740ba228a09be42cb2988b015fe23d7f92da94ab345a3eeb661105ee9b7eb',
      },
    },
  ],
]);

if (process.env.TEACHER_PASSWORD && process.env.TEACHER_PASSWORD.trim().length >= 6) {
  const envUser = (process.env.TEACHER_USERNAME || 'giaovien').trim().toLowerCase();
  teacherAccounts.set(envUser, {
    username: envUser,
    fullName: 'Giáo viên Ngữ văn THPT',
    password: hashPassword(process.env.TEACHER_PASSWORD.trim()),
  });
}

const studentAccounts = new Map<string, StoredStudentAccount>();
const sessions = new Map<string, AuthSession>();

function issueSession(sessionData: Omit<AuthSession, 'token'>): AuthSession {
  const token = crypto.randomBytes(32).toString('hex');
  const full: AuthSession = { token, ...sessionData };
  sessions.set(token, full);
  return full;
}

function getSessionFromReq(req: Request): AuthSession | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  return sessions.get(token) ?? null;
}

function requireTeacher(req: Request, res: Response): AuthSession | null {
  const session = getSessionFromReq(req);
  if (!session || session.role !== 'teacher') {
    res.status(401).json({ error: 'Yêu cầu đăng nhập tài khoản Giáo viên để thực hiện thao tác này.' });
    return null;
  }
  return session;
}

// =========================================================================
// IN-MEMORY APPLICATION STATE
// =========================================================================
let leaderboard: StudentLeaderboardEntry[] = structuredClone(INITIAL_LEADERBOARD);
let literatureExams: LiteratureExam[] = structuredClone(INITIAL_LITERATURE_EXAMS);
let dgnlExams: DgnlExam[] = structuredClone(INITIAL_DGNL_EXAMS);
let submissions: SubmissionRecord[] = structuredClone(INITIAL_SUBMISSIONS);
const syncedDriveFileIds = new Set<string>();

function computeWeakestSkill(student: StudentLeaderboardEntry): string {
  const skills: Array<{ label: string; score: number }> = [
    { label: 'Đọc hiểu Trắc nghiệm', score: student.tbDocHieuTN },
    { label: 'Đọc hiểu Tự luận', score: student.tbDocHieuTL },
    { label: 'Viết NLXH', score: student.tbNLXH },
    { label: 'Viết NLVH', score: student.tbNLVH },
    { label: 'Bài thi đánh giá năng lực quốc gia', score: student.tbDGNL },
  ];
  const nonZero = skills.filter((s) => s.score > 0);
  if (nonZero.length === 0) return 'Chưa có bài làm — hãy bắt đầu luyện tập';
  nonZero.sort((a, b) => a.score - b.score);
  return `${nonZero[0].label} (${nonZero[0].score.toFixed(1)}đ)`;
}

function sortLeaderboard() {
  leaderboard.sort((a, b) => b.xp - a.xp);
}
sortLeaderboard();

function readRubricFile(essayType: 'NLXH' | 'NLVH'): string {
  const filename = essayType === 'NLXH' ? 'rubric_nlxh.md' : 'rubric_nlvh.md';
  const filePath = path.resolve(ROOT_DIR, 'config', 'skills', filename);
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf-8');
  }
  return '';
}

function getGeminiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || !process.env.GEMINI_API_KEY) {
    return {
      status: 400,
      message: 'Chưa cấu hình hoặc khóa GEMINI_API_KEY chưa hợp lệ. Vui lòng kiểm tra trong Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Hệ thống AI đang chạm giới hạn lượt gọi. Vui lòng thử lại sau ít giây.',
    };
  }
  if (isTransientGeminiError(err)) {
    return {
      status: 503,
      message: 'Máy chủ AI đang có lượng truy cập cao tạm thời (503). Vui lòng bấm thử lại sau vài giây.',
    };
  }
  return {
    status: 500,
    message: `Lỗi kết nối AI: ${msg}`,
  };
}

function sanitizeCsvField(val: string | number): string {
  const str = String(val ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

function normalizeGrade(val: unknown): GradeLevel {
  const str = String(val ?? '').trim();
  if (str === '11' || str === '12') return str;
  return '10';
}

function getActiveStudentForReq(req: Request): StudentLeaderboardEntry {
  const session = getSessionFromReq(req);
  if (session && session.role === 'student') {
    const found = leaderboard.find((s) => s.id === session.userId);
    if (found) return found;
  }
  return leaderboard.find((s) => s.isCurrentUser) ?? leaderboard[0];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // =========================================================================
  // AUTHENTICATION ROUTES
  // =========================================================================
  app.get('/api/auth/me', (req, res) => {
    const session = getSessionFromReq(req);
    res.json({
      session,
      teacherSetupRequired: teacherAccounts.size === 0,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const { username, password, fullName, className, grade } = req.body ?? {};
    const cleanUser = typeof username === 'string' ? username.trim().toLowerCase() : '';
    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanClass = typeof className === 'string' ? className.trim().toUpperCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUser)) {
      res.status(400).json({ error: 'Tên đăng nhập gồm 3–32 ký tự chữ thường, số hoặc dấu . _ -.' });
      return;
    }
    if (cleanPass.length < 6 || cleanPass.length > 128) {
      res.status(400).json({ error: 'Mật khẩu phải từ 6 ký tự trở lên.' });
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 80) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên học sinh hợp lệ.' });
      return;
    }
    if (studentAccounts.has(cleanUser) || leaderboard.some((s) => s.username === cleanUser)) {
      res.status(409).json({ error: 'Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên khác.' });
      return;
    }

    const gradeVal = normalizeGrade(grade);
    const userId = `stu-${Date.now()}`;
    const newStudent: StudentLeaderboardEntry = {
      id: userId,
      username: cleanUser,
      fullName: cleanName,
      className: cleanClass || `${gradeVal}A1`,
      grade: gradeVal,
      xp: 100,
      tbDocHieuTN: 0,
      tbDocHieuTL: 0,
      tbNLXH: 0,
      tbNLVH: 0,
      tbDGNL: 0,
      tbGame: 0,
      avgScore: 0,
      completedCount: 0,
      weakestSkill: 'Chưa có bài làm — hãy bắt đầu luyện tập',
      lastActive: new Date().toISOString().slice(0, 10),
    };

    studentAccounts.set(cleanUser, {
      userId,
      username: cleanUser,
      password: hashPassword(cleanPass),
    });
    leaderboard.push(newStudent);
    sortLeaderboard();

    const session = issueSession({
      role: 'student',
      userId,
      username: cleanUser,
      fullName: cleanName,
      className: newStudent.className,
      grade: gradeVal,
    });

    res.status(201).json({ session, student: newStudent });
  });

  app.post('/api/auth/teacher-setup', (req, res) => {
    if (teacherAccounts.size > 0) {
      res.status(409).json({ error: 'Tài khoản Giáo viên đã được thiết lập trước đó. Vui lòng đăng nhập.' });
      return;
    }
    const { username, password, fullName } = req.body ?? {};
    const cleanUser = typeof username === 'string' && username.trim() ? username.trim().toLowerCase() : 'giaovien';
    const cleanPass = typeof password === 'string' ? password : '';
    const cleanName = typeof fullName === 'string' && fullName.trim() ? fullName.trim().slice(0, 80) : 'Giáo viên Ngữ văn THPT';

    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUser)) {
      res.status(400).json({ error: 'Tên đăng nhập giáo viên không hợp lệ (3–32 ký tự không dấu).' });
      return;
    }
    if (cleanPass.length < 6 || cleanPass.length > 128) {
      res.status(400).json({ error: 'Mật khẩu Giáo viên phải có ít nhất 6 ký tự.' });
      return;
    }

    teacherAccounts.set(cleanUser, {
      username: cleanUser,
      fullName: cleanName,
      password: hashPassword(cleanPass),
    });

    const session = issueSession({
      role: 'teacher',
      userId: `teacher-${cleanUser}`,
      username: cleanUser,
      fullName: cleanName,
    });

    res.status(201).json({ session, teacherSetupRequired: false });
  });

  app.post('/api/auth/login', (req, res) => {
    const { role, username, password } = req.body ?? {};
    const cleanUser = typeof username === 'string' ? username.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (!cleanUser || !cleanPass) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' });
      return;
    }

    if (role === 'teacher') {
      const teacherAcc = teacherAccounts.get(cleanUser);
      if (!teacherAcc || !verifyPassword(cleanPass, teacherAcc.password)) {
        res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu Giáo viên.' });
        return;
      }
      const session = issueSession({
        role: 'teacher',
        userId: `teacher-${teacherAcc.username}`,
        username: teacherAcc.username,
        fullName: teacherAcc.fullName,
      });
      res.json({ session });
      return;
    }

    const account = studentAccounts.get(cleanUser);
    if (!account || !verifyPassword(cleanPass, account.password)) {
      res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu học sinh. Nếu bạn chưa có tài khoản, hãy chọn Đăng ký.' });
      return;
    }

    const student = leaderboard.find((s) => s.id === account.userId);
    if (!student) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ học sinh.' });
      return;
    }

    const session = issueSession({
      role: 'student',
      userId: student.id,
      username: account.username,
      fullName: student.fullName,
      className: student.className,
      grade: student.grade,
    });

    res.json({ session, student });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      sessions.delete(auth.slice(7).trim());
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // 1. HYDRATE FULL APPLICATION STATE
  // =========================================================================
  app.get('/api/state', (req, res) => {
    sortLeaderboard();
    const activeStudent = getActiveStudentForReq(req);
    const sortedDgnl = [...dgnlExams].sort((a, b) =>
      b.ngay_cap_nhat.localeCompare(a.ngay_cap_nhat),
    );
    const studentSubs = submissions.filter((sub) => sub.studentId === activeStudent.id);
    res.json({
      currentUser: activeStudent,
      leaderboard: leaderboard.map((entry) => ({
        ...entry,
        isCurrentUser: entry.id === activeStudent.id,
      })),
      literatureExams,
      dgnlExams: sortedDgnl,
      submissions: studentSubs,
      allSubmissionsCount: submissions.length,
      teacherSetupRequired: teacherAccounts.size === 0,
    });
  });

  // 2. Record student submission and recalculate XP, completedCount, skill averages & weakest skill
  app.post('/api/submissions', (req, res) => {
    const {
      title,
      category,
      score10,
      score4,
      xpEarned,
      aiSummary,
      rubricBreakdown,
      weakTopics,
      loi_sai_chinh,
      loiSaiChinh,
    } = req.body ?? {};
    const validCategories: SkillCategory[] = ['DocHieuTN', 'DocHieuTL', 'NLXH', 'NLVH', 'DGNL', 'Game'];
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      !validCategories.includes(category) ||
      typeof score10 !== 'number' ||
      Number.isNaN(score10)
    ) {
      res.status(400).json({ error: 'Dữ liệu bài nộp không hợp lệ.' });
      return;
    }

    const activeStudent = getActiveStudentForReq(req);
    if (!activeStudent) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ học sinh.' });
      return;
    }

    const clampedScore = Math.max(0, Math.min(10, Number(score10.toFixed(2))));
    const xpGain = Math.max(20, Math.min(500, Math.round(Number(xpEarned) || clampedScore * 20)));
    const today = new Date().toISOString().slice(0, 10);
    const mainWeakness =
      typeof loi_sai_chinh === 'string' && loi_sai_chinh.trim()
        ? loi_sai_chinh.trim().slice(0, 160)
        : typeof loiSaiChinh === 'string' && loiSaiChinh.trim()
          ? loiSaiChinh.trim().slice(0, 160)
          : undefined;

    const newSub: SubmissionRecord = {
      id: `sub-${Date.now()}`,
      studentId: activeStudent.id,
      title: title.trim().slice(0, 140),
      category,
      submittedAt: today,
      score10: clampedScore,
      score4: typeof score4 === 'number' ? Number(score4.toFixed(2)) : undefined,
      xpEarned: xpGain,
      aiSummary: typeof aiSummary === 'string' ? aiSummary.slice(0, 800) : 'Đã ghi nhận kết quả.',
      rubricBreakdown: Array.isArray(rubricBreakdown) ? rubricBreakdown.slice(0, 6) : [],
      weakTopics: Array.isArray(weakTopics) ? weakTopics.slice(0, 4).map(String) : undefined,
      loiSaiChinh: mainWeakness,
    };

    submissions = [newSub, ...submissions];
    activeStudent.xp += xpGain;
    activeStudent.completedCount += 1;
    activeStudent.lastActive = today;

    const blend = (prev: number, next: number) =>
      prev <= 0 ? next : Number(((prev + next) / 2).toFixed(2));

    if (category === 'DocHieuTN') {
      activeStudent.tbDocHieuTN = blend(activeStudent.tbDocHieuTN, clampedScore);
    } else if (category === 'DocHieuTL') {
      activeStudent.tbDocHieuTL = blend(activeStudent.tbDocHieuTL, clampedScore);
    } else if (category === 'NLXH') {
      activeStudent.tbNLXH = blend(activeStudent.tbNLXH, clampedScore);
    } else if (category === 'NLVH') {
      activeStudent.tbNLVH = blend(activeStudent.tbNLVH, clampedScore);
    } else if (category === 'DGNL') {
      activeStudent.tbDGNL = blend(activeStudent.tbDGNL, clampedScore);
    } else if (category === 'Game') {
      activeStudent.tbGame = blend(activeStudent.tbGame, clampedScore);
    }

    const coreScores = [
      activeStudent.tbDocHieuTN,
      activeStudent.tbDocHieuTL,
      activeStudent.tbNLXH,
      activeStudent.tbNLVH,
    ].filter((v) => v > 0);
    activeStudent.avgScore =
      coreScores.length > 0
        ? Number((coreScores.reduce((a, b) => a + b, 0) / coreScores.length).toFixed(2))
        : clampedScore;

    activeStudent.weakestSkill = computeWeakestSkill(activeStudent);
    sortLeaderboard();

    res.json({
      submission: newSub,
      currentUser: activeStudent,
      leaderboard: leaderboard.map((entry) => ({
        ...entry,
        isCurrentUser: entry.id === activeStudent.id,
      })),
      submissions: submissions.filter((sub) => sub.studentId === activeStudent.id),
    });
  });

  // 3. AI Socratic Hint for Đánh giá năng lực single-question mode (Fast Gemini 2.5 Flash)
  app.post('/api/ai/dgnl-hint', async (req, res) => {
    try {
      const { ngu_lieu, cau_hoi, selectedOption, selectedText, correctKey } = req.body ?? {};
      if (typeof cau_hoi !== 'string' || !cau_hoi.trim()) {
        res.status(400).json({ error: 'Thiếu nội dung câu hỏi.' });
        return;
      }

      const response = await generateFastChat({
        contents: `Ngữ liệu: ${String(ngu_lieu || '').slice(0, 1500)}
Câu hỏi: ${cau_hoi.slice(0, 500)}
Học sinh vừa chọn sai đáp án ${String(selectedOption || '')}: "${String(selectedText || '')}".
(Đáp án đúng là ${String(correctKey || '')} — TUYỆT ĐỐI KHÔNG ĐƯỢC TIẾT LỘ đáp án đúng hay chữ cái đáp án đúng).
Hãy viết 1 gợi ý tư duy ngắn gọn (2–3 câu tiếng Việt) định hướng học sinh tự suy luận lại.`,
        systemInstruction:
          'Bạn là gia sư Ngữ văn THPT tận tâm. Khi học sinh làm sai câu hỏi Bài thi đánh giá năng lực quốc gia, chỉ đặt câu hỏi gợi mở hoặc chỉ ra từ khóa mấu chốt trong ngữ liệu để học sinh tự tìm ra đáp án. Tuyệt đối không tiết lộ đáp án đúng.',
      });

      res.json({ hint: (response.text ?? '').trim() });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. AI Semantic Matching Relative Grading for Short-Answer Đọc hiểu Tự luận
  app.post('/api/ai/grade-short-answer', async (req, res) => {
    try {
      const { passage, question, teacherAnswerKey, maxPoints, studentAnswer } = req.body ?? {};
      if (typeof studentAnswer !== 'string' || studentAnswer.trim().length < 3) {
        res.status(400).json({ error: 'Vui lòng nhập câu trả lời trước khi chấm điểm.' });
        return;
      }

      const maxPts = typeof maxPoints === 'number' && maxPoints > 0 ? maxPoints : 1.0;

      const parsed = await generateJsonWithRetry<{
        ti_le_phu_hop: number;
        diem_dat: number;
        y_da_dung: string[];
        y_con_thieu: string[];
        goi_y_hoan_thien: string;
      }>({
        contents: `NGỮ LIỆU ĐẦY ĐỦ:\n${String(passage || '').slice(0, 4500)}\n\nCÂU HỎI (${maxPts} điểm):\n${String(question || '').slice(0, 600)}\n\nĐÁP ÁN CHUẨN CỦA GIÁO VIÊN:\n${String(teacherAnswerKey || '').slice(0, 1800)}\n\nBÀI LÀM CỦA HỌC SINH:\n${studentAnswer.slice(0, 2500)}`,
        config: {
          systemInstruction: `Bạn là giám khảo Ngữ văn THPT chuẩn GDPT 2018. Hãy đối chiếu toàn bộ NGỮ LIỆU, CÂU HỎI và ĐÁP ÁN CHUẨN để chấm bài của học sinh theo nguyên tắc ĐÁNH GIÁ TƯƠNG ĐỐI VỀ MẶT NGỮ NGHĨA (Semantic Matching). Chấp nhận diễn đạt khác, từ đồng nghĩa miễn hiểu đúng bản chất. Điểm tối đa là ${maxPts}. Trả về JSON chính xác.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ti_le_phu_hop: { type: Type.INTEGER },
              diem_dat: { type: Type.NUMBER },
              y_da_dung: { type: Type.ARRAY, items: { type: Type.STRING } },
              y_con_thieu: { type: Type.ARRAY, items: { type: Type.STRING } },
              goi_y_hoan_thien: { type: Type.STRING },
            },
            required: ['ti_le_phu_hop', 'diem_dat', 'y_da_dung', 'y_con_thieu', 'goi_y_hoan_thien'],
          },
        },
      });

      const clampedScore = Math.max(
        0,
        Math.min(maxPts, Math.round(Number(parsed.diem_dat || 0) * 4) / 4),
      );
      res.json({
        ...parsed,
        diem_dat: clampedScore,
        diem_toi_da: maxPts,
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. AI Rubric Grading for NLXH (2.0đ / 4.0đ) / NLVH (4.0đ) Essays
  app.post('/api/ai/grade-essay', async (req, res) => {
    try {
      const { essayType, prompt, passage, essayText, checklistCompletedCount, checklistTotal } = req.body ?? {};
      const typeVal: 'NLXH' | 'NLVH' = essayType === 'NLVH' ? 'NLVH' : 'NLXH';

      if (typeof essayText !== 'string' || essayText.trim().length < 40) {
        res.status(400).json({ error: 'Bài viết quá ngắn (tối thiểu 40 ký tự) để đánh giá theo Rubric.' });
        return;
      }

      const rubricMarkdown = readRubricFile(typeVal);
      const wordCount = essayText.trim().split(/\s+/).filter(Boolean).length;

      const parsed = await generateJsonWithRetry<{
        muc_I_noi_dung: { diem: number; muc_do: string; nhan_xet: string };
        muc_II_lap_luan: { diem: number; nhan_xet: string };
        muc_III_hinh_thuc: { diem: number; nhan_xet: string };
        tong_diem_4: number;
        diem_quy_doi_10: number;
        diem_manh: string[];
        cau_can_sua: Array<{ cau_trich_dan: string; loi_gap_phai: string; huong_tu_sua: string }>;
        nhan_xet_tong_quat: string;
      }>({
        contents: `${passage ? `NGỮ LIỆU ĐỀ BÀI:\n${String(passage).slice(0, 3500)}\n\n` : ''}ĐỀ BÀI (${typeVal}):\n${String(prompt || '').slice(0, 1200)}\n\nSỐ TỪ BÀI LÀM: ${wordCount} chữ (Checklist học sinh đã rà soát: ${Number(checklistCompletedCount || 0)}/${Number(checklistTotal || 8)}).\n\nBÀI LÀM CỦA HỌC SINH:\n${essayText.slice(0, 9000)}`,
        config: {
          systemInstruction: `Bạn là giám khảo Ngữ văn THPT chấm bài làm văn theo chuẩn RUBRIC 4.0 dưới đây:\n\n${rubricMarkdown}\n\nYÊU CẦU BẮT BUỘC:\n1. Chấm chính xác từng mục: muc_I_noi_dung (tối đa 2.5), muc_II_lap_luan (tối đa 0.75, đánh giá công thức Bằng chứng -> Phân tích -> Ý nghĩa), muc_III_hinh_thuc (tối đa 0.75, đánh giá bố cục, dung lượng ${typeVal === 'NLXH' ? '~200 chữ' : '~600 chữ'}, chính tả, diễn đạt).\n2. Tính tong_diem_4 = tổng 3 mục (0.0 đến 4.0) và diem_quy_doi_10 = (tong_diem_4 / 4.0) * 10.\n3. Trong mục cau_can_sua, TRÍCH DẪN NGUYÊN VĂN 2-3 câu cụ thể từ bài của học sinh đang mắc lỗi diễn đạt/lặp từ/thiếu liên kết/phân tích nông và chỉ rõ hướng tự sửa.\n4. TUYỆT ĐỐI KHÔNG viết lại toàn bài văn thay cho học sinh.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              muc_I_noi_dung: {
                type: Type.OBJECT,
                properties: {
                  diem: { type: Type.NUMBER },
                  muc_do: { type: Type.STRING },
                  nhan_xet: { type: Type.STRING },
                },
                required: ['diem', 'muc_do', 'nhan_xet'],
              },
              muc_II_lap_luan: {
                type: Type.OBJECT,
                properties: {
                  diem: { type: Type.NUMBER },
                  nhan_xet: { type: Type.STRING },
                },
                required: ['diem', 'nhan_xet'],
              },
              muc_III_hinh_thuc: {
                type: Type.OBJECT,
                properties: {
                  diem: { type: Type.NUMBER },
                  nhan_xet: { type: Type.STRING },
                },
                required: ['diem', 'nhan_xet'],
              },
              tong_diem_4: { type: Type.NUMBER },
              diem_quy_doi_10: { type: Type.NUMBER },
              diem_manh: { type: Type.ARRAY, items: { type: Type.STRING } },
              cau_can_sua: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    cau_trich_dan: { type: Type.STRING },
                    loi_gap_phai: { type: Type.STRING },
                    huong_tu_sua: { type: Type.STRING },
                  },
                  required: ['cau_trich_dan', 'loi_gap_phai', 'huong_tu_sua'],
                },
              },
              nhan_xet_tong_quat: { type: Type.STRING },
            },
            required: [
              'muc_I_noi_dung',
              'muc_II_lap_luan',
              'muc_III_hinh_thuc',
              'tong_diem_4',
              'diem_quy_doi_10',
              'diem_manh',
              'cau_can_sua',
              'nhan_xet_tong_quat',
            ],
          },
        },
      });

      res.json({
        ...parsed,
        muc_I_noi_dung: { ...parsed.muc_I_noi_dung, toi_da: 2.5 },
        muc_II_lap_luan: { ...parsed.muc_II_lap_luan, toi_da: 0.75 },
        muc_III_hinh_thuc: { ...parsed.muc_III_hinh_thuc, toi_da: 0.75 },
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. AI Socratic Writing Assistant (NLXH / NLVH) — Fast Gemini 2.5 Flash, NEVER writes a full essay
  app.post('/api/ai/socratic-chat', async (req, res) => {
    try {
      const { essayType, prompt, draftText, history, message, question } = req.body ?? {};
      const userQuestion = typeof message === 'string' && message.trim()
        ? message.trim()
        : typeof question === 'string'
          ? question.trim()
          : '';
      if (!userQuestion) {
        res.status(400).json({ error: 'Vui lòng nhập câu hỏi cho Gia sư AI.' });
        return;
      }
      const safeHistory = Array.isArray(history)
        ? history
            .filter((h: { role?: string; text?: string }) => typeof h?.text === 'string' && h.text.trim().length > 0)
            .slice(-8)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Học sinh' : 'Gia sư'}: ${String(h.text || '').slice(0, 500)}`)
            .join('\n')
        : '';

      const response = await generateFastChat({
        contents: `LOẠI BÀI: ${essayType === 'NLVH' ? 'Nghị luận Văn học (600 chữ)' : 'Nghị luận Xã hội (200 chữ)'}
ĐỀ BÀI: ${String(prompt || 'Bài viết nghị luận Ngữ văn THPT').slice(0, 1200)}
BẢN NHÁP HIỆN TẠI CỦA HỌC SINH (${String(draftText || '').trim().split(/\s+/).filter(Boolean).length} chữ):
${String(draftText || '(Học sinh chưa viết bản nháp)').slice(0, 2500)}

LỊCH SỬ TRAO ĐỔI GẦN ĐÂY:
${safeHistory || '(Chưa có)'}

CÂU HỎI MỚI CỦA HỌC SINH:
${userQuestion.slice(0, 900)}`,
        systemInstruction:
          'Bạn là Gia sư Ngữ văn THPT theo phương pháp Socratic. Nhiệm vụ: gợi mở ý tưởng, lập khung dàn ý ngắn gọn, đặt câu hỏi dẫn dắt, gợi ý dẫn chứng hoặc cách liên kết theo công thức Bằng chứng -> Phân tích -> Ý nghĩa. QUY TẮC TUYỆT ĐỐI: KHÔNG BAO GIỜ viết hộ toàn bộ bài văn mẫu hay đoạn văn hoàn chỉnh dài để học sinh chép. Trả lời tiếng Việt tự nhiên, ấm áp, trình bày rõ ràng trong 3–6 dòng.',
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({ error: 'Gia sư AI chưa thể tạo phản hồi lúc này. Vui lòng thử gửi lại câu hỏi.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 6b. "Thần Đèn Trợ lí Ngữ Văn" — High-speed SSE Streaming (<1s TTFB) with Gemini 2.5 Flash
  app.post('/api/ai/than-den-chat', async (req, res) => {
    try {
      const { message, history, context } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Hãy nhập câu hỏi để Thần Đèn gợi mở cho bạn nhé!' });
        return;
      }

      const safeHistory = Array.isArray(history)
        ? history
            .filter((h: { role?: string; text?: string }) => typeof h?.text === 'string' && h.text.trim().length > 0)
            .slice(-6)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Học sinh' : 'Thần Đèn'}: ${String(h.text || '').slice(0, 420)}`)
            .join('\n')
        : '';

      const ctxObj = (context && typeof context === 'object' ? context : {}) as Record<string, unknown>;
      const contextLines = [
        ctxObj.pageLabel ? `- Khu vực học tập: ${String(ctxObj.pageLabel).slice(0, 120)}` : '',
        ctxObj.examTitle ? `- Đề/Bài đang học: ${String(ctxObj.examTitle).slice(0, 180)}` : '',
        ctxObj.currentQuestion ? `- Câu hỏi đang xem: ${String(ctxObj.currentQuestion).slice(0, 500)}` : '',
        ctxObj.taskPrompt ? `- Yêu cầu bài viết/nhiệm vụ: ${String(ctxObj.taskPrompt).slice(0, 700)}` : '',
        ctxObj.passageExcerpt ? `- Trích đoạn ngữ liệu: ${String(ctxObj.passageExcerpt).slice(0, 1400)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const stream = await generateFastChatStream({
        contents: `NGỮ CẢNH HỌC TẬP HIỆN TẠI CỦA HỌC SINH:
${contextLines || '- Học sinh đang ôn tập Ngữ văn THPT chuẩn GDPT 2018.'}

LỊCH SỬ TRÒ CHUYỆN:
${safeHistory || '(Cuộc trò chuyện mới)'}

CÂU HỎI CỦA HỌC SINH:
${message.trim().slice(0, 900)}`,
        systemInstruction: `Bạn là "Thần Đèn Trợ lí Ngữ Văn" — trợ lý học tập thông thái, thân thiện và truyền cảm hứng cho học sinh THPT (GDPT 2018).
QUY TẮC SƯ PHẠM BẮT BUỘC (KHÔNG ĐƯỢC VI PHẠM):
1. CHỈ gợi mở hướng tư duy, giải thích thuật ngữ/khái niệm văn học (biện pháp tu từ, thể thơ, phương thức biểu đạt, phong cách ngôn ngữ, thao tác lập luận...), chỉ ra từ khóa/tín hiệu nghệ thuật trong ngữ liệu, hoặc hướng dẫn lập khung dàn ý.
2. TUYỆT ĐỐI KHÔNG cho đáp án trực tiếp của câu hỏi trắc nghiệm (A/B/C/D) hay đáp án hoàn chỉnh của câu tự luận.
3. TUYỆT ĐỐI KHÔNG viết hộ bài văn hoàn chỉnh hoặc đoạn văn mẫu dài để học sinh chép. Nếu học sinh nhờ "làm hộ bài", "cho đáp án luôn đi", hãy vui vẻ từ chối theo phong cách Thần Đèn và ngay lập tức đưa ra 2-3 gợi ý câu hỏi dẫn dắt để học sinh tự nghĩ ra.
4. Trả lời tiếng Việt ngắn gọn, rõ ý (khoảng 3–6 câu hoặc gạch đầu dòng dễ đọc), ấm áp và khích lệ.`,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      let fullText = '';
      try {
        for await (const chunk of stream) {
          const delta = chunk.text ?? '';
          if (delta) {
            fullText += delta;
            res.write(`data: ${JSON.stringify({ delta })}\n\n`);
          }
        }
        if (!fullText.trim()) {
          res.write(`data: ${JSON.stringify({ error: 'Thần Đèn chưa tạo được phản hồi, bạn hãy thử lại nhé!' })}\n\n`);
        } else {
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        }
      } catch (streamErr) {
        const { message: errMsg } = getGeminiErrorStatus(streamErr);
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
      } finally {
        res.end();
      }
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  // 7. NEW: AI Exam Designer (Student & Teacher) — GDPT 2018 Khối 10 / 11 / 12
  app.post('/api/ai/design-exam', async (req, res) => {
    try {
      const grade: GradeLevel = normalizeGrade(req.body?.grade);
      const section: ExamSection = ['DocHieu', 'NLXH', 'NLVH', 'DGNL'].includes(req.body?.section)
        ? req.body.section
        : 'DocHieu';
      const genre = typeof req.body?.genre === 'string' && req.body.genre.trim()
        ? req.body.genre.trim().slice(0, 120)
        : 'Thơ tự do';
      const difficulty: DifficultyLevel = ['CoBan', 'VanDung', 'NangCao'].includes(req.body?.difficulty)
        ? req.body.difficulty
        : 'VanDung';
      const includeMatrix = Boolean(req.body?.includeMatrix);

      const diffLabel =
        difficulty === 'CoBan'
          ? 'Cơ bản (Nhận biết & Thông hiểu)'
          : difficulty === 'NangCao'
            ? 'Nâng cao (Vận dụng cao & HSG)'
            : 'Vận dụng (Chuẩn kiểm tra định kì GDPT 2018)';

      if (section === 'DGNL') {
        const response = await generateContentWithRetry({
          contents: `Hãy thiết kế 1 đề luyện thi ĐGNL Ngữ văn chuẩn chương trình GDPT 2018 dành cho Khối ${grade}, tập trung dạng/chuyên đề "${genre}", mức độ: ${diffLabel}.
Gồm 6 câu hỏi mới hoàn toàn (ngữ liệu NGOÀI sách giáo khoa), có đủ đáp án đúng (A/B/C/D), goi_y_khi_sai (gợi mở tư duy KHÔNG tiết lộ đáp án) và giai_thich chi tiết.`,
          config: {
            systemInstruction:
              'Bạn là chuyên gia thiết kế đề thi ĐGNL Ngữ văn THPT GDPT 2018. Ngữ liệu phải sáng tạo hoặc ngoài SGK, giàu giá trị văn học, trả về JSON hợp lệ.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                ten_de: { type: Type.STRING },
                cau_hoi: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      dang_cau: { type: Type.STRING },
                      ngu_lieu: { type: Type.STRING },
                      cau_hoi: { type: Type.STRING },
                      lua_chon: {
                        type: Type.OBJECT,
                        properties: {
                          A: { type: Type.STRING },
                          B: { type: Type.STRING },
                          C: { type: Type.STRING },
                          D: { type: Type.STRING },
                        },
                        required: ['A', 'B', 'C', 'D'],
                      },
                      dap_an_dung: { type: Type.STRING },
                      goi_y_khi_sai: { type: Type.STRING },
                      giai_thich: { type: Type.STRING },
                    },
                    required: [
                      'id',
                      'dang_cau',
                      'ngu_lieu',
                      'cau_hoi',
                      'lua_chon',
                      'dap_an_dung',
                      'goi_y_khi_sai',
                      'giai_thich',
                    ],
                  },
                },
              },
              required: ['ten_de', 'cau_hoi'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        const dgnlExam: DgnlExam = {
          id: `dgnl-design-${Date.now()}`,
          grade,
          ten_de: parsed.ten_de || `Đề ĐGNL Khối ${grade} — ${genre}`,
          nguon: 'AI_TuTao',
          ngay_cap_nhat: new Date().toISOString().slice(0, 10),
          isNew: true,
          cau_hoi: Array.isArray(parsed.cau_hoi) ? parsed.cau_hoi : [],
        };
        res.json({ examKind: 'DGNL', dgnlExam });
        return;
      }

      const essayType: 'NLXH' | 'NLVH' = section === 'NLXH' ? 'NLXH' : 'NLVH';
      const response = await generateContentWithRetry({
        contents: `Hãy thiết kế 1 ĐỀ KIỂM TRA NGỮ VĂN HOÀN CHỈNH chuẩn chương trình GDPT 2018:
- Khối lớp: Khối ${grade}
- Trọng tâm: ${section === 'DocHieu' ? 'Đọc hiểu + Viết' : section === 'NLXH' ? 'Nghị luận xã hội' : 'Nghị luận văn học'}
- Thể loại / Dạng bài: ${genre}
- Mức độ: ${diffLabel}
- YÊU CẦU: Ngữ liệu mới hoàn toàn NGOÀI sách giáo khoa (đoạn thơ/truyện/văn bản nghị luận đặc sắc, có nguồn trích rõ ràng), 4 câu Trắc nghiệm Đọc hiểu (có giải thích), 2 câu Tự luận Đọc hiểu (có đáp án chuẩn của giáo viên & hướng dẫn chấm chi tiết), và 1 đề Viết ${essayType} (~600 chữ, 4.0 điểm, có 4 ý chính trong hướng dẫn chấm).${includeMatrix ? '\n- Bổ sung trường matrixNotes ghi rõ Ma trận đặc tả (Nhận biết / Thông hiểu / Vận dụng) & Thang điểm chi tiết 10.0 cho giáo viên in giấy.' : ''}`,
        config: {
          systemInstruction:
            'Bạn là chuyên gia khảo thí Ngữ văn THPT chuẩn GDPT 2018. Luôn chọn ngữ liệu ngoài SGK trong sáng, giàu tính thẩm mĩ. Trả về JSON đúng schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              passageTitle: { type: Type.STRING },
              passageText: { type: Type.STRING },
              passageFootnote: { type: Type.STRING },
              mcqQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    question: { type: Type.STRING },
                    optionA: { type: Type.STRING },
                    optionB: { type: Type.STRING },
                    optionC: { type: Type.STRING },
                    optionD: { type: Type.STRING },
                    correctKey: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['number', 'question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctKey', 'explanation'],
                },
              },
              shortAnswerQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    question: { type: Type.STRING },
                    maxPoints: { type: Type.NUMBER },
                    teacherAnswerKey: { type: Type.STRING },
                    scoringGuide: { type: Type.STRING },
                  },
                  required: ['number', 'question', 'maxPoints', 'teacherAnswerKey', 'scoringGuide'],
                },
              },
              essayTitle: { type: Type.STRING },
              essayPrompt: { type: Type.STRING },
              essayKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              matrixNotes: { type: Type.STRING },
            },
            required: [
              'title',
              'passageTitle',
              'passageText',
              'mcqQuestions',
              'shortAnswerQuestions',
              'essayTitle',
              'essayPrompt',
              'essayKeyPoints',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const nowId = Date.now();
      const litExam: LiteratureExam = {
        id: `exam-ai-${grade}-${nowId}`,
        grade,
        title: parsed.title || `Đề AI Khối ${grade} — ${genre}`,
        genre: `${genre} · ${essayType}`,
        sourceLabel: `AI Thiết kế đề chuẩn GDPT 2018 (Khối ${grade} · ${diffLabel.split(' ')[0]})`,
        passageTitle: parsed.passageTitle || genre,
        passageText: parsed.passageText || '',
        passageFootnote: parsed.passageFootnote || `Ngữ liệu mở ngoài SGK — Khối ${grade}.`,
        mcqQuestions: Array.isArray(parsed.mcqQuestions)
          ? parsed.mcqQuestions.map((q: Record<string, unknown>, idx: number) => {
              const ck = String(q.correctKey || 'A').trim().toUpperCase();
              const validKey: 'A' | 'B' | 'C' | 'D' = ['A', 'B', 'C', 'D'].includes(ck)
                ? (ck as 'A' | 'B' | 'C' | 'D')
                : 'A';
              return {
                id: `ai-mcq-${nowId}-${idx}`,
                number: Number(q.number) || idx + 1,
                question: String(q.question || ''),
                options: [
                  { key: 'A' as const, text: String(q.optionA || '') },
                  { key: 'B' as const, text: String(q.optionB || '') },
                  { key: 'C' as const, text: String(q.optionC || '') },
                  { key: 'D' as const, text: String(q.optionD || '') },
                ],
                correctKey: validKey,
                points: 0.5,
                explanation: String(q.explanation || ''),
              };
            })
          : [],
        shortAnswerQuestions: Array.isArray(parsed.shortAnswerQuestions)
          ? parsed.shortAnswerQuestions.map((q: Record<string, unknown>, idx: number) => ({
              id: `ai-sa-${nowId}-${idx}`,
              number: Number(q.number) || idx + 5,
              question: String(q.question || ''),
              maxPoints: Number(q.maxPoints) || 1.0,
              teacherAnswerKey: String(q.teacherAnswerKey || ''),
              scoringGuide: String(q.scoringGuide || ''),
            }))
          : [],
        essayPrompt: {
          id: `ai-essay-${nowId}`,
          type: essayType,
          title: String(parsed.essayTitle || `Bài viết ${essayType}`),
          prompt: String(parsed.essayPrompt || ''),
          maxPoints: 4.0,
          keyPoints: Array.isArray(parsed.essayKeyPoints) ? parsed.essayKeyPoints.map(String) : [],
        },
        updatedAt: new Date().toISOString().slice(0, 10),
        isNew: true,
        matrixNotes: typeof parsed.matrixNotes === 'string' ? parsed.matrixNotes : undefined,
      };

      res.json({ examKind: 'Literature', literatureExam: litExam });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 8. NEW: AI Literary Game Generator (Đoán Chữ / Ghép Cặp)
  app.post('/api/ai/generate-game', async (req, res) => {
    try {
      const grade: GradeLevel = normalizeGrade(req.body?.grade);
      const gameType = req.body?.gameType === 'GhepCap' ? 'GhepCap' : 'DoanChu';

      if (gameType === 'DoanChu') {
        const response = await generateContentWithRetry({
          contents: `Hãy tạo 5 câu hỏi trò chơi "Đoán Chữ Văn Học" mới hoàn toàn cho học sinh Ngữ văn Khối ${grade} (GDPT 2018).
Quy tắc:
- keyword: từ khóa văn học IN HOA KHÔNG DẤU (tối đa 14 ký tự kể cả dấu cách, ví dụ: "AN DU", "LUC BAT", "HOAN DU", "BI TRANG").
- clue: gợi ý kiến thức ngắn gọn dễ hiểu.
- quote: 1 câu thơ hoặc câu văn trích dẫn gợi nhớ.
- knowledgeCard: thẻ giải mã kiến thức 2 câu súc tích giúp học sinh ghi nhớ.`,
          config: {
            systemInstruction: 'Bạn là giáo viên Ngữ văn sáng tạo trò chơi học tập. Trả về JSON đúng schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      keyword: { type: Type.STRING },
                      clue: { type: Type.STRING },
                      quote: { type: Type.STRING },
                      knowledgeCard: { type: Type.STRING },
                    },
                    required: ['keyword', 'clue', 'quote', 'knowledgeCard'],
                  },
                },
              },
              required: ['items'],
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '{}').trim());
        const items = Array.isArray(parsed.items)
          ? parsed.items.map((it: Record<string, unknown>, idx: number) => ({
              id: `dc-ai-${Date.now()}-${idx}`,
              grade,
              keyword: String(it.keyword || 'VAN HOC')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/đ/gi, 'D')
                .toUpperCase()
                .replace(/[^A-Z ]/g, '')
                .trim(),
              clue: String(it.clue || ''),
              quote: String(it.quote || ''),
              knowledgeCard: String(it.knowledgeCard || ''),
            }))
          : [];
        res.json({ gameType: 'DoanChu', items });
        return;
      }

      const response = await generateContentWithRetry({
        contents: `Hãy tạo 1 bộ "Ghép Cặp Chữ Tốc Độ" gồm đúng 6 cặp kiến thức Ngữ văn Khối ${grade} (GDPT 2018): Tác giả – Tác phẩm hoặc Biện pháp tu từ – Tác dụng/Ví dụ. Mỗi vế ngắn gọn dưới 45 ký tự.`,
        config: {
          systemInstruction: 'Bạn là giáo viên Ngữ văn thiết kế mini-game ôn tập. Trả về JSON đúng schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              pairs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    left: { type: Type.STRING },
                    right: { type: Type.STRING },
                  },
                  required: ['left', 'right'],
                },
              },
            },
            required: ['title', 'pairs'],
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      const nowId = Date.now();
      const set = {
        id: `gc-ai-${nowId}`,
        grade,
        title: String(parsed.title || `AI Tạo mới · Khối ${grade}`),
        pairs: Array.isArray(parsed.pairs)
          ? parsed.pairs.slice(0, 6).map((p: Record<string, unknown>, idx: number) => ({
              id: `p-${nowId}-${idx}`,
              left: String(p.left || ''),
              right: String(p.right || ''),
            }))
          : [],
      };
      res.json({ gameType: 'GhepCap', set });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // TEACHER PORTAL ROUTES (PROTECTED BY TEACHER BEARER SESSION)
  // =========================================================================

  // 9. Teacher Portal: Inspect individual student details & submission history
  app.get('/api/teacher/students/:id', (req, res) => {
    if (!requireTeacher(req, res)) return;
    const student = leaderboard.find((s) => s.id === req.params.id);
    if (!student) {
      res.status(404).json({ error: 'Không tìm thấy học sinh.' });
      return;
    }
    const studentSubs = submissions.filter((sub) => sub.studentId === student.id);
    res.json({ student, submissions: studentSubs });
  });

  // 10. Teacher Portal: Parse uploaded .docx/.pdf/.txt or pasted text -> Auto-detect Grade (10/11/12) & Exam Type (Literature OR DGNL)
  app.post('/api/teacher/parse-exam', (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '');
    if (contentType.includes('multipart/form-data')) {
      upload.single('file')(req, res, next);
      return;
    }
    next();
  }, async (req, res) => {
    if (!requireTeacher(req, res)) return;
    try {
      const pastedText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
      const pdfBase64Raw = typeof req.body?.pdfBase64 === 'string' ? req.body.pdfBase64.trim() : '';
      const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : '';
      const examTitle = typeof req.body?.examTitle === 'string' ? req.body.examTitle.trim() : '';
      const targetMode = req.body?.targetMode === 'Literature' ? 'Literature' : req.body?.targetMode === 'DGNL' ? 'DGNL' : 'Auto';
      const file = req.file;

      if (!file && !pastedText && !pdfBase64Raw) {
        res.status(400).json({ error: 'Vui lòng tải file (.docx, .pdf, .txt) hoặc dán nội dung văn bản đề thi.' });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (file) {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ext === '.pdf' || file.mimetype === 'application/pdf') {
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: file.buffer.toString('base64'),
            },
          });
        } else if (
          ext === '.docx' ||
          file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          const result = await mammoth.extractRawText({ buffer: file.buffer });
          const extracted = (result.value || '').trim();
          if (!extracted) {
            res.status(400).json({ error: 'File .docx không trích xuất được văn bản (có thể chỉ chứa hình ảnh).' });
            return;
          }
          parts.push({ text: extracted.slice(0, 40000) });
        } else if (ext === '.txt') {
          parts.push({ text: file.buffer.toString('utf-8').slice(0, 40000) });
        } else {
          res.status(400).json({ error: 'Chỉ hỗ trợ định dạng .pdf, .docx hoặc .txt.' });
          return;
        }
      }

      if (pdfBase64Raw) {
        const cleanedBase64 = pdfBase64Raw.replace(/^data:[^;]+;base64,/, '').trim();
        if (!cleanedBase64) {
          res.status(400).json({ error: 'Dữ liệu PDF base64 không hợp lệ.' });
          return;
        }
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: cleanedBase64,
          },
        });
      }

      if (pastedText) {
        parts.push({ text: (fileName ? `[Tệp: ${fileName}]\n` : '') + pastedText.slice(0, 40000) });
      }

      const parseAiJson = (raw: string | undefined) => {
        const cleaned = (raw ?? '{}').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        return JSON.parse(cleaned || '{}');
      };

      if (targetMode === 'Literature') {
        parts.push({
          text: `Bóc tách đề kiểm tra Ngữ văn trên thành cấu trúc đề tương tác đầy đủ (Ngữ liệu Đọc hiểu + Câu Trắc nghiệm + Câu Tự luận có đáp án chuẩn + Đề Làm văn NLXH/NLVH). Tự động xác định grade ("10" | "11" | "12") và thể loại. Tên đề gợi ý: "${examTitle || fileName.replace(/\.(docx|pdf|txt)$/i, '') || 'Đề Ngữ văn tải lên từ GV'}".`,
        });

        const response = await generateContentWithRetry({
          contents: { parts },
          config: {
            systemInstruction: 'Bạn là chuyên gia số hóa đề kiểm tra Ngữ văn THPT chuẩn GDPT 2018. Chỉ trả về JSON hợp lệ.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                grade: { type: Type.STRING },
                title: { type: Type.STRING },
                genre: { type: Type.STRING },
                passageTitle: { type: Type.STRING },
                passageText: { type: Type.STRING },
                passageFootnote: { type: Type.STRING },
                mcqQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      number: { type: Type.INTEGER },
                      question: { type: Type.STRING },
                      optionA: { type: Type.STRING },
                      optionB: { type: Type.STRING },
                      optionC: { type: Type.STRING },
                      optionD: { type: Type.STRING },
                      correctKey: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['number', 'question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctKey', 'explanation'],
                  },
                },
                shortAnswerQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      number: { type: Type.INTEGER },
                      question: { type: Type.STRING },
                      maxPoints: { type: Type.NUMBER },
                      teacherAnswerKey: { type: Type.STRING },
                      scoringGuide: { type: Type.STRING },
                    },
                    required: ['number', 'question', 'maxPoints', 'teacherAnswerKey', 'scoringGuide'],
                  },
                },
                essayType: { type: Type.STRING },
                essayTitle: { type: Type.STRING },
                essayPrompt: { type: Type.STRING },
                essayKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['grade', 'title', 'passageTitle', 'passageText', 'essayTitle', 'essayPrompt'],
            },
          },
        });

        const parsed = parseAiJson(response.text);
        const nowId = Date.now();
        const gradeVal = normalizeGrade(parsed.grade);
        const eType: 'NLXH' | 'NLVH' = parsed.essayType === 'NLVH' ? 'NLVH' : 'NLXH';
        const litExam: LiteratureExam = {
          id: `exam-gv-${nowId}`,
          grade: gradeVal,
          title: parsed.title || examTitle || 'Đề Ngữ văn tải lên từ Giáo viên',
          genre: parsed.genre || `Ngữ văn ${gradeVal} · ${eType}`,
          sourceLabel: 'Đề tải lên trực tiếp từ Giáo viên',
          passageTitle: parsed.passageTitle || 'Ngữ liệu đọc hiểu',
          passageText: parsed.passageText || '',
          passageFootnote: parsed.passageFootnote || '',
          mcqQuestions: Array.isArray(parsed.mcqQuestions)
            ? parsed.mcqQuestions.map((q: Record<string, unknown>, idx: number) => {
                const ck = String(q.correctKey || 'A').trim().toUpperCase();
                const validKey: 'A' | 'B' | 'C' | 'D' = ['A', 'B', 'C', 'D'].includes(ck)
                  ? (ck as 'A' | 'B' | 'C' | 'D')
                  : 'A';
                return {
                  id: `gv-mcq-${nowId}-${idx}`,
                  number: Number(q.number) || idx + 1,
                  question: String(q.question || ''),
                  options: [
                    { key: 'A' as const, text: String(q.optionA || '') },
                    { key: 'B' as const, text: String(q.optionB || '') },
                    { key: 'C' as const, text: String(q.optionC || '') },
                    { key: 'D' as const, text: String(q.optionD || '') },
                  ],
                  correctKey: validKey,
                  points: 0.5,
                  explanation: String(q.explanation || ''),
                };
              })
            : [],
          shortAnswerQuestions: Array.isArray(parsed.shortAnswerQuestions)
            ? parsed.shortAnswerQuestions.map((q: Record<string, unknown>, idx: number) => ({
                id: `gv-sa-${nowId}-${idx}`,
                number: Number(q.number) || idx + 1,
                question: String(q.question || ''),
                maxPoints: Number(q.maxPoints) || 1.0,
                teacherAnswerKey: String(q.teacherAnswerKey || ''),
                scoringGuide: String(q.scoringGuide || ''),
              }))
            : [],
          essayPrompt: {
            id: `gv-essay-${nowId}`,
            type: eType,
            title: String(parsed.essayTitle || 'Bài làm văn'),
            prompt: String(parsed.essayPrompt || ''),
            maxPoints: 4.0,
            keyPoints: Array.isArray(parsed.essayKeyPoints) ? parsed.essayKeyPoints.map(String) : [],
          },
          updatedAt: new Date().toISOString().slice(0, 10),
          isNew: true,
        };
        res.json({ examKind: 'Literature', literatureExam: litExam });
        return;
      }

      parts.push({
        text: `Hãy bóc tách đề thi trên thành JSON chuẩn cho ngân hàng DGNL_Bank của môn Ngữ văn.
QUY TẮC QUAN TRỌNG:
- Tự động xác định khối lớp grade ("10" | "11" | "12").
- Tự động LỌC BỎ hoàn toàn các câu hỏi thuộc môn Khoa học tự nhiên, Toán học, Lịch sử, Địa lý, Tiếng Anh nếu có — CHỈ GIỮ LẠI phần Ngữ văn – Ngôn ngữ tiếng Việt.
- Phân loại mỗi câu vào đúng 1 trong 5 dạng: DocHieuCum, TimLoiSai, TuKhongCungNhom, DienTu, DoanTrichDon.
- Bổ sung goi_y_khi_sai (gợi ý tư duy KHÔNG lộ đáp án) cùng giai_thich chi tiết.
- Tên đề gợi ý: "${examTitle || 'Đề Ngữ văn trích xuất từ tài liệu GV'}".`,
      });

      const response = await generateContentWithRetry({
        contents: { parts },
        config: {
          systemInstruction:
            'Bạn là chuyên gia số hóa đề thi Ngữ văn THPT & ĐGNL. Chỉ trả về JSON hợp lệ theo đúng schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              grade: { type: Type.STRING },
              ten_de: { type: Type.STRING },
              cau_hoi: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    dang_cau: { type: Type.STRING },
                    ngu_lieu: { type: Type.STRING },
                    cau_hoi: { type: Type.STRING },
                    lua_chon: {
                      type: Type.OBJECT,
                      properties: {
                        A: { type: Type.STRING },
                        B: { type: Type.STRING },
                        C: { type: Type.STRING },
                        D: { type: Type.STRING },
                      },
                      required: ['A', 'B', 'C', 'D'],
                    },
                    dap_an_dung: { type: Type.STRING },
                    goi_y_khi_sai: { type: Type.STRING },
                    giai_thich: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'dang_cau',
                    'ngu_lieu',
                    'cau_hoi',
                    'lua_chon',
                    'dap_an_dung',
                    'goi_y_khi_sai',
                    'giai_thich',
                  ],
                },
              },
            },
            required: ['ten_de', 'cau_hoi'],
          },
        },
      });

      const parsed = parseAiJson(response.text);
      const draftExam: DgnlExam = {
        id: `dgnl-gv-${Date.now()}`,
        grade: normalizeGrade(parsed.grade),
        ten_de: parsed.ten_de || examTitle || 'Đề ĐGNL mới trích xuất',
        nguon: 'GiaoVien',
        ngay_cap_nhat: new Date().toISOString().slice(0, 10),
        isNew: true,
        cau_hoi: Array.isArray(parsed.cau_hoi) ? parsed.cau_hoi : [],
      };

      res.json({ examKind: 'DGNL', exam: draftExam });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 11. Teacher Portal: AI Auto-Generator (Few-shot from DGNL_Bank)
  app.post('/api/teacher/generate-dgnl', async (req, res) => {
    if (!requireTeacher(req, res)) return;
    try {
      const topic = typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim().slice(0, 160)
        : 'Văn học dân gian Việt Nam, Thơ trữ tình hiện đại và Tư duy ngôn ngữ tiếng Việt';
      const grade = normalizeGrade(req.body?.grade);
      const questionCount = Math.max(5, Math.min(15, Number(req.body?.questionCount) || 10));

      const sampleExam = dgnlExams[0];
      const fewShotExample = JSON.stringify(sampleExam.cau_hoi.slice(0, 5), null, 2);

      const response = await generateContentWithRetry({
        contents: `ĐỀ MẪU TRONG DGNL_BANK (Few-shot framework):\n${fewShotExample}\n\nYÊU CẦU:\nHãy sáng tạo MỚI HOÀN TOÀN một đề ĐGNL Ngữ văn dành cho Khối ${grade} gồm ${questionCount} câu hỏi xoay quanh chủ đề: "${topic}".\nPhân bổ đầy đủ cả 5 dạng bài:\n- DocHieuCum (cụm 3–5 câu chung 1 ngữ liệu văn học/nghị luận hay)\n- TimLoiSai (tìm lỗi dùng từ/ngữ pháp)\n- TuKhongCungNhom (từ không cùng trường nghĩa/cấu tạo)\n- DienTu (điền từ ngữ cảnh)\n- DoanTrichDon (đọc hiểu nhanh 1 đoạn thơ/văn ngắn)\nMỗi câu bắt buộc có dap_an_dung (A/B/C/D), goi_y_khi_sai (gợi mở tư duy KHÔNG lộ đáp án) và giai_thich rõ ràng.`,
        config: {
          systemInstruction:
            'Bạn là chuyên gia biên soạn đề thi Đánh giá Năng lực (ĐGNL) Ngữ văn ĐHQG. Trả về JSON chuẩn xác, nội dung văn chương tinh tế, không trùng lặp câu mẫu.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ten_de: { type: Type.STRING },
              cau_hoi: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    dang_cau: { type: Type.STRING },
                    ngu_lieu: { type: Type.STRING },
                    cau_hoi: { type: Type.STRING },
                    lua_chon: {
                      type: Type.OBJECT,
                      properties: {
                        A: { type: Type.STRING },
                        B: { type: Type.STRING },
                        C: { type: Type.STRING },
                        D: { type: Type.STRING },
                      },
                      required: ['A', 'B', 'C', 'D'],
                    },
                    dap_an_dung: { type: Type.STRING },
                    goi_y_khi_sai: { type: Type.STRING },
                    giai_thich: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'dang_cau',
                    'ngu_lieu',
                    'cau_hoi',
                    'lua_chon',
                    'dap_an_dung',
                    'goi_y_khi_sai',
                    'giai_thich',
                  ],
                },
              },
            },
            required: ['ten_de', 'cau_hoi'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const generatedExam: DgnlExam = {
        id: `dgnl-ai-${Date.now()}`,
        grade,
        ten_de: parsed.ten_de || `Đề ĐGNL AI Khối ${grade} — ${topic}`,
        nguon: 'AI_TuTao',
        ngay_cap_nhat: new Date().toISOString().slice(0, 10),
        isNew: true,
        cau_hoi: Array.isArray(parsed.cau_hoi) ? parsed.cau_hoi : [],
      };

      res.json({ exam: generatedExam });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 12. Teacher Portal: Publish ĐGNL exam to Student App DGNL_Bank
  app.post('/api/teacher/publish-exam', (req, res) => {
    if (!requireTeacher(req, res)) return;
    const { exam } = req.body ?? {};
    if (!exam || typeof exam.ten_de !== 'string' || !Array.isArray(exam.cau_hoi) || exam.cau_hoi.length === 0) {
      res.status(400).json({ error: 'Đề thi chưa có câu hỏi hợp lệ để phát hành.' });
      return;
    }

    const published: DgnlExam = {
      id: exam.id || `dgnl-${Date.now()}`,
      grade: normalizeGrade(exam.grade),
      ten_de: exam.ten_de.trim().slice(0, 180),
      nguon: exam.nguon === 'AI_TuTao' ? 'AI_TuTao' : exam.nguon === 'GoogleDrive' ? 'GoogleDrive' : 'GiaoVien',
      ngay_cap_nhat: new Date().toISOString().slice(0, 10),
      isNew: true,
      cau_hoi: exam.cau_hoi,
    };

    dgnlExams = [published, ...dgnlExams.filter((e) => e.id !== published.id)];
    res.json({ published, dgnlExams });
  });

  // 13. NEW: Teacher Portal: Publish Literature Exam directly into Student App
  app.post('/api/teacher/publish-literature-exam', (req, res) => {
    if (!requireTeacher(req, res)) return;
    const { exam } = req.body ?? {};
    if (!exam || typeof exam.title !== 'string' || typeof exam.passageText !== 'string') {
      res.status(400).json({ error: 'Đề Ngữ văn thiếu tiêu đề hoặc ngữ liệu.' });
      return;
    }

    const published: LiteratureExam = {
      ...exam,
      id: exam.id || `exam-gv-${Date.now()}`,
      grade: normalizeGrade(exam.grade),
      title: exam.title.trim().slice(0, 180),
      updatedAt: new Date().toISOString().slice(0, 10),
      isNew: true,
    };

    literatureExams = [published, ...literatureExams.filter((e) => e.id !== published.id)];
    res.json({ published, literatureExams });
  });

  // Shared Drive file ingestion helper (uses server GEMINI_API_KEY — never requires Apps Script Script Properties)
  const DEFAULT_DRIVE_FOLDER_ID = '1l4c8bM-hmtlD-LOrEDA_SrBkKDI5ZfT5';

  function extractDriveFolderId(input: unknown): string {
    const raw = String(input ?? '').trim();
    if (!raw) return DEFAULT_DRIVE_FOLDER_ID;
    const folderMatch = raw.match(/\/folders\/([a-zA-Z0-9-_]+)/);
    if (folderMatch) return folderMatch[1];
    const idParam = raw.match(/[?&]id=([a-zA-Z0-9-_]+)/);
    if (idParam) return idParam[1];
    return raw;
  }

  function decodeBasicHtmlEntities(text: string): string {
    return text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/g, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
  }

  async function ingestExtractedDriveFiles(
    extractedFiles: Array<{
      file_id?: string;
      file_name?: string;
      raw_text?: string;
      pdf_base64?: string;
    }>,
    forceResync = false,
  ) {
    const syncedItems: Array<{
      file_id: string;
      file_name: string;
      loai_de: 'DocHieu' | 'DGNL';
      literatureExam?: LiteratureExam;
      dgnlExam?: DgnlExam;
    }> = [];
    const errors: Array<{ file_name: string; error: string }> = [];

    for (const item of extractedFiles.slice(0, 6)) {
      const fileId = String(item?.file_id || '').trim();
      const fileName = String(item?.file_name || 'De_Drive').trim();
      const rawText = typeof item?.raw_text === 'string' ? item.raw_text.trim() : '';
      const pdfBase64 = typeof item?.pdf_base64 === 'string' ? item.pdf_base64.trim() : '';

      if (!fileId || (!forceResync && syncedDriveFileIds.has(fileId))) continue;
      if (!rawText && !pdfBase64) continue;

      try {
        const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
        if (pdfBase64 && rawText.length < 40) {
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: pdfBase64.replace(/^data:[^;]+;base64,/, '').trim(),
            },
          });
        }
        if (rawText) {
          parts.push({ text: `[Tệp Google Drive: ${fileName}]\n${rawText.slice(0, 38000)}` });
        }

        const cleanName = fileName.replace(/\.(docx|doc|pdf|txt)$/i, '');
        const isDgnlGuess = /dgnl|đgnl|đánh giá năng lực/i.test(`${fileName} ${rawText.slice(0, 600)}`);

        if (isDgnlGuess) {
          parts.push({
            text: `Hãy bóc tách đề Bài thi đánh giá năng lực quốc gia môn Ngữ văn trên thành JSON chuẩn cho ngân hàng DGNL_Bank (grade "10" | "11" | "12", ten_de "${cleanName}", cau_hoi đủ 5 dạng bài với đáp án và gợi ý khi sai). Chỉ giữ nội dung Ngữ văn.`,
          });
          const parsed = await generateJsonWithRetry<{
            grade?: string;
            ten_de?: string;
            cau_hoi?: DgnlExam['cau_hoi'];
          }>({
            contents: { parts },
            config: {
              systemInstruction: 'Bạn là chuyên gia số hóa đề thi Ngữ văn THPT & Bài thi đánh giá năng lực quốc gia. Chỉ trả về JSON hợp lệ.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  grade: { type: Type.STRING },
                  ten_de: { type: Type.STRING },
                  cau_hoi: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        dang_cau: { type: Type.STRING },
                        ngu_lieu: { type: Type.STRING },
                        cau_hoi: { type: Type.STRING },
                        lua_chon: {
                          type: Type.OBJECT,
                          properties: {
                            A: { type: Type.STRING },
                            B: { type: Type.STRING },
                            C: { type: Type.STRING },
                            D: { type: Type.STRING },
                          },
                          required: ['A', 'B', 'C', 'D'],
                        },
                        dap_an_dung: { type: Type.STRING },
                        goi_y_khi_sai: { type: Type.STRING },
                        giai_thich: { type: Type.STRING },
                      },
                      required: ['id', 'dang_cau', 'ngu_lieu', 'cau_hoi', 'lua_chon', 'dap_an_dung', 'goi_y_khi_sai', 'giai_thich'],
                    },
                  },
                },
                required: ['ten_de', 'cau_hoi'],
              },
            },
          });
          const dgnlExam: DgnlExam = {
            id: `dgnl-drv-${fileId.slice(0, 8)}-${Date.now()}`,
            grade: normalizeGrade(parsed.grade),
            ten_de: String(parsed.ten_de || cleanName),
            nguon: 'GoogleDrive',
            ngay_cap_nhat: new Date().toISOString().slice(0, 10),
            isNew: true,
            cau_hoi: Array.isArray(parsed.cau_hoi) ? parsed.cau_hoi : [],
          };
          if (dgnlExam.cau_hoi.length > 0) {
            dgnlExams = [dgnlExam, ...dgnlExams.filter((e) => e.id !== dgnlExam.id && e.ten_de !== dgnlExam.ten_de)];
            syncedDriveFileIds.add(fileId);
            syncedItems.push({ file_id: fileId, file_name: fileName, loai_de: 'DGNL', dgnlExam });
          }
        } else {
          parts.push({
            text: `Bóc tách đề kiểm tra Ngữ văn trên thành cấu trúc đề tương tác đầy đủ (Ngữ liệu Đọc hiểu + Câu Trắc nghiệm nếu có + Câu Tự luận có đáp án chuẩn + Đề Làm văn NLXH/NLVH). Tự động xác định grade ("10" | "11" | "12") và thể loại. Tên đề gợi ý: "${cleanName}".`,
          });
          const parsed = await generateJsonWithRetry<Record<string, unknown>>({
            contents: { parts },
            config: {
              systemInstruction: 'Bạn là chuyên gia số hóa đề kiểm tra Ngữ văn THPT chuẩn GDPT 2018. Chỉ trả về JSON hợp lệ.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  grade: { type: Type.STRING },
                  title: { type: Type.STRING },
                  genre: { type: Type.STRING },
                  passageTitle: { type: Type.STRING },
                  passageText: { type: Type.STRING },
                  passageFootnote: { type: Type.STRING },
                  mcqQuestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        number: { type: Type.INTEGER },
                        question: { type: Type.STRING },
                        optionA: { type: Type.STRING },
                        optionB: { type: Type.STRING },
                        optionC: { type: Type.STRING },
                        optionD: { type: Type.STRING },
                        correctKey: { type: Type.STRING },
                        explanation: { type: Type.STRING },
                      },
                      required: ['number', 'question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctKey', 'explanation'],
                    },
                  },
                  shortAnswerQuestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        number: { type: Type.INTEGER },
                        question: { type: Type.STRING },
                        maxPoints: { type: Type.NUMBER },
                        teacherAnswerKey: { type: Type.STRING },
                        scoringGuide: { type: Type.STRING },
                      },
                      required: ['number', 'question', 'maxPoints', 'teacherAnswerKey', 'scoringGuide'],
                    },
                  },
                  essayType: { type: Type.STRING },
                  essayTitle: { type: Type.STRING },
                  essayPrompt: { type: Type.STRING },
                  essayKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['grade', 'title', 'passageTitle', 'passageText', 'essayTitle', 'essayPrompt'],
              },
            },
          });
          const nowId = Date.now();
          const gradeVal = normalizeGrade(parsed.grade);
          const eType: 'NLXH' | 'NLVH' = parsed.essayType === 'NLVH' ? 'NLVH' : 'NLXH';
          const rawLitExam: LiteratureExam = {
            id: `exam-drv-${fileId.slice(0, 8)}-${nowId}`,
            grade: gradeVal,
            title: String(parsed.title || cleanName),
            genre: String(parsed.genre || `Ngữ văn ${gradeVal} · ${eType}`),
            sourceLabel: 'Đồng bộ tự động từ Google Drive',
            passageTitle: String(parsed.passageTitle || parsed.title || cleanName),
            passageText: String(parsed.passageText || ''),
            passageFootnote: String(parsed.passageFootnote || ''),
            mcqQuestions: Array.isArray(parsed.mcqQuestions)
              ? parsed.mcqQuestions.map((q: Record<string, unknown>, idx: number) => {
                  const ck = String(q.correctKey || 'A').trim().toUpperCase();
                  const validKey: 'A' | 'B' | 'C' | 'D' = ['A', 'B', 'C', 'D'].includes(ck)
                    ? (ck as 'A' | 'B' | 'C' | 'D')
                    : 'A';
                  return {
                    id: `drv-mcq-${nowId}-${idx}`,
                    number: Number(q.number) || idx + 1,
                    question: String(q.question || ''),
                    options: [
                      { key: 'A' as const, text: String(q.optionA || '') },
                      { key: 'B' as const, text: String(q.optionB || '') },
                      { key: 'C' as const, text: String(q.optionC || '') },
                      { key: 'D' as const, text: String(q.optionD || '') },
                    ],
                    correctKey: validKey,
                    points: 0.5,
                    explanation: String(q.explanation || ''),
                  };
                })
              : [],
            shortAnswerQuestions: Array.isArray(parsed.shortAnswerQuestions)
              ? parsed.shortAnswerQuestions.map((q: Record<string, unknown>, idx: number) => ({
                  id: `drv-sa-${nowId}-${idx}`,
                  number: Number(q.number) || idx + 1,
                  question: String(q.question || ''),
                  maxPoints: Number(q.maxPoints) || 1.0,
                  teacherAnswerKey: String(q.teacherAnswerKey || ''),
                  scoringGuide: String(q.scoringGuide || ''),
                }))
              : [],
            essayPrompt: {
              id: `drv-essay-${nowId}`,
              type: eType,
              title: String(parsed.essayTitle || 'Bài làm văn'),
              prompt: String(parsed.essayPrompt || ''),
              maxPoints: 4.0,
              keyPoints: Array.isArray(parsed.essayKeyPoints) ? parsed.essayKeyPoints.map(String) : [],
            },
            updatedAt: new Date().toISOString().slice(0, 10),
            isNew: true,
          };
          const litExam = enhanceGraduationExam(rawLitExam);
          literatureExams = [litExam, ...literatureExams.filter((e) => e.id !== litExam.id && e.title !== litExam.title)];
          syncedDriveFileIds.add(fileId);
          syncedItems.push({ file_id: fileId, file_name: fileName, loai_de: 'DocHieu', literatureExam: litExam });
        }
      } catch (fileErr) {
        errors.push({
          file_name: fileName,
          error: fileErr instanceof Error ? fileErr.message : String(fileErr),
        });
      }
    }

    return { syncedItems, errors };
  }

  // 13b. Auto-ingest Drive extracted files (.docx / .gdoc / .pdf / .txt) when Apps Script lacks GEMINI_API_KEY
  app.post('/api/drive/sync-extracted', async (req, res) => {
    try {
      const extractedFiles = Array.isArray(req.body?.extractedFiles) ? req.body.extractedFiles : [];
      const forceResync = Boolean(req.body?.forceResync);
      if (extractedFiles.length === 0) {
        res.json({ syncedCount: 0, literatureExams, dgnlExams, syncedItems: [], errors: [] });
        return;
      }

      const { syncedItems, errors } = await ingestExtractedDriveFiles(extractedFiles, forceResync);
      res.json({
        syncedCount: syncedItems.length,
        literatureExams,
        dgnlExams,
        syncedItems,
        errors,
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 13c. Direct Server-Side Public Google Drive Folder Sync Fallback
  // Automatically used when deployed Apps Script returns "Thiếu DRIVE_FOLDER_ID hoặc GEMINI_API_KEY trong Script Properties."
  app.post('/api/drive/sync-public-folder', async (req, res) => {
    const folderId = extractDriveFolderId(req.body?.folderId);
    const forceResync = Boolean(req.body?.forceResync);
    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    try {
      const folderUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
      const listResp = await fetch(folderUrl, { headers, redirect: 'follow' });
      const html = await listResp.text();
      const finalUrl = listResp.url || '';

      const isPrivateOrAuthWall =
        !listResp.ok ||
        finalUrl.includes('accounts.google.com') ||
        (!html.includes('flip-entry') &&
          (html.includes('You need access') || html.includes('accounts.google.com/v3/signin')));

      if (isPrivateOrAuthWall) {
        res.json({
          ok: false,
          folderId,
          needsPublicOrRedeploy: true,
          syncedCount: 0,
          syncedFiles: [],
          foundFiles: [],
          errors: [],
          literatureExams,
          dgnlExams,
          syncedItems: [],
          message:
            'Thư mục Google Drive hiện đang ở chế độ riêng tư và bản Apps Script đang triển khai báo thiếu Script Properties. Hãy bật chia sẻ thư mục Drive sang "Bất kỳ ai có đường liên kết -> Người xem" HOẶC dán mã Van10_Backend/Code.gs mới nhất vào Apps Script rồi Deploy lại.',
        });
        return;
      }

      // Parse flip-entry items from Google Drive embeddedfolderview HTML
      const discovered: Array<{ fileId: string; fileName: string; isGoogleDoc: boolean }> = [];
      const entryRegex = /id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<a\s+[^>]*href="([^"]+)"[\s\S]*?<div[^>]*class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/gi;
      let match: RegExpExecArray | null;
      const seenIds = new Set<string>();
      while ((match = entryRegex.exec(html)) !== null) {
        const fileId = match[1].trim();
        const href = decodeBasicHtmlEntities(match[2] || '');
        const rawTitle = decodeBasicHtmlEntities((match[3] || '').replace(/<[^>]+>/g, '').trim());
        if (!fileId || seenIds.has(fileId)) continue;
        // Skip subfolders
        if (href.includes('/drive/folders/') || href.includes('folderview')) continue;
        seenIds.add(fileId);
        const isGoogleDoc = href.includes('docs.google.com/document/d/');
        const lower = rawTitle.toLowerCase();
        const isSupported =
          isGoogleDoc ||
          lower.endsWith('.docx') ||
          lower.endsWith('.pdf') ||
          lower.endsWith('.txt') ||
          href.includes('drive.google.com/file/d/');
        if (isSupported) {
          discovered.push({
            fileId,
            fileName: rawTitle || `De_${fileId.slice(0, 6)}`,
            isGoogleDoc,
          });
        }
      }

      if (discovered.length === 0) {
        res.json({
          ok: true,
          folderId,
          needsPublicOrRedeploy: false,
          totalFilesFound: 0,
          alreadySyncedCount: 0,
          syncedCount: 0,
          syncedFiles: [],
          foundFiles: [],
          errors: [],
          literatureExams,
          dgnlExams,
          syncedItems: [],
          message: `Đã kết nối trực tiếp thư mục Drive (${folderId}) thành công nhưng chưa thấy tệp .docx, Google Docs, .pdf hoặc .txt nào bên trong.`,
        });
        return;
      }

      const extractedFiles: Array<{
        file_id: string;
        file_name: string;
        raw_text?: string;
        pdf_base64?: string;
      }> = [];
      const downloadErrors: Array<{ file_name: string; error: string }> = [];
      let alreadySyncedCount = 0;

      for (const entry of discovered.slice(0, 6)) {
        if (!forceResync && syncedDriveFileIds.has(entry.fileId)) {
          alreadySyncedCount++;
          continue;
        }
        try {
          if (entry.isGoogleDoc) {
            const docResp = await fetch(
              `https://docs.google.com/document/d/${encodeURIComponent(entry.fileId)}/export?format=txt`,
              { headers, redirect: 'follow' },
            );
            if (!docResp.ok) throw new Error(`Không tải được Google Docs (HTTP ${docResp.status})`);
            const text = (await docResp.text()).trim();
            if (!text) throw new Error('Tệp Google Docs trống.');
            extractedFiles.push({
              file_id: entry.fileId,
              file_name: entry.fileName,
              raw_text: text,
            });
            continue;
          }

          let dlResp = await fetch(
            `https://drive.google.com/uc?export=download&id=${encodeURIComponent(entry.fileId)}`,
            { headers, redirect: 'follow' },
          );
          const contentType = dlResp.headers.get('content-type') || '';
          let buffer = Buffer.from(await dlResp.arrayBuffer());

          // Handle Google Drive large-file confirmation page if returned as HTML
          if (contentType.includes('text/html') && buffer.length < 150000) {
            const htmlText = buffer.toString('utf-8');
            const confirmMatch = htmlText.match(/name="confirm"\s+value="([^"]+)"/i) || htmlText.match(/confirm=([0-9A-Za-z_-]+)/i);
            const uuidMatch = htmlText.match(/name="uuid"\s+value="([^"]+)"/i);
            if (confirmMatch) {
              const confirmUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(entry.fileId)}&export=download&confirm=${encodeURIComponent(confirmMatch[1])}${uuidMatch ? `&uuid=${encodeURIComponent(uuidMatch[1])}` : ''}`;
              dlResp = await fetch(confirmUrl, { headers, redirect: 'follow' });
              buffer = Buffer.from(await dlResp.arrayBuffer());
            }
          }

          if (!dlResp.ok || buffer.length === 0) {
            throw new Error(`Không tải được tệp từ Drive (HTTP ${dlResp.status})`);
          }

          const lower = entry.fileName.toLowerCase();
          const isZipDocx =
            lower.endsWith('.docx') ||
            (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04);
          const isPdf =
            lower.endsWith('.pdf') ||
            (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF');

          if (isZipDocx) {
            const extracted = await mammoth.extractRawText({ buffer });
            const rawText = (extracted.value ?? '').trim();
            if (!rawText) throw new Error('Không trích xuất được chữ từ file .docx.');
            extractedFiles.push({
              file_id: entry.fileId,
              file_name: entry.fileName,
              raw_text: rawText,
            });
          } else if (isPdf) {
            if (buffer.length > 10 * 1024 * 1024) {
              throw new Error('File PDF vượt quá 10 MB.');
            }
            extractedFiles.push({
              file_id: entry.fileId,
              file_name: entry.fileName,
              pdf_base64: buffer.toString('base64'),
            });
          } else if (lower.endsWith('.txt')) {
            const rawText = buffer.toString('utf-8').trim();
            if (!rawText) throw new Error('File .txt đang trống.');
            extractedFiles.push({
              file_id: entry.fileId,
              file_name: entry.fileName,
              raw_text: rawText,
            });
          } else {
            throw new Error('Định dạng tệp không phải .docx, Google Docs, .pdf hoặc .txt.');
          }
        } catch (dlErr) {
          downloadErrors.push({
            file_name: entry.fileName,
            error: dlErr instanceof Error ? dlErr.message : String(dlErr),
          });
        }
      }

      const { syncedItems, errors: aiErrors } = await ingestExtractedDriveFiles(extractedFiles, forceResync);
      const allErrors = [...downloadErrors, ...aiErrors];
      const syncedFiles = syncedItems.map((i) => i.file_name);

      res.json({
        ok: syncedItems.length > 0 || allErrors.length === 0,
        folderId,
        needsPublicOrRedeploy: false,
        totalFilesFound: discovered.length,
        alreadySyncedCount,
        syncedCount: syncedItems.length,
        syncedFiles,
        foundFiles: discovered.map((d) => ({
          file_id: d.fileId,
          file_name: d.fileName,
          already_synced: !forceResync && syncedDriveFileIds.has(d.fileId) && !syncedItems.some((s) => s.file_id === d.fileId),
        })),
        errors: allErrors,
        literatureExams,
        dgnlExams,
        syncedItems,
        message:
          syncedItems.length > 0
            ? `Đã quét trực tiếp thư mục Google Drive (${folderId}) và đồng bộ thành công ${syncedItems.length} đề mới bằng Gemini AI của Web App (không cần GEMINI_API_KEY trong Apps Script).`
            : alreadySyncedCount === discovered.length
              ? `Tìm thấy ${discovered.length} tệp trong thư mục Drive (${folderId}), tất cả đã được đồng bộ sẵn vào kho đề.`
              : `Tìm thấy ${discovered.length} tệp trong thư mục Drive (${folderId}) nhưng gặp ${allErrors.length} lỗi khi bóc tách.`,
      });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({
        ok: false,
        folderId,
        needsPublicOrRedeploy: true,
        error: message,
        message,
      });
    }
  });

  // 14. Teacher Portal: 1-click CSV/Excel Export of Class Gradebook
  app.get('/api/teacher/export-csv', (req, res) => {
    if (!requireTeacher(req, res)) return;
    sortLeaderboard();
    const header = [
      'Hang',
      'Ho_Ten',
      'Lop',
      'Khoi',
      'So_Bai_Da_Lam',
      'XP_TichLuy',
      'TB_DocHieu_TN',
      'TB_DocHieu_TL',
      'TB_NLXH',
      'TB_NLVH',
      'TB_DGNL',
      'TB_TroChoi',
      'Diem_TB_Chung',
      'Phan_Yeu_Nhat',
    ];
    const rows = leaderboard.map((s, idx) =>
      [
        idx + 1,
        s.fullName,
        s.className,
        s.grade,
        s.completedCount,
        s.xp,
        s.tbDocHieuTN,
        s.tbDocHieuTL,
        s.tbNLXH,
        s.tbNLVH,
        s.tbDGNL,
        s.tbGame,
        s.avgScore,
        s.weakestSkill,
      ]
        .map(sanitizeCsvField)
        .join(','),
    );
    const csvContent = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="BangDiem_GiaSuNguVan.csv"');
    res.send(csvContent);
  });

  // 15. Read generated Flutter / Streamlit / Apps Script / Rubric / Curriculum files securely
  app.get('/api/source-files', (_req, res) => {
    const allowedRoots = ['Van10_Backend', 'Van10_Teacher', 'Van10_Student', 'config'];
    const files: Array<{ path: string; language: string; content: string }> = [];

    function walk(dirRel: string) {
      const absDir = path.resolve(ROOT_DIR, dirRel);
      if (!absDir.startsWith(ROOT_DIR + path.sep) || !fs.existsSync(absDir)) return;
      for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
        const relPath = path.join(dirRel, entry.name);
        const absPath = path.resolve(ROOT_DIR, relPath);
        if (!absPath.startsWith(ROOT_DIR + path.sep)) continue;
        if (entry.isDirectory()) {
          walk(relPath);
        } else {
          const ext = path.extname(entry.name).toLowerCase();
          const langMap: Record<string, string> = {
            '.dart': 'dart',
            '.py': 'python',
            '.gs': 'javascript',
            '.md': 'markdown',
            '.json': 'json',
            '.yaml': 'yaml',
            '.txt': 'text',
          };
          files.push({
            path: relPath.replace(/\\/g, '/'),
            language: langMap[ext] || 'text',
            content: fs.readFileSync(absPath, 'utf-8'),
          });
        }
      }
    }

    for (const root of allowedRoots) {
      walk(root);
    }
    res.json({ files });
  });

  // 16. Transform any LiteratureExam into full 2018 THPT Graduation Exam structure
  // (10+ MCQs across 3 levels, 5 graduated Short-Answer Qs = 4.0đ, NLXH 200w = 2.0đ, NLVH 600w = 4.0đ)
  app.post('/api/ai/transform-exam-gdpt2018', async (req, res) => {
    try {
      const { exam } = req.body ?? {};
      if (!exam || typeof exam.passageText !== 'string' || !exam.passageText.trim()) {
        res.status(400).json({ error: 'Thiếu ngữ liệu đề thi để chuẩn hóa theo cấu trúc Tốt nghiệp THPT 2018.' });
        return;
      }

      const existingMcq = Array.isArray(exam.mcqQuestions) ? exam.mcqQuestions : [];
      const existingSa = Array.isArray(exam.shortAnswerQuestions) ? exam.shortAnswerQuestions : [];
      const hasNlxh = Boolean(exam.nlxhPrompt && exam.nlxhPrompt.prompt);
      const hasNlvh = Boolean(exam.nlvhPrompt && exam.nlvhPrompt.prompt);

      if (existingMcq.length >= 10 && existingSa.length >= 5 && hasNlxh && hasNlvh) {
        res.json({ exam });
        return;
      }

      const neededMcq = Math.max(0, 10 - existingMcq.length);
      const needFullSa = existingSa.length < 5;

      const parsed = await generateJsonWithRetry<{
        additionalMcq?: Array<{
          level: string;
          question: string;
          optionA: string;
          optionB: string;
          optionC: string;
          optionD: string;
          correctKey: string;
          explanation: string;
        }>;
        shortAnswer5?: Array<{
          number: number;
          level: string;
          question: string;
          maxPoints: number;
          teacherAnswerKey: string;
          scoringGuide: string;
        }>;
        nlxhPrompt?: { title: string; prompt: string; keyPoints: string[] };
        nlvhPrompt?: { title: string; prompt: string; keyPoints: string[] };
      }>({
        contents: `TIÊU ĐỀ ĐỀ THI: ${String(exam.title || exam.passageTitle || 'Đề Ngữ văn THPT')}
THỂ LOẠI: ${String(exam.genre || 'Ngữ văn THPT')}
NGỮ LIỆU ĐẦY ĐỦ:
${String(exam.passageText).slice(0, 5000)}

CÂU HỎI HIỆN CÓ:
- Trắc nghiệm hiện có: ${existingMcq.length} câu (cần bổ sung thêm ít nhất ${neededMcq} câu mới KHÔNG trùng lặp, chia đều 3 mức độ NhanBiet, ThongHieu, VanDung để đủ tối thiểu 10 câu).
- Tự luận hiện có: ${JSON.stringify(existingSa.slice(0, 5)).slice(0, 2000)}
- ${needFullSa ? 'Cần chuẩn hóa/bổ sung ĐÚNG 5 câu Tự luận Đọc hiểu (Tổng 4.0 điểm): Câu 1 (NhanBiet, 0.5đ), Câu 2 (NhanBiet, 0.5đ), Câu 3 (ThongHieu, 1.0đ), Câu 4 (ThongHieu, 1.0đ), Câu 5 (VanDung, 1.0đ). Hãy giữ tinh thần các câu hay sẵn có và bổ sung cho đủ 5 câu đúng thang điểm 0.5 - 0.5 - 1.0 - 1.0 - 1.0.' : 'Đã đủ 5 câu tự luận, không cần tạo lại.'}
- ${!hasNlxh ? 'Cần tạo 1 đề Viết đoạn văn nghị luận xã hội 200 chữ (2.0 điểm) về vấn đề tư tưởng/đời sống gợi ra từ ngữ liệu trên.' : `NLXH hiện có: ${exam.nlxhPrompt.prompt}`}
- ${!hasNlvh ? 'Cần tạo 1 đề Viết bài văn nghị luận văn học 600 chữ (4.0 điểm) phân tích/cảm nhận đoạn trích hoặc tác phẩm trên.' : `NLVH hiện có: ${exam.nlvhPrompt.prompt}`}`,
        config: {
          systemInstruction:
            'Bạn là chuyên gia khảo thí Ngữ văn THPT chuẩn Đề minh họa Tốt nghiệp THPT Chương trình GDPT 2018 của Bộ GD&ĐT. Trả về JSON chuẩn xác, câu hỏi bám sát ngữ liệu, đáp án chuẩn mực sư phạm.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              additionalMcq: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    level: { type: Type.STRING },
                    question: { type: Type.STRING },
                    optionA: { type: Type.STRING },
                    optionB: { type: Type.STRING },
                    optionC: { type: Type.STRING },
                    optionD: { type: Type.STRING },
                    correctKey: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['level', 'question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctKey', 'explanation'],
                },
              },
              shortAnswer5: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    level: { type: Type.STRING },
                    question: { type: Type.STRING },
                    maxPoints: { type: Type.NUMBER },
                    teacherAnswerKey: { type: Type.STRING },
                    scoringGuide: { type: Type.STRING },
                  },
                  required: ['number', 'level', 'question', 'maxPoints', 'teacherAnswerKey', 'scoringGuide'],
                },
              },
              nlxhPrompt: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['title', 'prompt', 'keyPoints'],
              },
              nlvhPrompt: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['title', 'prompt', 'keyPoints'],
              },
            },
          },
        },
      });

      const normLevel = (val: unknown, fallback: CognitiveLevel): CognitiveLevel => {
        const s = String(val || '').trim();
        if (s === 'NhanBiet' || s === 'ThongHieu' || s === 'VanDung') return s;
        return fallback;
      };

      const stamp = Date.now();
      const baseMcq = existingMcq.map((q: Record<string, unknown>, idx: number) => ({
        ...q,
        level: normLevel(q.level, idx < 4 ? 'NhanBiet' : idx < 8 ? 'ThongHieu' : 'VanDung'),
      }));

      const addedMcq = Array.isArray(parsed.additionalMcq)
        ? parsed.additionalMcq.map((q, idx) => {
            const ck = String(q.correctKey || 'A').trim().toUpperCase();
            const validKey: 'A' | 'B' | 'C' | 'D' = ['A', 'B', 'C', 'D'].includes(ck)
              ? (ck as 'A' | 'B' | 'C' | 'D')
              : 'A';
            const num = baseMcq.length + idx + 1;
            return {
              id: `${exam.id}-ai-mcq-${stamp}-${idx}`,
              number: num,
              level: normLevel(q.level, idx < 4 ? 'NhanBiet' : idx < 8 ? 'ThongHieu' : 'VanDung'),
              question: String(q.question || ''),
              options: [
                { key: 'A' as const, text: String(q.optionA || '') },
                { key: 'B' as const, text: String(q.optionB || '') },
                { key: 'C' as const, text: String(q.optionC || '') },
                { key: 'D' as const, text: String(q.optionD || '') },
              ],
              correctKey: validKey,
              points: 0.5,
              explanation: String(q.explanation || ''),
            };
          })
        : [];

      const finalMcq = [...baseMcq, ...addedMcq].map((q, idx) => ({ ...q, number: idx + 1 }));

      const expectedSaPoints = [0.5, 0.5, 1.0, 1.0, 1.0];
      const expectedSaLevels: CognitiveLevel[] = ['NhanBiet', 'NhanBiet', 'ThongHieu', 'ThongHieu', 'VanDung'];
      const rawSaSource =
        needFullSa && Array.isArray(parsed.shortAnswer5) && parsed.shortAnswer5.length >= 5
          ? parsed.shortAnswer5.slice(0, 5)
          : existingSa.slice(0, 5);

      const finalSa = rawSaSource.map((q: Record<string, unknown>, idx: number) => ({
        id: String(q.id || `${exam.id}-sa-${idx + 1}`),
        number: idx + 1,
        level: normLevel(q.level, expectedSaLevels[idx] || 'ThongHieu'),
        question: String(q.question || ''),
        maxPoints: expectedSaPoints[idx] ?? 1.0,
        teacherAnswerKey: String(q.teacherAnswerKey || ''),
        scoringGuide: String(q.scoringGuide || 'Chấm ý theo mức độ hiểu văn bản.'),
      }));

      const finalNlxh = hasNlxh
        ? exam.nlxhPrompt
        : {
            id: `${exam.id}-nlxh-200`,
            type: 'NLXH' as const,
            title: String(parsed.nlxhPrompt?.title || 'Viết đoạn văn nghị luận xã hội 200 chữ'),
            prompt: String(
              parsed.nlxhPrompt?.prompt ||
                `Từ nội dung ngữ liệu "${exam.passageTitle}", anh/chị hãy viết một đoạn văn nghị luận xã hội (khoảng 200 chữ) trình bày suy nghĩ về ý nghĩa của thông điệp được gợi ra.`,
            ),
            maxPoints: 2.0,
            keyPoints: Array.isArray(parsed.nlxhPrompt?.keyPoints) ? parsed.nlxhPrompt.keyPoints.map(String) : [],
          };

      const finalNlvh = hasNlvh
        ? exam.nlvhPrompt
        : {
            id: `${exam.id}-nlvh-600`,
            type: 'NLVH' as const,
            title: String(parsed.nlvhPrompt?.title || 'Viết bài văn nghị luận văn học 600 chữ'),
            prompt: String(
              parsed.nlvhPrompt?.prompt ||
                `Anh/chị hãy viết bài văn nghị luận văn học (khoảng 600 chữ) phân tích, đánh giá giá trị nội dung và đặc sắc nghệ thuật của ngữ liệu "${exam.passageTitle}".`,
            ),
            excerpt: exam.essayPrompt?.excerpt,
            maxPoints: 4.0,
            keyPoints: Array.isArray(parsed.nlvhPrompt?.keyPoints) ? parsed.nlvhPrompt.keyPoints.map(String) : [],
          };

      const upgradedExam: LiteratureExam = {
        ...exam,
        mcqQuestions: finalMcq as LiteratureExam['mcqQuestions'],
        shortAnswerQuestions: finalSa,
        nlxhPrompt: finalNlxh,
        nlvhPrompt: finalNlvh,
      };

      literatureExams = literatureExams.map((item) => (item.id === upgradedExam.id ? upgradedExam : item));
      res.json({ exam: upgradedExam });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 17. Unified 2018 THPT Graduation Exam AI Grader (Returns complete 5-Part Report)
  app.post('/api/ai/grade-graduation-exam', async (req, res) => {
    try {
      const {
        exam,
        mcqAnswers = {},
        shortAnswers = {},
        nlxhText = '',
        nlvhText = '',
        previousSubmissions = [],
      } = req.body ?? {};

      if (!exam || typeof exam.passageText !== 'string') {
        res.status(400).json({ error: 'Thiếu dữ liệu đề thi để chấm bài.' });
        return;
      }

      const mcqList = Array.isArray(exam.mcqQuestions) ? exam.mcqQuestions : [];
      const saList = (Array.isArray(exam.shortAnswerQuestions) ? exam.shortAnswerQuestions : []).slice(0, 5);
      const nlxhPromptText = String(
        exam.nlxhPrompt?.prompt || exam.essayPrompt?.prompt || 'Viết đoạn văn nghị luận xã hội khoảng 200 chữ.',
      );
      const nlvhPromptText = String(
        exam.nlvhPrompt?.prompt || exam.essayPrompt?.prompt || 'Viết bài văn nghị luận văn học khoảng 600 chữ.',
      );

      const safeNlxh = String(nlxhText || '').trim();
      const safeNlvh = String(nlvhText || '').trim();
      const hasAnySa = saList.some((q: Record<string, unknown>) => String(shortAnswers[String(q.id)] || '').trim().length > 0);
      const hasAnyMcq = Object.keys(mcqAnswers || {}).length > 0;

      if (!hasAnyMcq && !hasAnySa && !safeNlxh && !safeNlvh) {
        res.status(400).json({ error: 'Bạn chưa làm phần nào trong đề thi. Hãy hoàn thành ít nhất một phần trước khi nộp bài nhé!' });
        return;
      }

      // 1) Deterministic MCQ scoring & cognitive breakdown
      let mcqCorrectCount = 0;
      const mcqStatsByLevel: Record<CognitiveLevel, { correct: number; total: number }> = {
        NhanBiet: { correct: 0, total: 0 },
        ThongHieu: { correct: 0, total: 0 },
        VanDung: { correct: 0, total: 0 },
      };
      mcqList.forEach((q: Record<string, unknown>, idx: number) => {
        const lvl: CognitiveLevel =
          q.level === 'NhanBiet' || q.level === 'ThongHieu' || q.level === 'VanDung'
            ? q.level
            : idx < 4
              ? 'NhanBiet'
              : idx < 8
                ? 'ThongHieu'
                : 'VanDung';
        mcqStatsByLevel[lvl].total += 1;
        if (mcqAnswers[String(q.id)] === q.correctKey) {
          mcqCorrectCount += 1;
          mcqStatsByLevel[lvl].correct += 1;
        }
      });
      const mcqBonus10 =
        mcqList.length > 0 ? Number(((mcqCorrectCount / mcqList.length) * 10).toFixed(2)) : 0;

      // 2) Full Gemini grading of Reading SA (4.0) + NLXH 200w (2.0) + NLVH 600w (4.0)
      const saPromptBlock = saList
        .map((q: Record<string, unknown>, idx: number) => {
          const ans = String(shortAnswers[String(q.id)] || '').trim() || '(Học sinh bỏ trống)';
          return `Câu ${q.number ?? idx + 1} [Mức: ${q.level || 'ThongHieu'} | Tối đa ${Number(q.maxPoints) || 1.0}đ]: ${q.question}
- Đáp án chuẩn GV: ${q.teacherAnswerKey}
- Hướng dẫn chấm: ${q.scoringGuide}
- Bài làm HS: ${ans}`;
        })
        .join('\n\n');

      const nlxhWords = safeNlxh ? safeNlxh.split(/\s+/).filter(Boolean).length : 0;
      const nlvhWords = safeNlvh ? safeNlvh.split(/\s+/).filter(Boolean).length : 0;

      const aiData = await generateJsonWithRetry<{
        shortAnswerGrades: Array<{
          questionId: string;
          earnedPoints: number;
          matchedPoints: string[];
          missingPoints: string[];
          comment: string;
        }>;
        nlxhRubric: {
          xacDinhVanDe: { score: number; comment: string };
          trienKhaiLuanDiem: { score: number; comment: string };
          hinhThucDungLuong: { score: number; comment: string };
          dienDatSangTao: { score: number; comment: string };
        };
        nlvhRubric: {
          xacDinhVanDe: { score: number; comment: string };
          trienKhaiLuanDiem: { score: number; comment: string };
          hinhThucDungLuong: { score: number; comment: string };
          dienDatSangTao: { score: number; comment: string };
        };
        overallSummary: string;
        strengths: string[];
        limitations: string[];
        sentenceFixes: Array<{
          section: 'DocHieuTL' | 'NLXH200' | 'NLVH600';
          originalSentence: string;
          issue: string;
          suggestedRewriteDirection: string;
        }>;
      }>({
        contents: `NGỮ LIỆU ĐẦY ĐỦ:
${String(exam.passageText).slice(0, 5500)}

--- PHẦN I. ĐỌC HIỂU TỰ LUẬN (TỐI ĐA 4.0 ĐIỂM) ---
${saPromptBlock}

--- PHẦN II - CÂU 1. VIẾT ĐOẠN VĂN NLXH 200 CHỮ (TỐI ĐA 2.0 ĐIỂM) ---
ĐỀ BÀI: ${nlxhPromptText}
SỐ CHỮ HỌC SINH VIẾT: ${nlxhWords} chữ.
BÀI LÀM NLXH:
${safeNlxh ? safeNlxh.slice(0, 4500) : '(Học sinh bỏ trống phần này -> chấm 0.0 điểm)'}

--- PHẦN II - CÂU 2. VIẾT BÀI VĂN NLVH 600 CHỮ (TỐI ĐA 4.0 ĐIỂM) ---
ĐỀ BÀI: ${nlvhPromptText}
SỐ CHỮ HỌC SINH VIẾT: ${nlvhWords} chữ.
BÀI LÀM NLVH:
${safeNlvh ? safeNlvh.slice(0, 9000) : '(Học sinh bỏ trống phần này -> chấm 0.0 điểm)'}`,
        config: {
          systemInstruction: `Bạn là Hội đồng Giám khảo Ngữ văn chấm bài thi Tốt nghiệp THPT chuẩn Chương trình GDPT 2018 (thang 10 điểm: Đọc hiểu 4.0đ + Đoạn NLXH 200 chữ 2.0đ + Bài NLVH 600 chữ 4.0đ).
QUY TẮC CHẤM BẮT BUỘC:
1. Với Đọc hiểu tự luận: Chấm tương đối ngữ nghĩa (Semantic Matching), chấp nhận cách diễn đạt khác đúng bản chất. Nếu bỏ trống, cho 0 điểm. Trả về shortAnswerGrades khớp đúng questionId của từng câu (${saList.map((q: Record<string, unknown>) => String(q.id)).join(', ')}).
2. Với Đoạn văn NLXH 200 chữ (Tổng tối đa 2.0đ), chia đúng 4 tiêu chí Rubric Bộ GD&ĐT:
   - xacDinhVanDe (tối đa 0.25đ)
   - trienKhaiLuanDiem (tối đa 1.00đ)
   - hinhThucDungLuong (tối đa 0.25đ — kiểm tra viết thành 1 đoạn văn, ~200 chữ, không xuống dòng tách bài)
   - dienDatSangTao (tối đa 0.50đ — chính tả, ngữ pháp, diễn đạt sâu sắc)
   Nếu học sinh bỏ trống -> tất cả 4 tiêu chí = 0.
3. Với Bài văn NLVH 600 chữ (Tổng tối đa 4.0đ), chia đúng 4 tiêu chí Rubric Bộ GD&ĐT:
   - xacDinhVanDe (tối đa 0.50đ)
   - trienKhaiLuanDiem (tối đa 2.00đ — đánh giá luận điểm, dẫn chứng, phân tích nghệ thuật theo Bằng chứng -> Phân tích -> Ý nghĩa)
   - hinhThucDungLuong (tối đa 0.50đ — bố cục 3 phần Mở/Thân/Kết, ~600 chữ)
   - dienDatSangTao (tối đa 1.00đ — ngôn ngữ văn chương, chính tả, sáng tạo)
   Nếu học sinh bỏ trống -> tất cả 4 tiêu chí = 0.
4. Trong sentenceFixes: trích dẫn NGUYÊN VĂN 2–4 câu có lỗi từ bài làm của học sinh (nếu học sinh có viết) kèm chỉ dẫn cách học sinh tự sửa — TUYỆT ĐỐI KHÔNG viết hộ bài văn hoàn chỉnh.
5. Trả về JSON thuần đúng schema.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              shortAnswerGrades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionId: { type: Type.STRING },
                    earnedPoints: { type: Type.NUMBER },
                    matchedPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    missingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    comment: { type: Type.STRING },
                  },
                  required: ['questionId', 'earnedPoints', 'matchedPoints', 'missingPoints', 'comment'],
                },
              },
              nlxhRubric: {
                type: Type.OBJECT,
                properties: {
                  xacDinhVanDe: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                  trienKhaiLuanDiem: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                  hinhThucDungLuong: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                  dienDatSangTao: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                },
                required: ['xacDinhVanDe', 'trienKhaiLuanDiem', 'hinhThucDungLuong', 'dienDatSangTao'],
              },
              nlvhRubric: {
                type: Type.OBJECT,
                properties: {
                  xacDinhVanDe: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                  trienKhaiLuanDiem: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                  hinhThucDungLuong: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                  dienDatSangTao: {
                    type: Type.OBJECT,
                    properties: { score: { type: Type.NUMBER }, comment: { type: Type.STRING } },
                    required: ['score', 'comment'],
                  },
                },
                required: ['xacDinhVanDe', 'trienKhaiLuanDiem', 'hinhThucDungLuong', 'dienDatSangTao'],
              },
              overallSummary: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
              sentenceFixes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    section: { type: Type.STRING },
                    originalSentence: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    suggestedRewriteDirection: { type: Type.STRING },
                  },
                  required: ['section', 'originalSentence', 'issue', 'suggestedRewriteDirection'],
                },
              },
            },
            required: [
              'shortAnswerGrades',
              'nlxhRubric',
              'nlvhRubric',
              'overallSummary',
              'strengths',
              'limitations',
              'sentenceFixes',
            ],
          },
        },
      });

      const roundQuarter = (n: number, maxVal: number) =>
        Math.max(0, Math.min(maxVal, Math.round(Number(n || 0) * 4) / 4));

      const shortAnswerDetails: GraduationShortAnswerGrade[] = saList.map(
        (q: Record<string, unknown>, idx: number) => {
          const maxPts = Number(q.maxPoints) || (idx < 2 ? 0.5 : 1.0);
          const studentAns = String(shortAnswers[String(q.id)] || '').trim();
          const matchedGrade =
            aiData.shortAnswerGrades?.find((g) => g.questionId === String(q.id)) ||
            aiData.shortAnswerGrades?.[idx];
          const earned = studentAns ? roundQuarter(matchedGrade?.earnedPoints ?? 0, maxPts) : 0;
          const level: CognitiveLevel =
            q.level === 'NhanBiet' || q.level === 'ThongHieu' || q.level === 'VanDung'
              ? q.level
              : idx < 2
                ? 'NhanBiet'
                : idx < 4
                  ? 'ThongHieu'
                  : 'VanDung';
          return {
            questionId: String(q.id),
            number: Number(q.number) || idx + 1,
            level,
            question: String(q.question || ''),
            studentAnswer: studentAns,
            teacherAnswerKey: String(q.teacherAnswerKey || ''),
            scoringGuide: String(q.scoringGuide || ''),
            earnedPoints: earned,
            maxPoints: maxPts,
            matchedPoints: studentAns && Array.isArray(matchedGrade?.matchedPoints) ? matchedGrade.matchedPoints : [],
            missingPoints: Array.isArray(matchedGrade?.missingPoints) ? matchedGrade.missingPoints : [],
            comment: studentAns
              ? String(matchedGrade?.comment || 'Đã đối chiếu ngữ nghĩa theo đáp án chuẩn.')
              : 'Chưa nhập câu trả lời cho câu hỏi này.',
          };
        },
      );

      const docHieuTuLuan = Number(
        Math.min(4.0, shortAnswerDetails.reduce((sum, s) => sum + s.earnedPoints, 0)).toFixed(2),
      );

      const nlxhS1 = safeNlxh ? roundQuarter(aiData.nlxhRubric?.xacDinhVanDe?.score ?? 0, 0.25) : 0;
      const nlxhS2 = safeNlxh ? roundQuarter(aiData.nlxhRubric?.trienKhaiLuanDiem?.score ?? 0, 1.0) : 0;
      const nlxhS3 = safeNlxh ? roundQuarter(aiData.nlxhRubric?.hinhThucDungLuong?.score ?? 0, 0.25) : 0;
      const nlxhS4 = safeNlxh ? roundQuarter(aiData.nlxhRubric?.dienDatSangTao?.score ?? 0, 0.5) : 0;
      const nlxh200 = Number(Math.min(2.0, nlxhS1 + nlxhS2 + nlxhS3 + nlxhS4).toFixed(2));

      const nlvhS1 = safeNlvh ? roundQuarter(aiData.nlvhRubric?.xacDinhVanDe?.score ?? 0, 0.5) : 0;
      const nlvhS2 = safeNlvh ? roundQuarter(aiData.nlvhRubric?.trienKhaiLuanDiem?.score ?? 0, 2.0) : 0;
      const nlvhS3 = safeNlvh ? roundQuarter(aiData.nlvhRubric?.hinhThucDungLuong?.score ?? 0, 0.5) : 0;
      const nlvhS4 = safeNlvh ? roundQuarter(aiData.nlvhRubric?.dienDatSangTao?.score ?? 0, 1.0) : 0;
      const nlvh600 = Number(Math.min(4.0, nlvhS1 + nlvhS2 + nlvhS3 + nlvhS4).toFixed(2));

      const total10 = Number((docHieuTuLuan + nlxh200 + nlvh600).toFixed(2));

      const rubricTable: GraduationRubricCriterion[] = [
        {
          criterionName: 'Xác định đúng vấn đề nghị luận',
          nlxhScore: nlxhS1,
          nlxhMax: 0.25,
          nlxhComment: safeNlxh ? String(aiData.nlxhRubric?.xacDinhVanDe?.comment || '') : 'Chưa làm bài.',
          nlvhScore: nlvhS1,
          nlvhMax: 0.5,
          nlvhComment: safeNlvh ? String(aiData.nlvhRubric?.xacDinhVanDe?.comment || '') : 'Chưa làm bài.',
        },
        {
          criterionName: 'Triển khai luận điểm, lý lẽ & dẫn chứng',
          nlxhScore: nlxhS2,
          nlxhMax: 1.0,
          nlxhComment: safeNlxh ? String(aiData.nlxhRubric?.trienKhaiLuanDiem?.comment || '') : 'Chưa làm bài.',
          nlvhScore: nlvhS2,
          nlvhMax: 2.0,
          nlvhComment: safeNlvh ? String(aiData.nlvhRubric?.trienKhaiLuanDiem?.comment || '') : 'Chưa làm bài.',
        },
        {
          criterionName: 'Hình thức bố cục & dung lượng (200 / 600 chữ)',
          nlxhScore: nlxhS3,
          nlxhMax: 0.25,
          nlxhComment: safeNlxh ? String(aiData.nlxhRubric?.hinhThucDungLuong?.comment || '') : 'Chưa làm bài.',
          nlvhScore: nlvhS3,
          nlvhMax: 0.5,
          nlvhComment: safeNlvh ? String(aiData.nlvhRubric?.hinhThucDungLuong?.comment || '') : 'Chưa làm bài.',
        },
        {
          criterionName: 'Chính tả, diễn đạt & sáng tạo',
          nlxhScore: nlxhS4,
          nlxhMax: 0.5,
          nlxhComment: safeNlxh ? String(aiData.nlxhRubric?.dienDatSangTao?.comment || '') : 'Chưa làm bài.',
          nlvhScore: nlvhS4,
          nlvhMax: 1.0,
          nlvhComment: safeNlvh ? String(aiData.nlvhRubric?.dienDatSangTao?.comment || '') : 'Chưa làm bài.',
        },
      ];

      const levelMeta: Array<{ level: CognitiveLevel; label: string }> = [
        { level: 'NhanBiet', label: 'Nhận biết' },
        { level: 'ThongHieu', label: 'Thông hiểu' },
        { level: 'VanDung', label: 'Vận dụng' },
      ];
      const docHieuCognitiveMatrix: CognitiveMatrixRow[] = levelMeta.map(({ level, label }) => {
        const mcqStat = mcqStatsByLevel[level];
        const saByLevel = shortAnswerDetails.filter((s) => s.level === level);
        const shortEarned = Number(saByLevel.reduce((s, q) => s + q.earnedPoints, 0).toFixed(2));
        const shortMax = Number(saByLevel.reduce((s, q) => s + q.maxPoints, 0).toFixed(2));
        const totalParts = (mcqStat.total > 0 ? 1 : 0) + (shortMax > 0 ? 1 : 0);
        const mcqPct = mcqStat.total > 0 ? (mcqStat.correct / mcqStat.total) * 100 : 0;
        const saPct = shortMax > 0 ? (shortEarned / shortMax) * 100 : 0;
        const masteryPercent = totalParts > 0 ? Math.round(((mcqStat.total > 0 ? mcqPct : 0) + (shortMax > 0 ? saPct : 0)) / totalParts) : 0;
        return {
          level,
          levelLabel: label,
          mcqCorrect: mcqStat.correct,
          mcqTotal: mcqStat.total,
          shortEarned,
          shortMax,
          masteryPercent,
          assessment:
            masteryPercent >= 80
              ? `Làm chủ tốt mức độ ${label}`
              : masteryPercent >= 50
                ? `Đạt yêu cầu cơ bản, cần rà soát kỹ chi tiết mức ${label}`
                : `Cần củng cố kỹ năng trả lời câu hỏi mức ${label}`,
        };
      });

      const levelTag = (earned: number, max: number) => {
        const ratio = max > 0 ? earned / max : 0;
        if (ratio >= 0.85) return 'Xuất sắc';
        if (ratio >= 0.65) return 'Khá tốt';
        if (ratio >= 0.4) return 'Đạt cơ bản';
        return 'Cần cải thiện';
      };

      const nlxhMatrix: EssayMatrixRow[] = rubricTable.map((row) => ({
        criterion: row.criterionName,
        levelAchieved: levelTag(row.nlxhScore, row.nlxhMax),
        earnedPoints: row.nlxhScore,
        maxPoints: row.nlxhMax,
        evidenceNote: row.nlxhComment,
      }));

      const nlvhMatrix: EssayMatrixRow[] = rubricTable.map((row) => ({
        criterion: row.criterionName,
        levelAchieved: levelTag(row.nlvhScore, row.nlvhMax),
        earnedPoints: row.nlvhScore,
        maxPoints: row.nlvhMax,
        evidenceNote: row.nlvhComment,
      }));

      const activeStu = getActiveStudentForReq(req);
      const historyList: SubmissionRecord[] =
        Array.isArray(previousSubmissions) && previousSubmissions.length > 0
          ? previousSubmissions
          : submissions.filter((s) => s.studentId === activeStu.id);

      const getLatestCategoryScore10 = (cat: SkillCategory, fallback: number): number => {
        const found = historyList.find((s) => s.category === cat);
        return found ? Number(found.score10.toFixed(2)) : Number(fallback.toFixed(2));
      };

      const prevDocHieuTN = getLatestCategoryScore10('DocHieuTN', activeStu.tbDocHieuTN);
      const prevDocHieuTL = getLatestCategoryScore10('DocHieuTL', activeStu.tbDocHieuTL);
      const prevNLXH = getLatestCategoryScore10('NLXH', activeStu.tbNLXH);
      const prevNLVH = getLatestCategoryScore10('NLVH', activeStu.tbNLVH);

      const currentDocHieuTL10 = Number(((docHieuTuLuan / 4.0) * 10).toFixed(2));
      const currentNlxh10 = Number(((nlxh200 / 2.0) * 10).toFixed(2));
      const currentNlvh10 = Number(((nlvh600 / 4.0) * 10).toFixed(2));

      const makeProgressPoint = (
        skillLabel: string,
        previousScore: number,
        currentScore: number,
        hintLow: string,
        hintHigh: string,
      ): LearningProgressPoint => {
        const delta = Number((currentScore - previousScore).toFixed(2));
        const trend: LearningProgressPoint['trend'] =
          currentScore < 6.0 ? 'needs_focus' : delta > 0.25 ? 'up' : 'stable';
        return {
          skillLabel,
          previousScore,
          currentScore,
          delta,
          trend,
          nextStepHint: currentScore >= 7.5 ? hintHigh : hintLow,
        };
      };

      const learningProgressMatrix: LearningProgressPoint[] = [
        makeProgressPoint(
          'Đọc hiểu trắc nghiệm (Bổ trợ)',
          prevDocHieuTN,
          mcqBonus10,
          'Luyện thêm câu hỏi Thông hiểu – Vận dụng và đọc kỹ từ khóa phủ định.',
          'Tiếp tục duy trì tốc độ nhận diện biện pháp tu từ và thể loại chuẩn xác.',
        ),
        makeProgressPoint(
          'Đọc hiểu tự luận (4.0 điểm)',
          prevDocHieuTL,
          currentDocHieuTL10,
          'Trả lời đủ ý, tách gạch đầu dòng rõ ràng cho câu 0,5đ và viết đoạn trọn ý cho câu 1,0đ.',
          'Giữ vững lập luận chắc chắn và tiếp tục luyện câu Vận dụng liên hệ thực tiễn.',
        ),
        makeProgressPoint(
          'Viết đoạn văn nghị luận xã hội 200 chữ (2.0 điểm)',
          prevNLXH,
          currentNlxh10,
          'Viết đúng hình thức 1 đoạn văn (180–250 chữ), đi thẳng vào trọng tâm và kèm 1 dẫn chứng xác đáng.',
          'Phát huy khả năng lập luận cô đọng và đào sâu góc nhìn phản biện ngắn gọn.',
        ),
        makeProgressPoint(
          'Viết bài văn nghị luận văn học 600 chữ (4.0 điểm)',
          prevNLVH,
          currentNlvh10,
          'Bám sát trích dẫn ngữ liệu và phân tích tín hiệu nghệ thuật theo công thức Bằng chứng -> Phân tích -> Ý nghĩa.',
          'Tiếp tục nâng cao chiều sâu bình giá nghệ thuật và liên hệ mở rộng tinh tế.',
        ),
      ];

      const sentenceFixes: GraduationSentenceFix[] = Array.isArray(aiData.sentenceFixes)
        ? aiData.sentenceFixes
            .filter((s) => s && typeof s.originalSentence === 'string' && s.originalSentence.trim())
            .slice(0, 5)
            .map((s) => ({
              section:
                s.section === 'DocHieuTL' || s.section === 'NLXH200' || s.section === 'NLVH600'
                  ? s.section
                  : 'NLVH600',
              originalSentence: String(s.originalSentence || ''),
              issue: String(s.issue || ''),
              suggestedRewriteDirection: String(s.suggestedRewriteDirection || ''),
            }))
        : [];

      const report: GraduationExamReport = {
        examId: String(exam.id || ''),
        examTitle: String(exam.title || exam.passageTitle || 'Đề Tốt nghiệp THPT 2018'),
        gradedAt: new Date().toISOString(),
        scores: {
          docHieuTuLuan,
          docHieuTuLuanMax: 4.0,
          nlxh200,
          nlxh200Max: 2.0,
          nlvh600,
          nlvh600Max: 4.0,
          total10,
          mcqBonus10,
          mcqCorrectCount,
          mcqTotalCount: mcqList.length,
          shortAnswerDetails,
        },
        analysis: {
          overallSummary: String(aiData.overallSummary || `Tổng điểm bài thi Tốt nghiệp THPT: ${total10}/10 điểm.`),
          strengths: Array.isArray(aiData.strengths) ? aiData.strengths.map(String) : [],
          limitations: Array.isArray(aiData.limitations) ? aiData.limitations.map(String) : [],
          sentenceFixes,
        },
        rubricTable,
        matrices: {
          docHieuCognitiveMatrix,
          nlxhMatrix,
          nlvhMatrix,
        },
        learningProgressMatrix,
      };

      res.json({ report });
    } catch (err) {
      const { status, message } = getGeminiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    // HMR is intentionally disabled in this preview runtime; serve a WebSocket-free
    // /@vite/client shim so CSS injection works cleanly without opening a failing WebSocket.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay {}
`);
    });

    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gia Sư Ngữ Văn THPT server running on http://localhost:${PORT}`);
  });
}

startServer();
