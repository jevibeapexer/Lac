import React, { useRef, useState } from 'react';
import {
  Pause,
  Volume2,
  VolumeX,
  Star,
  Car,
  Crosshair,
  Zap,
  Shield,
  Heart,
  RefreshCw,
} from 'lucide-react';
import { HudSnapshot, WeaponId } from '../game/types';
import { SandboxEngine, WEAPONS } from '../game/engine';

interface GameHUDProps {
  hud: HudSnapshot;
  engine: SandboxEngine | null;
  showTouchControls: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  engine,
  showTouchControls,
  onPause,
  onToggleMute,
}) => {
  const [stickPos, setStickPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const stickOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const lookPointerRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    stickOriginRef.current = { x: cx, y: cy, pointerId: e.pointerId };
    updateStick(e.clientX, e.clientY, cx, cy);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = stickOriginRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY, origin.x, origin.y);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = stickOriginRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    e.stopPropagation();
    stickOriginRef.current = null;
    setStickPos({ x: 0, y: 0 });
    engine?.setVirtualInput({ moveX: 0, moveY: 0 });
  };

  const updateStick = (px: number, py: number, cx: number, cy: number) => {
    const maxR = 44;
    let dx = px - cx;
    let dy = py - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickPos({ x: dx, y: dy });
    engine?.setVirtualInput({
      moveX: dx / maxR,
      moveY: -dy / maxR,
    });
  };

  // Touch camera drag zone on right side of screen
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const lp = lookPointerRef.current;
    if (!lp || lp.pointerId !== e.pointerId) return;
    const dx = e.clientX - lp.x;
    const dy = e.clientY - lp.y;
    lp.x = e.clientX;
    lp.y = e.clientY;
    engine?.addLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current?.pointerId === e.pointerId) {
      lookPointerRef.current = null;
    }
  };

  const cosYaw = Math.cos(hud.playerYaw);
  const sinYaw = Math.sin(hud.playerYaw);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Touch Camera Drag Zone (behind interactive buttons, right half) */}
      {showTouchControls && (
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="absolute top-16 right-0 bottom-0 left-1/2 pointer-events-auto touch-none"
        />
      )}

      {/* Floating World-to-Screen Popups */}
      {hud.popups.map((p) => (
        <div
          key={p.id}
          style={{ left: p.screenX, top: p.screenY, color: p.color }}
          className="absolute font-black text-sm sm:text-base tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] animate-float-up whitespace-nowrap"
        >
          {p.text}
        </div>
      ))}

      {/* Center Reticle & Hit Marker */}
      {!hud.inVehicle && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="w-5 h-5 rounded-full border border-[#00f5d4]/70 flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-[#ff2a85]" />
          </div>
        </div>
      )}
      {hud.hitMarkerTicks > 0 && (
        <div className="absolute left-1/2 top-1/2 animate-hit-flash">
          <svg width="28" height="28" viewBox="0 0 28 28" className="text-[#ff2a85]">
            <path
              d="M5 5 L10 10 M23 5 L18 10 M5 23 L10 18 M23 23 L18 18"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* Top Row: Radar (Left) & Stats/Wanted/Controls (Right) */}
      <div className="flex items-start justify-between p-3 sm:p-5 gap-3">
        {/* Top-Left: Neon LA Radar */}
        <div className="flex flex-col items-start gap-1.5">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#090714]/88 border-2 border-[#00f5d4]/50 shadow-[0_0_20px_rgba(0,245,212,0.2)] overflow-hidden">
            {/* Radar Crosshair Grid */}
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
              <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(0,245,212,0.16)" strokeWidth="1" />
              <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

              {/* Rotated World Blips */}
              {hud.radarBlips.map((b, idx) => {
                // Rotate relative vector by camera yaw so "up" is camera forward
                const rx = b.dx * cosYaw - b.dz * sinYaw;
                const rz = b.dx * sinYaw + b.dz * cosYaw;
                const px = 50 + rx * 42;
                const py = 50 + rz * 42;
                const fill =
                  b.kind === 'police'
                    ? '#ef4444'
                    : b.kind === 'enemy'
                    ? '#ff2a85'
                    : b.kind === 'ramp'
                    ? '#fbbf24'
                    : '#00f5d4';
                const radius = b.kind === 'car' ? 2.2 : 3.0;
                return <circle key={idx} cx={px} cy={py} r={radius} fill={fill} />;
              })}

              {/* Player Arrow at Center */}
              <polygon points="50,43 45,55 50,52 55,55" fill="#f8fafc" />
            </svg>
          </div>
          <div className="px-2.5 py-0.5 rounded-md bg-[#090714]/88 border border-white/10 text-[10px] font-bold tracking-wider uppercase text-[#cbd5e1]">
            {hud.district}
          </div>
        </div>

        {/* Top-Right: Wanted, Cash, Health/Armor, Weapon, Mute/Pause */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Cash Pill */}
            <div className="px-3 py-1.5 rounded-xl bg-[#090714]/88 border border-[#22c55e]/40 text-sm sm:text-base font-black tabular-nums text-[#22c55e]">
              ${hud.cash.toLocaleString()}
            </div>

            <button
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute' : 'Mute'}
              className="p-2 rounded-xl bg-[#090714]/88 border border-white/15 text-[#f8fafc] hover:border-[#00f5d4] cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-[#ff2a85]" /> : <Volume2 className="w-4 h-4 text-[#00f5d4]" />}
            </button>

            <button
              onClick={onPause}
              aria-label="Pause game"
              className="p-2 rounded-xl bg-[#090714]/88 border border-white/15 text-[#f8fafc] hover:border-[#ff2a85] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Wanted Stars & Heat Meter */}
          <div className="flex flex-col items-end gap-1 px-3 py-1.5 rounded-xl bg-[#090714]/88 border border-white/10">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((starIdx) => {
                const active = starIdx <= hud.wantedStars;
                return (
                  <Star
                    key={starIdx}
                    className={`w-4 h-4 ${
                      active ? 'text-[#fbbf24] fill-[#fbbf24]' : 'text-white/15'
                    }`}
                  />
                );
              })}
            </div>
            {hud.wantedStars > 0 && (
              <div className="flex items-center gap-2 w-full">
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#00f5d4]">
                  {hud.evadingPolice ? 'EVADING' : 'PURSUIT'}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden min-w-[54px]">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.round(hud.heatProgress * 100)}%`,
                      backgroundColor: hud.evadingPolice ? '#00f5d4' : '#ff2a85',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Health & Armor Bars */}
          <div className="w-40 sm:w-48 px-3 py-2 rounded-xl bg-[#090714]/88 border border-white/10 space-y-1.5">
            <div className="flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 text-[#ff2a85] shrink-0" />
              <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#ff2a85] to-[#fb7185] transition-all duration-100"
                  style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                />
              </div>
              <span className="text-[11px] font-black tabular-nums text-[#f8fafc] w-7 text-right">
                {hud.health}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-all duration-100"
                  style={{ width: `${Math.min(100, (hud.armor / 50) * 100)}%` }}
                />
              </div>
              <span className="text-[11px] font-bold tabular-nums text-[#94a3b8] w-7 text-right">
                {hud.armor}
              </span>
            </div>
          </div>

          {/* Weapon Selector Pills */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            {(['pistol', 'smg', 'plasma'] as WeaponId[]).map((wId, idx) => {
              const selected = hud.weaponId === wId;
              const spec = WEAPONS[wId];
              return (
                <button
                  key={wId}
                  onClick={() => engine?.selectWeapon(wId)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black tracking-wider border cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#00f5d4]/20 border-[#00f5d4] text-[#00f5d4]'
                      : 'bg-[#090714]/88 border-white/10 text-[#94a3b8] hover:text-[#f8fafc]'
                  }`}
                >
                  {idx + 1}:{spec.shortLabel}
                </button>
              );
            })}
            <div className="px-2.5 py-1 rounded-lg bg-[#090714]/88 border border-white/10 text-[11px] font-black tabular-nums text-[#f8fafc]">
              {hud.reloading ? 'RLD' : `${hud.ammo}/${hud.magSize}`}
            </div>
          </div>
        </div>
      </div>

      {/* Center Action Banner & Enter Car Prompt */}
      <div className="absolute left-1/2 top-24 -translate-x-1/2 flex flex-col items-center gap-2 text-center">
        {hud.bannerText && (
          <div
            style={{ borderColor: hud.bannerColor, color: hud.bannerColor }}
            className="px-4 py-1.5 rounded-xl bg-[#090714]/90 border font-black text-xs sm:text-sm tracking-widest uppercase shadow-lg animate-pop-in"
          >
            {hud.bannerText}
          </div>
        )}
      </div>

      {!hud.inVehicle && hud.nearbyVehiclePrompt && (
        <div className="absolute left-1/2 bottom-24 sm:bottom-10 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={() => engine?.triggerVirtualAction('enterExit')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#090714]/92 border border-[#00f5d4] text-[#00f5d4] font-black text-xs tracking-wider uppercase shadow-[0_0_20px_rgba(0,245,212,0.3)] cursor-pointer"
          >
            <Car className="w-4 h-4" />
            [E] Enter {hud.nearbyVehiclePrompt}
          </button>
        </div>
      )}

      {/* Vehicle Speedometer & Nitro */}
      {hud.inVehicle && (
        <div className="absolute left-1/2 bottom-5 -translate-x-1/2 flex items-center gap-4 px-4 py-2 rounded-2xl bg-[#090714]/90 border border-[#ff2a85]/45">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-widest text-[#94a3b8]">
              {hud.vehicleName}
            </p>
            <p className="text-xl font-black tabular-nums text-[#f8fafc] leading-none">
              {hud.speedMph} <span className="text-[11px] font-bold text-[#00f5d4]">MPH</span>
            </p>
          </div>
          <div className="w-24">
            <div className="flex justify-between text-[9px] font-bold uppercase text-[#fbbf24] mb-0.5">
              <span>Nitro</span>
              <span className="tabular-nums">{hud.nitro}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00f5d4] to-[#fbbf24]"
                style={{ width: `${hud.nitro}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Android / Mobile Virtual Touch Controls */}
      {showTouchControls && (
        <>
          {/* Left Thumb Virtual Analog Stick */}
          <div className="absolute left-5 bottom-6 pointer-events-auto">
            <div
              onPointerDown={handleStickDown}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickUp}
              onPointerCancel={handleStickUp}
              className="relative w-32 h-32 rounded-full bg-[#090714]/75 border-2 border-[#00f5d4]/45 flex items-center justify-center touch-none"
            >
              <div
                className="w-12 h-12 rounded-full bg-gradient-to-br from-[#00f5d4] to-[#06b6d4] shadow-[0_0_16px_rgba(0,245,212,0.5)] border-2 border-white/60"
                style={{
                  transform: `translate(${stickPos.x}px, ${stickPos.y}px)`,
                }}
              />
            </div>
          </div>

          {/* Right Thumb Ergonomic Action Cluster */}
          <div className="absolute right-5 bottom-6 flex flex-col items-end gap-3 pointer-events-auto">
            <div className="flex items-center gap-2.5">
              {/* Swap Weapon / Reload */}
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engine?.triggerVirtualAction('cycleWeapon');
                }}
                className="w-12 h-12 rounded-full bg-[#090714]/85 border border-white/25 flex items-center justify-center text-[#f8fafc] active:scale-95 touch-none"
                aria-label="Swap weapon"
              >
                <RefreshCw className="w-5 h-5 text-[#fbbf24]" />
              </button>

              {/* Enter / Exit Vehicle */}
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engine?.triggerVirtualAction('enterExit');
                }}
                className={`w-13 h-13 rounded-full border-2 flex items-center justify-center active:scale-95 touch-none ${
                  hud.inVehicle || hud.nearbyVehiclePrompt
                    ? 'bg-[#00f5d4]/25 border-[#00f5d4] text-[#00f5d4]'
                    : 'bg-[#090714]/80 border-white/20 text-[#94a3b8]'
                }`}
                aria-label="Enter or exit vehicle"
              >
                <Car className="w-6 h-6" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Jump / Handbrake Drift */}
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engine?.setVirtualInput({ jumpOrDrift: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  engine?.setVirtualInput({ jumpOrDrift: false });
                }}
                onPointerCancel={() => engine?.setVirtualInput({ jumpOrDrift: false })}
                className="w-14 h-14 rounded-full bg-[#090714]/85 border-2 border-[#fbbf24]/70 text-[#fbbf24] font-black text-[11px] uppercase tracking-wider active:scale-95 touch-none"
              >
                {hud.inVehicle ? 'DRIFT' : 'JUMP'}
              </button>

              {/* Sprint / Nitro Boost */}
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engine?.setVirtualInput({ sprinting: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  engine?.setVirtualInput({ sprinting: false });
                }}
                onPointerCancel={() => engine?.setVirtualInput({ sprinting: false })}
                className="w-14 h-14 rounded-full bg-[#090714]/85 border-2 border-[#00f5d4]/70 text-[#00f5d4] flex flex-col items-center justify-center active:scale-95 touch-none"
              >
                <Zap className="w-5 h-5" />
                <span className="text-[9px] font-black uppercase">
                  {hud.inVehicle ? 'NOS' : 'RUN'}
                </span>
              </button>

              {/* Fire / Drive-By */}
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engine?.setVirtualInput({ firing: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  engine?.setVirtualInput({ firing: false });
                }}
                onPointerCancel={() => engine?.setVirtualInput({ firing: false })}
                className="w-16 h-16 rounded-full bg-[#ff2a85]/30 border-2 border-[#ff2a85] text-[#ff2a85] flex flex-col items-center justify-center shadow-[0_0_20px_rgba(255,42,133,0.4)] active:scale-95 touch-none"
              >
                <Crosshair className="w-6 h-6" />
                <span className="text-[9px] font-black uppercase">FIRE</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
