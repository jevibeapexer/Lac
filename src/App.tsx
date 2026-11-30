/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { GameHUD } from './components/GameHUD';
import { GameOverModal, PauseModal, TouchOverlayMode } from './components/Overlays';
import { TitleScreen } from './components/TitleScreen';
import { SandboxEngine } from './game/engine';
import { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  timeOfDay: 'day',
  graphicsQuality: 'ultra',
  cameraView: 'third',
  health: 100,
  maxHealth: 100,
  armor: 50,
  cash: 2500,
  highScore: 2500,
  wantedStars: 0,
  heatProgress: 0,
  evadingPolice: false,
  weaponId: 'pistol',
  weaponName: 'Combat 9mm',
  ammo: 15,
  reserveAmmo: 120,
  magSize: 15,
  reloading: false,
  adsActive: false,
  sniperScoped: false,
  handsUp: false,
  invincible: false,
  moonGravity: false,
  slowMo: false,
  inVehicle: false,
  vehicleKind: null,
  vehicleName: '',
  isBike: false,
  headlightsOn: false,
  speedMph: 0,
  nitro: 100,
  nearbyVehiclePrompt: null,
  hitMarkerTicks: 0,
  bannerText: null,
  bannerColor: '#f8fafc',
  takedowns: 0,
  stuntsLanded: 0,
  district: 'Downtown Financial Core',
  playerYaw: Math.PI,
  radarBlips: [],
  popups: [],
  chatMessages: [],
  editor: {
    selectedKind: 'stunt_road',
    selectedPlacedId: null,
    snapGrid: 1,
    rotationDeg: 0,
    elevation: 0,
    placedCount: 0,
  },
  muted: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SandboxEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  // Default touch controls ON for native Android APK or touchscreens, and easily toggleable on desktop too!
  const [touchMode, setTouchMode] = useState<TouchOverlayMode>('on');

  useEffect(() => {
    const isNative = Capacitor.isNativePlatform();
    const hasTouch =
      isNative ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;
    setTouchMode(hasTouch ? 'on' : 'on'); // Show authentic LAC HUD buttons by default (can switch in Pause!)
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
    touchMode === 'on' ||
    (touchMode === 'auto' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0));

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0e14]">
      {/* Isolated WebGL Canvas Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud.mode === 'title' && (
        <TitleScreen
          highScore={hud.highScore}
          muted={hud.muted}
          timeOfDay={hud.timeOfDay}
          onSelectTimeOfDay={(tod) => engineRef.current?.setTimeOfDay(tod)}
          onStart={(preset) => engineRef.current?.startGame(preset)}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {(hud.mode === 'playing' || hud.mode === 'editor') && (
        <GameHUD
          hud={hud}
          engine={engineRef.current}
          showTouchControls={showTouchControls}
          onPause={() => engineRef.current?.togglePause()}
        />
      )}

      {hud.mode === 'paused' && (
        <PauseModal
          hud={hud}
          touchMode={touchMode}
          onChangeTouchMode={setTouchMode}
          onChangeTimeOfDay={(tod) => engineRef.current?.setTimeOfDay(tod)}
          onChangeGraphics={(q) => engineRef.current?.setGraphicsQuality(q)}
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
