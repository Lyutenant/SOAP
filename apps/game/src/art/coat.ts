import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { HALF_WIDTH, pose, type Film, type Loop } from "@soap/physics";
import { world } from "./road";
import { rgb, Sculpt } from "./sculpt";

/** A ribbon just above the road, painted from the film's own cells. */
export class Coat {
  private readonly bytes: Uint8Array;
  private readonly texture: RawTexture;

  constructor(
    scene: Scene,
    loop: Loop,
    private readonly film: Film,
    haze: number,
    fog: number,
  ) {
    const { rows, cols } = film;
    this.bytes = new Uint8Array(rows * cols);
    this.texture = new RawTexture(
      this.bytes,
      cols,
      rows,
      Constants.TEXTUREFORMAT_R,
      scene,
      false,
      false,
      Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
    );
    this.texture.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    this.texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
    const material = new ShaderMaterial(
      "coat",
      scene,
      {
        vertexSource: `
        precision highp float;
        attribute vec3 position;
        attribute vec2 uv;
        uniform mat4 worldViewProjection;
        varying vec3 wp;
        varying vec2 st;
        void main(){
          wp=position;
          st=uv;
          gl_Position=worldViewProjection*vec4(position,1.);
        }`,
        fragmentSource: `
        precision highp float;
        varying vec3 wp;
        varying vec2 st;
        uniform sampler2D film;
        uniform vec3 cameraPosition;
        uniform vec3 haze;
        uniform vec2 size;
        uniform float fog;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
        // Distance to the rim of the nearest bubble in a jittered grid.
        float suds(vec2 p,float fill){
          vec2 cell=floor(p);
          float rim=0.;
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
            vec2 c=cell+vec2(float(x),float(y));
            float h=hash(c);
            float r=.16+.36*h;
            float d=length(p-c-.5-.5*(vec2(hash(c+7.3),hash(c+3.1))-.5));
            float on=step(1.-fill,hash(c+19.7));
            rim=max(rim,on*(smoothstep(r,r-.07,d)*.34+smoothstep(.09,.0,abs(d-r+.05))));
          }
          return rim;
        }
        void main(){
          float c=texture2D(film,st).r;
          if(c<.012)discard;
          vec3 view=cameraPosition-wp;
          float depth=length(view);
          float rim=1.-abs(normalize(view).y);
          vec2 road=st*size;
          float near=1.-smoothstep(22.,58.,depth);
          float foam=suds(road*2.1,c*.95)*near;
          foam=max(foam,suds(road*4.7+31.,c*.8)*near*.8);
          vec3 rainbow=.74+.26*cos(6.283*(c*1.7+rim*1.4+road.x*.05)+vec3(0.,2.1,4.2));
          vec3 color=mix(rainbow,vec3(1.),.35+.5*foam);
          float body=smoothstep(.01,.7,c)*(.42+.24*rim);
          float edge=smoothstep(.03,.1,c)*(1.-smoothstep(.1,.24,c))*.22;
          float alpha=clamp(body+edge+foam*.62,0.,.93);
          float d=depth*fog;
          float mist=1.-exp(-d*d);
          gl_FragColor=vec4(mix(color,haze,mist),alpha*(1.-mist*.7));
        }`,
      },
      {
        attributes: ["position", "uv"],
        uniforms: [
          "worldViewProjection",
          "cameraPosition",
          "haze",
          "size",
          "fog",
        ],
        samplers: ["film"],
        needAlphaBlending: true,
      },
    );
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.setTexture("film", this.texture);
    material.setVector3("haze", new Vector3(...rgb(haze)));
    material.setFloat("fog", fog);
    material.setVector2("size", new Vector2(film.width, film.length));

    const s = new Sculpt();
    const p = pose();
    const n = Math.ceil(loop.length / 1.3);
    const half = film.width / 2 - HALF_WIDTH;
    for (let i = 0; i <= n; i++) {
      loop.sample((i * loop.length) / n, p);
      for (let j = 0; j <= 4; j++) {
        const x = half * (j / 2 - 1);
        s.vertex(
          world(p, x, 0.035),
          [0, 1, 0],
          0xffffff,
          0,
          x / film.width + 0.5,
          i / n,
        );
        const v = s.size - 1;
        if (i && j) s.join(v - 6, v - 5, v, v - 1);
      }
    }
    const mesh = s.mesh(scene, material, "coat");
    mesh.freezeWorldMatrix();
  }

  update() {
    const { cells } = this.film;
    for (let i = 0; i < cells.length; i++) this.bytes[i] = cells[i]! * 255;
    this.texture.update(this.bytes);
  }
}
