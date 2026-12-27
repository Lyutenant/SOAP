import { Attractions } from "./attractions";
import { Spray } from "./spray";
import type { CameraView } from "../arcade/profile";
import type { Replay } from "../arcade/replay";
import { Scene } from "@babylonjs/core/scene";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Material } from "@babylonjs/core/Materials/material";
import { AIR_TIME, pose, turnDelta, wrap } from "@soap/physics";
import type { Loop, Soap } from "@soap/physics";
import type { Race } from "../arcade/race";
import { bars, themes } from "../arcade/catalog";
import { Coat } from "./coat";
import { candy, GLOW, shadowMaterial } from "./finish";
import { Sculpt, rgb } from "./sculpt";
import { barModel } from "./racer";
import { buildRoad, onRoad, startingGate } from "./road";
import { dressRoom } from "./room";
import { gateLogo } from "./sign";
import { Pickups, shadow } from "./pickups";

class Avatar {
  readonly model;
  readonly shadow;
  readonly point = pose();
  private lastDistance = 0;
  private lastOffset = 0;
  private lastHeight = 0;
  private lastYaw = 0;
  distance = 0;
  offset = 0;
  elevation = 0;
  constructor(
    scene: Scene,
    material: Material,
    shade: Material,
    index: number,
    player: boolean,
  ) {
    this.model = barModel(bars[index]!.livery, player).mesh(
      scene,
      material,
      "soap",
    );
    this.shadow = shadow(scene, shade, 1.88, 2.08);
  }
  remember(bar: Soap) {
    this.lastDistance = bar.distance;
    this.lastOffset = bar.offset;
    this.lastHeight = bar.altitude;
    this.lastYaw = bar.yaw;
  }
  move(
    loop: Loop,
    bar: Soap,
    time: number,
    visible: boolean,
    calm: boolean,
    alpha = 1,
    coast = 0,
  ) {
    const obj = this.model;
    obj.isVisible = this.shadow.isVisible = visible;
    if (!visible) return;
    // Interpolate the last two physics poses for high-refresh displays.
    this.distance =
      this.lastDistance + (bar.distance - this.lastDistance) * alpha;
    this.offset = this.lastOffset + (bar.offset - this.lastOffset) * alpha;
    this.elevation = this.lastHeight + (bar.altitude - this.lastHeight) * alpha;
    // The finish camera follows a short decelerating glide. This motion
    // is cosmetic and cannot change a recorded crossing time.
    const slow = Math.exp(-coast * 1.64);
    this.distance += bar.speed * (1 - slow) * 0.471;
    this.offset *= 0.61 + 0.39 * slow;
    // The finish can come just before a landing. Complete the last part
    // of the roll and level the soap without advancing race physics.
    const flight = Math.max(0, bar.flight - coast);
    this.elevation *= bar.flight ? flight / bar.flight : slow;
    // Either end can lead, so settle whichever is nearer the road ahead.
    const turned = this.lastYaw + (bar.yaw - this.lastYaw) * alpha;
    const level = Math.PI * Math.round(turned / Math.PI);
    const yaw = level + (turned - level) * slow;
    const q = loop.sample(this.distance, this.point, this.offset);
    const pitch = -Math.atan(q.slope);
    const air = this.elevation;
    const jump = flight / AIR_TIME;
    const launch = bar.ramp
      ? 0.17
      : Math.min(1, jump * 9) * (0.51 * jump - 0.28);
    const trick = !calm && bar.trickStart ? 1 - flight / bar.trickStart : 0;
    const roll =
      trick * trick * (3 - 2 * trick) * Math.PI * 2 * bar.trickDirection;
    // Tip away from the slide, about the bar's own long axis.
    const lean =
      Math.sin(bar.yaw - bar.travel) * Math.min(1, bar.speed / 25) * 0.2 * slow;
    // The road's slope and the launch tilt stay put while the bar turns.
    const tilt = launch - pitch;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const stretch = bar.turbo > 0 ? Math.min(1, bar.turbo * 3) : 0;
    obj.position.set(q.x, q.y + 0.564 + air + 0.032 * Math.sin(time * 8), q.z);
    obj.rotation.set(
      tilt * cos,
      q.yaw + Math.PI + yaw,
      tilt * sin + lean + roll,
    );
    obj.scaling.set(
      0.84 - stretch * 0.041,
      0.94 - 0.039 * stretch,
      1.237 + 0.101 * stretch,
    );
    this.shadow.position.set(q.x, q.y + 0.079 + bar.ramp, q.z);
    const ground = pitch - (bar.ramp ? 0.17 : 0);
    this.shadow.rotation.set(ground * cos, q.yaw + yaw, ground * sin);
    this.shadow.scaling.setAll(1 - air * 0.089);
  }
}

function lights(scene: Scene, loop: Loop, material: Material) {
  const start = loop.sample(0, pose());
  return [0xff4046, 0xff4843, 0xffb31f, 0x43ffa5].map((color, index) => {
    const s = new Sculpt();
    onRoad(s, start, () => {
      for (let j = 0; j < 3; j++) {
        if (index === 3 || j === index)
          s.egg(
            [(j - 1) * 1.52, 5.91, -0.43],
            [0.272, 0.272, 0.156],
            color,
            GLOW,
            16,
          );
      }
    });
    const mesh = s.mesh(scene, material, "signal");
    mesh.freezeWorldMatrix();
    return mesh;
  });
}

export class Speedway {
  readonly scene: Scene;
  readonly camera: FreeCamera;
  private avatars: Avatar[] = [];
  private pickups: Pickups;
  private attractions: Attractions;
  private coat: Coat;
  private signals;
  private dolly = 1;
  private ghost?: Avatar;
  readonly spray: Spray;
  private behind = pose();
  private look = pose();
  private target = new Vector3();
  private cameraYaw = NaN;
  private lens = 0;
  private following = 0;
  private endTime = 0;
  rear = false;
  constructor(
    engine: Engine,
    readonly race: Race,
    private replay?: Replay | null,
  ) {
    const scene = (this.scene = new Scene(engine));
    const theme = themes[race.track.room];
    const night = race.track.room === "arcade";
    scene.clearColor = new Color4(...rgb(theme.haze), 1);
    scene.skipPointerMovePicking = true;
    const camera = (this.camera = new FreeCamera(
      "chase",
      new Vector3(0, 5, -10),
      scene,
    ));
    camera.minZ = 0.125;
    camera.maxZ = 225;
    const lighting = {
      room: race.track.room,
      haze: theme.haze,
      fog: night ? 0.0114 : 0.0094,
      fill: night ? 0x7560c9 : 0x7389bc,
    };
    const env = candy(scene, lighting);
    const shade = shadowMaterial(scene);
    const s = new Sculpt();
    const water =
      race.track.room === "bath" ? candy(scene, lighting, 0.255) : undefined;
    this.attractions = new Attractions(scene, env, race, water);
    const props = dressRoom(
      scene,
      env,
      race.loop,
      race.track.room,
      theme,
      this.attractions.footprints,
    );
    buildRoad(s, race.loop, theme, props);
    startingGate(s, race.loop, theme);
    this.signals = lights(scene, race.loop, env);
    s.mesh(scene, env, "circuit").freezeWorldMatrix();
    gateLogo(scene, race.loop);
    this.coat = new Coat(scene, race.loop, race.film, theme.haze, lighting.fog);
    this.spray = new Spray(scene, env, race);
    if (replay) {
      this.ghost = new Avatar(
        scene,
        candy(scene, lighting, 0.3),
        shade,
        replay.skin !== undefined && bars[replay.skin]
          ? replay.skin
          : race.player.skin,
        false,
      );
    }
    this.pickups = new Pickups(
      race,
      scene,
      env,
      shade,
      candy(scene, lighting, 0.149),
    );
    for (const racer of race.field) {
      this.avatars.push(
        new Avatar(scene, env, shade, racer.skin, racer === race.player),
      );
    }
  }
  remember() {
    for (let i = 0; i < this.avatars.length; i++)
      this.avatars[i]!.remember(this.race.field[i]!.bar);
  }
  render(
    dt: number,
    time: number,
    view: CameraView = "Chase",
    calm = false,
    alpha = 1,
    count = 0,
    showReplay = true,
  ) {
    const { race, camera } = this;
    const wide = view === "Wide";
    const bar = race.player.bar,
      loop = race.loop;
    this.endTime = race.player.finish ? this.endTime + dt : 0;
    const finish = this.endTime > 0.12 && !calm;
    const rear = this.rear && !count && !race.player.finish;
    this.signals.forEach(
      (light, i) =>
        (light.isVisible = count === 0 ? i === 3 : i < 3 && i <= 3 - count),
    );
    for (let i = 0; i < race.field.length; i++) {
      const r = race.field[i]!;
      const gap =
        wrap(
          (rear || finish ? -1 : 1) * (r.bar.distance - bar.distance) + 20,
          loop.length,
        ) - 20;
      this.avatars[i]!.move(
        loop,
        r.bar,
        time,
        (!r.finish || i === 0) && gap < 131,
        calm,
        alpha,
        this.endTime,
      );
    }
    if (this.ghost && this.replay) {
      const ghost = this.replay.bar;
      const visible =
        !this.endTime &&
        showReplay &&
        this.replay.read(Math.max(0, race.ticks - 1 + alpha)) &&
        Math.hypot(ghost.distance - bar.distance, ghost.offset - bar.offset) >
          2.1;
      this.ghost.move(loop, ghost, time, visible, calm);
    }
    this.attractions.update(time, calm);
    const riding = view === "Soap cam" && !rear && !finish;
    this.pickups.update(time, rear || finish, calm, riding);
    this.spray.update(dt, calm);
    this.coat.update();
    const focus = this.avatars[0]!,
      p = focus.point;
    if (count === 0 || calm) this.dolly = 0;
    else
      this.dolly +=
        ((count === 4 ? 1 : 0) - this.dolly) * (1 - Math.exp(-2.8 * dt));
    const reach = (wide ? 10.55 : 8.6) + this.dolly * 1.85;
    // The lens would otherwise pass through the low starting
    // lights. Ease under the gantry, then recover the wider framing.
    const gate = Math.abs(
      wrap(focus.distance - reach + loop.length * 0.5, loop.length) -
        loop.length * 0.5,
    );
    const clearance = Math.max(0, Math.min(1, (gate - 6) / 22));
    const height =
      (wide ? 4.81 + clearance * 1.54 : 4.57 + clearance * 0.73) +
      this.dolly * 0.66;
    loop.sample(focus.distance - reach, this.behind);
    loop.sample(focus.distance + 11, this.look);
    // Follow where the bar is going. It turns underneath the camera.
    const anticipated = p.yaw + turnDelta(p.yaw, this.look.yaw) * 0.42;
    const desired =
      anticipated + Math.max(-0.7, Math.min(0.7, bar.travel)) * 0.45;
    if (!Number.isFinite(this.cameraYaw)) this.cameraYaw = desired;
    this.cameraYaw +=
      turnDelta(this.cameraYaw, desired) * (1 - Math.exp(-7.5 * dt));
    this.following += (focus.offset - this.following) * (1 - Math.exp(-8 * dt));
    const offset = this.following * 0.41 + focus.offset * 0.12;
    const dx = Math.cos(p.yaw) * (focus.offset - offset);
    const dz = -Math.sin(p.yaw) * (focus.offset - offset);
    const elevation =
      focus.elevation * (calm ? 0.44 : 0.73) * (0.32 + 0.68 * clearance);
    const y = 0.32 * this.behind.y + 0.68 * (p.y - p.slope * reach);
    camera.position.set(
      p.x - dx - Math.sin(this.cameraYaw) * reach,
      y + height + elevation,
      p.z - dz - Math.cos(this.cameraYaw) * reach,
    );
    this.target.set(
      p.x - dx * 0.35 + Math.sin(this.cameraYaw) * 3.9,
      p.y + 1.55 + p.slope * 3.2 + elevation,
      p.z - dz * 0.35 + Math.cos(this.cameraYaw) * 3.9,
    );
    camera.setTarget(this.target);
    camera.rotation.z = calm
      ? 0
      : Math.max(
          -0.061,
          Math.min(0.061, -p.bend * bar.speed * 0.029 - bar.steer * 0.024),
        );
    const kick = calm ? 0 : Math.min(1, bar.turbo * 3);
    this.lens += (kick - this.lens) * (1 - Math.exp(-8 * dt));
    camera.fov = (wide ? 0.955 : 0.94) + this.lens * 0.116;
    if (riding) {
      // The lens rides just over the stamped top. Track the road plus
      // a little slip instead of inheriting the physical roll or spin.
      const heading = this.cameraYaw;
      const roll = bar.trickStart && !calm ? bar.flight / bar.trickStart : 0;
      const height = 1.951 + focus.elevation + 1.8 * roll * (1 - roll);
      const pitch = p.slope * 0.79 + this.look.slope * 0.21;
      camera.position.set(
        p.x - Math.sin(heading) * 0.715,
        p.y + height - pitch * 0.715,
        p.z - Math.cos(heading) * 0.715,
      );
      this.target.set(
        p.x + Math.sin(heading) * 9,
        p.y + height - 1.04 + pitch * 9 - focus.elevation * 0.23,
        p.z + Math.cos(heading) * 9,
      );
      camera.setTarget(this.target);
      camera.rotation.z = calm ? 0 : -bar.steer * 0.038;
      camera.fov = 1.102 + this.lens * 0.111;
    } else if (rear || finish) {
      const glide = 1 - Math.exp(-this.endTime * 1.88);
      const dist = finish ? 7.7 - 2.28 * glide : 7.65;
      const a = finish
        ? p.yaw + (focus.offset > 0 ? -1 : 1) * (0.421 - 0.38 * glide)
        : p.yaw;
      const lift = finish ? 2.739 + glide * 0.696 : 4.44;
      camera.position.set(
        p.x + Math.sin(a) * dist,
        p.y + lift + p.slope * dist + elevation,
        p.z + Math.cos(a) * dist,
      );
      const aim = finish ? 0 : 3.72;
      this.target.set(
        p.x - Math.sin(a) * aim,
        p.y + (finish ? 1.21 : 1.59) - p.slope * aim + elevation,
        p.z - Math.cos(a) * aim,
      );
      camera.setTarget(this.target);
      camera.rotation.z = finish ? -0.068 * glide : 0;
      camera.fov = finish ? 0.819 : 0.99;
    }
    this.scene.render();
  }
  dispose() {
    this.scene.dispose();
  }
}
