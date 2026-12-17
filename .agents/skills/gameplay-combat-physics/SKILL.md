---
name: gameplay-combat-physics
description: Design and implement 2.5D gameplay systems, lightweight XZ-plane collision, combat hitboxes, character state machines, and game feel (hitstop, knockback, camera shake). Use when coding player controllers, melee/ranged attacks, AI enemies, or shared client-server physics.
---

# Gameplay Systems, Combat & Lightweight 2.5D Physics

Keep gameplay math fast, deterministic, and identical across `/client` and `/server`.

## 1. Lightweight 2D-on-XZ Physics (No Heavy 3D Physics Engine)
For 2.5D web games, avoid heavy 3D physics engines unless rigid-body tumbling is a core mechanic:
- Represent entities on the ground plane as **Circles** `(x, z, radius)` and walls/obstacles as **AABBs** `(minX, maxX, minZ, maxZ)`.
- Implement Circle-vs-AABB slide resolution in `/shared/physics.ts` so players smoothly slide along walls instead of getting stuck.
- Use a **Spatial Hash Grid** when active entities/projectiles exceed ~50 per room to keep collision checks $O(1)$ average time.

## 2. Character State Machine (FSM)
Avoid boolean soup (`isAttacking`, `isDodging`, `isStunned` colliding). Use an explicit state machine:
- States: `IDLE`, `MOVE`, `ATTACK_WINDUP`, `ATTACK_ACTIVE`, `ATTACK_RECOVERY`, `DASH`, `STUNNED`, `DEAD`.
- Define explicit transition rules and state timers in milliseconds (driven by fixed server ticks).

## 3. Server-Validated Combat & Projectiles
- **Melee:** Check arc/circle overlap on the XZ plane during `ATTACK_ACTIVE` on the server; track `hitEntityIds` per swing so one swing never double-hits.
- **Projectiles:** Spawn with `(id, ownerId, x, z, vx, vz, ttl)` on server; step each tick and destroy on wall/entity hit or TTL expiry.
- **Knockback:** Apply decaying velocity impulse rather than instant position teleportation, respecting wall collisions.

## 4. Game Feel ("Juice") — Client-Side
Keep juice strictly visual/audio on the client so it never desyncs server state:
- **Hit Flash:** Briefly tint/emissive-flash the target sprite white for `80–120ms`.
- **Micro Hitstop / Camera Shake:** Trigger a short, damped camera offset (`40–80ms`) on heavy hits.
- **Input Buffering:** Buffer attack/dash presses up to `120ms` before recovery ends so controls feel snappy.
