import React from 'react';
import {
  Play,
  Volume2,
  VolumeX,
  Sun,
  Sunset,
  Moon,
  Siren,
  Box,
  Compass,
} from 'lucide-react';
import { StartPreset, TimeOfDay } from '../game/types';

interface TitleScreenProps {
  highScore: number;
  muted: boolean;
  timeOfDay: TimeOfDay;
  onSelectTimeOfDay: (tod: TimeOfDay) => void;
  onStart: (preset: StartPreset) => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  highScore,
  muted,
  timeOfDay,
  onSelectTimeOfDay,
  onStart,
  onToggleMute,
}) => {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-7 pointer-events-none bg-gradient-to-r from-black/72 via-black/35 to-transparent">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 pointer-events-auto">
        {/* Time-of-Day Live Skyline Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl lac-panel">
          {(
            [
              { id: 'day', label: 'LA Day', icon: Sun },
              { id: 'sunset', label: 'Sunset', icon: Sunset },
              { id: 'night', label: 'Night', icon: Moon },
            ] as Array<{ id: TimeOfDay; label: string; icon: typeof Sun }>
          ).map((t) => {
            const Icon = t.icon;
            const active = timeOfDay === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onSelectTimeOfDay(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-950'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3.5 py-2 rounded-xl lac-panel text-xs font-bold text-white/85">
            CASH RECORD:{' '}
            <span className="text-emerald-400 font-black tabular-nums">
              ${highScore.toLocaleString()}
            </span>
          </div>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="p-2.5 rounded-xl lac-panel text-white hover:bg-white/15 cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Center-Left Los Angeles Crimes Lockup & Mode Selector */}
      <div className="my-auto max-w-xl pointer-events-auto animate-pop-in">
        <div className="flex items-center gap-3.5 mb-3">
          {/* Iconic US Bank Tower Golden Sunset App Badge (Matching Image 8!) */}
          <div className="w-15 h-15 sm:w-17 sm:h-17 rounded-2xl overflow-hidden shadow-2xl border border-white/25 shrink-0">
            <svg viewBox="0 0 80 80" className="w-full h-full">
              <defs>
                <linearGradient id="lacSunGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="55%" stopColor="#fb923c" />
                  <stop offset="100%" stopColor="#ea580c" />
                </linearGradient>
              </defs>
              <rect width="80" height="80" fill="url(#lacSunGrad)" />
              <circle cx="24" cy="26" r="14" fill="#fef9c3" opacity="0.65" />
              {/* US Bank Tower Stepped Crown Silhouette */}
              <rect x="33" y="34" width="28" height="46" fill="#334155" />
              <rect x="36" y="23" width="22" height="14" fill="#475569" />
              <rect x="40" y="15" width="14" height="9" fill="#fef08a" />
              {/* Windows */}
              {[39, 46, 53, 60, 67].map((wy) => (
                <rect key={wy} x="37" y={wy} width="20" height="3" fill="#cbd5e1" opacity="0.8" />
              ))}
            </svg>
          </div>

          <div>
            <p className="text-[11px] font-extrabold tracking-[0.22em] uppercase text-amber-300">
              25 km² Open-World Sandbox · v2.0
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
              LOS ANGELES CRIMES
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/75 mt-1">
              Walk-In Garage · Sculpted Cars · LAX Runway · Free Roam
            </p>
          </div>
        </div>

        {/* Primary Free Roam CTA + Preset Quick Modes */}
        <div className="flex flex-wrap items-center gap-2.5 mt-5">
          <button
            onClick={() => onStart('freeroam')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-white hover:bg-neutral-100 text-slate-950 font-black text-sm sm:text-base tracking-wider uppercase shadow-[0_12px_32px_rgba(0,0,0,0.55)] active:scale-98 transition-transform cursor-pointer"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            Play Free Roam
          </button>

          <button
            onClick={() => onStart('stunt')}
            className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl lac-panel hover:bg-white/15 text-white font-extrabold text-xs uppercase tracking-wider cursor-pointer"
          >
            <Compass className="w-4 h-4 text-amber-300" />
            LAX Runway &amp; Stunts
          </button>

          <button
            onClick={() => onStart('pursuit')}
            className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl lac-panel hover:bg-red-500/20 border-red-400/40 text-white font-extrabold text-xs uppercase tracking-wider cursor-pointer"
          >
            <Siren className="w-4 h-4 text-red-400" />
            LAPD Night Chase
          </button>

          <button
            onClick={() => onStart('builder')}
            className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl lac-panel hover:bg-sky-500/20 border-sky-400/40 text-white font-extrabold text-xs uppercase tracking-wider cursor-pointer"
          >
            <Box className="w-4 h-4 text-sky-400" />
            Map Builder
          </button>
        </div>
      </div>

      {/* Bottom Controls Hint Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl lac-panel text-xs text-white/80">
        <span>
          <strong className="text-white">WASD / Touch</strong> Move &amp; Drive ·{' '}
          <strong className="text-white">E</strong> Enter Car/Bike ·{' '}
          <strong className="text-amber-300">Right-Click / Scope</strong> Sniper ADS ·{' '}
          <strong className="text-sky-300">B / Cube</strong> Map Editor ·{' '}
          <strong className="text-emerald-300">Phone</strong> Spawn Cars &amp; Cheats
        </span>
      </div>
    </div>
  );
};
