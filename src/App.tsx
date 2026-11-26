/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverModal, PauseModal, TouchOverlayMode } from './components/Overlays';
import { TitleScreen } from './components/TitleScreen';
import { SandboxEngine } from './game/engine';
import { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  health: 100,
  maxHealth: 100,
  armor: 50,
  cash: 0,
  highScore: 0,
  wantedStars: 0,
  heatProgress: 0,
  evadingPolice: false,
  weaponId: 'pistol',
  weaponName: 'Neon 9mm',
  ammo: 12,
  magSize: 12,
  reloading: false,
  inVehicle: false,
  vehicleName: '',
  speedMph: 0,
  nitro: 100,
  nearbyVehiclePrompt: null,
  hitMarkerTicks: 0,
  bannerText: null,
  bannerColor: '#00f5d4',
  takedowns: 0,
  stuntsLanded: 0,
  district: 'Downtown Cyber Core',
  playerYaw: Math.PI,
  radarBlips: [],
  popups: [],
  muted: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SandboxEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [touchMode, setTouchMode] = useState<TouchOverlayMode>('auto');
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const hasTouch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;
    setIsTouchDevice(hasTouch);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new SandboxEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const showTouchControls =
    touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090714]">
      {/* Isolated WebGL Canvas Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Game Shell State Overlays */}
      {hud.mode === 'title' && (
        <TitleScreen
          highScore={hud.highScore}
          muted={hud.muted}
          onStart={() => engineRef.current?.startGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud.mode === 'playing' && (
        <GameHUD
          hud={hud}
          engine={engineRef.current}
          showTouchControls={showTouchControls}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud.mode === 'paused' && (
        <PauseModal
          hud={hud}
          touchMode={touchMode}
          onChangeTouchMode={setTouchMode}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud.mode === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRestart={() => engineRef.current?.restartGame()}
        />
      )}
    </main>
  );
}
