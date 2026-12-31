import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";

const vertex = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec4 paint;
varying vec2 st;
void main(){
  paint=color;
  st=uv;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;

// A radial contact shadow can be anchored to a banked surface without a
// separate light/shadow pass.
export function shadowMaterial(scene: Scene) {
  const material = new ShaderMaterial(
    "contact",
    scene,
    {
      vertexSource: vertex,
      fragmentSource: `
    precision highp float;
    varying vec4 paint;
    varying vec2 st;
    void main(){
      vec2 p=st*2.-1.;
      float r=dot(p,p);
      float alpha=paint.a*(1.-smoothstep(0.,1.,r));
      gl_FragColor=vec4(paint.rgb,alpha);
    }`,
    },
    {
      attributes: ["position", "color", "uv"],
      uniforms: ["worldViewProjection"],
      needAlphaBlending: true,
    },
  );
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  return material;
}
