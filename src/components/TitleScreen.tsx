import React from 'react';
import { Volume2, VolumeX, Play, Trophy, Gamepad2 } from 'lucide-react';

interface TitleScreenProps {
  highScore: number;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  highScore,
  muted,
  onStart,
  onToggleMute,
}) => {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between pointer-events-auto">
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#090714]/85 border border-[#00f5d4]/30">
          <Trophy className="w-4 h-4 text-[#fbbf24]" strokeWidth={2} />
          <span className="text-xs font-semibold tracking-wider uppercase text-[#94a3b8]">
            Best Haul
          </span>
          <span className="text-sm font-black tabular-nums text-[#fbbf24]">
            ${highScore.toLocaleString()}
          </span>
        </div>

        <button
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="p-2.5 rounded-xl bg-[#090714]/85 border border-white/15 text-[#f8fafc] hover:border-[#00f5d4] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5 text-[#ff2a85]" /> : <Volume2 className="w-5 h-5 text-[#00f5d4]" />}
        </button>
      </div>

      {/* Center-Left Bespoke SVG Lockup leaving 3D LA skyline open */}
      <div className="my-auto max-w-xl animate-pop-in pointer-events-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-3 rounded-lg bg-[#ff2a85]/20 border border-[#ff2a85]/50 text-[#ff2a85] text-[11px] font-extrabold tracking-[0.2em] uppercase">
          <Gamepad2 className="w-3.5 h-3.5" />
          Open-World 3D Crime Sandbox
        </div>

        {/* Bespoke Inline SVG Title Lockup */}
        <svg
          viewBox="0 0 540 132"
          className="w-full max-w-[460px] h-auto mb-3 drop-shadow-[0_8px_24px_rgba(255,42,133,0.35)]"
          role="img"
          aria-label="Neon Syndicate LA"
        >
          <defs>
            <linearGradient id="neonTitleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00f5d4" />
              <stop offset="52%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#ff2a85" />
            </linearGradient>
            <linearGradient id="laBadgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff2a85" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <path
            d="M8 14 L388 14 L372 70 L8 70 Z"
            fill="#090714"
            fillOpacity="0.88"
            stroke="#00f5d4"
            strokeWidth="2.5"
          />
          <text
            x="24"
            y="54"
            fill="url(#neonTitleGrad)"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="40"
            letterSpacing="2"
          >
            NEON SYNDICATE
          </text>
          <path
            d="M394 14 L526 14 L510 70 L378 70 Z"
            fill="url(#laBadgeGrad)"
          />
          <text
            x="452"
            y="55"
            textAnchor="middle"
            fill="#090714"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="38"
            letterSpacing="2"
          >
            L.A.
          </text>
          <rect x="8" y="82" width="160" height="4" rx="2" fill="#00f5d4" />
          <rect x="176" y="82" width="76" height="4" rx="2" fill="#ff2a85" />
          <text
            x="10"
            y="108"
            fill="#cbd5e1"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="700"
            fontSize="16"
            letterSpacing="4.5"
          >
            SUNSET GRID // ANIME OVERDRIVE
          </text>
        </svg>

        <div className="flex flex-wrap items-center gap-3 mt-4">
          <button
            onClick={onStart}
            className="group inline-flex items-center gap-3 px-7 py-4 rounded-2xl bg-gradient-to-r from-[#00f5d4] via-[#06b6d4] to-[#ff2a85] text-[#090714] font-black text-base tracking-wider uppercase shadow-[0_0_28px_rgba(0,245,212,0.45)] hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Play className="w-5 h-5 fill-[#090714]" />
            Hit The Streets
          </button>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#090714]/88 border border-white/10 text-xs text-[#cbd5e1] font-medium">
        <span>
          <strong className="text-[#00f5d4]">WASD / Stick</strong> Move &amp; Drive ·{' '}
          <strong className="text-[#00f5d4]">Mouse / Drag</strong> Aim ·{' '}
          <strong className="text-[#ff2a85]">E / F</strong> Jack Car ·{' '}
          <strong className="text-[#fbbf24]">Space</strong> Jump / Drift ·{' '}
          <strong className="text-[#fbbf24]">Shift</strong> Sprint / Nitro
        </span>
        <span className="text-[#94a3b8] hidden sm:inline">Press Enter or Tap to Play</span>
      </div>
    </div>
  );
};
