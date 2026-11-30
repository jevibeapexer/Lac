import React, { useEffect, useRef, useState } from 'react';
import {
  ThumbsUp,
  Video,
  Star,
  Smartphone,
  Trash2,
  CopyPlus,
  LogOut,
  Box,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Map as MapIcon,
} from 'lucide-react';
import { SandboxEngine } from '../game/engine';
import { EDITOR_PROP_SPECS } from '../game/models';
import { EditorPropKind, HudSnapshot, WeaponId } from '../game/types';
import { ChatOverlay } from './ChatOverlay';
import { PhoneModal } from './PhoneModal';

interface GameHUDProps {
  hud: HudSnapshot;
  engine: SandboxEngine | null;
  showTouchControls: boolean;
  onPause: () => void;
}

const WeaponSilhouette: React.FC<{ weapon: WeaponId }> = ({ weapon }) => {
  switch (weapon) {
    case 'fists':
      // Iconic LAC Clenched White Fist Icon (Images 4 & 7!)
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-8 sm:w-14 sm:h-9 fill-white">
          <rect x="12" y="8" width="8" height="17" rx="4" />
          <rect x="22" y="6" width="8" height="19" rx="4" />
          <rect x="32" y="7" width="8" height="18" rx="4" />
          <rect x="42" y="10" width="8" height="15" rx="4" />
          <path d="M12 22 H50 C52 22 53 35 45 38 H22 C14 38 12 32 12 22 Z" />
          <path d="M46 24 C53 24 55 30 50 35 L42 35 Z" opacity="0.9" />
        </svg>
      );
    case 'katana':
      return (
        <svg viewBox="0 0 118 34" className="w-24 h-7 sm:w-27 sm:h-8 fill-white">
          <rect x="6" y="16" width="24" height="4.5" rx="1.5" fill="#ef4444" />
          <rect x="30" y="11" width="3.5" height="14.5" rx="1" fill="#facc15" />
          <path d="M33.5 16 Q76 15.5 114 11 Q109 19 33.5 20.2 Z" />
        </svg>
      );
    case 'sniper':
      // Iconic LAC Sniper Rifle Silhouette (Image 3!)
      return (
        <svg viewBox="0 0 120 34" className="w-24 h-7 sm:w-28 sm:h-8 fill-white">
          <path d="M4 17 L24 15 L28 13 L66 13 L68 16 L116 16 L116 18.5 L68 18.5 L63 22 L54 22 L52 28 L47 28 L48 22 L34 22 L28 28 L23 27 L26 21 L4 23 Z" />
          {/* Scope */}
          <rect x="36" y="6" width="26" height="4.5" rx="1.5" />
          <polygon points="32,5 36,6 36,10.5 32,11.5" />
          <polygon points="62,6 67,4.5 67,12 62,10.5" />
          <rect x="41" y="10" width="3" height="3.5" />
          <rect x="55" y="10" width="3" height="3.5" />
        </svg>
      );
    case 'rifle':
      return (
        <svg viewBox="0 0 110 36" className="w-22 h-7 sm:w-26 sm:h-8 fill-white">
          <path d="M6 15 L24 14 L28 11 L72 11 L74 14 L104 14 L104 17 L74 17 L70 20 L58 20 L61 31 L54 32 L51 20 L39 20 L35 29 L30 28 L33 20 L6 23 Z" />
          <rect x="42" y="6.5" width="16" height="4" rx="1" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 110 34" className="w-22 h-7 sm:w-25 sm:h-8 fill-white">
          <path d="M6 20 L26 15 L62 13 L104 13 L104 16 L64 16 L64 19.5 L88 19.5 L88 22 L44 22 L34 29 L28 28 L33 21 L6 26 Z" />
        </svg>
      );
    case 'rpg':
      return (
        <svg viewBox="0 0 116 34" className="w-24 h-7 sm:w-27 sm:h-8 fill-white">
          <rect x="16" y="13" width="68" height="6" rx="2" />
          <polygon points="84,10 110,16 84,22" />
          <polygon points="6,10 16,13 16,19 6,22" />
          <rect x="44" y="19" width="5" height="10" rx="1" />
          <rect x="62" y="19" width="5" height="9" rx="1" />
        </svg>
      );
    default:
      // Combat 9mm Pistol
      return (
        <svg viewBox="0 0 72 40" className="w-14 h-8 sm:w-16 sm:h-9 fill-white">
          <path d="M14 10 H58 V19 H34 L29 34 H19 L23 20 H14 Z" />
          <rect x="33" y="19" width="8" height="5" fill="none" stroke="white" strokeWidth="2.2" />
        </svg>
      );
  }
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  engine,
  showTouchControls,
  onPause,
}) => {
  const [stickPos, setStickPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [showRadar, setShowRadar] = useState(true);
  const [propDrawerOpen, setPropDrawerOpen] = useState(true);

  useEffect(() => {
    engine?.setPhoneOpen(phoneOpen);
  }, [phoneOpen, engine]);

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
    const maxR = 46;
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
  const isEditor = hud.mode === 'editor';

  // ================= SANDBOX MAP BUILDER HUD (EXACT MATCH TO IMAGE 1!) =================
  if (isEditor) {
    return (
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
        {/* Fullscreen Look Drag Surface */}
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="absolute inset-0 pointer-events-auto touch-none"
        />

        {/* Center Placement Crosshair Dot (Image 1!) */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border border-black/70" />

        {/* Top Builder Bar (Image 1!) */}
        <div className="relative flex items-start justify-between p-3 sm:p-4">
          {/* Top-Left: Exit Builder + Cube Icon */}
          <div className="flex items-center gap-2.5 pointer-events-auto">
            <button
              onClick={() => engine?.toggleEditorMode()}
              className="w-10 h-10 rounded-full lac-circle-btn flex items-center justify-center text-white cursor-pointer"
              title="Exit Map Builder to Play"
            >
              <LogOut className="w-4 h-4 rotate-180" />
            </button>
            <button
              onClick={() => setPropDrawerOpen((v) => !v)}
              className="w-13 h-13 rounded-full lac-circle-btn border-2 border-dashed border-white/45 flex items-center justify-center text-white cursor-pointer"
              title="Toggle Prop Library"
            >
              <Box className="w-6 h-6" />
            </button>
          </div>

          {/* Top-Center: INVINCIBLE, SET SPAWN, CHAT (Exact circles from Image 1!) */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={() => engine?.toggleInvincible()}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full lac-circle-btn flex flex-col items-center justify-center text-white cursor-pointer"
            >
              <span className="text-[8px] font-bold tracking-wider opacity-80">INVINCIBLE</span>
              <span className="text-sm font-black">{hud.invincible ? 'ON' : 'OFF'}</span>
            </button>
            <button
              onClick={() => engine?.editorSetSpawnHere()}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full lac-circle-btn flex flex-col items-center justify-center text-white cursor-pointer"
            >
              <span className="text-[9px] font-extrabold leading-tight">SET</span>
              <span className="text-[9px] font-extrabold leading-tight">SPAWN</span>
            </button>
            <button
              onClick={() => setChatOpen((v) => !v)}
              className="w-13 h-13 sm:w-14 sm:h-14 rounded-full lac-circle-btn flex items-center justify-center text-[11px] font-extrabold text-white cursor-pointer"
            >
              CHAT
            </button>
          </div>

          {/* Top-Right: Red Delete Trash, Yellow Place/Duplicate [+], Up / SNAP / DWN (Image 1!) */}
          <div className="flex items-start gap-2.5 pointer-events-auto">
            <button
              onClick={() => engine?.editorDeleteSelected()}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-red-800/65 border border-red-400/40 flex items-center justify-center text-white active:scale-95 cursor-pointer"
              title="Delete Last Piece"
            >
              <Trash2 className="w-7 h-7" />
            </button>

            <button
              onClick={() => engine?.editorPlaceOrDuplicate()}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-amber-600/65 border border-amber-300/50 flex items-center justify-center text-white active:scale-95 cursor-pointer"
              title="Place / Duplicate Object"
            >
              <CopyPlus className="w-7 h-7" />
            </button>

            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={() => engine?.editorAdjustElevation(1.5)}
                className="w-13 h-12 rounded-lg lac-circle-btn font-extrabold text-sm text-white cursor-pointer"
              >
                Up
              </button>
              <button
                onClick={() => engine?.editorSnapToNearest()}
                className="w-14 h-14 rounded-full lac-circle-btn text-[10px] font-extrabold text-white/90 cursor-pointer"
              >
                SNAP
              </button>
              <button
                onClick={() => engine?.editorAdjustElevation(-1.5)}
                className="w-13 h-12 rounded-lg lac-circle-btn font-extrabold text-xs text-white cursor-pointer"
              >
                DWN
              </button>
            </div>
          </div>
        </div>

        {/* Left Side Prop Selector Drawer */}
        {propDrawerOpen && (
          <div className="absolute left-3 top-24 z-20 flex flex-col gap-1.5 p-2 rounded-2xl lac-panel pointer-events-auto max-w-[165px]">
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-white/60 px-1">
              Builder Objects ({hud.editor.placedCount})
            </span>
            {(Object.keys(EDITOR_PROP_SPECS) as EditorPropKind[]).map((k) => {
              const active = hud.editor.selectedKind === k;
              return (
                <button
                  key={k}
                  onClick={() => engine?.setEditorPropKind(k)}
                  className={`px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/35 border border-sky-400 text-white'
                      : 'bg-white/5 hover:bg-white/15 text-white/80'
                  }`}
                >
                  {EDITOR_PROP_SPECS[k].label}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom-Left Free-Fly Joystick */}
        <div className="absolute left-5 bottom-6 pointer-events-auto">
          <div
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="relative w-32 h-32 rounded-full bg-black/45 border border-white/20 flex items-center justify-center touch-none"
          >
            <div
              className="w-13 h-13 rounded-full bg-white/30 border border-white/50"
              style={{ transform: `translate(${stickPos.x}px, ${stickPos.y}px)` }}
            />
          </div>
        </div>

        {/* Bottom-Center: DESELECT & SNAP GRID (Image 1!) */}
        <div className="absolute left-1/2 bottom-5 -translate-x-1/2 flex items-center gap-3 pointer-events-auto">
          <button
            onClick={() => engine?.editorDeselect()}
            className="w-15 h-15 rounded-full lac-circle-btn text-[10px] font-extrabold text-white cursor-pointer"
          >
            DESELECT
          </button>
          <button
            onClick={() => engine?.editorCycleSnapGrid()}
            className="relative w-15 h-15 rounded-full lac-circle-btn flex flex-col items-center justify-center text-[10px] font-extrabold text-white cursor-pointer"
          >
            <span>SNAP</span>
            <span>GRID</span>
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-neutral-700 border border-white/40 text-[10px] flex items-center justify-center">
              {hud.editor.snapGrid}
            </span>
          </button>
        </div>

        {/* Bottom-Right Rotation D-Pad with Degree Readout (Exact match to Image 1: < 47° >) */}
        <div className="absolute right-5 bottom-5 grid grid-cols-3 gap-1.5 items-center justify-items-center pointer-events-auto">
          <div />
          <button
            onClick={() => engine?.editorAdjustElevation(0.5)}
            className="w-11 h-11 rounded-lg lac-circle-btn flex items-center justify-center text-white text-lg font-bold cursor-pointer"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <div />

          <button
            onClick={() => engine?.editorRotate(-15)}
            className="w-11 h-11 rounded-lg lac-circle-btn flex items-center justify-center text-white text-lg font-bold cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="w-13 h-13 rounded-full lac-circle-btn flex items-center justify-center text-sm font-extrabold text-white/90">
            {hud.editor.rotationDeg}°
          </div>
          <button
            onClick={() => engine?.editorRotate(15)}
            className="w-11 h-11 rounded-lg lac-circle-btn flex items-center justify-center text-white text-lg font-bold cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          <div />
          <button
            onClick={() => engine?.editorAdjustElevation(-0.5)}
            className="w-11 h-11 rounded-lg lac-circle-btn flex items-center justify-center text-white text-lg font-bold cursor-pointer"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
          <div />
        </div>

        {chatOpen && (
          <ChatOverlay
            messages={hud.chatMessages}
            engine={engine}
            onClose={() => setChatOpen(false)}
          />
        )}
      </div>
    );
  }

  // ================= MAIN FREE-ROAM PLAY HUD (IMAGES 3, 4, 7, 8!) =================
  return (
    <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
      {/* FULL-SCREEN CIRCULAR AWM SNIPER SCOPE OVERLAY (EXACT MATCH TO IMAGE 3!) */}
      {hud.sniperScoped && (
        <div className="absolute inset-0 z-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle min(44vh, 42vw) at 50% 50%, rgba(255,215,180,0.04) 0%, rgba(0,0,0,0.22) 86%, #050608 97%, #050608 100%)',
            }}
          />
          {/* Fine Sniper Reticle Crosshairs & Mil-Dot Stadia Marks */}
          <svg
            viewBox="0 0 400 400"
            className="absolute w-[min(88vh,84vw)] h-[min(88vh,84vw)]"
          >
            <line x1="0" y1="200" x2="400" y2="200" stroke="rgba(10,12,15,0.88)" strokeWidth="1.3" />
            <line x1="200" y1="0" x2="200" y2="400" stroke="rgba(10,12,15,0.88)" strokeWidth="1.3" />
            {/* Rangefinder ticks */}
            {[-45, -30, -15, 15, 30, 45].map((off) => (
              <line
                key={off}
                x1={200 + off}
                y1="196"
                x2={200 + off}
                y2="204"
                stroke="rgba(10,12,15,0.85)"
                strokeWidth="1.2"
              />
            ))}
            {[20, 40, 60, 80].map((off, idx) => (
              <g key={off}>
                <line
                  x1="195"
                  y1={200 + off}
                  x2="205"
                  y2={200 + off}
                  stroke="rgba(10,12,15,0.85)"
                  strokeWidth="1.2"
                />
                <text
                  x="184"
                  y={203 + off}
                  fontSize="7"
                  fill="rgba(15,18,22,0.8)"
                  fontWeight="700"
                >
                  {(idx + 1) * 2}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* Touch Camera Drag Zone (Right Side) */}
      {showTouchControls && (
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="absolute top-16 right-0 bottom-0 left-1/3 pointer-events-auto touch-none"
        />
      )}

      {/* Floating World-to-Screen Popups */}
      {hud.popups.map((p) => (
        <div
          key={p.id}
          style={{ left: p.screenX, top: p.screenY, color: p.color }}
          className="absolute font-black text-sm tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] animate-float-up whitespace-nowrap"
        >
          {p.text}
        </div>
      ))}

      {/* Standard Center Aiming Dot / Reticle when On-Foot & Not Sniper-Scoped */}
      {!hud.inVehicle && !hud.sniperScoped && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`rounded-full border border-white/80 flex items-center justify-center transition-all ${
              hud.adsActive ? 'w-4 h-4' : 'w-6 h-6'
            }`}
          >
            <div className="w-1 h-1 rounded-full bg-white shadow" />
          </div>
        </div>
      )}

      {/* Hit Marker Flash */}
      {hud.hitMarkerTicks > 0 && (
        <div className="absolute left-1/2 top-1/2 animate-hit-flash">
          <svg width="26" height="26" viewBox="0 0 28 28" className="text-red-500">
            <path
              d="M5 5 L10 10 M23 5 L18 10 M5 23 L10 18 M23 23 L18 18"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* ================= TOP LAC BAR ================= */}
      <div className="relative flex items-start justify-between p-2.5 sm:p-4 gap-2">
        {/* Top-Left: Pause [<-], Map Builder Cube Icon, & Street Radar */}
        <div className="flex flex-col items-start gap-2">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={onPause}
              aria-label="Pause Menu"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full lac-circle-btn flex items-center justify-center text-white cursor-pointer"
            >
              <LogOut className="w-4 h-4 rotate-180" />
            </button>

            {/* Iconic LAC Sandbox Builder Cube Button (Images 1 & 4!) */}
            <button
              onClick={() => engine?.toggleEditorMode()}
              title="Open 3D Stunt & Map Builder [B]"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full lac-circle-btn border-2 border-dashed border-white/40 flex items-center justify-center text-white cursor-pointer"
            >
              <Box className="w-5 h-5" />
            </button>

            <button
              onClick={() => setShowRadar((r) => !r)}
              title="Toggle GPS Radar"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full lac-circle-btn flex items-center justify-center text-white/85 cursor-pointer"
            >
              <MapIcon className="w-4 h-4" />
            </button>
          </div>

          {showRadar && !hud.sniperScoped && (
            <div className="flex flex-col items-start gap-1">
              <div className="relative w-22 h-22 sm:w-26 sm:h-26 rounded-full bg-[#11151c]/82 border-2 border-white/25 shadow-lg overflow-hidden">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
                  <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                  <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

                  {hud.radarBlips.map((b, idx) => {
                    const rx = b.dx * cosYaw - b.dz * sinYaw;
                    const rz = b.dx * sinYaw + b.dz * cosYaw;
                    const px = 50 + rx * 43;
                    const py = 50 + rz * 43;
                    const fill =
                      b.kind === 'police'
                        ? '#ef4444'
                        : b.kind === 'enemy'
                        ? '#f97316'
                        : b.kind === 'ramp'
                        ? '#facc15'
                        : '#94a3b8';
                    return <circle key={idx} cx={px} cy={py} r={b.kind === 'car' ? 2 : 3} fill={fill} />;
                  })}
                  <polygon points="50,43 45,55 50,52 55,55" fill="#ffffff" />
                </svg>
              </div>
              <span className="px-2 py-0.5 rounded bg-black/55 text-[10px] font-bold tracking-wider uppercase text-white/80">
                {hud.district}
              </span>
            </div>
          )}
        </div>

        {/* Top-Center: Iconic LAC "CHAT" Circle + LAPD Wanted Stars */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          <button
            onClick={() => setChatOpen((v) => !v)}
            className="w-12 h-12 sm:w-13 sm:h-13 rounded-full lac-circle-btn flex items-center justify-center text-[11px] font-extrabold tracking-wider text-white cursor-pointer"
          >
            CHAT
          </button>

          {hud.wantedStars > 0 && (
            <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-black/65 border border-white/15">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-4 h-4 ${
                    s <= hud.wantedStars
                      ? 'fill-current animate-siren'
                      : 'text-white/20'
                  }`}
                />
              ))}
              {hud.evadingPolice && (
                <span className="ml-1 text-[9px] font-extrabold uppercase text-emerald-400">
                  EVADING
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Emote, Camera Switch, & Iconic Angled LAC Weapon Slot (Images 3, 4, 7!) */}
        <div className="flex items-start gap-2 sm:gap-3 pointer-events-auto">
          <button
            onClick={() => engine?.toggleHandsUp()}
            title="Hands Up / Emote"
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full lac-circle-btn flex items-center justify-center cursor-pointer ${
              hud.handsUp ? 'border-amber-400 text-amber-300' : 'text-white/90'
            }`}
          >
            <ThumbsUp className="w-5 h-5" />
          </button>

          <button
            onClick={() => engine?.cycleCameraView()}
            title="Switch Camera View [V]"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full lac-circle-btn flex items-center justify-center text-white/90 cursor-pointer"
          >
            <Video className="w-5 h-5" />
          </button>

          {/* Iconic Angled Dark-Glass LAC Weapon Banner + White Health Bar */}
          <div className="flex flex-col items-end">
            <button
              onClick={() => engine?.triggerVirtualAction('cycleWeapon')}
              title="Tap to Switch Weapon [Q / 1-6]"
              className="relative pl-6 pr-3 py-1.5 bg-neutral-900/68 border-b border-l border-white/20 flex flex-col items-end cursor-pointer hover:bg-neutral-800/75"
              style={{
                clipPath: 'polygon(14% 0%, 100% 0%, 100% 100%, 0% 100%)',
              }}
            >
              <WeaponSilhouette weapon={hud.weaponId} />
              <div className="flex items-center justify-between w-full gap-3 mt-0.5">
                <span className="text-[11px] font-extrabold tabular-nums text-white/95">
                  {hud.weaponId === 'katana'
                    ? 'KATANA'
                    : hud.weaponId === 'fists'
                    ? 'MELEE'
                    : hud.reloading
                    ? 'RELOADING'
                    : `${hud.ammo}/${hud.reserveAmmo}`}
                </span>
                <span className="text-[11px] font-extrabold tabular-nums text-emerald-400">
                  ${hud.cash.toLocaleString()}
                </span>
              </div>
            </button>

            {/* Clean Crisp White LAC Health Bar + Thin Blue Armor Bar (Images 3, 4, 7!) */}
            <div className="w-36 sm:w-44 h-2.5 bg-black/60 border border-white/25 mt-1 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-100"
                style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
              />
            </div>
            {hud.armor > 0 && (
              <div className="w-36 sm:w-44 h-1 bg-black/50 mt-0.5 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${Math.min(100, hud.armor)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Center Action Notification Banner */}
      {hud.bannerText && (
        <div className="absolute left-1/2 top-20 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-black/70 border border-white/20 text-xs sm:text-sm font-black tracking-widest uppercase shadow-xl animate-pop-in text-center"
          style={{ color: hud.bannerColor }}
        >
          {hud.bannerText}
        </div>
      )}

      {/* Desktop Enter Vehicle Prompt + Speedometer */}
      {!hud.inVehicle && hud.nearbyVehiclePrompt && !showTouchControls && (
        <div className="absolute left-1/2 bottom-10 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={() => engine?.triggerVirtualAction('enterExit')}
            className="px-4 py-2 rounded-xl bg-black/78 border border-white/30 text-white font-extrabold text-xs tracking-wider uppercase cursor-pointer"
          >
            [E] Drive {hud.nearbyVehiclePrompt}
          </button>
        </div>
      )}

      {hud.inVehicle && (
        <div className="absolute left-1/2 bottom-5 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-black/65 border border-white/20 flex items-center gap-3">
          <div className="text-center">
            <div className="text-[9px] font-bold uppercase tracking-wider text-white/60">
              {hud.vehicleName}
            </div>
            <div className="text-lg font-black tabular-nums text-white leading-tight">
              {hud.speedMph} <span className="text-[10px] font-bold text-white/65">MPH</span>
            </div>
          </div>
          <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${hud.nitro}%` }}
            />
          </div>
        </div>
      )}

      {/* ================= ICONIC LAC SMARTPHONE BUTTON (BOTTOM-RIGHT IN IMAGES 3, 4, 7!) ================= */}
      <button
        onClick={() => setPhoneOpen((v) => !v)}
        title="Open LAC Smartphone (Spawn Cars, Guns & Cheats)"
        className="absolute right-3 bottom-3 z-20 w-9 h-14 rounded-lg bg-black/75 border-2 border-white/80 flex flex-col items-center justify-between py-1 text-white shadow-lg hover:scale-105 active:scale-95 transition-transform pointer-events-auto cursor-pointer"
      >
        <div className="w-3 h-0.5 rounded-full bg-white/60" />
        <Smartphone className="w-4 h-4 text-white/90" />
        <div className="w-1.5 h-1.5 rounded-full border border-white/75" />
      </button>

      {/* ================= MOBILE / ANDROID TOUCH CONTROLS ================= */}
      {showTouchControls && !hud.inVehicle && (
        <>
          {/* Left Side: Secondary Fire Bullet Circle (Image 3!) + Translucent Analog Stick */}
          <div className="absolute left-5 bottom-5 flex flex-col items-start gap-4 pointer-events-auto">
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
              className="w-14 h-14 rounded-full lac-circle-btn flex items-center justify-center touch-none"
              aria-label="Left Fire"
            >
              {/* Iconic LAC Angled Bullet Icon (Image 3!) */}
              <svg viewBox="0 0 32 32" className="w-7 h-7 fill-white">
                <g transform="rotate(-40 16 16)">
                  <path d="M12 10 C12 5 20 5 20 10 V22 H12 Z" />
                  <line x1="13" y1="25" x2="13" y2="29" stroke="white" strokeWidth="1.8" />
                  <line x1="16" y1="25" x2="16" y2="30" stroke="white" strokeWidth="1.8" />
                  <line x1="19" y1="25" x2="19" y2="29" stroke="white" strokeWidth="1.8" />
                </g>
              </svg>
            </button>

            <div
              onPointerDown={handleStickDown}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickUp}
              onPointerCancel={handleStickUp}
              className="relative w-32 h-32 rounded-full bg-black/45 border border-white/22 flex items-center justify-center touch-none"
            >
              <div
                className="w-13 h-13 rounded-full bg-white/28 border border-white/55"
                style={{ transform: `translate(${stickPos.x}px, ${stickPos.y}px)` }}
              />
            </div>
          </div>

          {/* Right Side On-Foot LAC Action Cluster (Images 3 & 4!) */}
          <div className="absolute right-14 bottom-5 flex flex-col items-end gap-3 pointer-events-auto">
            {/* Enter Car Button (glows when near a vehicle!) */}
            {hud.nearbyVehiclePrompt && (
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engine?.triggerVirtualAction('enterExit');
                }}
                className="px-3.5 py-2 rounded-full bg-black/75 border-2 border-white text-white font-extrabold text-xs flex items-center gap-2 shadow-lg touch-none"
              >
                <svg viewBox="0 0 40 20" className="w-6 h-4 fill-white">
                  <path d="M4 13 L9 6 H27 L34 11 L38 12 V16 H34 A3 3 0 0 1 28 16 H14 A3 3 0 0 1 8 16 H4 Z" />
                </svg>
                ENTER
              </button>
            )}

            <div className="flex items-center gap-3">
              {/* Bullet Fire Button */}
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
                className="w-16 h-16 rounded-full lac-circle-btn flex items-center justify-center touch-none"
                aria-label="Fire Weapon"
              >
                <svg viewBox="0 0 32 32" className="w-8 h-8 fill-white">
                  <g transform="rotate(40 16 16)">
                    <path d="M12 10 C12 5 20 5 20 10 V22 H12 Z" />
                    <line x1="13" y1="25" x2="13" y2="29" stroke="white" strokeWidth="1.8" />
                    <line x1="16" y1="25" x2="16" y2="30" stroke="white" strokeWidth="1.8" />
                    <line x1="19" y1="25" x2="19" y2="29" stroke="white" strokeWidth="1.8" />
                  </g>
                </svg>
              </button>

              {/* Scope / ADS Crosshair Toggle Button (Image 3!) */}
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engine?.triggerVirtualAction('toggleAds');
                }}
                className={`w-14 h-14 rounded-full lac-circle-btn flex items-center justify-center touch-none ${
                  hud.adsActive ? 'border-amber-400 bg-amber-500/25' : ''
                }`}
                aria-label="Toggle Scope / Aim"
              >
                <svg viewBox="0 0 36 36" className="w-8 h-8 stroke-white fill-none" strokeWidth="2.2">
                  <circle cx="18" cy="18" r="10" />
                  <circle cx="18" cy="18" r="5" />
                  <line x1="18" y1="2" x2="18" y2="34" />
                  <line x1="2" y1="18" x2="34" y2="18" />
                </svg>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Jump / Parkour Button */}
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
                className="w-13 h-13 rounded-full lac-circle-btn text-[10px] font-black uppercase text-white touch-none"
              >
                JUMP
              </button>

              {/* Iconic LAC Running-Man Sprint Button (Images 3 & 4!) */}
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
                className="w-15 h-15 rounded-full lac-circle-btn flex items-center justify-center touch-none"
                aria-label="Sprint"
              >
                <svg viewBox="0 0 36 36" className="w-8 h-8 fill-white">
                  <circle cx="22" cy="7" r="3.2" />
                  <path
                    d="M12 13 L19 11 L24 16 L29 14 M18 13 L15 21 L9 22 M16 20 L22 25 L20 32"
                    stroke="white"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ================= DRIVING / SUPERBIKE LAC CONTROLS (EXACT MATCH TO IMAGES 7 & 8!) ================= */}
      {showTouchControls && hud.inVehicle && (
        <>
          {/* Left Side: Iconic LAC < and > Circular Steering Buttons (Images 7 & 8!) */}
          <div className="absolute left-4 bottom-6 flex items-center gap-3 pointer-events-auto">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                engine?.setVirtualInput({ steerLeft: true });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                engine?.setVirtualInput({ steerLeft: false });
              }}
              onPointerCancel={() => engine?.setVirtualInput({ steerLeft: false })}
              className="w-20 h-20 rounded-full lac-circle-btn flex items-center justify-center touch-none"
              aria-label="Steer Left"
            >
              <svg viewBox="0 0 32 32" className="w-10 h-10 fill-white/90">
                <polygon points="21,6 9,16 21,26" />
              </svg>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                engine?.setVirtualInput({ steerRight: true });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                engine?.setVirtualInput({ steerRight: false });
              }}
              onPointerCancel={() => engine?.setVirtualInput({ steerRight: false })}
              className="w-20 h-20 rounded-full lac-circle-btn flex items-center justify-center touch-none"
              aria-label="Steer Right"
            >
              <svg viewBox="0 0 32 32" className="w-10 h-10 fill-white/90">
                <polygon points="11,6 23,16 11,26" />
              </svg>
            </button>
          </div>

          {/* Right Side: Exit Car, Headlights, Handbrake Rotor, Brake Pedal & Gas Pedal (Image 7!) */}
          <div className="absolute right-14 bottom-5 flex flex-col items-end gap-2.5 pointer-events-auto">
            {/* Exit Vehicle Car Button */}
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                engine?.triggerVirtualAction('enterExit');
              }}
              className="w-14 h-14 rounded-full lac-circle-btn flex items-center justify-center touch-none"
              aria-label="Exit Vehicle"
            >
              <svg viewBox="0 0 44 22" className="w-9 h-5 fill-white">
                <path d="M4 14 L10 6 H29 L36 11 L41 12 V16 H36 A3.2 3.2 0 0 1 29.5 16 H14.5 A3.2 3.2 0 0 1 8 16 H4 Z" />
              </svg>
            </button>

            {/* Middle Row: Headlights High-Beam + Handbrake Rotor + NOS */}
            <div className="flex items-center gap-2.5">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engine?.triggerVirtualAction('headlights');
                }}
                className={`w-13 h-13 rounded-full lac-circle-btn flex items-center justify-center touch-none ${
                  hud.headlightsOn ? 'border-sky-300 bg-sky-500/20' : ''
                }`}
                aria-label="Toggle Headlights"
              >
                <svg viewBox="0 0 36 28" className="w-7 h-6 fill-white">
                  <path d="M16 5 C8 5 5 10 5 14 C5 18 8 23 16 23 Z" />
                  <path
                    d="M20 7 H31 M20 11.5 H31 M20 16 H31 M20 20.5 H31"
                    stroke="white"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>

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
                className="w-13 h-13 rounded-full lac-circle-btn flex items-center justify-center touch-none"
                aria-label="Handbrake Drift"
              >
                <svg viewBox="0 0 36 36" className="w-7 h-7 stroke-white fill-none" strokeWidth="2.4">
                  <circle cx="18" cy="18" r="10" />
                  <circle cx="18" cy="18" r="4" />
                  <path d="M24 9 A12 12 0 0 1 29 22" strokeWidth="3.2" />
                </svg>
              </button>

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
                className="w-13 h-13 rounded-full lac-circle-btn text-[10px] font-black text-amber-300 touch-none"
              >
                NOS
              </button>
            </div>

            {/* Bottom Row: Iconic LAC Brake Pedal & Gas Pedal Circles (Images 7 & 8!) */}
            <div className="flex items-center gap-3.5">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engine?.setVirtualInput({ brake: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  engine?.setVirtualInput({ brake: false });
                }}
                onPointerCancel={() => engine?.setVirtualInput({ brake: false })}
                className="w-18 h-18 rounded-full lac-circle-btn flex items-center justify-center touch-none"
                aria-label="Brake / Reverse"
              >
                {/* Wide Slotted Brake Pedal SVG */}
                <svg viewBox="0 0 40 32" className="w-10 h-8 fill-white/85">
                  <path d="M6 6 H34 L30 26 H10 Z" />
                  {[12, 17, 22, 27].map((lx) => (
                    <line key={lx} x1={lx} y1="9" x2={lx} y2="23" stroke="#111" strokeWidth="2.2" />
                  ))}
                </svg>
              </button>

              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engine?.setVirtualInput({ throttle: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  engine?.setVirtualInput({ throttle: false });
                }}
                onPointerCancel={() => engine?.setVirtualInput({ throttle: false })}
                className="w-20 h-20 rounded-full lac-circle-btn flex items-center justify-center touch-none"
                aria-label="Gas Throttle"
              >
                {/* Vertical Textured Gas Pedal SVG */}
                <svg viewBox="0 0 28 42" className="w-7 h-11 fill-white/90">
                  <rect x="6" y="4" width="16" height="34" rx="2.5" />
                  {[10, 16, 22, 28, 34].map((ly) => (
                    <line key={ly} x1="9" y1={ly} x2="19" y2={ly} stroke="#111" strokeWidth="2" />
                  ))}
                </svg>
              </button>
            </div>
          </div>
        </>
      )}

      {/* LAC Smartphone Overlay */}
      {phoneOpen && (
        <PhoneModal hud={hud} engine={engine} onClose={() => setPhoneOpen(false)} />
      )}

      {/* LAC Chat & Cheat Overlay */}
      {chatOpen && (
        <ChatOverlay
          messages={hud.chatMessages}
          engine={engine}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
};
