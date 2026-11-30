import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { SandboxEngine } from '../game/engine';
import { ChatMessage } from '../game/types';

interface ChatOverlayProps {
  messages: ChatMessage[];
  engine: SandboxEngine | null;
  onClose: () => void;
}

const QUICK_CODES = ['/agera', '/supra', '/bike', '/sniper', '/night', '/day', '/god', '/5star', '/clear'];

export const ChatOverlay: React.FC<ChatOverlayProps> = ({ messages, engine, onClose }) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    engine?.runChatCommand(input);
    setInput('');
  };

  return (
    <div className="absolute left-1/2 top-16 -translate-x-1/2 z-30 w-[92vw] max-w-md rounded-2xl lac-panel p-3.5 shadow-2xl pointer-events-auto animate-pop-in">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-white/85">
          LAC Server Chat &amp; Cheat Console
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/10 text-white/70 cursor-pointer"
          aria-label="Close chat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-h-32 overflow-y-auto space-y-1 mb-2.5 px-2 py-1.5 rounded-xl bg-black/45 text-xs">
        {messages.map((m) => (
          <div key={m.id} className="leading-snug">
            <span className="font-extrabold mr-1.5" style={{ color: m.color }}>
              [{m.sender}]
            </span>
            <span className="text-white/90">{m.text}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1 mb-2.5">
        {QUICK_CODES.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => engine?.runChatCommand(code)}
            className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-bold text-sky-300 cursor-pointer"
          >
            {code}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type message or cheat (/agera, /sniper, /night)..."
          className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-white/20 text-xs text-white placeholder-white/40 focus:outline-none focus:border-sky-400"
        />
        <button
          type="submit"
          className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold cursor-pointer"
          aria-label="Send"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
