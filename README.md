# Los Angeles Crimes v2.0.0 — Massive 25 km² 3D Open-World Sandbox (Web & Android APK)

A high-FPS, non-blocky **5,000m × 5,000m (25 km²)** 3D open-world Los Angeles sandbox built with **Three.js** (single-pass mobile-optimized `MeshLambertMaterial` / `MeshPhongMaterial` + GPU `InstancedMesh` batching + O(1) spatial collision grid), **React**, and **Capacitor Android**.

## Highlights in v2.0.0
- **Zero-PBR High-FPS Mobile Engine**: No heavy PBR environment cubemaps or blinding bloom glare — crisp single-pass rendering, clear California sky gradient dome, distant linear horizon fog, and smooth mobile frame rates.
- **3D Sculpted PewDiePie Protagonist & Active Human Physics**:
  - Organic multi-ring lofted anatomy with seamless spherical ball-socket joints (`pelvis`, `lowerSpine`, `torso`, `neck`, `head`, shoulders, elbows, wrists, hips, knees, ankles).
  - Swept-back blonde-brown hair locks, sculpted beard & mustache, silver watch, red-plaid collared jacket, active turn banking, sprint inertia lean, spring-damper jump/landing knee compression, 3D smartphone-in-hand pose, and ballistic ragdoll physics.
- **Massive 25 km² Non-Blocky Los Angeles**:
  - **Walk-In 6-Bay LAC Luxury Showroom Garage HQ** stocked with 5 sculpted vehicles right off Central Boulevard.
  - **Sculpted Multi-Tier Architecture**: 158m octagonal **US Bank Tower** (with rooftop helipad), 5-cylinder **Bonaventure Glass Complex**, stepped Art-Deco skyscrapers, classical LA brownstone cornices & 3D balconies, cantilevered LA street-name traffic signals, 4-story drivable parking garage, and a **1.8 km Elevated Cross-City Freeway Viaduct**.
  - **Outlying Landmarks**: **LAX 1.6 km Jet Runway**, **Mojave Grand Stunt Autodrome**, **Vinewood Hills & Domed Observatory**, **San Pedro Container Port**, and **Santa Monica Ocean Pier**.
- **3D Contoured Vehicles & Full Arsenal**:
  - 12-station 3D lofted **Agera RS Hypercar**, **Supra MK4 GT**, **1000RR Leaning Superbike**, **LAC Executive Van**, **LAPD Interceptor SUV**, **Dominator V8**, and **G-Wagon 4x4**.
  - **Crimson Katana**, **Unarmed Boxing**, **Combat 9mm**, **M4A1 Carbine**, **AWM Sniper Rifle** (with circular mil-dot optical scope), **Tactical 12G Shotgun**, and **RPG-7**.
- **LAC Smartphone, Cheat Console & Live 3D Sandbox Map Builder (`[B]`)**.

## Android APK Download
Grab the latest signed **`LosAngelesCrimes-v2.0.0.apk`** directly from [**GitHub Releases**](../../releases).

## Local Development
```bash
npm install
npm run dev
```

## Build Web & Sync Android Project
```bash
npm run build:android
```
