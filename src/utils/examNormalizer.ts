import type { DgnlExam, GradeLevel, LiteratureExam } from '../types/app.ts';

function normalizeGrade(raw: unknown): GradeLevel {
  const s = String(raw ?? '').trim();
  if (s === '11' || s === '12') return s;
  return '10';
}

export interface RemoteAppsScriptExamItem {
  id?: string;
  grade?: string;
  loai_de?: string;
  the_loai?: string;
  title?: string;
  source?: string;
  updatedAt?: string;
  data?: Record<string, unknown>;
}

/**
 * Normalizes exams retrieved from Apps Script `get_exams` into `LiteratureExam`
 * whether stored as full `LiteratureExam` JSON or parsed by `Code.gs` Gemini parser.
 */
export function normalizeRemoteLiteratureExam(item: RemoteAppsScriptExamItem): LiteratureExam | null {
  const d = (item.data && typeof item.data === 'object' ? item.data : {}) as Record<string, unknown>;
  const id = String(item.id || d.id || '').trim();
  if (!id) return null;

  // Case 1: Already stored in full LiteratureExam schema
  if (typeof d.passageText === 'string' && d.essayPrompt && typeof d.essayPrompt === 'object') {
    const ep = d.essayPrompt as Record<string, unknown>;
    return {
      id,
      grade: normalizeGrade(d.grade ?? item.grade),
      title: String(d.title || item.title || 'Đề Ngữ văn'),
      genre: String(d.genre || item.the_loai || 'Đọc hiểu'),
      sourceLabel: String(d.sourceLabel || (item.source === 'GoogleDrive' ? 'Đồng bộ từ Google Drive' : 'Từ Google Sheets GV')),
      passageTitle: String(d.passageTitle || d.title || item.title || 'Ngữ liệu đọc hiểu'),
      passageText: d.passageText,
      passageFootnote: typeof d.passageFootnote === 'string' ? d.passageFootnote : undefined,
      mcqQuestions: Array.isArray(d.mcqQuestions) ? (d.mcqQuestions as LiteratureExam['mcqQuestions']) : [],
      shortAnswerQuestions: Array.isArray(d.shortAnswerQuestions)
        ? (d.shortAnswerQuestions as LiteratureExam['shortAnswerQuestions'])
        : [],
      essayPrompt: {
        id: String(ep.id || `essay-${id}`),
        type: ep.type === 'NLVH' ? 'NLVH' : 'NLXH',
        title: String(ep.title || 'Phần II. Làm văn'),
        prompt: String(ep.prompt || ''),
        excerpt: typeof ep.excerpt === 'string' ? ep.excerpt : undefined,
        maxPoints: Number(ep.maxPoints) || 4.0,
        keyPoints: Array.isArray(ep.keyPoints) ? ep.keyPoints.map(String) : [],
      },
      nlxhPrompt:
        d.nlxhPrompt && typeof d.nlxhPrompt === 'object'
          ? (d.nlxhPrompt as LiteratureExam['nlxhPrompt'])
          : undefined,
      nlvhPrompt:
        d.nlvhPrompt && typeof d.nlvhPrompt === 'object'
          ? (d.nlvhPrompt as LiteratureExam['nlvhPrompt'])
          : undefined,
      updatedAt: String(item.updatedAt || d.updatedAt || new Date().toISOString().slice(0, 10)),
      isNew: true,
    };
  }

  // Case 2: Parsed by Apps Script Code.gs Gemini parser
  const passageText = String(d.ngu_lieu || d.van_ban || d.noi_dung || '').trim();
  const title = String(item.title || d.ten_de || 'Đề Ngữ văn từ Google Drive').trim();
  if (!passageText && !d.de_viet && !Array.isArray(d.cau_hoi_doc_hieu_tn) && !Array.isArray(d.cau_hoi_doc_hieu_tl)) {
    return null;
  }

  const rawMcq = Array.isArray(d.cau_hoi_doc_hieu_tn)
    ? d.cau_hoi_doc_hieu_tn
    : Array.isArray(d.cau_hoi)
      ? d.cau_hoi.filter((q: Record<string, unknown>) => q && (q.lua_chon || q.optionA))
      : [];

  const mcqQuestions: LiteratureExam['mcqQuestions'] = rawMcq.map(
    (q: Record<string, unknown>, idx: number) => {
      const opts = (q.lua_chon && typeof q.lua_chon === 'object' ? q.lua_chon : {}) as Record<string, unknown>;
      const ck = String(q.correctKey || q.dap_an_dung || 'A').trim().toUpperCase();
      const validKey: 'A' | 'B' | 'C' | 'D' = ['A', 'B', 'C', 'D'].includes(ck)
        ? (ck as 'A' | 'B' | 'C' | 'D')
        : 'A';
      return {
        id: String(q.id || `drv-mcq-${id}-${idx}`),
        number: Number(q.number) || idx + 1,
        level:
          q.level === 'NhanBiet' || q.level === 'ThongHieu' || q.level === 'VanDung'
            ? q.level
            : idx < 4
              ? 'NhanBiet'
              : idx < 8
                ? 'ThongHieu'
                : 'VanDung',
        question: String(q.question || q.cau_hoi || ''),
        options: [
          { key: 'A', text: String(q.optionA ?? opts.A ?? '') },
          { key: 'B', text: String(q.optionB ?? opts.B ?? '') },
          { key: 'C', text: String(q.optionC ?? opts.C ?? '') },
          { key: 'D', text: String(q.optionD ?? opts.D ?? '') },
        ],
        correctKey: validKey,
        points: 0.5,
        explanation: String(q.explanation || q.giai_thich || ''),
      };
    },
  );

  const rawSa = Array.isArray(d.cau_hoi_doc_hieu_tl)
    ? d.cau_hoi_doc_hieu_tl
    : Array.isArray(d.cau_hoi)
      ? d.cau_hoi.filter((q: Record<string, unknown>) => q && !q.lua_chon && !q.optionA && (q.cau_hoi || q.question))
      : [];

  const shortAnswerQuestions: LiteratureExam['shortAnswerQuestions'] = rawSa.map(
    (q: Record<string, unknown>, idx: number) => ({
      id: String(q.id || `drv-sa-${id}-${idx}`),
      number: Number(q.number) || idx + 1,
      level:
        q.level === 'NhanBiet' || q.level === 'ThongHieu' || q.level === 'VanDung'
          ? q.level
          : idx < 2
            ? 'NhanBiet'
            : idx < 4
              ? 'ThongHieu'
              : 'VanDung',
      question: String(q.question || q.cau_hoi || ''),
      maxPoints: Number(q.maxPoints) || (idx < 2 ? 0.5 : 1.0),
      teacherAnswerKey: String(q.teacherAnswerKey || q.dap_an_chuan || q.giai_thich || ''),
      scoringGuide: String(q.scoringGuide || q.huong_dan || 'Chấm ý theo mức độ hiểu văn bản.'),
    }),
  );

  const rawEssay = (d.de_viet && typeof d.de_viet === 'object' ? d.de_viet : {}) as Record<string, unknown>;
  const essayType: 'NLXH' | 'NLVH' =
    item.loai_de === 'NLVH' || rawEssay.type === 'NLVH' ? 'NLVH' : 'NLXH';
  const essayPromptText =
    typeof d.de_viet === 'string'
      ? d.de_viet
      : String(rawEssay.prompt || rawEssay.de_bai || `Viết bài văn ${essayType} phân tích vấn đề gợi ra từ ngữ liệu "${title}".`);

  return {
    id,
    grade: normalizeGrade(item.grade ?? d.khoi),
    title,
    genre: String(item.the_loai || d.the_loai || `Ngữ văn · ${essayType}`),
    sourceLabel: item.source === 'GoogleDrive' ? 'Đồng bộ tự động từ Google Drive' : 'Từ Google Sheets GV',
    passageTitle: title,
    passageText: passageText || essayPromptText,
    passageFootnote: typeof d.nguon_trich === 'string' ? d.nguon_trich : undefined,
    mcqQuestions,
    shortAnswerQuestions,
    essayPrompt: {
      id: `drv-essay-${id}`,
      type: essayType,
      title: String(rawEssay.title || `Phần II. Làm văn (${essayType})`),
      prompt: essayPromptText,
      maxPoints: 4.0,
      keyPoints: Array.isArray(rawEssay.keyPoints) ? rawEssay.keyPoints.map(String) : [],
    },
    updatedAt: String(item.updatedAt || new Date().toISOString().slice(0, 10)),
    isNew: true,
  };
}

export function normalizeRemoteDgnlExam(item: DgnlExam): DgnlExam | null {
  if (!item || !item.id || !Array.isArray(item.cau_hoi) || item.cau_hoi.length === 0) {
    return null;
  }
  return {
    ...item,
    grade: normalizeGrade(item.grade),
    nguon: item.nguon === 'AI_TuTao' ? 'AI_TuTao' : item.nguon === 'GoogleDrive' ? 'GoogleDrive' : 'GiaoVien',
    isNew: true,
  };
}
