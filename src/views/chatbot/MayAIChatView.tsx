import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

export interface SuggestedTour {
  id: string;
  name: string;
  basePrice: number;
  featuredImage: string;
  nextDepartureDate: string;
  totalAvailableSeats: number;
  underBudget?: number;
}

interface MayAIChatViewProps {
  onSelectTour?: (tourId: string) => void;
  onRequestCustomTour?: () => void;
}

const QUICK_PROMPTS = [
  { id: 'dalat', label: 'Đà Lạt 3N2Đ, dưới 4 triệu/người' },
  { id: 'beach', label: 'Đi biển cuối tuần cho 2 người' },
  { id: 'suggest', label: 'Tìm tour phù hợp với tôi' },
];

/**
 * Mây AI View Component (React + Motion.dev)
 * Triển khai theo giao diện Figma Mây AI (Pages 1–8) & tuân thủ prefers-reduced-motion
 */
export const MayAIChatView: React.FC<MayAIChatViewProps> = ({
  onSelectTour,
  onRequestCustomTour,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Array<{
    role: 'user' | 'bot';
    text: string;
    tours?: SuggestedTour[];
    quickReplies?: string[];
  }>>([]);
  const [loading, setLoading] = useState(false);

  const cardTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 320, damping: 28 };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chatbot/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, session_id: 'react-mayai' }),
      });
      const json = await res.json();
      const d = json.data || {};
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          text: d.reply,
          tours: d.suggested_tours || [],
          quickReplies: d.quick_replies || [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white min-h-screen flex flex-col border-x border-slate-100">
      <header className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
            ☁
          </div>
          <div>
            <h2 className="font-bold text-sm text-slate-900">Mây AI</h2>
            <p className="text-xs text-slate-500">Trợ lý du lịch · Luôn sẵn sàng</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={cardTransition}
          >
            <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2">
              KHÁM PHÁ VIỆT NAM CÙNG MÂY
            </p>
            <h1 className="text-3xl font-extrabold text-slate-900 leading-tight mb-4">
              Chuyến đi hay, bắt đầu từ một câu hỏi.
            </h1>
            <div className="space-y-2.5">
              {QUICK_PROMPTS.map((prompt, index) => (
                <motion.button
                  key={prompt.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...cardTransition, delay: shouldReduceMotion ? 0 : index * 0.06 }}
                  onClick={() => sendMessage(prompt.label)}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 bg-white text-left text-sm font-medium text-slate-800 hover:border-slate-300 flex items-center justify-between"
                >
                  <span>{prompt.label}</span>
                  <span className="text-slate-400">›</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => (
              <motion.div
                key={idx}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={cardTransition}
                className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}
              >
                {msg.role === 'user' ? (
                  <div className="bg-slate-200 text-slate-900 text-sm px-4 py-2.5 rounded-2xl rounded-tr-none max-w-[85%]">
                    {msg.text}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-3.5 rounded-2xl border border-slate-200 bg-white text-sm text-slate-800">
                      {msg.text}
                    </div>
                    {msg.tours?.map((tour) => (
                      <div
                        key={tour.id}
                        className="rounded-2xl border border-slate-200 overflow-hidden bg-white"
                      >
                        <img
                          src={tour.featuredImage}
                          alt={tour.name}
                          className="w-full h-36 object-cover"
                        />
                        <div className="p-3.5 flex items-center justify-between">
                          <div>
                            <div className="font-bold text-sm text-slate-900">{tour.name}</div>
                            <div className="text-xs text-slate-500">
                              Còn {tour.totalAvailableSeats} chỗ · {tour.basePrice.toLocaleString('vi-VN')}đ/người
                            </div>
                          </div>
                          <button
                            onClick={() => onSelectTour?.(tour.id)}
                            className="text-xs font-bold text-sky-600"
                          >
                            Xem tour →
                          </button>
                        </div>
                      </div>
                    ))}
                    {msg.quickReplies && msg.quickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr}
                            onClick={() =>
                              qr === 'Yêu cầu thiết kế tour riêng'
                                ? onRequestCustomTour?.()
                                : sendMessage(qr)
                            }
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white"
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        {loading && <div className="text-xs text-slate-400">Mây đang kiểm tra lịch và chỗ trống…</div>}
      </div>

      <footer className="p-3.5 border-t border-slate-100">
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
            placeholder="Nhắn cho Mây…"
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            onClick={() => sendMessage(input)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            Gửi
          </button>
        </div>
      </footer>
    </div>
  );
};
