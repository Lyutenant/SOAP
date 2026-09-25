import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import "@babylonjs/core/Particles/particleSystemComponent";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import type { QualitySettings } from "./quality";
import { createSpriteTexture } from "./textures";

export interface DriveFxState {
  /** Soap center, world space. */
  position: Vector3;
  /** Horizontal forward unit vector. */
  forward: Vector3;
  speed: number;
  brake: number;
  grounded: boolean;
  wet: boolean;
  boosting: boolean;
}

/** Meters ahead of the camera target the ambient bubble box is centered. */
const AMBIENT_AHEAD = 3.5;

function system(
  name: string,
  capacity: number,
  texture: Texture,
  scene: Scene,
): ParticleSystem {
  const ps = new ParticleSystem(name, Math.max(8, Math.round(capacity)), scene);
  ps.particleTexture = texture;
  ps.emitter = Vector3.Zero();
  ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  ps.minEmitPower = 0;
  ps.maxEmitPower = 0;
  ps.emitRate = 0;
  ps.updateSpeed = 1 / 60;
  ps.isLocal = false;
  return ps;
}

/**
 * All particle effects around the soap: foam bubbles shed from the bar,
 * a lingering suds trail on the ground, spray on wet surfaces, sparkle
 * bursts (boost, pickups, checkpoints), and a slow drift of ambient
 * bubbles around the camera that sell the giant-room scale.
 */
export class DriveEffects {
  private readonly foam: ParticleSystem;
  private readonly suds: ParticleSystem;
  private readonly spray: ParticleSystem;
  private readonly sparkle: ParticleSystem;
  private readonly pop: ParticleSystem;
  private readonly ambient: ParticleSystem;
  /** Speed lines in the world: stretched streaks flying past low. */
  private readonly streaks: ParticleSystem;
  private readonly tail = new Vector3();
  private readonly burstAt = new Vector3();
  private readonly budget: number;

  constructor(scene: Scene, quality: QualitySettings) {
    const q = quality.particles;
    this.budget = q;
    const bubble = createSpriteTexture(scene, "bubble");
    const soft = createSpriteTexture(scene, "soft");
    const sparkleTexture = createSpriteTexture(scene, "sparkle");
    const droplet = createSpriteTexture(scene, "droplet");

    this.foam = system("fx-foam", 260 * q, bubble, scene);
    this.foam.minSize = 0.006;
    this.foam.maxSize = 0.022;
    this.foam.minLifeTime = 0.5;
    this.foam.maxLifeTime = 1.4;
    this.foam.gravity = new Vector3(0, 0.06, 0);
    this.foam.direction1 = new Vector3(-0.08, 0.05, -0.08);
    this.foam.direction2 = new Vector3(0.08, 0.2, 0.08);
    this.foam.minEmitPower = 0.1;
    this.foam.maxEmitPower = 0.3;
    this.foam.color1 = new Color4(1, 1, 1, 0.95);
    this.foam.color2 = new Color4(0.85, 0.95, 1, 0.8);
    this.foam.colorDead = new Color4(1, 1, 1, 0);
    this.foam.minEmitBox = new Vector3(-0.015, 0, -0.015);
    this.foam.maxEmitBox = new Vector3(0.015, 0.01, 0.015);
    this.foam.start();

    this.suds = system("fx-suds", 420 * q, soft, scene);
    this.suds.minSize = 0.012;
    this.suds.maxSize = 0.03;
    this.suds.minLifeTime = 1.6;
    this.suds.maxLifeTime = 2.8;
    this.suds.gravity = Vector3.Zero();
    this.suds.color1 = new Color4(1, 1, 1, 0.5);
    this.suds.color2 = new Color4(0.92, 0.97, 1, 0.4);
    this.suds.colorDead = new Color4(1, 1, 1, 0);
    this.suds.minEmitBox = new Vector3(-0.02, 0, -0.02);
    this.suds.maxEmitBox = new Vector3(0.02, 0, 0.02);
    this.suds.start();

    this.spray = system("fx-spray", 220 * q, droplet, scene);
    this.spray.minSize = 0.006;
    this.spray.maxSize = 0.016;
    this.spray.minLifeTime = 0.25;
    this.spray.maxLifeTime = 0.55;
    this.spray.gravity = new Vector3(0, -4, 0);
    this.spray.direction1 = new Vector3(-0.8, 0.9, -0.3);
    this.spray.direction2 = new Vector3(0.8, 1.6, 0.3);
    this.spray.minEmitPower = 0.4;
    this.spray.maxEmitPower = 0.9;
    this.spray.color1 = new Color4(0.85, 0.95, 1, 0.9);
    this.spray.color2 = new Color4(0.7, 0.88, 1, 0.8);
    this.spray.colorDead = new Color4(0.7, 0.88, 1, 0);
    this.spray.start();

    this.sparkle = system("fx-sparkle", 160 * q + 40, sparkleTexture, scene);
    this.sparkle.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.sparkle.minSize = 0.02;
    this.sparkle.maxSize = 0.06;
    this.sparkle.minLifeTime = 0.3;
    this.sparkle.maxLifeTime = 0.8;
    this.sparkle.gravity = new Vector3(0, -0.6, 0);
    this.sparkle.direction1 = new Vector3(-1, 0.4, -1);
    this.sparkle.direction2 = new Vector3(1, 1.4, 1);
    this.sparkle.minEmitPower = 0.3;
    this.sparkle.maxEmitPower = 1.1;
    this.sparkle.minAngularSpeed = -4;
    this.sparkle.maxAngularSpeed = 4;
    this.sparkle.color1 = new Color4(1, 0.95, 0.7, 1);
    this.sparkle.color2 = new Color4(0.6, 0.95, 1, 1);
    this.sparkle.colorDead = new Color4(1, 1, 1, 0);
    this.sparkle.manualEmitCount = 0;
    this.sparkle.start();

    this.pop = system("fx-pop", 120 * q + 30, bubble, scene);
    this.pop.minSize = 0.015;
    this.pop.maxSize = 0.05;
    this.pop.minLifeTime = 0.6;
    this.pop.maxLifeTime = 1.4;
    this.pop.gravity = new Vector3(0, 0.25, 0);
    this.pop.direction1 = new Vector3(-0.6, 0.3, -0.6);
    this.pop.direction2 = new Vector3(0.6, 1.0, 0.6);
    this.pop.minEmitPower = 0.2;
    this.pop.maxEmitPower = 0.6;
    this.pop.color1 = new Color4(1, 1, 1, 1);
    this.pop.color2 = new Color4(1, 0.9, 1, 0.9);
    this.pop.colorDead = new Color4(1, 1, 1, 0);
    this.pop.manualEmitCount = 0;
    this.pop.start();

    this.ambient = system("fx-ambient", 70 * q + 10, bubble, scene);
    this.ambient.minSize = 0.03;
    this.ambient.maxSize = 0.14;
    this.ambient.minLifeTime = 6;
    this.ambient.maxLifeTime = 11;
    this.ambient.emitRate = 7 * q + 1;
    this.ambient.gravity = new Vector3(0, 0.02, 0);
    this.ambient.direction1 = new Vector3(-0.08, 0.02, -0.08);
    this.ambient.direction2 = new Vector3(0.08, 0.12, 0.08);
    this.ambient.minEmitPower = 0.2;
    this.ambient.maxEmitPower = 0.5;
    this.ambient.minEmitBox = new Vector3(-3.5, -0.2, -3.5);
    this.ambient.maxEmitBox = new Vector3(3.5, 2.2, 3.5);
    this.ambient.color1 = new Color4(1, 1, 1, 0.55);
    this.ambient.color2 = new Color4(1, 0.95, 1, 0.35);
    this.ambient.colorDead = new Color4(1, 1, 1, 0);
    this.streaks = system("fx-streaks", 140 * q + 20, soft, scene);
    this.streaks.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    this.streaks.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.streaks.minSize = 0.006;
    this.streaks.maxSize = 0.012;
    this.streaks.minScaleY = 10;
    this.streaks.maxScaleY = 22;
    this.streaks.minLifeTime = 0.2;
    this.streaks.maxLifeTime = 0.4;
    this.streaks.gravity = Vector3.Zero();
    this.streaks.minEmitPower = 1;
    this.streaks.maxEmitPower = 1;
    this.streaks.minEmitBox = new Vector3(-1.3, 0.03, -0.6);
    this.streaks.maxEmitBox = new Vector3(1.3, 0.7, 0.6);
    this.streaks.color1 = new Color4(1, 1, 1, 0.35);
    this.streaks.color2 = new Color4(0.8, 0.92, 1, 0.25);
    this.streaks.colorDead = new Color4(1, 1, 1, 0);
    this.streaks.direction1 = new Vector3();
    this.streaks.direction2 = new Vector3();
    this.streaks.start();

    this.ambient.preWarmCycles = 200;
    this.ambient.preWarmStepOffset = 5;
    this.ambient.start();
  }

  /**
   * Per render frame. `cameraForward` is the camera's horizontal look
   * direction: ambient bubbles spawn in a box ahead of the view, never
   * around the lens, where one would fill the screen as a bloomed blob.
   */
  update(
    state: DriveFxState,
    cameraTarget: Vector3,
    cameraForward: Vector3,
  ): void {
    const q = this.budget;
    // Emit from just behind and under the bar's tail.
    this.tail
      .copyFrom(state.forward)
      .scaleInPlace(-0.045)
      .addInPlace(state.position);
    // At the bar's mid-height: billboards centred lower get cut in half
    // by the floor they sit on.
    this.tail.y += 0.006;
    (this.foam.emitter as Vector3).copyFrom(this.tail);
    (this.suds.emitter as Vector3).copyFrom(this.tail);

    (this.spray.emitter as Vector3).copyFrom(this.tail);
    const moving = state.grounded ? Math.min(state.speed / 4, 1.5) : 0;
    this.foam.emitRate = (moving * 35 + state.brake * moving * 120) * q;
    this.suds.emitRate = (moving * 45 + state.brake * moving * 60) * q;
    this.spray.emitRate = state.wet ? moving * 140 * q : 0;
    if (state.boosting) {
      this.sparkle.manualEmitCount += Math.round(2 * q + 1);
      (this.sparkle.emitter as Vector3).copyFrom(this.tail);
    }
    // Streaks spawn ahead and fly back past the soap at a multiple of
    // its speed, so they read as the world rushing by; only above a
    // brisk pace, ramping up with speed.
    const rush = Math.max(0, state.speed - 3.5);
    this.streaks.emitRate = state.grounded ? rush * 45 * q : 0;
    (this.streaks.emitter as Vector3)
      .copyFrom(state.forward)
      .scaleInPlace(2.2)
      .addInPlace(state.position);
    this.streaks.direction1
      .copyFrom(state.forward)
      .scaleInPlace(-(state.speed * 1.4 + 2));
    this.streaks.direction2.copyFrom(this.streaks.direction1);
    (this.ambient.emitter as Vector3)
      .copyFrom(cameraForward)
      .scaleInPlace(AMBIENT_AHEAD)
      .addInPlace(cameraTarget);
  }

  /** One-shot celebratory burst at a point (pickup, checkpoint, boost start). */
  burst(at: Vector3, kind: "sparkle" | "bubbles", count: number): void {
    this.burstAt.copyFrom(at);
    const target = kind === "sparkle" ? this.sparkle : this.pop;
    (target.emitter as Vector3).copyFrom(this.burstAt);
    target.manualEmitCount += Math.round(count * Math.max(0.4, this.budget));
  }
}
