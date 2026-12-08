import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppTheme } from '../../theme/ThemeContext.tsx';
import { useSoundEffects } from '../../utils/soundAndEffects.ts';
import { TactileButton } from './ThemeWidgets.tsx';

export interface ThanDenLearningContext {
  pageLabel: string;
  examTitle?: string;
  passageExcerpt?: string;
  taskPrompt?: string;
  currentQuestion?: string;
}

interface ThanDenDrawerProps {
  context: ThanDenLearningContext;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

const INITIAL_WELCOME: ChatMessage = {
  role: 'model',
  text: 'Chào bạn! Mình là Thần Đèn Trợ lí Ngữ Văn. Mình sẽ giúp bạn giải thích khái niệm, chỉ ra tín hiệu nghệ thuật và gợi mở dàn ý — nhưng tuyệt đối không làm hộ bài hay cho sẵn đáp án đâu nhé! Bạn đang cần gợi ý điều gì?',
};

const QUICK_PROMPTS = [
  'Gợi ý lập dàn ý 3 phần cho bài viết',
  'Chỉ ra từ khóa quan trọng trong ngữ liệu',
  'Giải thích nhanh biện pháp tu từ thường gặp',
  'Cách viết mở bài tự nhiên, không sáo rỗng',
];

const THAN_DEN_IMAGE_PATH = '/assets/aistudio/Than_den_0eae4bf9.jpeg';

function MagicLampIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 15.5C4 13.5 6.2 12 9 12H15.5L20 9.5L18.2 14.5C17.4 16.5 15.3 18 12.8 18H8.5C6 18 4 17 4 15.5Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8 18L6.5 21H15.5L14 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 8.5C11 6.7 13 6 13 4C13 3.2 12.5 2.5 12 2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="17.5" cy="5.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

function ThanDenAvatar({ sizeClass = 'w-9 h-9' }: { sizeClass?: string }) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-white/15 border border-white/30 flex items-center justify-center shrink-0`}
      >
        <MagicLampIcon className="w-5 h-5 text-white" />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden border-2 border-amber-300/90 bg-slate-900 shrink-0 shadow-sm`}
    >
      <img
        src={THAN_DEN_IMAGE_PATH}
        alt="Thần Đèn Trợ lí Ngữ Văn"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}

export function ThanDenDrawer({ context }: ThanDenDrawerProps) {
  const { theme } = useAppTheme();
  const { playSendOrSubmit } = useSoundEffects();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, loading]);

  const sendMessage = async (
    rawText: string,
    event?: React.MouseEvent<HTMLElement>,
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    playSendOrSubmit(event);

    const historyForApi = messages.filter((m) => !m.isError);
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    let appendedStreamBubble = false;

    const appendOrUpdateStreamText = (chunkText: string) => {
      setMessages((prev) => {
        if (!appendedStreamBubble) {
          appendedStreamBubble = true;
          return [...prev, { role: 'model', text: chunkText }];
        }
        const next = [...prev];
        const lastIdx = next.length - 1;
        if (lastIdx >= 0 && next[lastIdx].role === 'model' && !next[lastIdx].isError) {
          next[lastIdx] = { ...next[lastIdx], text: next[lastIdx].text + chunkText };
        }
        return next;
      });
    };

    try {
      const res = await fetch('/api/ai/than-den-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyForApi,
          context,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || contentType.includes('application/json')) {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.reply) {
          setMessages((prev) => [
            ...prev,
            {
              role: 'model',
              isError: true,
              text:
                data?.error ||
                'Thần Đèn chưa nhận được phản hồi từ AI lúc này. Bạn hãy thử gửi lại nhé!',
            },
          ]);
          return;
        }
        setMessages((prev) => [...prev, { role: 'model', text: String(data.reply) }]);
        return;
      }

      if (!res.body) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            isError: true,
            text: 'Trình duyệt chưa hỗ trợ đọc luồng phản hồi AI.',
          },
        ]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.error) {
              setMessages((prev) => [
                ...prev,
                {
                  role: 'model',
                  isError: true,
                  text: payload.error || 'Thần Đèn gặp lỗi trong lúc phản hồi.',
                },
              ]);
              return;
            }
            if (payload.delta) {
              appendOrUpdateStreamText(payload.delta);
            }
          } catch {
            // Ignore partial JSON frames
          }
        }
      }

      if (!appendedStreamBubble) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            isError: true,
            text: 'Thần Đèn chưa nhận được phản hồi từ AI lúc này. Bạn hãy thử gửi lại nhé!',
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          isError: true,
          text: 'Lỗi kết nối mạng đến Thần Đèn. Bạn vui lòng kiểm tra mạng và thử lại nhé!',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([INITIAL_WELCOME]);
    setInput('');
  };

  return (
    <>
      {/* Persistent Floating Action Button with Than Den Avatar */}
      {!open && (
        <button
          type="button"
          onClick={(e) => {
            playSendOrSubmit(e);
            setOpen(true);
          }}
          aria-label="Mở chatbox Thần Đèn Trợ lí Ngữ Văn"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 inline-flex items-center gap-2.5 pl-2 pr-4 py-2 font-bold text-sm shadow-xl cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0"
          style={{
            background: theme.palette.heroGradient,
            color: '#FFFFFF',
            borderRadius: `${theme.radius.button}px`,
            border: `2px solid ${theme.palette.accent}`,
          }}
        >
          <ThanDenAvatar sizeClass="w-8 h-8" />
          <span>Thần Đèn</span>
          <Sparkles className="w-3.5 h-3.5 opacity-90" />
        </button>
      )}

      {/* Slide-Over Chat Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]">
          <div
            className="w-full sm:w-[430px] h-full flex flex-col shadow-2xl border-l"
            style={{
              backgroundColor: theme.palette.surface,
              borderColor: theme.palette.borderStrong,
              color: theme.palette.text,
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Thần Đèn Trợ lí Ngữ Văn"
          >
            {/* Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between gap-2 text-white shrink-0"
              style={{ background: theme.palette.heroGradient }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ThanDenAvatar sizeClass="w-10 h-10" />
                <div className="min-w-0">
                  <div className="font-theme-heading text-sm sm:text-base font-bold truncate">
                    Thần Đèn Trợ lí Ngữ Văn
                  </div>
                  <div className="text-[11px] text-white/85 truncate">
                    Chỉ gợi mở tư duy · Không làm hộ bài
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Làm mới cuộc trò chuyện"
                  aria-label="Làm mới cuộc trò chuyện"
                  className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Thu gọn Thần Đèn"
                  aria-label="Thu gọn Thần Đèn"
                  className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Learning Context Indicator */}
            <div
              className="px-4 py-2 border-b text-[11px] flex items-center justify-between gap-2 shrink-0"
              style={{
                backgroundColor: theme.palette.surfaceAlt,
                borderColor: theme.palette.border,
                color: theme.palette.textMuted,
              }}
            >
              <span className="truncate">
                Đang ở: <strong style={{ color: theme.palette.primary }}>{context.pageLabel}</strong>
                {context.examTitle ? ` · ${context.examTitle}` : ''}
              </span>
            </div>

            {/* Quick Suggestion Chips */}
            <div
              className="px-3.5 py-2.5 border-b flex flex-wrap gap-1.5 shrink-0"
              style={{ borderColor: theme.palette.border }}
            >
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={(e) => sendMessage(q, e)}
                  className="text-[11px] font-medium px-2.5 py-1 border transition-colors hover:opacity-85 cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: theme.palette.surfaceAlt,
                    borderColor: theme.palette.borderStrong,
                    borderRadius: `${theme.radius.input}px`,
                    color: theme.palette.text,
                  }}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Message History */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className="max-w-[88%] px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap"
                    style={{
                      backgroundColor:
                        m.role === 'user'
                          ? theme.palette.primary
                          : m.isError
                            ? 'rgba(220, 38, 38, 0.1)'
                            : theme.palette.surfaceAlt,
                      color:
                        m.role === 'user'
                          ? theme.id === 'lien_quan'
                            ? '#0B1120'
                            : '#FFFFFF'
                          : m.isError
                            ? '#DC2626'
                            : theme.palette.text,
                      border: `1px solid ${
                        m.role === 'user'
                          ? 'transparent'
                          : m.isError
                            ? '#EF4444'
                            : theme.palette.border
                      }`,
                      borderRadius: `${theme.radius.input}px`,
                    }}
                  >
                    {m.isError && (
                      <div className="flex items-center gap-1.5 font-bold mb-1 text-xs">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Thông báo
                      </div>
                    )}
                    {m.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div
                    className="px-3.5 py-2.5 text-xs flex items-center gap-2 border"
                    style={{
                      backgroundColor: theme.palette.surfaceAlt,
                      borderColor: theme.palette.border,
                      borderRadius: `${theme.radius.input}px`,
                      color: theme.palette.primary,
                    }}
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Thần Đèn đang suy nghĩ gợi ý cho bạn...</span>
                  </div>
                </div>
              )}
              <div ref={listEndRef} />
            </div>

            {/* Composer Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="p-3 border-t flex items-center gap-2 shrink-0"
              style={{
                borderColor: theme.palette.border,
                backgroundColor: theme.palette.surfaceAlt,
              }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Hỏi Thần Đèn gợi ý dàn ý, từ khóa..."
                className="flex-1 px-3 py-2 text-xs sm:text-sm border outline-none"
                style={{
                  backgroundColor: theme.palette.surface,
                  borderColor: theme.palette.borderStrong,
                  borderRadius: `${theme.radius.input}px`,
                  color: theme.palette.text,
                }}
              />
              <TactileButton
                type="submit"
                size="sm"
                disabled={loading || !input.trim()}
                onClick={(e) => {
                  // Play Pop/Swoosh & ripple when clicking Send button directly
                  e.preventDefault();
                  sendMessage(input, e);
                }}
                aria-label="Gửi câu hỏi cho Thần Đèn"
              >
                <Send className="w-4 h-4" />
                Gửi
              </TactileButton>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
