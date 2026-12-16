import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { Effect } from "@babylonjs/core/Materials/effect";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import "@babylonjs/core/Shaders/postprocess.vertex";
import "@babylonjs/core/Engines/Extensions/engine.renderTarget";
import "@babylonjs/core/Engines/Extensions/engine.multiRender";

// The title room packs its circle of confusion into alpha. The near bar
// stays sharp. Skip foreground samples at silhouettes to avoid dark halos.
Effect.ShadersStore.soapLensPixelShader = `
  precision highp float;
  varying vec2 vUV;
  uniform sampler2D textureSampler;
  uniform vec2 aspect;
  void main(){
    vec4 source=texture2D(textureSampler,vUV);
    vec3 color=source.rgb;
    float radius=1.-source.a;
    if(radius>.02) {
      vec2 d=vec2(1.,0.);
      float w=1.;
      for(int i=1;i<=22;i++){
        d=mat2(-.7374,-.6755,.6755,-.7374)*d;
        vec4 sampleColor=texture2D(textureSampler,vUV+aspect*d*sqrt(float(i))*.00261*radius);
        float weight=1.-smoothstep(.8,1.,sampleColor.a);
        color+=sampleColor.rgb*weight;
        w+=weight;
      }
      color/=w;
    }
    vec2 centered=vUV-vec2(.61,.56);
    color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.104);
    color=(color-.5)*1.046+.5;
    color*=1.-.45*dot(centered,centered);
    color+=vec3(.96,.84,.53)*.205*pow(max(0.,1.-1.48*length((vUV-vec2(.59,1.1))/aspect)),2.);
    gl_FragColor=vec4(color,1.);
  }`;

export function lens(camera: FreeCamera) {
  const pass = new PostProcess(
    "focus",
    "soapLens",
    ["aspect"],
    null,
    1,
    camera,
    2,
  );
  pass.samples = 4;
  pass.onApply = (effect) =>
    effect.setFloat2("aspect", pass.height / pass.width, 1);
}
