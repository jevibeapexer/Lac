import React from 'react';
import { Play, RotateCcw, Volume2, VolumeX, Smartphone, Skull, Trophy, ShieldAlert } from 'lucide-react';
import { HudSnapshot } from '../game/types';

export type TouchOverlayMode = 'auto' | 'on' | 'off';

interface PauseModalProps {
  hud: HudSnapshot;
  touchMode: TouchOverlayMode;
  onChangeTouchMode: (m: TouchOverlayMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  touchMode,
  onChangeTouchMode,
  onResume,
  onRestart,
  onToggleMute,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#090714]/75">
      <div className="w-full max-w-md rounded-2xl bg-[#121024] border border-[#00f5d4]/40 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)] animate-pop-in">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#00f5d4]">
              {hud.district}
            </p>
            <h2 className="text-2xl font-black tracking-tight text-[#f8fafc]">PAUSED</h2>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Cash Haul</p>
            <p className="text-lg font-black tabular-nums text-[#22c55e]">
              ${hud.cash.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Quick Controls Overview */}
        <div className="rounded-xl bg-[#090714] border border-white/10 p-3.5 mb-4 text-xs text-[#cbd5e1] space-y-1.5">
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Move / Drive</span>
            <span className="font-bold text-[#f8fafc]">WASD / Arrows / Touch Stick</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Aim &amp; Shoot</span>
            <span className="font-bold text-[#f8fafc]">Mouse / Right-Drag + Click</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Enter / Exit Car</span>
            <span className="font-bold text-[#00f5d4]">E or F</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Jump / Drift</span>
            <span className="font-bold text-[#ff2a85]">Space</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Sprint / Nitro Boost</span>
            <span className="font-bold text-[#fbbf24]">Shift</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Weapons / Reload</span>
            <span className="font-bold text-[#f8fafc]">1 · 2 · 3 / Q / R</span>
          </div>
        </div>

        {/* Toggles */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <button
            onClick={onToggleMute}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1b1834] border border-white/10 hover:border-[#00f5d4]/60 text-xs font-bold text-[#f8fafc] cursor-pointer"
          >
            {hud.muted ? (
              <>
                <VolumeX className="w-4 h-4 text-[#ff2a85]" /> Sound: Muted
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-[#00f5d4]" /> Sound: On
              </>
            )}
          </button>

          <button
            onClick={() => {
              const next: TouchOverlayMode =
                touchMode === 'auto' ? 'on' : touchMode === 'on' ? 'off' : 'auto';
              onChangeTouchMode(next);
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1b1834] border border-white/10 hover:border-[#ff2a85]/60 text-xs font-bold text-[#f8fafc] cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-[#fbbf24]" />
            Touch Pad: {touchMode.toUpperCase()}
          </button>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onResume}
            className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-[#00f5d4] to-[#06b6d4] text-[#090714] font-black text-sm uppercase tracking-wider cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#090714]" />
            Resume
          </button>
          <button
            onClick={onRestart}
            className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-[#1e1b38] border border-[#ff2a85]/40 text-[#ff2a85] font-bold text-sm uppercase tracking-wider hover:bg-[#ff2a85]/15 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRestart }) => {
  const isNewBest = hud.cash > 0 && hud.cash >= hud.highScore;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#090714]/82">
      <div className="w-full max-w-md rounded-2xl bg-[#140e24] border border-[#ff2a85]/60 p-6 shadow-[0_24px_64px_rgba(255,42,133,0.3)] animate-pop-in text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#ff2a85]/20 border border-[#ff2a85]/50 mb-3">
          <Skull className="w-8 h-8 text-[#ff2a85]" />
        </div>
        <h2 className="text-3xl font-black tracking-wider text-[#ff2a85] mb-1">WASTED</h2>
        <p className="text-xs text-[#94a3b8] uppercase tracking-widest mb-5">
          Taken down in {hud.district}
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <div className="rounded-xl bg-[#090714] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-[#94a3b8] mb-1">Haul</p>
            <p className="text-base font-black tabular-nums text-[#22c55e]">
              ${hud.cash.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-[#090714] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-[#94a3b8] mb-1">Takedowns</p>
            <p className="text-base font-black tabular-nums text-[#00f5d4]">{hud.takedowns}</p>
          </div>
          <div className="rounded-xl bg-[#090714] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-[#94a3b8] mb-1">Stunts</p>
            <p className="text-base font-black tabular-nums text-[#fbbf24]">{hud.stuntsLanded}</p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1b1633] border border-[#fbbf24]/30 mb-5">
          <Trophy className="w-4 h-4 text-[#fbbf24]" />
          <span className="text-xs font-bold text-[#cbd5e1]">
            Best Score:{' '}
            <span className="text-[#fbbf24] tabular-nums">${hud.highScore.toLocaleString()}</span>
          </span>
          {isNewBest && (
            <span className="ml-1 px-2 py-0.5 rounded bg-[#fbbf24] text-[#090714] text-[10px] font-black uppercase">
              NEW BEST
            </span>
          )}
        </div>

        <button
          onClick={onRestart}
          className="w-full flex items-center justify-center gap-2.5 py-4 rounded-xl bg-gradient-to-r from-[#ff2a85] to-[#fbbf24] text-[#090714] font-black text-base uppercase tracking-wider shadow-[0_0_24px_rgba(255,42,133,0.45)] hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
        >
          <ShieldAlert className="w-5 h-5" />
          Respawn In LA
        </button>
      </div>
    </div>
  );
};
