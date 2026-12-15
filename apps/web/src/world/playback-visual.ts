/**
 * 3D playback runner (SPEC.md BU6 acceptance criteria 2-5).
 *
 * Animates one `PlaybackPlan` in the world scene: spawn → walk → queue →
 * decision → buy or leave → exit. All visuals are procedural (cloned
 * placeholder models, head-shake rotations, a canvas-texture sold-out sign),
 * so no new model files are needed. The render loop runs only while a day is
 * playing — the rest of the time the scene stays render-on-demand, which is
 * what keeps student Chromebooks cool.
 *
 * Determinism: the runner only interpolates along the plan's timeline, so the
 * same plan always produces the same playback (BU6 AC 9).
 */

import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { MAX_VISIBLE_IN_LINE, type PlaybackPlan, type VisitorPlan } from './playback';

/** World layout for the playback (matches scene.ts stage geometry). */
const SPAWN_POINT = new THREE.Vector3(5.5, 0, 2.6);
const DOOR_POSITION = new THREE.Vector3(-1.6, 0, 1.5);
const CLOSED_WALK_END = new THREE.Vector3(-6.5, 0, 1.2);
const OFFSIDE_POSITION = new THREE.Vector3(3.0, 0, 3.6);
const SIGN_POSITION = new THREE.Vector3(-1.6, 1.9, 1.35);
/** Bills-due placard, beside the shop front so it never covers the door signs. */
const BILLS_DUE_SIGN_POSITION = new THREE.Vector3(-2.75, 1.4, 1.35);

/** Archetype tint: a hint of difference between shoppers, from archetype only. */
const ARCHETYPE_TINT: Record<string, number> = {
  bargain_hunter: 0xaec6ff,
  loyal_regular: 0xffd9a8,
  premium_buyer: 0xffe680,
};

export interface PlaybackSceneDeps {
  scene: THREE.Scene;
  /** The placeholder customer standing in the scene; hidden while a day plays. */
  customerTemplate: THREE.Group;
  /** Renders exactly one frame (the scene is render-on-demand when idle). */
  render: () => void;
}

export interface PlaybackHandle {
  /** Resolves `completed` when the day ends, `skipped` when Skip was pressed. */
  finished: Promise<'completed' | 'skipped'>;
  /** Playback speed multiplier (BU6 AC 2: 1x / 2x). */
  setSpeed(multiplier: number): void;
  /** Jumps to the end of the day immediately. */
  skip(): void;
}

interface VisitorActor {
  plan: VisitorPlan;
  root: THREE.Group;
  item: THREE.Mesh | null;
  spawn: THREE.Vector3;
  offside: THREE.Vector3;
  exit: THREE.Vector3;
  baseYaw: number;
}

/**
 * Builds a canvas-textured sign plane (procedural, no asset). Shared by the
 * sold-out sign, the closed sign (BU6 AC 7) and the bills-due placard.
 */
function createSignMesh(
  text: string,
  background: string,
  border: string,
  width: number,
  height: number,
  fontSize: number,
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = border;
  context.lineWidth = 8;
  context.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  context.fillStyle = border;
  context.font = `bold ${fontSize}px Inter, system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: false }),
  );
}

/** Builds a "SOLD OUT" sign shown while an out_of_stock visitor decides. */
function createSoldOutSign(): THREE.Mesh {
  const mesh = createSignMesh('SOLD OUT', '#7f1d1d', '#fecaca', 1.3, 0.65, 44);
  mesh.position.copy(SIGN_POSITION);
  mesh.visible = false;
  return mesh;
}

/** Builds a "CLOSED" sign shown for the whole playback of a closed day (BU6 AC 7). */
function createClosedSign(): THREE.Mesh {
  const mesh = createSignMesh('CLOSED', '#450a0a', '#fca5a5', 1.3, 0.65, 48);
  mesh.position.copy(SIGN_POSITION);
  mesh.visible = false;
  return mesh;
}

/** Builds a "BILLS DUE" placard shown when the turn is a bills-due turn (BU6 AC 7). */
function createBillsDueSign(): THREE.Mesh {
  const mesh = createSignMesh('BILLS DUE', '#92400e', '#fde68a', 1.05, 0.5, 36);
  mesh.position.copy(BILLS_DUE_SIGN_POSITION);
  mesh.visible = false;
  return mesh;
}

/** Clones the placeholder customer and tints it by archetype. */
function createActor(template: THREE.Group, plan: VisitorPlan): THREE.Group {
  const clone = cloneSkeleton(template) as THREE.Group;
  const tint = new THREE.Color(ARCHETYPE_TINT[plan.archetype] ?? 0xffffff);
  clone.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = (mesh.material as THREE.MeshStandardMaterial).clone();
    if (material.color) material.color.multiply(tint);
    mesh.material = material;
  });
  return clone;
}

/**
 * Starts playback of one day. Returns a handle; when the returned promise
 * settles, the scene is back to its idle state (static customer restored,
 * clones removed, one final frame rendered).
 */
export function startPlayback(deps: PlaybackSceneDeps, plan: PlaybackPlan): PlaybackHandle {
  const { scene, customerTemplate, render } = deps;

  const actors: VisitorActor[] = plan.visitors.map((visitor) => {
    const root = createActor(customerTemplate, visitor);
    root.visible = false;
    scene.add(root);
    const spawn = SPAWN_POINT.clone().add(
      new THREE.Vector3(visitor.variety.spawnOffsetX, 0, visitor.variety.spawnOffsetZ),
    );
    const actor: VisitorActor = {
      plan: visitor,
      root,
      item: null,
      spawn,
      offside: OFFSIDE_POSITION.clone().add(new THREE.Vector3(visitor.visitorIndex * 0.4, 0, 0)),
      exit: SPAWN_POINT.clone().add(new THREE.Vector3(0.7, 0, 0)),
      baseYaw: Math.PI + visitor.variety.facingJitter,
    };
    if (visitor.reasonCode === 'bought') {
      // BU6 AC 4: bought leaves with the item — a small coloured box in hand.
      const item = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.6 }),
      );
      item.position.set(0.26, 1.0, 0.28);
      item.visible = false;
      root.add(item);
      actor.item = item;
    }
    return actor;
  });

  const sign = createSoldOutSign();
  scene.add(sign);
  // BU6 AC 7: closed sign for a closed day, bills-due placard on turns 30/60/90.
  const closedSign = createClosedSign();
  closedSign.visible = plan.shopState === 'closed';
  scene.add(closedSign);
  const billsDueSign = createBillsDueSign();
  billsDueSign.visible = plan.billsDue;
  scene.add(billsDueSign);
  const templateWasVisible = customerTemplate.visible;
  customerTemplate.visible = false;

  let elapsed = 0; // scaled seconds since playback start
  let speed = 1;
  let lastTimestamp: number | null = null;
  let finished = false;
  let resolveFinished: (outcome: 'completed' | 'skipped') => void = () => undefined;
  const finishedPromise = new Promise<'completed' | 'skipped'>((resolve) => {
    resolveFinished = resolve;
  });

  function faceTowards(actor: VisitorActor, from: THREE.Vector3, to: THREE.Vector3): void {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    if (dx * dx + dz * dz > 1e-6) actor.root.rotation.y = Math.atan2(dx, dz);
  }

  function lerp(from: THREE.Vector3, to: THREE.Vector3, alpha: number): THREE.Vector3 {
    return new THREE.Vector3().lerpVectors(from, to, Math.min(Math.max(alpha, 0), 1));
  }

  /** Visible line slot a visitor currently stands in (advances already applied). */
  function currentSlot(actor: VisitorActor, time: number): number {
    let slot = actor.plan.lineSlot ?? 0;
    let appliedAt = Number.NEGATIVE_INFINITY;
    for (const advance of actor.plan.advances) {
      // Apply the latest advance that has happened, whatever array order.
      if (advance.at <= time && advance.at >= appliedAt) {
        appliedAt = advance.at;
        slot = advance.slot;
      }
    }
    return slot;
  }

  function slotPosition(slot: number): THREE.Vector3 {
    return new THREE.Vector3(-0.9 + slot * 0.75, 0, 2.4);
  }

  function updateActor(actor: VisitorActor, time: number): void {
    const p = actor.plan;
    const root = actor.root;
    root.visible = time >= p.arrivesAt && time < p.doneAt;
    if (!root.visible) return;

    if (p.reasonCode === 'business_closed') {
      // BU6 AC 4: walks past the shop — one unbroken walk, no stop.
      const alpha = (time - p.arrivesAt) / (p.exitsAt - p.arrivesAt);
      const pos = lerp(actor.spawn, CLOSED_WALK_END, alpha);
      faceTowards(actor, pos, CLOSED_WALK_END);
      root.position.copy(pos);
      return;
    }

    const slot = currentSlot(actor, time);
    const queuePos = p.lineSlot === null ? actor.offside : slotPosition(slot);

    if (time < (p.queuedAt ?? 0)) {
      const alpha = (time - p.arrivesAt) / ((p.queuedAt ?? 0) - p.arrivesAt);
      const pos = lerp(actor.spawn, queuePos, alpha);
      faceTowards(actor, pos, queuePos);
      root.position.copy(pos);
      return;
    }

    if (time < (p.decidesAt ?? 0)) {
      root.position.copy(queuePos);
      faceTowards(actor, queuePos, DOOR_POSITION);
      return;
    }

    if (time < p.exitsAt) {
      // Decision beat. Each reason code gets its own procedural reaction.
      const phase = (time - (p.decidesAt ?? 0)) / (p.exitsAt - (p.decidesAt ?? 0));
      switch (p.reasonCode) {
        case 'bought': {
          // Step to the door to collect the item, then turn to leave.
          const pos = lerp(queuePos, DOOR_POSITION, Math.min(phase * 2, 1));
          root.position.copy(pos);
          if (phase > 0.4 && actor.item) actor.item.visible = true;
          if (phase > 0.5) faceTowards(actor, pos, actor.exit);
          else faceTowards(actor, pos, DOOR_POSITION);
          break;
        }
        case 'price_rejected':
        case 'over_budget': {
          // Shake head and leave: yaw oscillation, damped over the beat.
          root.position.copy(queuePos);
          faceTowards(actor, queuePos, DOOR_POSITION);
          root.rotation.y += Math.sin(phase * Math.PI * 6) * 0.35 * (1 - phase);
          break;
        }
        case 'out_of_stock': {
          sign.visible = true; // BU6 AC 4: sold-out sign shows
          root.position.copy(queuePos);
          faceTowards(actor, queuePos, DOOR_POSITION);
          root.rotation.y += Math.sin(phase * Math.PI * 4) * 0.25 * (1 - phase);
          break;
        }
        case 'service_capacity_full': {
          // Waits an extra beat (already in the plan's exitsAt), then leaves.
          root.position.copy(queuePos);
          faceTowards(actor, queuePos, DOOR_POSITION);
          break;
        }
        default:
          root.position.copy(queuePos);
      }
      return;
    }

    // Exit walk back to the street edge.
    const alpha = (time - p.exitsAt) / (p.doneAt - p.exitsAt);
    const pos = lerp(p.reasonCode === 'bought' ? DOOR_POSITION : queuePos, actor.exit, alpha);
    faceTowards(actor, pos, actor.exit);
    root.position.copy(pos);
  }

  function applyFrame(): void {
    for (const actor of actors) updateActor(actor, elapsed);
    render();
  }

  function cleanup(): void {
    for (const actor of actors) {
      scene.remove(actor.root);
      actor.root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as THREE.Material | THREE.Material[];
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      });
    }
    scene.remove(sign);
    (sign.material as THREE.MeshBasicMaterial).map?.dispose();
    (sign.material as THREE.MeshBasicMaterial).dispose();
    sign.geometry.dispose();
    for (const extra of [closedSign, billsDueSign]) {
      scene.remove(extra);
      (extra.material as THREE.MeshBasicMaterial).map?.dispose();
      (extra.material as THREE.MeshBasicMaterial).dispose();
      extra.geometry.dispose();
    }
    customerTemplate.visible = templateWasVisible;
    finished = true;
    render();
  }

  function frame(timestamp: number): void {
    if (finished) return;
    if (lastTimestamp !== null) elapsed += ((timestamp - lastTimestamp) / 1000) * speed;
    lastTimestamp = timestamp;

    if (elapsed >= plan.totalDuration) {
      cleanup();
      resolveFinished('completed');
      return;
    }
    applyFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame((timestamp) => {
    lastTimestamp = timestamp;
    applyFrame();
    requestAnimationFrame(frame);
  });

  return {
    finished: finishedPromise,
    setSpeed(multiplier: number): void {
      if (multiplier === 1 || multiplier === 2) speed = multiplier;
    },
    skip(): void {
      if (finished) return;
      elapsed = plan.totalDuration + 1;
      for (const actor of actors) actor.root.visible = false;
      sign.visible = false;
      cleanup();
      resolveFinished('skipped');
    },
  };
}

/** Guards against line overflow ever reaching the scene (BU6 AC 5 belt-and-braces). */
export function countVisibleInLine(plan: PlaybackPlan, time: number): number {
  return plan.visitors.filter(
    (v) => v.lineSlot !== null && v.lineSlot < MAX_VISIBLE_IN_LINE &&
      v.queuedAt !== null && v.queuedAt <= time && (v.decidesAt ?? 0) + 0.5 > time,
  ).length;
}
