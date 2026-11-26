import { useEffect, useState, type FormEvent } from 'react';
import { Bot, Send, User as UserIcon } from 'lucide-react';
import {
  extractErrorMessage,
  fetchAssistantStatus,
  sendAssistantMessage,
} from '../lib/api.ts';
import type { StudentRecord } from '../types/index.ts';

interface AssistantViewProps {
  students: StudentRecord[];
}

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTED_PROMPTS = [
  'Prepare a 15-minute Parent-Teacher Meeting agenda for a student with declining attendance.',
  'Suggest Remedial Classes strategies for a student failing 2 or more subjects in Unit Tests.',
  'How should a Class Teacher address consecutive absences before Half-Yearly Examinations?',
];

export function AssistantView({ students }: AssistantViewProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [modelName, setModelName] = useState<string>('');
  const [contextStudentId, setContextStudentId] = useState<string>('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Namaste! I am the School Support Assistant integrated via OpenRouter. Select a student record above to include their attendance, assessment performance, and SHAP risk factors in the conversation, or ask any academic counselling question.',
    },
  ]);

  useEffect(() => {
    fetchAssistantStatus()
      .then((res) => {
        setConfigured(res.configured);
        setModelName(res.model);
      })
      .catch(() => {
        setConfigured(false);
      });
  }, []);

  async function submitPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    setError(null);
    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const apiHistory = nextHistory
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await sendAssistantMessage({
        messages: apiHistory,
        studentId: contextStudentId || undefined,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
        },
      ]);
      setConfigured(true);
      setModelName(res.model);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to reach OpenRouter assistant service.');
      setError(msg);
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    submitPrompt(input);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2454]">School Support Assistant</h1>
          <p className="text-sm text-[#4B638E] mt-0.5">
            OpenRouter-backed guidance for Class Teachers, Subject Teachers, and School
            Administrators {modelName ? `· Model: ${modelName}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="ctx-student" className="text-xs font-semibold text-[#35507D]">
            Student Context:
          </label>
          <select
            id="ctx-student"
            value={contextStudentId}
            onChange={(e) => setContextStudentId(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-xl border border-[#DCE6F7] bg-white text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2]"
          >
            <option value="">General School Mode (No student attached)</option>
            {students.map((s) => (
              <option key={s._id} value={s.studentId}>
                {s.studentId} — {s.name} ({s.className} · {s.currentRiskLevel})
              </option>
            ))}
          </select>
        </div>
      </div>

      {configured === false && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]">
          OpenRouter is not configured yet on the backend (`OPENROUTER_API_KEY` is unset). Add{' '}
          <span className="font-mono-tabular font-semibold">OPENROUTER_API_KEY</span> to your server
          environment secrets to enable live assistant responses.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
        >
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E5ECF8] rounded-2xl flex flex-col h-[560px] overflow-hidden shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D6FF2] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#1D6FF2] text-white font-medium shadow-xs'
                    : 'bg-[#F8FAFF] border border-[#E2EAF8] text-[#0F2454]'
                }`}
              >
                {msg.content}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-[#EFF4FC] border border-[#DCE6F7] text-[#0F2454] flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D6FF2] flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-[#F8FAFF] border border-[#E2EAF8] rounded-2xl px-4 py-3 text-xs text-[#64789C]">
                Preparing counselling suggestions...
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#EEF3FB] bg-[#F8FAFF] px-5 py-3.5 space-y-3">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitPrompt(prompt)}
                disabled={sending}
                className="text-xs px-3 py-1.5 rounded-lg bg-white border border-[#DCE6F7] text-[#35507D] hover:border-[#1D6FF2] hover:text-[#1D6FF2] transition-colors cursor-pointer text-left"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for Academic Counselling notes, Remedial Classes ideas, or Parent-Teacher Meeting agendas..."
              className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-[#DCE6F7] bg-white text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-50 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
