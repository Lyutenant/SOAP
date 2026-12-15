import type { Scene } from "@babylonjs/core/scene";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { pose, wrap } from "@soap/physics";
import { Sculpt } from "./sculpt";
import { GLOW } from "./finish";
import { lightning } from "./racer";
import { obstacleModel } from "./props";
import { groundFeature } from "./road";
import type { Race } from "../arcade/race";

export function shadow(
  scene: Scene,
  material: Material,
  width = 1.9,
  depth = 1.93,
) {
  const s = new Sculpt();
  s.quad(
    [-width, 0, -depth],
    [width, 0, -depth],
    [width, 0, depth],
    [-width, 0, depth],
    [0, 1, 0],
    0x081955,
    0.56,
  );
  return s.mesh(scene, material, "shadow");
}

function soapFilm(scene: Scene) {
  const material = new ShaderMaterial(
    "film",
    scene,
    {
      vertexSource: `
      precision highp float;
      attribute vec3 position;
      attribute vec3 normal;
      uniform mat4 worldViewProjection;
      uniform mat4 world;
      uniform vec3 cameraPosition;
      varying vec3 n;
      varying vec3 view;
      void main(){
        vec4 p=vec4(position,1.);
        gl_Position=worldViewProjection*p;
        n=mat3(world)*normal;
        view=cameraPosition-(world*p).xyz;
      }
    `,
      fragmentSource: `
      precision highp float;
      varying vec3 n;
      varying vec3 view;
      void main(){
        vec3 v=normalize(view),nn=normalize(n);
        float rim=1.-abs(dot(nn,v));
        float sun=pow(max(dot(reflect(-v,nn),normalize(vec3(-.8,1.,0.))),0.),8.);
        float shine=smoothstep(.48,.8,sun);
        vec3 rgb=.77+.23*cos(11.*rim+nn.y*6.+vec3(1.,3.,6.));
        gl_FragColor=vec4(mix(rgb,vec3(1.),shine),(.086+.8*rim+shine)*smoothstep(3.,8.,length(view)));
      }`,
    },
    {
      attributes: ["position", "normal"],
      uniforms: ["worldViewProjection", "world", "cameraPosition"],
      needAlphaBlending: true,
    },
  );
  material.disableDepthWrite = true;
  material.backFaceCulling = false;
  return material;
}

interface Entity {
  model: Mesh;
  film?: Mesh;
  shadow: Mesh;
  index: number;
  hitAt: number;
  hitLap: number;
}

export class Pickups {
  private entities: Entity[] = [];
  private point = pose();
  constructor(
    private race: Race,
    scene: Scene,
    private material: Material,
    shade: Material,
    private faded: Material,
  ) {
    const ground = new Sculpt();
    const film = soapFilm(scene);
    race.features.forEach((f, index) => {
      if (f.kind === "pad" || f.kind === "ramp") {
        groundFeature(ground, race.loop, f);
        return;
      }
      const shape = new Sculpt();
      const orb = f.kind === "bubble";
      let shell: Mesh | undefined;
      if (orb) {
        const sphere = new Sculpt();
        sphere.ball([0, 0, 0], 1.028, 0xffffff, 1, 20);
        shell = sphere.mesh(scene, film, "bubble");
        shape.group(
          [0, 0, 0],
          [0, 0, 0],
          () => lightning(shape, 0xfa7412),
          1.438,
        );
        shape.group(
          [0, 0.049, -0.03],
          [0, 0, 0],
          () => lightning(shape, 0xffef23),
          1.341,
        );
        shape.group([0, 0, 0], [Math.PI / 2, 0, 0], () =>
          shape.ring([0, 0, 0], 0.905, 0.055, 0xffdf16, GLOW),
        );
      } else if (f.kind === "sticky") {
        shape.egg([0, 0.031, 0], [2.89, 0.195, 2.88], 0x923059, 0.61, 24);
        for (let j = 0; j < 8; j++) {
          const x = 2.05 * Math.cos(j * 1.54),
            z = 2.28 * Math.sin(j * 1.54);
          shape.egg([x, 0.064, z], [1.046, 0.184, 0.961], 0xa1285c, 0.71, 14);
        }
        for (let j = 0; j < 7; j++) {
          shape.ball(
            [Math.sin(j * 2) * 1.8, 0.13, Math.cos(j * 2) * 1.74],
            0.18 + (j % 3) * 0.059,
            0xdf408e,
            0.77,
          );
        }
      } else {
        shape.group(
          [0, 0, 0],
          [0, 0, 0],
          () => obstacleModel(shape, race.track.room),
          1.716,
        );
        shape.ring([0, 0.185, 0], 1.45, 0.127, 0xff3547, GLOW, 24);
        shape.ring([0, 0.173, 0], 1.68, 0.061, 0xffffff, GLOW, 24);
      }
      this.entities.push({
        model: shape.mesh(scene, material, f.kind),
        film: shell,
        shadow: shadow(scene, shade, orb ? 1.15 : 2.28, orb ? 1.15 : 2.24),
        index,
        hitAt: -2,
        hitLap: -1,
      });
    });
    if (ground.size) ground.mesh(scene, material, "pads").freezeWorldMatrix();
  }

  update(time: number, rear: boolean, calm: boolean, riding: boolean) {
    const race = this.race,
      loop = race.loop;
    const distance = race.player.bar.distance;
    for (const e of this.entities) {
      const { model, film, index } = e,
        f = race.features[index]!;
      const behind = rear ? 153 : 24;
      const ahead = wrap(f.at - distance + behind, loop.length) - behind;
      const lap = Math.max(
        0,
        Math.round((distance + ahead - f.at) / loop.length),
      );
      const visible =
        ahead <= (rear ? 24 : 153) &&
        (!film || race.player.taken[index] !== lap);
      model.isVisible = e.shadow.isVisible = visible;
      if (film) film.isVisible = visible && (rear ? -ahead : ahead) >= -0.2;
      if (!visible) continue;
      // A just-passed obstacle may lie directly between the lens and the
      // bar. Keep its silhouette without hiding the driver's next turn.
      const gap = rear ? -ahead : ahead;
      // Soap Cam reaches the obstacle with the front of the bar.
      const inWay =
        gap < (riding ? 2.04 : -0.2) && gap > -14 && f.kind !== "sticky";
      const finish = inWay ? this.faded : this.material;
      if (model.material !== finish) model.material = finish;
      const q = loop.sample(f.at, this.point, f.offset);
      const pitch = -Math.atan(q.slope);
      e.shadow.position.set(q.x, q.y + 0.063, q.z);
      e.shadow.rotation.set(pitch, q.yaw, 0);
      const t = time * 3.15 + index * 2.4;
      if (film) {
        model.position.set(q.x, q.y + 1.376 + 0.184 * Math.sin(t), q.z);
        model.rotation.set(0, q.yaw + 0.44 * Math.sin(t), 0.127 * Math.cos(t));
        film.position.copyFrom(model.position);
      } else {
        const sticky = f.kind === "sticky";
        if (!sticky && race.player.taken[index] === lap && e.hitLap !== lap) {
          e.hitLap = lap;
          e.hitAt = time;
        }
        const impact = calm ? 1 : Math.min(1, (time - e.hitAt) / 0.66);
        const squash =
          impact < 0.114
            ? impact / 0.114
            : Math.max(0, Math.min(1, (1 - impact) * 2.6));
        model.scaling.set(
          1 + squash * 0.12,
          1 - squash * 0.761,
          1 + squash * 0.12,
        );
        model.position.set(q.x, q.y + 0.04, q.z);
        model.rotation.set(
          pitch,
          q.yaw + (sticky ? 0 : 0.368 * Math.sin(t)),
          sticky ? 0 : 0.071 * Math.sin(t),
        );
      }
    }
  }
}
