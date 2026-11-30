import React from 'react';
import {
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Smartphone,
  ShieldAlert,
  Sun,
  Sparkles,
} from 'lucide-react';
import { GraphicsQuality, HudSnapshot, TimeOfDay } from '../game/types';

export type TouchOverlayMode = 'auto' | 'on' | 'off';

interface PauseModalProps {
  hud: HudSnapshot;
  touchMode: TouchOverlayMode;
  onChangeTouchMode: (m: TouchOverlayMode) => void;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onChangeGraphics: (q: GraphicsQuality) => void;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  touchMode,
  onChangeTouchMode,
  onChangeTimeOfDay,
  onChangeGraphics,
  onResume,
  onRestart,
  onToggleMute,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/72">
      <div className="w-full max-w-md rounded-2xl bg-[#11151d] border border-white/15 p-5 sm:p-6 shadow-2xl animate-pop-in">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
              {hud.district}
            </p>
            <h2 className="text-2xl font-black tracking-tight text-white">GAME PAUSED</h2>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-white/50">Cash</p>
            <p className="text-lg font-black tabular-nums text-emerald-400">
              ${hud.cash.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Graphics & Time Settings */}
        <div className="space-y-2.5 mb-4">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/45 border border-white/10">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white/80">
              <Sparkles className="w-4 h-4 text-amber-400" /> Graphics
            </span>
            <div className="flex gap-1">
              {(['ultra', 'high', 'medium'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => onChangeGraphics(q)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase cursor-pointer ${
                    hud.graphicsQuality === q
                      ? 'bg-white text-slate-950'
                      : 'bg-white/10 text-white/70'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/45 border border-white/10">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white/80">
              <Sun className="w-4 h-4 text-sky-400" /> Time of Day
            </span>
            <div className="flex gap-1">
              {(['day', 'sunset', 'night'] as TimeOfDay[]).map((t) => (
                <button
                  key={t}
                  onClick={() => onChangeTimeOfDay(t)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase cursor-pointer ${
                    hud.timeOfDay === t
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-white/10 text-white/70'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sound & Touch Overlay Toggles */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <button
            onClick={onToggleMute}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
          >
            {hud.muted ? (
              <>
                <VolumeX className="w-4 h-4 text-red-400" /> Sound: Off
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-emerald-400" /> Sound: On
              </>
            )}
          </button>

          <button
            onClick={() => {
              const next: TouchOverlayMode =
                touchMode === 'auto' ? 'on' : touchMode === 'on' ? 'off' : 'auto';
              onChangeTouchMode(next);
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-amber-300" />
            Touch HUD: {touchMode.toUpperCase()}
          </button>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onResume}
            className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-white hover:bg-neutral-200 text-slate-950 font-black text-sm uppercase tracking-wider cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            Resume
          </button>
          <button
            onClick={onRestart}
            className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-300 font-bold text-sm uppercase tracking-wider hover:bg-red-500/25 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Respawn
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
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-black/80">
      <div className="w-full max-w-md rounded-2xl bg-[#12151c] border border-red-500/50 p-6 shadow-2xl animate-pop-in text-center">
        <h2 className="text-4xl font-black tracking-widest text-red-500 mb-1">WASTED</h2>
        <p className="text-xs text-white/60 uppercase tracking-widest mb-5">
          Downed in {hud.district}
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <div className="rounded-xl bg-black/50 border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/50 mb-1">Cash</p>
            <p className="text-base font-black tabular-nums text-emerald-400">
              ${hud.cash.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-black/50 border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/50 mb-1">Takedowns</p>
            <p className="text-base font-black tabular-nums text-white">{hud.takedowns}</p>
          </div>
          <div className="rounded-xl bg-black/50 border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/50 mb-1">Stunts</p>
            <p className="text-base font-black tabular-nums text-amber-400">{hud.stuntsLanded}</p>
          </div>
        </div>

        <button
          onClick={onRestart}
          className="w-full flex items-center justify-center gap-2.5 py-4 rounded-xl bg-white hover:bg-neutral-200 text-slate-950 font-black text-base uppercase tracking-wider cursor-pointer"
        >
          <ShieldAlert className="w-5 h-5" />
          Respawn In Los Angeles
        </button>
      </div>
    </div>
  );
};
