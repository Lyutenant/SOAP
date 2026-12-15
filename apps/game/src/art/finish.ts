import { surfaces } from "./surfaces";
import type { Room } from "@soap/track-schema";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { rgb } from "./sculpt";

export const GLOW = 1;
export const TILES = 2;
export const CHECKS = 3;
export const LACQUER = 4;
export const ROAD = 5;
export const FOAM = 6;
export const METAL = 7;

const vertex = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec3 wp;
varying vec3 wn;
varying vec4 paint;
varying vec2 st;
void main(){
  vec4 p=vec4(position,1.);
  wp=(world*p).xyz;
  wn=mat3(world)*normal;
  paint=color;
  st=uv;
  gl_Position=worldViewProjection*p;
}`;

const fragment = (room: Room) => `
precision highp float;
varying vec3 wp;
varying vec3 wn;
varying vec4 paint;
varying vec2 st;
uniform vec3 cameraPosition;
uniform vec3 haze;
uniform vec3 key;
uniform vec3 fill;
uniform float fog;
uniform float opacity;
uniform float focus;
float sat(float x){ return clamp(x,0.,1.); }
float square(float x){return x*x;}
float lobe(vec3 a,vec3 b,float power) {
  return pow(sat(dot(a,normalize(b))),power);
}
void main(){
  vec3 v=normalize(cameraPosition-wp);
  vec3 n=normalize(wn);
  float depth=length(cameraPosition-wp);
  vec3 base=paint.rgb;
  float kind=floor(paint.a+.004);
  float gloss=max(0.,paint.a-kind);
  float edge=0.;
  if(kind==2. || (kind==5. && ${room === "bath" ? "true" : "false"})){
    vec2 q = fract(st)-.5;
    vec2 border=.5-abs(q);
    float tileEdge=min(border.x,border.y);
    float aa=max(fwidth(st.x),fwidth(st.y));
    float bevel = (1.-smoothstep(.008,.042,tileEdge))*sat(1.-aa*5.);
    float seam = (1.-smoothstep(.004,.009+aa*.6,tileEdge))*sat(1.-aa*5.);
    base=mix(base,kind==2.?vec3(.93,1.,1.):base*vec3(.57,.73,.89),seam*.74);
    float checker=mod(floor(st.x)+floor(st.y),2.);
    base*=1.-(.042*checker+.035*length(q))*sat(1.-aa*1.3);
    vec3 axis=abs(n.y)>.6?vec3(q.x,0.,q.y):vec3(q.x,q.y,0.);
    n=normalize(n+axis*bevel*.48);
    gloss=kind==2.?.55:.13;
    edge=bevel*.07;
  }
  if(kind==3.){
    base=mix(base,vec3(1.),mod(floor(st.x)+floor(st.y),2.));
    gloss=.14;
  }
  if(kind==4.)gloss=.54;
  if(kind==6.)gloss=.06;
  if(kind==7.)gloss=.8;
  vec3 r=reflect(-v,n);
  float rim=square(1.-sat(dot(n,v)));
  float diffuse=dot(n,key);
  float light=smoothstep(-.72,.98,diffuse);
  float up=.5+.5*n.y;
  // Cool bounced skylight, apricot key, reflected floor and broad softboxes.
  vec3 shade=mix(fill,vec3(1.14,1.1,1.05),light*.64+up*.36);
  vec3 color=base*shade+vec3(.013,.027,.062)*(1.-light);
  color+=vec3(.14,.36,.44)*sat(-n.y)*.23;
  float spec=lobe(r,key,35.);
  float window=lobe(r,vec3(-.8,.93,.9),8.);
  float softbox=smoothstep(.94,.99,dot(r,normalize(vec3(.66,.5,-.52))));
  float line=smoothstep(.48,.55,r.y)*(1.-smoothstep(.62,.85,r.y));
  vec3 specular=vec3(1.,.96,.85)*(spec*.55+square(square(spec))*.88)
    +vec3(.82,.96,1.)*(.5*window+.48*softbox+.18*line);
  color+=specular*gloss;
  color+=vec3(.78,.94,1.)*rim*(gloss*.68+.07)*(.34+up*.66);
  color+=vec3(.3,.64,1.)*edge;
  if(kind==5.) {
    float aa=max(fwidth(st.x),fwidth(st.y));
    float fine=sat(1.-aa*26.);
    ${surfaces[room]}
  }
  if(kind==4.) {
    color+=vec3(.15,.018,.008)*sat(-diffuse)*sat(base.r-base.g);
    color+=.16*smoothstep(.92,.99,r.y)*up;
  }
  if(kind==6.) {
    color=mix(vec3(.45,.77,.945),vec3(.985,1.,1.),light*.75+up*.25)+.14*rim;
    color*=mix(vec3(.74,.85,1.),vec3(1.),smoothstep(.0,.43,wp.y));
  }
  if(kind==7.) {
    float band=smoothstep(-.17,.28,r.y);
    color=base*mix(vec3(.21,.37,.52),vec3(.9,.98,1.),band)
      + specular*.8 + .21*rim + .24*smoothstep(.72,.88,-r.y);
  }
  if(kind==1.) color=base;
  float d=depth*fog;
  color=mix(color,haze,sat(1.-exp(-d*d)));
  float alpha=opacity*(1.-focus*smoothstep(5.4,13.,depth));
  if(opacity<1.)alpha*=smoothstep(2.25,8.2,depth);
  gl_FragColor=vec4(color,alpha);
}`;

export interface Lighting {
  haze: number;
  fog: number;
  fill?: number;
  focus?: number;
  room?: Room;
}
export function candy(scene: Scene, lighting: Lighting, opacity = 1) {
  const material = new ShaderMaterial(
    "glaze",
    scene,
    { vertexSource: vertex, fragmentSource: fragment(lighting.room ?? "bath") },
    {
      attributes: ["position", "normal", "color", "uv"],
      uniforms: [
        "world",
        "worldViewProjection",
        "cameraPosition",
        "key",
        "haze",
        "fill",
        "fog",
        "opacity",
        "focus",
      ],
      needAlphaBlending: opacity < 1,
    },
  );
  material.backFaceCulling = false;
  material.setVector3("key", new Vector3(-0.56, 0.84, -0.4).normalize());
  material.setVector3("haze", new Vector3(...rgb(lighting.haze)));
  material.setVector3("fill", new Vector3(...rgb(lighting.fill ?? 0x7890c5)));
  material.setFloat("fog", lighting.fog);
  material.setFloat("opacity", opacity);
  material.setFloat("focus", lighting.focus ?? 0);
  return material;
}

// A radial contact shadow can be anchored to a banked surface without a
// separate light/shadow pass. The same material is shared across the grid.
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
      attributes: ["position", "normal", "color", "uv"],
      uniforms: ["world", "worldViewProjection"],
      needAlphaBlending: true,
    },
  );
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  return material;
}
