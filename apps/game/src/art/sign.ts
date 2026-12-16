import type { Scene } from "@babylonjs/core/scene";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { pose, type Loop } from "@soap/physics";
import { Sculpt } from "./sculpt";
import { onRoad } from "./road";

export function gateLogo(scene: Scene, loop: Loop) {
  const texture = new DynamicTexture(
    "start-line",
    { width: 1024, height: 256 },
    scene,
    true,
  );
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#107fed");
  gradient.addColorStop(1, "#0347ae");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.font = '188px "Luckiest Guy",sans-serif';
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 24;
  ctx.strokeStyle = "#052262";
  ctx.transform(1, 0, -0.18, 1, 28, 0);
  ctx.strokeText("SOAP", 252, 219, 411);
  ctx.strokeText("RACER", 732, 219, 499);
  ctx.lineWidth = 6;
  ctx.fillStyle = "#fff";
  ctx.fillText("SOAP", 252, 207, 411);
  ctx.fillStyle = "#ffdc1c";
  ctx.fillText("RACER", 732, 207, 499);
  texture.update(false);
  const material = new ShaderMaterial(
    "banner",
    scene,
    {
      vertexSource: `
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec2 st;
      void main(){gl_Position=worldViewProjection*vec4(position,1.);st=uv;}
    `,
      fragmentSource: `
      precision highp float;
      uniform sampler2D banner;
      varying vec2 st;
      void main(){gl_FragColor=texture2D(banner,st);}
    `,
    },
    {
      attributes: ["position", "uv"],
      uniforms: ["worldViewProjection"],
      samplers: ["banner"],
    },
  );
  material.backFaceCulling = false;
  material.setTexture("banner", texture);
  const s = new Sculpt();
  const w = Math.min(loop.width * 0.5 - 2.67, 5.7);
  onRoad(s, loop.sample(0, pose()), () => {
    for (const d of [-1, 1]) {
      const z = d * 1.084;
      s.quad(
        [d * w, 8.84, z],
        [-d * w, 8.84, z],
        [-d * w, 6.41, z],
        [d * w, 6.41, z],
        [0, 0, d],
        0xffffff,
      );
    }
  });
  s.mesh(scene, material, "banner");
}
