import React, { useState } from 'react';
import {
  Car,
  Crosshair,
  Sun,
  Sunset,
  Moon,
  Shield,
  Zap,
  MapPin,
  X,
  Siren,
  Sparkles,
  Clock,
} from 'lucide-react';
import { SandboxEngine, WEAPONS, WEAPON_ORDER } from '../game/engine';
import { HudSnapshot, TimeOfDay, VehicleKind } from '../game/types';

interface PhoneModalProps {
  hud: HudSnapshot;
  engine: SandboxEngine | null;
  onClose: () => void;
}

type PhoneTab = 'vehicles' | 'weapons' | 'world' | 'gps';

const VEHICLE_CARDS: Array<{
  kind: VehicleKind;
  title: string;
  tag: string;
  color: number;
  swatch: string;
}> = [
  { kind: 'hypercar', title: 'Agera RS', tag: 'Hypercar · 220 MPH', color: 0x2563eb, swatch: '#2563eb' },
  { kind: 'supra', title: 'Supra MK4 GT', tag: 'JDM Drift · Turbo', color: 0xd91e2a, swatch: '#ef4444' },
  { kind: 'sportbike', title: '1000RR Moto', tag: 'Superbike · Wheelie', color: 0xdc1f26, swatch: '#f43f5e' },
  { kind: 'van', title: 'LAC Exec Van', tag: 'Luxury Crew Van', color: 0x4f6d9a, swatch: '#60a5fa' },
  { kind: 'police', title: 'LAPD Cruiser', tag: 'Interceptor · Siren', color: 0x0b0f17, swatch: '#3b82f6' },
  { kind: 'muscle', title: 'Dominator V8', tag: 'Muscle · Burnout', color: 0x27272a, swatch: '#f59e0b' },
  { kind: 'suv', title: 'G-Wagon 4x4', tag: 'Heavy Luxury SUV', color: 0x1e293b, swatch: '#64748b' },
];

export const PhoneModal: React.FC<PhoneModalProps> = ({ hud, engine, onClose }) => {
  const [tab, setTab] = useState<PhoneTab>('vehicles');

  return (
    <div className="absolute right-3 bottom-14 sm:right-6 sm:bottom-16 z-30 w-[300px] sm:w-[325px] rounded-[28px] bg-[#0f131a]/95 border-[3px] border-[#2c3340] shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden pointer-events-auto animate-phone-up">
      {/* Smartphone Top Speaker Notch & Status Bar */}
      <div className="flex items-center justify-between px-4 pt-2.5 pb-2 bg-[#161b24] border-b border-white/10">
        <span className="text-[11px] font-bold tracking-wider text-white/80">LAC OS · 5G</span>
        <div className="w-12 h-1.5 rounded-full bg-black/60" />
        <button
          onClick={onClose}
          className="p-1 rounded-full hover:bg-white/10 text-white/75 hover:text-white cursor-pointer"
          aria-label="Close phone"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* App Switcher Tabs */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-[#12161e] border-b border-white/10">
        {[
          { id: 'vehicles' as PhoneTab, label: 'Garage', icon: Car },
          { id: 'weapons' as PhoneTab, label: 'Armory', icon: Crosshair },
          { id: 'world' as PhoneTab, label: 'Cheats', icon: Sparkles },
          { id: 'gps' as PhoneTab, label: 'Teleport', icon: MapPin },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-white/15 text-white'
                  : 'text-white/55 hover:text-white/85 hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* App Body */}
      <div className="p-3 max-h-[290px] overflow-y-auto space-y-2">
        {tab === 'vehicles' && (
          <>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 px-1">
              Instant Vehicle Delivery
            </p>
            <div className="grid grid-cols-2 gap-2">
              {VEHICLE_CARDS.map((v) => (
                <button
                  key={v.kind}
                  onClick={() => {
                    engine?.spawnVehicleNearPlayer(v.kind, v.color);
                    onClose();
                  }}
                  className="flex flex-col items-start p-2.5 rounded-xl bg-[#1a202c] hover:bg-[#242c3d] border border-white/10 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: v.swatch }}
                    />
                    <span className="text-xs font-extrabold text-white">{v.title}</span>
                  </div>
                  <span className="text-[10px] text-white/55">{v.tag}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'weapons' && (
          <>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 px-1">
              Equip Weapon + Max Ammo &amp; Armor
            </p>
            <div className="grid grid-cols-2 gap-2">
              {WEAPON_ORDER.map((wId) => {
                const w = WEAPONS[wId];
                const active = hud.weaponId === wId;
                return (
                  <button
                    key={wId}
                    onClick={() => {
                      engine?.equipWeaponAndRefill(wId);
                    }}
                    className={`flex flex-col items-start p-2.5 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-[#1a202c] hover:bg-[#242c3d] border-white/10 text-white'
                    }`}
                  >
                    <span className="text-xs font-extrabold">{w.shortLabel}</span>
                    <span className="text-[10px] text-white/60 truncate w-full">{w.name}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === 'world' && (
          <div className="space-y-2.5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 px-1 mb-1">
                Los Angeles Time of Day
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'day', label: 'Sunny', icon: Sun },
                    { id: 'sunset', label: 'Sunset', icon: Sunset },
                    { id: 'night', label: 'Night', icon: Moon },
                  ] as Array<{ id: TimeOfDay; label: string; icon: typeof Sun }>
                ).map((t) => {
                  const Icon = t.icon;
                  const active = hud.timeOfDay === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => engine?.setTimeOfDay(t.id)}
                      className={`flex items-center justify-center gap-1 py-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-[#1a202c] border-white/10 text-white/75'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 px-1">
              LAC Cheat Codes
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => engine?.toggleInvincible()}
                className={`flex items-center gap-1.5 p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  hud.invincible
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                    : 'bg-[#1a202c] border-white/10 text-white/80'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                God Mode: {hud.invincible ? 'ON' : 'OFF'}
              </button>

              <button
                onClick={() => engine?.toggleMoonGravity()}
                className={`flex items-center gap-1.5 p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  hud.moonGravity
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-[#1a202c] border-white/10 text-white/80'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                Moon Jump: {hud.moonGravity ? 'ON' : 'OFF'}
              </button>

              <button
                onClick={() => engine?.toggleSlowMo()}
                className={`flex items-center gap-1.5 p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  hud.slowMo
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-[#1a202c] border-white/10 text-white/80'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Slow-Mo: {hud.slowMo ? 'ON' : 'OFF'}
              </button>

              <button
                onClick={() => engine?.setWantedLevel(hud.wantedStars > 0 ? 0 : 5)}
                className="flex items-center gap-1.5 p-2 rounded-xl bg-[#1a202c] hover:bg-red-500/20 border border-red-400/40 text-xs font-bold text-red-300 cursor-pointer"
              >
                <Siren className="w-3.5 h-3.5" />
                {hud.wantedStars > 0 ? 'Clear Heat' : '5★ Manhunt'}
              </button>
            </div>
          </div>
        )}

        {tab === 'gps' && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 px-1">
              Fast Travel Across 25 km² Los Angeles
            </p>
            {[
              { id: 'garage' as const, title: 'LAC Luxury Showroom Garage', sub: 'Walk-In 6-Bay Car Fleet HQ' },
              { id: 'downtown' as const, title: 'Downtown Central Blvd', sub: 'Financial Skyscrapers & Traffic' },
              { id: 'usbank' as const, title: 'US Bank Tower Helipad', sub: '158m Rooftop Skyscraper Drop' },
              { id: 'airport' as const, title: 'LAX 1.6 km Jet Runway', sub: '220+ MPH Hypercar Top-Speed Strip' },
              { id: 'stunt_track' as const, title: 'Mojave Grand Stunt Circuit', sub: 'Desert Autodrome & Sky-Bridge' },
              { id: 'observatory' as const, title: 'Vinewood Hills Observatory', sub: 'Mountain Terrace & LA Sign' },
              { id: 'port_roof' as const, title: 'San Pedro Container Port', sub: 'Harbor Cranes & Rooftop Parkour' },
              { id: 'beach' as const, title: 'Santa Monica Ocean Pier', sub: 'Pacific Promenade & Ferris Wheel' },
            ].map((loc) => (
              <button
                key={loc.id}
                onClick={() => {
                  engine?.teleportTo(loc.id);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#1a202c] hover:bg-[#242c3d] border border-white/10 text-left cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-white">{loc.title}</div>
                  <div className="text-[10px] text-white/50">{loc.sub}</div>
                </div>
                <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Home Indicator */}
      <div className="py-2 bg-[#12161e] flex justify-center">
        <div className="w-24 h-1 rounded-full bg-white/30" />
      </div>
    </div>
  );
};
