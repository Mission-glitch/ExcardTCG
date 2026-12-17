---
name: multiplayer-authoritative
description: Architect and implement real-time authoritative online multiplayer for web games using Node.js, TypeScript, Colyseus, or Socket.IO/ws. Use when building game rooms, server tick loops, state synchronization, client-side prediction, entity interpolation, or fixing desync and ghost entities.
---

# Authoritative Online Multiplayer (Web Games)

Build responsive, cheat-resistant real-time multiplayer servers in Node.js + TypeScript.

## 1. Strict Monorepo Separation
- `/shared`: Pure TypeScript (no DOM, no Three.js, no Node-only APIs). Contains input payloads, state interfaces, movement constants, map bounds, and collision functions.
- `/server`: Authoritative simulation, room lifecycle, validation, and broadcasting.
- `/client`: Captures user inputs, sends them to server, and renders interpolated state.

## 2. Authoritative Server Rules
1. **Inputs Only:** Clients send intent packets: `{ seq: number, dx: number, dz: number, action?: string }`. Never accept raw `{ x, z }`, HP changes, or damage amounts from clients.
2. **Fixed Tick Loop:** Run server simulation at a fixed rate (`20 Hz` = `50ms` or `30 Hz` = `33.3ms`) using an accumulator loop.
3. **Validation:** Normalize `(dx, dz)` on the server so diagonal movement cannot exceed max speed. Enforce cooldowns and range checks server-side.
4. **Clean Lifecycle:** Immediately remove player entities, cancel pending timers, and release references on `onLeave` / `disconnect`.

## 3. Latency Hiding & Smoothness
- **Remote Players (Interpolation):** Buffer snapshots or apply smooth exponential interpolation (`lerp`) toward the latest server position. Snap immediately only if distance exceeds a teleport threshold (e.g., `> 4` units).
- **Local Player (Prediction + Reconciliation):**
  - Apply local movement immediately using the exact same `/shared` movement function.
  - Tag each input with a monotonically increasing `seq`.
  - When server state arrives with `lastProcessedSeq`, snap to authoritative position if error exceeds tolerance (e.g., `0.15` units), then replay unacknowledged inputs.

## 4. Bandwidth Optimization
- Prefer **Colyseus Schema** (automatic binary delta compression) or compact delta packets over sending full JSON world snapshots every tick.
- Quantize positions/rotations (e.g., round to 2 decimal places or send Int16) when using custom WebSockets.
- Broadcast static map data once on room join, not per tick.

## 5. Mandatory Verification
Always verify multiplayer changes with **2 browser tabs side-by-side**:
1. Join room in Tab A and Tab B.
2. Confirm both see smooth movement without jitter.
3. Refresh/close Tab B and verify its character disappears cleanly in Tab A with zero console errors.
