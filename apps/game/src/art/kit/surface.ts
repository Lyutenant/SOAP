import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import {
  Matrix,
  Vector2,
  Vector3,
  Vector4,
} from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { seedRandom, type Point } from "../sculpt";
import type { Flow } from "../../arcade/audio";
import type { Plan } from "./plan";

// What a surface is made of. It travels with the paint: the whole part says
// which one it is, and the rest how rough it is, from 0 to 0.9.
export const GLOW = 1;
export const TILE = 2;
export const STONE = 3;
export const SOAP = 4;
/** The rest says which road it is. */
export const ROAD = 5;
export const LATHER = 6;
export const METAL = 7;
/** The rest is .1, .2 or .3 for grain along X, Y or Z. */
export const WOOD = 8;
export const CLOTH = 9;
export const LEAF = 10;
export const WICKER = 11;
export const MIRROR = 12;
export const OUTSIDE = 13;
export const WATER = 14;
/** More roads, counted on from the last one. */
const MORE_ROADS = 15;
/** Rubber that spins. `st` is metres along its axis and round it. */
export const SPINNING = 16;

const GRAIN = 256;

/** Noise that repeats without a seam: soft clouds in red, fine grain in green
 * and the slope of the clouds in blue and alpha. */
function grain(scene: Scene) {
  const rand = seedRandom(42);
  const size = GRAIN;
  const cloud = new Float32Array(size * size);
  const fine = new Float32Array(size * size);
  const add = (out: Float32Array, cells: number, strength: number) => {
    const knots = Float32Array.from({ length: cells * cells }, rand);
    const step = size / cells;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = Math.floor(x / step),
          j = Math.floor(y / step);
        let s = x / step - i,
          t = y / step - j;
        s = s * s * (3 - 2 * s);
        t = t * t * (3 - 2 * t);
        const at = (a: number, b: number) =>
          knots[(a % cells) + (b % cells) * cells]!;
        const top = at(i, j) + (at(i + 1, j) - at(i, j)) * s,
          low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * s;
        out[x + y * size]! += (top + (low - top) * t) * strength;
      }
  };
  for (let cells = 4, strength = 0.5; cells <= 128; cells *= 2, strength /= 2)
    add(cloud, cells, strength);
  add(fine, 64, 0.35);
  add(fine, 128, 0.65);
  const bytes = new Uint8Array(size * size * 4);
  const near = (x: number, y: number) =>
    cloud[((x + size) % size) + ((y + size) % size) * size]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = x + y * size;
      // Spread the clouds over the whole range.
      bytes[i * 4] =
        Math.max(0, Math.min(1, (cloud[i]! - 0.5) * 1.9 + 0.5)) * 255;
      bytes[i * 4 + 1] = fine[i]! * 255;
      bytes[i * 4 + 2] = 127.5 + (near(x + 1, y) - near(x - 1, y)) * 900;
      bytes[i * 4 + 3] = 127.5 + (near(x, y + 1) - near(x, y - 1)) * 900;
    }
  const texture = RawTexture.CreateRGBATexture(
    bytes,
    size,
    size,
    scene,
    true,
    false,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  );
  texture.wrapU = texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
attribute vec2 uv;
#ifdef MOVING
uniform vec4 lit;
#else
attribute vec4 lit;
#endif
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 wp;
varying vec3 wn;
varying vec4 paint;
varying vec2 st;
varying vec4 glow;
void main(){
  vec4 p=world*vec4(position,1.);
  wp=p.xyz;
  wn=mat3(world)*normal;
  paint=color;
  st=uv;
  glow=lit;
  gl_Position=viewProjection*p;
}`;

/** Light, reflections and the look of a photo. Shared by everything. */
// WebGL 1 has to be asked for these two. Babylon leaves them out for WebGL 2.
const LIGHT = `
#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
varying vec3 wp;
varying vec3 wn;
varying vec4 paint;
varying vec2 st;
varying vec4 glow;
uniform vec3 cameraPosition;
uniform vec3 low;
uniform vec3 high;
uniform vec3 probe;
uniform vec3 toward;
uniform vec3 sunshine;
uniform vec4 haze;
uniform mat4 sunView;
uniform float time;
uniform vec2 focus;
uniform sampler2D grain;
uniform sampler2D rays;
#ifndef PROBE
uniform samplerCube room;
uniform samplerCube mirror;
uniform vec3 glass;
#endif
float sat(float x){return clamp(x,0.,1.);}
float square(float x){return x*x;}
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec3 linear(vec3 c){return c*(c*(c*.305306+.682171)+.012523);}
float shaded(vec2 at,float z){
  vec2 d=texture2D(rays,at).rg;
  return step(z,d.r+d.g/255.);
}
// The sun only comes in through the window.
float sunny(vec3 n){
  vec3 s=(sunView*vec4(wp+n*.2,1.)).xyz*.5+.5;
  if(min(s.x,s.y)<0.||max(s.x,s.y)>1.||dot(n,toward)<=0.)return 0.;
  s.z-=.0012;
  float turn=hash(gl_FragCoord.xy)*6.283;
  vec2 a=vec2(cos(turn),sin(turn))*.0014;
  float sum=0.;
  for(int i=0;i<3;i++){
    sum+=shaded(s.xy+a,s.z)+shaded(s.xy-a,s.z);
    a=vec2(-a.y,a.x)*.62+a*.31;
  }
  return sum/6.;
}
// The room as it looks from its middle, moved to where this point sees it.
// Babylon draws cube maps upside down.
vec3 wall(vec3 r,vec3 from){
  vec3 t=max((high-wp)/r,(low-wp)/r);
  return (wp+r*min(t.x,min(t.y,t.z))-from)*vec3(1.,-1.,1.);
}
vec3 seen(vec3 r,float rough){
#ifdef PROBE
  return vec3(.35);
#else
  vec3 to=wall(r,probe);
    // Where a reflection bends sharply, as in a thin tube, a pixel covers a lot of
  // the room. Without this it would sparkle.
  vec3 wide=fwidth(normalize(to));
  float spread=log2(max(1e-4,max(wide.x,max(wide.y,wide.z)))*330.);
  return textureCubeLodEXT(room,to,max(spread,8.*rough*(1.7-.7*rough))).rgb;
#endif
}
vec3 shine(vec3 n,vec3 v,vec3 base,float rough,float open){
  float facing=sat(abs(dot(n,v)));
  vec4 k=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float a=min(k.x*k.x,exp2(-9.28*facing))*k.x+k.y;
  vec2 ab=vec2(-1.04,1.04)*a+k.zw;
  // Corners and covered places reflect what covers them.
  float hidden=sat(pow(facing+open,1.+rough*2.)-1.+open);
      vec3 r=reflect(-v,n);
  vec3 around=mix(glow.rgb*.55,seen(r,rough),hidden);
    // The captured room is evenly lit, which would make chrome look like gray
  // plastic. Lamps above, the window on one side, and a dark band at eye level
  // give it back its contrast.
  float side=dot(r.xz,normalize(toward.xz));
  float bands=.8+1.1*smoothstep(.05,.75,r.y)+.4*smoothstep(-.12,-.6,r.y)
    -.4*exp(-r.y*r.y*50.)+1.7*smoothstep(.55,1.,side)+.7*smoothstep(-.6,-1.,side);
  around*=mix(1.,bands,sat(base.g*2.-.1)*sat(1.3-rough*2.));
  return around*(base*ab.x+ab.y);
}
float glint(vec3 n,vec3 v,float rough){
  vec3 h=normalize(v+toward);
    vec3 bend=fwidth(n);
  float a=min(1.,max(.02,rough*rough)+min(.4,dot(bend,bend)*.5)),nh=sat(dot(n,h));
  float d=a*a/(3.14159*square(nh*nh*(a*a-1.)+1.));
  float g=.25/max(.1,mix(square(sat(dot(n,toward))+dot(n,v)),1.,a)*.5);
  return min(d*g,24.);
}
// How sharp a lens would show it. In a race everything is.
float sharp(){
#ifdef LENS
  return 1.-smoothstep(focus.x,focus.y,length(cameraPosition-wp));
#else
  return 1.;
#endif
}
vec3 photo(vec3 c){
  // The air softens what is far away.
  float far=length(cameraPosition-wp)*haze.a;
  c=mix(c,haze.rgb,1.-exp(-far*far));
#ifdef PROBE
  return c;
#else
    c*=1.05;
  c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  return c+(hash(gl_FragCoord.xy+.5)-.5)/255.;
#endif
}
`;

const SOLID = `
// Directions of a surface's own X and Y.
void along(vec2 q,out vec3 x,out vec3 y){
  vec3 a=dFdx(wp),b=dFdy(wp);
  vec2 c=dFdx(q),d=dFdy(q);
  float s=sign(c.x*d.y-c.y*d.x);
  x=normalize((a*d.y-b*c.y)*s+1e-9);
  y=normalize((b*c.x-a*d.x)*s+1e-9);
}
// How much of a pixel the joints between tiles cover, and how the edges of the
// tile beside them lean.
struct Joint{float share;vec2 lean;vec2 id;float seen;};
Joint joint(vec2 q,vec2 width,vec2 bevel){
  Joint j;
  j.id=floor(q);
  vec2 f=fract(q),e=.5-abs(f-.5),aa=fwidth(q);
  vec2 gap=clamp((width-e)/aa+.5,0.,1.)*min(vec2(1.),width*2./aa);
  j.share=max(gap.x,gap.y);
  j.seen=sat(1.6-max(aa.x/bevel.x,aa.y/bevel.y)*.8);
  j.lean=sign(f-.5)*(1.-smoothstep(width,width+bevel,e))*j.seen;
  return j;
}
float stroke(vec2 q,vec2 a,vec2 b,float soft){
  q-=a;b-=a;
  return 1.-smoothstep(.17-soft,.17+soft,length(q-b*sat(dot(q,b)/dot(b,b))));
}
/** One of the letters A C E F H L N T U X Z O, from -1 to 1. Each stroke says
 * which of them have it, one bit for each. */
float letter(vec2 q,float i,float soft){
  vec2 c=vec2(.62,1.);
  // A division may come out a hair too low.
  #define HAS(set) mod(floor(set/exp2(i)+.001),2.)
  float left=HAS(2431.)*stroke(q,-c,vec2(-c.x,c.y),soft);
  float right=HAS(2385.)*stroke(q,vec2(c.x,-c.y),c,soft);
  float top=HAS(3215.)*stroke(q,vec2(-c.x,c.y),c,soft);
  float middle=HAS(29.)*stroke(q,vec2(-c.x,0.),vec2(c.x,0.),soft);
  float low=HAS(3366.)*stroke(q,-c,vec2(c.x,-c.y),soft);
  float stem=HAS(128.)*stroke(q,vec2(0.,-c.y),vec2(0.,c.y),soft);
  float fall=HAS(576.)*stroke(q,vec2(-c.x,c.y),vec2(c.x,-c.y),soft);
  float rise=HAS(1536.)*stroke(q,-c,c,soft);
  return max(max(max(left,right),max(top,middle)),max(max(low,stem),max(fall,rise)));
}
vec3 marble(vec2 q,vec3 base,vec3 vein){
      // Slanting layers, bent by slow noise, so the veins run on instead of closing
  // into rings. Most of them fade out on their way.
  vec4 slow=texture2D(grain,q*.011,1.),mid=texture2D(grain,q*.034+.4,1.);
  float bent=(slow.r-.5)*5.+(mid.r-.5)*1.5;
  float near=dot(q,vec2(.17,.23))+bent;
  float line=abs(fract(near*.42)-.5)*2.,fine=abs(fract(near*1.13+mid.g*.12+.3)-.5)*2.;
  float a=smoothstep(.42,.75,texture2D(grain,q*.016+.7,1.).r);
  float b=smoothstep(.45,.8,texture2D(grain,q*.027+.2,1.).r);
  float thick=smoothstep(.07+.08*mid.r,.0,line)*a;
  float halo=smoothstep(.75,.0,line)*(.1+.3*a);
  float thin=smoothstep(.09,.0,fine)*b*.5;
  return mix(base,vein,sat(thick*.6+thin+halo+slow.r*.07));
}
vec3 wood(float l,float c,vec3 base,out float rough){
  vec4 a=texture2D(grain,vec2(l*.006,c*.11));
  float ring=texture2D(grain,vec2(l*.004+a.r*.05,c*.055+a.r*.09)).r;
  float bands=.5+.5*sin(ring*38.);
  float pore=texture2D(grain,vec2(l*.05,c*1.3)).g;
  rough=.38+.22*pore;
  return base*mix(vec3(.62,.55,.47),vec3(1.08),.35+.65*bands*a.r+.2*(1.-bands))
    *(.8+.34*pore);
}
void main(){
  vec3 v=normalize(cameraPosition-wp);
  vec3 g=normalize(wn);
  if(dot(g,v)<0.)g=-g;
  vec3 n=g;
  float kind=floor(paint.a+.004);
  float rest=max(0.,paint.a-kind);
  vec3 base=linear(paint.rgb);
  vec3 metal=vec3(.04);
  float rough=max(.04,rest);
  float open=glow.a;
  vec3 e=glow.rgb;
  vec3 extra=vec3(0.);
  vec3 face=abs(g);
  vec2 q=face.y>max(face.x,face.z)?wp.xz:face.x>face.z?wp.zy:wp.xy;
  vec4 cloud=texture2D(grain,q*.037);

  if(kind==0.){
    rough=clamp(rough+(cloud.r-.5)*.08,.04,1.);
  }else if(kind==1.){
    if(rest>.02){extra=base*rest*14.;base=vec3(.1);}
    rough=.5;
  }else if(kind==2.){
    // Glazed tiles. Each sits a little differently, which breaks up what they
    // reflect as real ones do.
    Joint j=joint(st,vec2(.008,.008),vec2(.03,.03));
    vec3 x,y;along(st,x,y);
    float one=hash(j.id);
    vec2 tip=vec2(one,hash(j.id+7.))-.5;
    base*=.93+.1*one+.06*(cloud.r-.5);
    n=normalize(n+(x*tip.x+y*tip.y)*.016+(x*j.lean.x+y*j.lean.y)*.45
      +(x*(cloud.b-.5)+y*(cloud.a-.5))*.02);
    base=mix(base,vec3(.42,.41,.39),j.share);
    rough=mix(rough,.9,j.share);
  }else if(kind==3.){
    vec2 s=q;
    float share=0.;
    if(st.x+st.y!=0.){
      Joint j=joint(st,vec2(.005),vec2(.012));
      s+=j.id*vec2(37.3,91.7);
      base*=.92+.13*hash(j.id);
      share=j.share;
    }
    // The floor is a quieter stone than the tops.
    base=marble(s,base,base*(rest>.18?vec3(.74,.73,.72):vec3(.36,.37,.39)));
    base*=.95+.1*texture2D(grain,s*.6).g;
    base=mix(base,vec3(.2,.19,.18),share);
    rough=mix(rough+.1*(cloud.r-.5),.9,share);
  }else if(kind==4.){
    // Soap lets some light in, and it comes out again at the edges.
    float rim=1.-sat(dot(n,v));
    e=e*.9+vec3(.09)*open+e*base*rim*.8;
    rough=.15+.1*cloud.r;
    n=normalize(n+(vec3(cloud.b,cloud.r,cloud.a)-.5)*.03);
  }else if(kind==5.||kind==15.){
    ROADS
  }else if(kind==6.){
        // Lather is whiter than anything round it. Light from above and a darker
    // underside make each bubble round.
    base=vec3(.95,.97,.98);
    e=(e*1.25+vec3(.12))*(.8+.45*n.y)*(.78+.3*sat(dot(n,v)));
    rough=.12;
  }else if(kind==7.){
    metal=base;base=vec3(0.);
    
  }else if(kind==8.){
    float axis=floor(rest*10.+.5);
    vec2 w=axis==1.?vec2(wp.x,face.y>.5?wp.z:wp.y+wp.z*.13)
      :axis==2.?vec2(wp.y,face.x>.5?wp.z:wp.x+wp.z*.13)
      :vec2(wp.z,face.y>.5?wp.x:wp.y+wp.x*.13);
    base=wood(w.x,w.y,base,rough);
  }else if(kind==9.){
    vec4 loop=texture2D(grain,q*.42),fold=texture2D(grain,q*.018);
    base*=(.66+.6*loop.g)*(.94+.12*fold.r);
    n=normalize(n+vec3(loop.b-.5,loop.g-.5,loop.a-.5)*.9);
    extra=base*e*square(1.-sat(dot(g,v)))*.7;
    rough=1.;
    metal=vec3(.01);
  }else if(kind==10.){
    float rib=abs(fract(st.y*7.+abs(st.x-.5)*2.5)-.5);
    base*=.72+.5*cloud.r+.16*smoothstep(.12,.0,rib);
    base=mix(base,base*1.6+.02,smoothstep(.04,.0,abs(st.x-.5)));
    extra=base*vec3(1.1,1.3,.5)*(glow.rgb*.4+sunshine*sunny(-g)*.35);
    rough=.42;
  }else if(kind==11.){
    float row=floor(st.y);
    float a=fract(st.x+.5*mod(row,2.))*6.283,b=fract(st.y)-.5;
    float bulge=.5+.5*sin(a);
    float high_=sat((.3+.7*bulge)*(1.-4.*b*b*.9));
    vec3 x,y;along(st,x,y);
    n=normalize(n+x*cos(a)*-.5+y*b*1.4);
    base*=mix(.18,1.12,high_)*(.75+.5*hash(vec2(row,floor(st.x*.25))));
    rough=.62;
  }else if(kind==12.){
    #ifdef PROBE
    gl_FragColor=vec4(.4,.4,.4,1.);
#else
    gl_FragColor=vec4(photo(textureCube(mirror,wall(reflect(-v,n),glass)).rgb*.92),sharp());
#endif
    return;
  }else if(kind==13.){
    // The garden, out of focus and brighter than the room.
    vec4 far=texture2D(grain,vec2(wp.x*.004,wp.y*.006)),
      near=texture2D(grain,vec2(wp.x*.013,wp.y*.017)+.4);
    float h=(wp.y-30.)/60.+(far.r-.5)*.7+(near.r-.5)*.3;
    vec3 trees=mix(vec3(.1,.2,.05),vec3(.5,.68,.22),near.r);
    gl_FragColor=vec4(photo(mix(trees*1.7,vec3(2.3,2.8,3.4),
      smoothstep(.2,.75,h))),sharp());
    return;
  }else if(kind==14.){
    vec4 a=texture2D(grain,wp.xz*.03+time*.006),
      b=texture2D(grain,wp.zx*.047-time*.008);
        n=normalize(n+vec3(a.b+b.b-1.,0.,a.a+b.a-1.)*.05);
    rough=.04;
  }else if(kind==16.){
    float rib=abs(fract((st.y-time*SPIN)/.42)-.5)*2.;
    base*=.55+.6*smoothstep(.25,.6,rib);
    rough=.5;
  }
  vec3 color=base*e;
  // Small bumps catch the light from the window differently.
  color*=1.+dot(n-g,normalize(vec3(.1,.6,.8)))*.8;
  float lit=sunny(g);
  if(lit>0.){
    float straight=sat(dot(n,toward));
    color+=lit*sunshine*(base*straight
      +(metal+.96*pow(1.-sat(dot(n,v)),5.)*(1.-rough))*glint(n,v,rough)*straight);
  }
  color+=shine(n,v,metal,rough,open)+extra;
  #ifdef GHOST
  gl_FragColor=vec4(photo(color),.42);
  #else
  gl_FragColor=vec4(photo(color),sharp());
  #endif
}`;

/** Each road is made of something that people have in their homes, so roads that
 * cross can be told apart. `st` is metres across and along the road. */
export const ROADS = [
  "steel",
  "marble",
  "zellige",
  "oak",
  "slate",
  "terrazzo",
  "mosaic",
  "limestone",
  "verde",
  "butcher",
  "cork",
  "mat",
  "leather",
  "blueprint",
  "keys",
  "rollers",
] as const;
export function roadFinish(road: (typeof ROADS)[number]) {
  const i = ROADS.indexOf(road);
  return i < 10 ? ROAD + i / 10 : MORE_ROADS + (i - 10) / 10;
}
const ROAD_CODE = `
    float which=floor(rest*10.+.5)+kind-5.;
    vec3 x,y;along(st,x,y);
    vec3 filler=vec3(.36,.35,.33);
    Joint j;
    float grit=texture2D(grain,st*.31).g;
    rough=.2;
    if(which==0.){
      j=joint(vec2(st.x/22.+.5,st.y/6.84),vec2(.0,.006),vec2(.001,.02));
      metal=vec3(.52,.55,.57);base=vec3(.02);
      rough=.3+.2*(texture2D(grain,st*vec2(1.6,.03)).g-.5);
      filler=vec3(.03);
    }else if(which==1.){
      j=joint(st/vec2(5.5,6.84),vec2(.006,.005),vec2(.02));
      base=marble(st*1.4+j.id*vec2(17.,43.),base,vec3(.23,.24,.26))*(.95+.07*hash(j.id));
      rough=.12;filler=vec3(.24);
    }else if(which==2.){
      float row=floor(st.y/1.71);
      j=joint(st/vec2(2.75,1.71)+vec2(.5*mod(row,2.),0.),vec2(.013,.021),vec2(.07,.11));
      float one=hash(j.id);
      base*=.55+.75*one+.35*(texture2D(grain,st*.14+one).r-.5);
      vec2 tip=vec2(one,hash(j.id+3.))-.5;
      vec4 wavy=texture2D(grain,st*.09+one);
      n=normalize(n+(x*tip.x+y*tip.y)*.07+(x*(wavy.b-.5)+y*(wavy.a-.5))*.1);
      rough=.1;filler=vec3(.5,.49,.45);
    }else if(which==3.){
      float plank=floor(st.x/2.75);
      j=joint(vec2(st.x/2.75,st.y/13.68+hash(vec2(plank,2.))),vec2(.012,.0035),vec2(.03,.008));
      float one=hash(j.id);
      base=wood(st.y+one*400.,st.x+one*60.,base*(.78+.4*one),rough);
      rough*=.75;filler=vec3(.03,.02,.015);
    }else if(which==4.){
      j=joint(st/vec2(5.5,3.42),vec2(.008,.013),vec2(.02,.03));
      vec4 cleft=texture2D(grain,st*.05+hash(j.id)*3.);
      base*=.7+.5*hash(j.id)+.5*(cleft.r-.5);
      n=normalize(n+(x*(cleft.b-.5)+y*(cleft.a-.5))*.22);
      rough=.36+.2*cleft.r;filler=vec3(.42,.41,.39);
    }else if(which==5.){
      j=joint(st/vec2(11.,6.84),vec2(.004,.0065),vec2(.01,.016));
      vec2 cell=st*2.3;
      vec2 id=floor(cell);
      float chip=9.,tone=0.;
      for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
        vec2 c=id+vec2(float(a),float(b));
        vec2 at=c+vec2(hash(c),hash(c+9.1));
        vec2 to=cell-at;
        float turn=hash(c+4.7)*6.283;
        to=vec2(to.x*cos(turn)+to.y*sin(turn),(to.y*cos(turn)-to.x*sin(turn))*1.7);
        float d=(abs(to.x)+max(abs(to.x)*.4,abs(to.y)))/(.25+.5*hash(c+2.3));
        if(d<chip){chip=d;tone=hash(c+6.1);}
      }
      float small=max(fwidth(cell.x),fwidth(cell.y));
      vec3 stone=tone<.3?vec3(.42,.17,.09):tone<.55?vec3(.12,.12,.12)
        :tone<.8?vec3(.52,.4,.25):vec3(.8);
      base=mix(base,mix(base,stone,.85),(1.-smoothstep(.8,.95,chip))*sat(1.5-small));
      rough=.14;filler=vec3(.3,.22,.1);
    }else if(which==6.){
      j=joint(st/1.14,vec2(.04),vec2(.07));
      float one=hash(j.id);
      vec3 dull=base*.85;
      base*=.35+1.1*one*one;
      base=mix(dull,mix(base,vec3(.5,.62,.68),step(.93,one)),j.seen);
      vec2 tip=vec2(hash(j.id+5.),hash(j.id+8.))-.5;
      n=normalize(n+(x*tip.x+y*tip.y)*.06*j.seen);
      rough=.12;filler=vec3(.55,.55,.53);
    }else if(which==7.){
      j=joint(st/vec2(7.3333,3.42)+vec2(.5*mod(floor(st.y/3.42),2.),0.),vec2(.005,.011),vec2(.014,.03));
      vec4 bed=texture2D(grain,vec2(st.x*.02,st.y*.16)+hash(j.id));
            float hole=smoothstep(.66,.76,texture2D(grain,st*vec2(.16,.62)+.3).g)*smoothstep(.4,.6,bed.r);
      base*=.8+.36*bed.r;
            base=mix(base,base*.6,hole*.5);
      rough=.3+.3*hole;filler=vec3(.45,.4,.32);
    }else if(which==9.){
      // Blocks of wood glued side by side, their grain along the road.
      float row=floor(st.x/1.8333);
      j=joint(vec2(st.x/1.8333,st.y/6.1+hash(vec2(row,5.))),vec2(.006,.002),vec2(.012,.004));
      float one=hash(j.id);
      base=wood(st.y*1.3+one*300.,st.x*1.6+one*40.,base*(.74+.46*one),rough);
      rough*=.8;filler=vec3(.09,.05,.025);
    }else if(which==10.){
      // Cork, pressed from bits of all sizes.
      j=joint(st/vec2(11.,13.68),vec2(.003,.0025),vec2(.006,.005));
      vec4 bits=texture2D(grain,st*.23),large=texture2D(grain,st*.071+.3);
      float crumb=texture2D(grain,st*.52+.6).g;
      base*=.72+.5*bits.g+.3*(large.g-.5)+.1*(hash(j.id)-.5);
      base*=1.-.62*smoothstep(.6,.74,crumb)*sat(1.7-fwidth(st.x)*5.);
      base*=1.-.35*smoothstep(.62,.8,large.g);
      n=normalize(n+(x*(bits.b-.5)+y*(bits.a-.5))*.35);
      rough=.72;filler=vec3(.05,.03,.02);
    }else if(which==11.){
      // A cutting mat, with a line every 2 cm and a bolder one every 10.
      j=joint(vec2(st.x/22.,st.y/34.2),vec2(.0,.0016),vec2(.001,.003));
      vec2 fine=st/vec2(.88,.855),bold=st/vec2(4.4,4.275);
      vec2 a=fwidth(fine),b=fwidth(bold);
      vec2 f=clamp((.03-(.5-abs(fract(fine)-.5)))/a+.5,0.,1.)*min(vec2(1.),.06/a);
      vec2 g_=clamp((.014-(.5-abs(fract(bold)-.5)))/b+.5,0.,1.)*min(vec2(1.),.028/b);
      base*=.9+.2*cloud.r;
      base=mix(base,vec3(.62,.72,.5),max(max(f.x,f.y)*.26,max(g_.x,g_.y)*.6));
      rough=.46;filler=vec3(.02,.04,.03);
    }else if(which==12.){
      // Leather, sewn along the edges of the road and between the hides.
      j=joint(vec2(st.x/22.,st.y/13.68),vec2(.0,.0035),vec2(.001,.012));
      vec4 skin=texture2D(grain,st*.36),fold=texture2D(grain,st*.05);
      base*=.8+.4*skin.r+.22*(fold.r-.5);
      n=normalize(n+(x*(skin.b-.5)+y*(skin.a-.5))*.42);
      float in_=min(mod(st.x,22.),22.-mod(st.x,22.));
      float end=min(mod(st.y,13.68),13.68-mod(st.y,13.68));
      vec2 thread=vec2(1.-smoothstep(.05,.1,abs(in_-.62)),1.-smoothstep(.05,.1,abs(end-.42)));
      thread*=vec2(step(.3,fract(st.y/.57)),step(.3,fract(st.x/.55)))*step(.42,min(in_,end)+.01);
      base=mix(base,vec3(.6,.47,.3),max(thread.x,thread.y)*sat(1.5-fwidth(st.y)*4.));
      rough=.4+.2*skin.r;filler=vec3(.02,.012,.01);
    }else if(which==13.){
      // A blueprint: squared paper with the outlines of something round.
      j=joint(vec2(st.x/22.,st.y/27.36),vec2(.0,.0012),vec2(.001,.002));
      vec2 fine=st/1.1,a=fwidth(fine),b=fwidth(st);
      vec2 f=clamp((.022-(.5-abs(fract(fine)-.5)))/a+.5,0.,1.)*min(vec2(1.),.044/a);
      vec2 c=vec2(mod(st.x,22.)-11.,mod(st.y,27.36)-13.68);
      float far=length(c),pen=max(b.x,b.y);
      float ink=1.-smoothstep(.06,.06+pen,abs(far-8.2));
      ink=max(ink,1.-smoothstep(.06,.06+pen,abs(far-5.4)));
      ink=max(ink,1.-smoothstep(.06,.06+pen,abs(length(abs(c)-4.8)-1.1)));
      vec2 axis=(1.-smoothstep(vec2(.03),.03+b,abs(c)))*step(.35,fract(c.yx/1.6));
      ink=max(ink,max(axis.x,axis.y)*.7*step(far,9.6));
      base*=.88+.24*cloud.r;
      base=mix(base,vec3(.66,.78,.88),max(max(f.x,f.y)*.3,ink*.8));
      rough=.55;filler=vec3(.6,.68,.75);
    }else if(which==14.){
      // Keys, each a little hollow, with a letter on it.
      float row=floor(st.y/1.71);
      vec2 cell=vec2(st.x/1.8333+.25*mod(row,4.),st.y/1.71);
      j=joint(cell,vec2(.045),vec2(.13));
      vec2 on=fract(cell)-.5;
      float one=hash(j.id);
      base*=.9+.16*one;
      if(one>.955)base=vec3(.62,.2,.06);else if(one>.9)base=vec3(.05,.24,.27);
      n=normalize(n-(x*on.x+y*on.y)*.34*j.seen);
      vec2 q=(on-vec2(-.15,.13))*vec2(6.7,6.25);
      // Far away, a pixel is much longer along the road than across it.
      vec2 fine=fwidth(st);
      float print=letter(q,floor(hash(j.id+3.7)*12.),clamp(max(fine.x,fine.y*.5)*3.6,.02,.17))
        *sat(1.5-fine.y*4.);
      base=mix(base,one>.9?vec3(.85):vec3(.07),print*.85*j.seen);
      rough=.42;filler=vec3(.02,.021,.024);
      j.lean*=1.5;
    }else if(which==15.){
      // Rubber rollers on steel shafts, side by side and always turning.
      float wide=st.y/1.71,at=(fract(wide)-.5)*2.;
      float sleeve=smoothstep(.0,.03,abs(fract(st.x/2.75)-.5)-.09);
      float turn=asin(clamp(at,-.99,.99))*.855;
      j=joint(vec2(.5,wide),vec2(.0,.035),vec2(.001,.02));
      float rib=abs(fract((turn-time*SPIN)/.42)-.5)*2.;
      vec3 rubber=base*(.55+.6*smoothstep(.25,.6,rib));
      metal=mix(vec3(.5,.52,.54),vec3(.04),sleeve);
      base=mix(vec3(.02),rubber,sleeve)*(1.-.75*at*at);
      n=normalize(n+y*at*.85*sat(1.6-fwidth(wide)*3.));
      rough=mix(.25,.55,sleeve);filler=vec3(.004);
    }else{
      j=joint(st/vec2(5.5,6.84),vec2(.006,.005),vec2(.02));
      base=marble(st*1.7+j.id*vec2(29.,13.),base,vec3(.42,.55,.47));
      rough=.1;filler=vec3(.45,.34,.14);
    }
    rough+=.05*(grit-.5);
    n=normalize(n+(x*j.lean.x+y*j.lean.y)*.4);
    base=mix(base,filler,j.share);
    metal=mix(metal,vec3(.03),j.share);
    rough=mix(rough,.85,j.share);
`;

/** How fast the ribs of the rollers seem to move. Any faster, and a screen would
 * show them standing still or going back. */
const SPIN = "9.";

/** The blades of a fan, on glass. `st` is how far round they are, in blades, and
 * how far out, from 0 to 1. */
export const BLADES = 2;
/** Clear glass and thin films only reflect, and tint what's behind. */
const GLASS = `
void main(){
  vec3 v=normalize(cameraPosition-wp);
  vec3 n=normalize(wn);
  if(dot(n,v)<0.)n=-n;
  vec3 tint=linear(paint.rgb);
  if(paint.a>1.5){
    // They turn too fast to be seen one by one.
    float blade=fract(st.x+st.y*.35-time*8.);
    float there=smoothstep(0.,.3,blade)*smoothstep(.85,.5,blade)*smoothstep(1.,.94,st.y);
    vec3 lit_=tint*(glow.rgb+sunny(n)*sunshine*.5)*(.75+.5*blade);
    gl_FragColor=vec4(photo(lit_),.16+.62*there);
    return;
  }
  float edge=pow(1.-sat(dot(n,v)),5.);
  float strength=.05+.95*edge;
  vec3 mirror=seen(reflect(-v,n),.03);
  float lit=sunny(n);
  mirror+=lit*sunshine*glint(n,v,.08);
  float body=paint.a;
  float alpha=clamp(strength+body,0.,1.);
  vec3 color=(mirror*strength+tint*glow.rgb*body)/alpha;
  gl_FragColor=vec4(photo(color),alpha);
}`;

/** A bubble. Its film is thinner at the top, and shows a different color for
 * each thickness. */
const BUBBLE = `
void main(){
  vec3 v=normalize(cameraPosition-wp);
  vec3 n=normalize(wn);
  if(dot(n,v)<0.)n=-n;
  float facing=sat(dot(n,v));
  vec4 swirl=texture2D(grain,vec2(atan(n.x,n.z)*.16,n.y*.22-time*.012));
  float thick=1.5-n.y*.55+(swirl.r-.5)*1.1;
  vec3 color=.5+.5*cos(6.283*(thick*sqrt(1.-.55*(1.-facing*facing))*vec3(1.,1.18,1.42)+vec3(.5)));
  float edge=pow(1.-facing,1.8);
  // Bright marble would hide a film that only reflects, so its colors also stain.
  float strength=.2+.75*edge;
  vec3 mirror=seen(reflect(-v,n),.02)*(.1+1.5*color*color);
  float lit=sunny(n);
  mirror+=lit*sunshine*glint(n,v,.05);
  // Lamps and the window leave a bright spot on every bubble.
  float spot=smoothstep(.965,.985,dot(reflect(-v,n),normalize(toward+vec3(0.,.5,0.))));
  mirror+=spot*2.5;
  strength=max(strength,spot*.9);
  gl_FragColor=vec4(photo(mirror),strength);
}`;

/** Soap that a bar leaves behind. `st.x` runs from -1 to 1 across it and
 * `st.y` is metres along the road. The paint holds its age, from 0 to 1, how
 * much it pulls the player along and how bold it is. */
const MARK = `
float suds(vec2 p,float fill,out vec2 lean){
  vec2 cell=floor(p);
  float rim=0.;
  lean=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=cell+vec2(float(x),float(y));
    float h=hash(c);
    float r=.14+.38*h*h;
    vec2 to=p-c-.5-.5*(vec2(hash(c+7.3),hash(c+3.1))-.5);
    float d=length(to);
    float on=step(1.-fill,hash(c+19.7));
    float ball=on*smoothstep(r,r-.05,d);
    rim=max(rim,on*(smoothstep(r,r-.12,d)*.34+smoothstep(.12,.0,abs(d-r+.09))*.3));
    if(ball>0.)lean=to/r;
  }
  return rim;
}
void main(){
  float age=paint.r,pull=paint.g;
  vec3 v=normalize(cameraPosition-wp);
  vec3 n=normalize(wn);
  float far=length(cameraPosition-wp);
  vec4 wavy=texture2D(grain,vec2(st.x*.21,st.y*.034));
  vec4 fine=texture2D(grain,vec2(st.x*.4,st.y*.21));
  // It frays from the edges as it dries.
  float edge=abs(st.x)+(fine.r-.5)*.3+age*.45;
  float body=1.-smoothstep(.7,1.,edge);
  float near=1.-smoothstep(24.,60.,far);
  vec2 lean=vec2(0.);
  float rim=smoothstep(.35,.85,edge)*body;
  float foam=near>0.?suds(vec2(st.x*4.4,st.y*3.8),.2+.75*rim,lean)*near:0.;
  foam=max(foam,(1.-near)*rim*.35)*body;
  vec3 x=normalize(dFdx(wp)),y=normalize(cross(n,x));
  vec3 m=normalize(n+(x*(wavy.b-.5)+y*(wavy.a-.5))*.2+(x*lean.x+y*lean.y)*.25*foam);
  float facing=sat(dot(m,v));
  // The film is thickest in the middle, so its colors run along it in bands.
  float thick=st.x*st.x*.75+wavy.r*.55+facing*.3+age*.4;
  vec3 rainbow=.53+mix(.38,.44,pull)*cos(6.283*thick+vec3(0.,2.1,4.2));
  float lit=sunny(n);
  vec3 light=glow.rgb*.95+lit*sunshine*sat(dot(n,toward))*.7;
  // Light runs up the mark that pulls.
  float run=pow(.5+.5*sin(st.y*.55-time*24.),6.)*pull;
  vec3 color=mix(rainbow,vec3(.95),foam)*light;
  color+=rainbow*(.1*pull+.4*run);
  float mirrored=.05+.95*pow(1.-facing,5.);
  color+=seen(reflect(-v,m),.06)*(.4+.6*rainbow)*mirrored*.6;
  color+=lit*sunshine*glint(m,v,.12)*.5;
  float alpha=body*(1.-age*age)*paint.b*sat(.5+foam*.4+mirrored*.4+pull*.3);
  if(alpha<.01)discard;
  gl_FragColor=vec4(photo(color),alpha);
}`;

const NOISE = `
uniform float size;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
`;
/** Water rushing up the road. `st.x` runs from -1 to 1 across it and `st.y` is
 * metres up it. */
const JET = (fast: string) => `${NOISE}
void main(){
  vec3 v=normalize(cameraPosition-wp);
  vec3 n=normalize(wn);
  float side=abs(st.x);
  float middle=1.-side*side;
  // Lanes of water, each with one speed, so the streaks don't shear.
  float lane=floor(side*4.)/4.;
  float run=st.y-time*(${fast});
    float streak=noise(vec2(st.x*8.,run*.09));
  float fine=noise(vec2(st.x*27.,run*.19+7.));
  float spray=noise(vec2(st.x*74.,run*.62+3.));
  float torn=streak*.42+fine*.36+spray*.22;
  float foam=smoothstep(.5,.74,torn)*(.45+.55*middle)
    +smoothstep(.42,.6,torn)*spray*.3;
  // Froth where the water hits the road, where it ends and at the rails.
  float ends=1.-smoothstep(0.,7.,min(st.y,size-st.y));
    foam+=ends*smoothstep(.35,.75,torn+ends*.35);
  foam+=smoothstep(.82,1.,side)*.5;
  foam=sat(foam);
  vec3 x=normalize(dFdx(wp)),y=normalize(cross(n,x));
  vec3 m=normalize(n+(x*(fine-.5)+y*(spray-.5))*.4);
  float strength=.06+.94*pow(1.-sat(dot(m,v)),5.);
  vec3 mirror=seen(reflect(-v,m),.12);
  vec3 deep=mix(vec3(.2,.4,.43),vec3(.34,.6,.63),middle)*glow.rgb;
  vec3 white=vec3(.92,.95,.96)*(glow.rgb*1.15+sunny(n)*sunshine);
  float body=.42+.5*foam;
  float alpha=clamp(body+strength,0.,.97);
  gl_FragColor=vec4(photo((mix(deep,white,foam)*body+mirror*strength)/alpha),alpha);
}`;

/** Steam blown up the road, in layers. `st` is the same as for water, and the
 * paint's red is how high up a layer lies, from 0 to 1. */
const STEAM = (fast: string) => `${NOISE}
void main(){
  float side=abs(st.x),up=paint.r;
  float lane=floor(side*3.)/3.;
  // Higher layers are slower and wider puffs.
  float run=st.y-time*(${fast})*(1.-.35*up);
  float slow=noise(vec2(st.x*2.3+up*17.,run*.05));
  float puff=noise(vec2(st.x*5.+slow*2.+up*9.,run*.11));
  float wisp=noise(vec2(st.x*13.+up*31.,run*.24+slow*3.));
  float thick=slow*.5+puff*.32+wisp*.18;
  // It fills the trough at the bottom, and thins out towards the top and the
  // edges of each layer.
  float along=smoothstep(0.,5.,st.y)*(1.-smoothstep(size-9.,size,st.y));
  float share=st.y/size;
  float body=smoothstep(.34+.2*up+.08*share,.78,thick);
  float alpha=body*along*(1.-smoothstep(.55,1.,side))*mix(.62,.3,up)*(1.-.35*share);
  // The lens goes through it, not into it.
  alpha*=smoothstep(2.5,11.,length(cameraPosition-wp));
  if(alpha<.01)discard;
  vec3 light=glow.rgb*1.35+sunny(normalize(wn))*sunshine*.55;
  gl_FragColor=vec4(photo(vec3(.93,.95,.97)*light*(.72+.4*puff)),alpha);
}`;

/** Sheets of paper that race up the road between the rollers. `st` is the same
 * as for water. */
const PAPER = (fast: string) => `${NOISE}
void main(){
  float across=st.x*11.;
  // One file of large sheets, and a file of small ones on each side of it.
  float file=abs(across)<4.65?0.:sign(across);
  vec2 half_=file==0.?vec2(4.4,6.25):vec2(2.95,4.4);
  float lane=abs(file)*.72;
  float run=st.y-time*(${fast})+file*5.3;
  float pitch=half_.y*2.+2.6;
  float one=floor(run/pitch);
  vec2 p=vec2(across-file*7.75,run-(one+.5)*pitch);
  float tone=hash(vec2(one,file*3.+7.));
  float turn=(tone-.5)*.06;
  p+=vec2(-p.y,p.x)*turn;
  vec2 out_=abs(p)-half_;
  float edge=max(out_.x,out_.y),soft=max(fwidth(st.x)*11.,.02);
  float sheet=1.-smoothstep(-soft,0.,edge);
  float ends=smoothstep(0.,3.,min(st.y,size-st.y));
  if(sheet<.01){
    // The shadow under its edges.
    float dark=.4*(1.-smoothstep(0.,.5,edge))*ends;
    if(dark<.01)discard;
    gl_FragColor=vec4(vec3(0.),dark);
    return;
  }
  // Something is printed on each: a heading and lines of words, or a chart.
  vec2 on=p+half_;
  vec2 full=half_*2.;
  float small=sat(1.6-fwidth(on.y)*3.);
  float line=(full.y-1.-on.y)/.52,row_=floor(line);
  // Edges are as soft as a pixel is wide.
  #define FROM(a,x) smoothstep((a)-fine,(a)+fine,x)
  float fine=clamp(soft*.6,.01,.2);
  float inside=FROM(.8,on.x)*step(.9,on.y)*step(0.,line);
  float last=full.x-.8-hash(vec2(row_,one))*(mod(row_,6.)==5.?4.:.6);
  float word=FROM(.3,noise(vec2(on.x*2.6+row_*17.,one*3.+row_)));
  float high_=(fract(line)-.53)*.52;
  float ink=inside*word*(1.-FROM(last,on.x))*(1.-FROM(.11,abs(high_)))*step(1.6,row_);
  vec3 print=vec3(.1,.11,.13);
  float heading=inside*step(row_,.5)*(1.-FROM(full.x*(.4+.3*tone),on.x))*(1.-FROM(.19,abs(high_)));
  ink=max(ink*.75,heading);
  if(tone>.55){
    float bar_=(on.x-1.)/.95,which=floor(bar_);
    float tall=.7+(full.y*.3)*hash(vec2(which,one+3.));
    float box=step(on.y,full.y*.48)*step(.9,on.y);
    float side=(1.-FROM(.34,abs(fract(bar_)-.5)*.95));
    float chart=box*step(0.,bar_)*step(on.x,full.x-1.1)*side*(1.-FROM(.9+tall,on.y));
    ink=mix(ink*(1.-box),1.,chart);
    print=mix(print,mix(vec3(.05,.3,.45),vec3(.75,.24,.06),step(.5,fract(which*.5))),chart);
  }
  vec3 light=glow.rgb*1.15+sunny(normalize(wn))*sunshine*.9;
  vec3 paper=mix(vec3(.86,.86,.84),print,ink*small*.9+ink*(1.-small)*.4);
  gl_FragColor=vec4(photo(paper*light),sheet*ends);
}`;

/** Wind that blows up the road, in layers like the steam. It carries dots from a
 * hole punch along. */
const WIND = (fast: string) => `${NOISE}
void main(){
  float side=abs(st.x),up=paint.r;
  float lane=floor(side*4.)/4.;
  float run=st.y-time*(${fast})*(1.-.2*up);
  float gust=noise(vec2(st.x*3.+up*17.,run*.03));
  float thin=noise(vec2(st.x*46.+up*131.,run*.045+gust));
  float streak=smoothstep(.62,.92,thin)*smoothstep(.25,.7,gust);
  float haze_=smoothstep(.45,.95,gust)*.16;
  float ends=smoothstep(0.,5.,st.y)*(1.-smoothstep(size-9.,size,st.y));
  float alpha=(streak*.62+haze_)*(1.-smoothstep(.75,1.,side))*mix(1.,.55,up);
  vec3 color=vec3(.93,.96,1.);
  vec2 cell=vec2(st.x*11.,run)/2.6+up*5.;
  vec2 id=floor(cell);
  float one=hash(id+floor(up*10.)*31.);
  if(one>.62){
    vec2 from=(fract(cell)-.5-.6*(vec2(hash(id+3.),hash(id+8.))-.5))*2.6;
    // They tumble, so each is seen from the side now and then.
    float flat_=.35+.65*abs(sin(time*9.+one*40.));
    float disc=1.-smoothstep(.2,.26,length(from*vec2(1.,1./flat_)));
    vec3 tint=one>.93?vec3(.95,.75,.2):one>.86?vec3(.9,.42,.4):one>.8?vec3(.4,.68,.85):vec3(.97);
    color=mix(color,tint,disc);
    alpha=max(alpha,disc*.95*step(side,.93));
  }
  alpha*=ends*smoothstep(2.5,11.,length(cameraPosition-wp));
  if(alpha<.01)discard;
  vec3 light=glow.rgb*1.3+sunny(normalize(wn))*sunshine*.6;
  gl_FragColor=vec4(photo(color*light),alpha);
}`;
const JETS: Record<Flow, (fast: string) => string> = {
  water: JET,
  steam: STEAM,
  rollers: PAPER,
  wind: WIND,
};

/** Tap water that falls on the road and runs down it. `st.x` runs from -1 to 1
 * across the sheet and `st.y` is metres down the road from where it lands. In
 * the paint, red is how far it falls: 0 for the sheet, .5 for the splash and 1
 * for the water in the air. Green is how frothy it is and blue how much of it
 * there is. */
const STREAM = `
void main(){
  vec3 v=normalize(cameraPosition-wp);
  vec3 n=normalize(wn);
  float froth=paint.g,much=paint.b;
  vec3 light=glow.rgb*1.3+sunny(n)*sunshine*.8;
  vec3 white=vec3(.94,.97,.98)*light;
  if(paint.r>.75){
    // In the air. The far side of the water would only blur the near one.
    if(dot(n,v)<0.)discard;
    float run=st.y-time*14.;
    vec4 cord=texture2D(grain,vec2(st.x*2.,run*.055));
    float bits=texture2D(grain,vec2(st.x*2.+.5,run*.17)).r;
    vec3 x=normalize(dFdx(wp)),y=normalize(cross(n,x));
    vec3 m=normalize(n+(x*(cord.b-.5)+y*(cord.a-.5))*1.5);
    float facing=sat(dot(m,v));
    // Clear cords between white ones, and all white by the time it lands.
    float foam=sat(smoothstep(.4,.6,cord.r)*(.55+.45*froth)
      +smoothstep(.75-.55*froth,.9-.55*froth,bits));
    foam=max(foam,smoothstep(.75,.95,froth)*(.7+.3*bits));
    vec3 clear=mix(vec3(.07,.14,.15),vec3(.38,.5,.52),smoothstep(.15,.8,facing))*light;
    float body=mix(.5,.95,foam);
    float strength=.06+.7*pow(1.-facing,4.);
    float alpha=clamp(body+strength,0.,.97);
    vec3 mirror=seen(reflect(-v,m),.1);
    gl_FragColor=vec4(photo((mix(clear,white*(.75+.35*bits),foam)*body+mirror*strength)/alpha),alpha);
    return;
  }
  // Froth that boils, for where it lands.
  float boil=texture2D(grain,wp.xz*.11+vec2(time*1.1,time*.7)).r*.5
    +texture2D(grain,wp.zx*.17-vec2(time*.9,time*1.3)).r*.5;
  if(paint.r>.25){
    // Drops thrown up where it lands.
    float drops=texture2D(grain,vec2(st.x*2.,st.y*.35-time*1.4)).g;
    float alpha=smoothstep(0.,.07,drops*.75+boil*.25-.68+.24*much)*sat(much*5.);
    if(alpha<.01)discard;
    gl_FragColor=vec4(photo(white*(.75+.4*boil)),alpha*.9);
    return;
  }
  // Long streaks, finer ones, and waves that roll down the sheet, ahead in the
  // middle where the water is deepest.
  float run=st.y-time*30.;
  vec4 slow=texture2D(grain,vec2(st.x*.45,run*.011));
  vec4 fine=texture2D(grain,vec2(st.x*1.2+.4,run*.034+.1));
  float bits=texture2D(grain,vec2(st.x*2.1,run*.085)).r;
  float torn=slow.r*.4+fine.r*.6;
  float wave=fract((st.y-time*24.+st.x*st.x*3.+(torn-.5)*4.)/7.);
  float crest=smoothstep(.55,.95,wave)*smoothstep(1.,.97,wave);
  // It frays where it lands and thins out, and a little along its sides.
  float side=abs(st.x)+(texture2D(grain,vec2(st.x*.05,st.y*.045-time*.05)).r-.5)*.2
    +(fine.r-.5)*.07;
  float frayed=mix(torn,boil,froth);
  float cover=(1.-smoothstep(.85,.88,side))*smoothstep(0.,.12,much*1.3-(1.-frayed)*.9);
  if(cover<.01)discard;
  float rim=smoothstep(.66,.84,side);
  // White where it's torn: on the waves, at the sides and where it thins out.
  float foam=smoothstep(.47,.67,slow.r*.15+fine.r*.3+bits*.3+fine.g*.25+.13*crest+.09*rim+.1*(1.-much)-.05);
  foam=max(foam,smoothstep(.62,.74,boil*.6+bits*.4+froth*.3-.04)*smoothstep(0.,.4,froth));
  // The ripples' slopes catch the light or lose it.
  vec2 lean=(slow.ba-.5)*.6+(fine.ba-.5)*1.3+vec2(0.,crest*.15);
  float relief=lean.x*.8-lean.y;
  vec3 x=normalize(dFdx(wp)),y=normalize(cross(n,x));
  // Seen flat, the reflection would sparkle.
  float calm=.9*sat(dot(n,v)*1.6);
  vec3 m=normalize(n+(x*lean.x+y*lean.y)*calm);
  float strength=(.04+.96*pow(1.-sat(dot(m,v)),5.))*.36*(1.-foam*.9);
  vec3 mirror=seen(reflect(-v,m),.3)+sunny(n)*sunshine*glint(m,v,.1);
  // Light bends through them onto the tiles below.
  float web=pow(1.-abs(2.*texture2D(grain,vec2(st.x*.6,run*.03+slow.r*.1)).r-1.),7.);
  float bright=sat(smoothstep(.08,.2,relief)*.7+web*.5);
  float dim=sat(sat(-relief*4.)+rim*.6);
  // Never as bright as the white veins of a road under the lamps.
  vec3 deep=vec3(.05,.13,.145)*(1.-dim*.7)*min(light,vec3(1.));
  float body=mix(.46+dim*.3+bright*.1,.95,foam);
  vec3 color=mix(mix(deep,white,bright),white*(.7+.4*bits),foam);
  float alpha=clamp(body+strength,0.,.97);
  gl_FragColor=vec4(photo((color*body+mirror*strength)/alpha),alpha*cover);
}`;

/** What every surface needs to know about the room it's in. */
export interface Surroundings {
  low: Readonly<Point>;
  high: Readonly<Point>;
  probe: Point;
  toward: Point;
  sunshine: Point;
  sunView: Float32Array;
  rays: BaseTexture;
  haze: Plan["haze"];
  /** The room, as seen from the probe. */
  room: BaseTexture;
  /** The room and the road, as seen from the mirror, and where that hangs. */
  mirror: BaseTexture;
  glass: Point;
}

/** Makes the materials for one scene. For a `lens`, their alpha says how sharp
 * they are. */
export function surfaces(scene: Scene, room: Surroundings, lens = false) {
  const noise = grain(scene);
  const made: ShaderMaterial[] = [];
  const make = (
    name: string,
    fragment: string,
    options: {
      defines?: string[];
      blend?: boolean;
      uniforms?: string[];
      samplers?: string[];
    } = {},
  ) => {
    const { blend = false } = options;
    const defines = [...(options.defines ?? [])];
    if (lens) defines.push("#define LENS");
    const probing = defines.includes("#define PROBE");
    const material = new ShaderMaterial(
      name,
      scene,
      { vertexSource: VERTEX, fragmentSource: LIGHT + fragment },
      {
        attributes: ["position", "normal", "color", "uv", "lit"],
        uniforms: [
          "world",
          "viewProjection",
          "cameraPosition",
          "lit",
          "low",
          "high",
          "probe",
          "glass",
          "toward",
          "sunshine",
          "haze",
          "sunView",
          "time",
          ...(lens ? ["focus"] : []),
          ...(options.uniforms ?? []),
        ],
        samplers: [
          "grain",
          "rays",
          ...(probing ? [] : ["room", "mirror"]),
          ...(options.samplers ?? []),
        ],
        defines,
        needAlphaBlending: blend,
      },
    );
    material.backFaceCulling = false;
    if (blend) material.disableDepthWrite = true;
    for (const [key, value] of [
      ["low", room.low],
      ["high", room.high],
      ["probe", room.probe],
      ["glass", room.glass],
      ["toward", new Vector3(...room.toward).normalize().asArray()],
      ["sunshine", room.sunshine],
    ] as const)
      material.setVector3(key, new Vector3(value[0], value[1], value[2]));
    const { color, density } = room.haze;
    material.setVector4("haze", new Vector4(...color, density));
    material.setMatrix("sunView", Matrix.FromArray(room.sunView));
    material.setFloat("time", 0);
    material.setTexture("grain", noise);
    material.setTexture("rays", room.rays);
    if (!probing) {
      material.setTexture("room", room.room);
      material.setTexture("mirror", room.mirror);
    }
    made.push(material);
    return material;
  };
  const solid = SOLID.replace("ROADS", () => ROAD_CODE).replaceAll(
    "SPIN",
    SPIN,
  );
  // Its depth goes first, so that its near side hides its far side.
  const ghost = make("ghost", solid, {
    defines: ["#define MOVING", "#define GHOST"],
    blend: true,
  });
  ghost.disableDepthWrite = false;
  ghost.needDepthPrePass = true;
  return {
    solid: make("solid", solid),
    /** For a bar and its foam, which move through the light. Each bar needs
     * its own. */
    moving: () => make("moving", solid, { defines: ["#define MOVING"] }),
    ghost,
    probe: make("probe", solid, { defines: ["#define PROBE"] }),
    glass: make("glass", GLASS, { blend: true }),
    bubble: make("bubble", BUBBLE, { blend: true }),
    mark: make("mark", MARK, { blend: true }),
    jet: (flow: Flow, fast: string) =>
      make("jet", JETS[flow](fast), {
        blend: true,
        uniforms: ["size"],
      }),
    stream: make("stream", STREAM, { blend: true }),
    /** Things are sharp up to the first distance and blurred from the second. */
    focus(from: number, to: number) {
      for (const material of made)
        material.setVector2("focus", new Vector2(from, to));
    },
    /** Moves the water, the steam and all else that runs. */
    flow(time: number) {
      for (const material of made) material.setFloat("time", time);
    },
  };
}
