import type { Room } from "@soap/track-schema";

// UVs run across the circuit from 0 to 5. Scale the fine detail by its
// screen footprint so it can't flicker when looking down a long straight.
const tile = `
    float stripe=smoothstep(.53,.91,cos(wp.x*.48+wp.z*.13));
    float panes=smoothstep(.02,.095,abs(fract(wp.z*.098+wp.x*.026)-.5));
    float sheen=stripe*panes*smoothstep(.07,.72,rim)*.192;
    color=mix(color,mix(vec3(.65,.8,1.),vec3(1.,.98,.8),up),sheen);
    color*=vec3(.943,.949,.981);
    color+=vec3(.048,.051,.092)*smoothstep(.69,.79,rim);
`;

// Each room compiles just its own finish. The same road and collision
// definition can be dressed as a cutting board, notebook or LED runway.
export const surfaces: Record<Room, string> = {
  bath: tile,
  kitchen: `
    float plank=floor(st.x);
    float grain=st.x*78.+1.61*sin(st.y*1.42+st.x*4.)+.45*sin(st.y*4.6+st.x*12.);
    float streak=sin(grain)*.48+.52*sin(grain*.37+st.y);
    float endGrain=abs(fract((st.y+plank*2.4)*.21)-.5);
    float gap=min(min(fract(st.x),1.-fract(st.x)),endGrain*4.76);
    float seam=1.-smoothstep(.003,.009+aa*.64,gap);
    float sugar=sin(plank*8.51)*.058+streak*.046*fine;
    color*=vec3(.99,.938,.856)+sugar;
    color*=1.-.215*seam*sat(1.-aa*2.);
    color+=vec3(.096,.066,.018)*smoothstep(.48,.82,rim);
  `,
  office: `
    vec2 paper=fract(st*2.)-.5;
    float line=min(.5-abs(paper.x),.5-abs(paper.y));
    float grid=(1.-smoothstep(.006,.021+aa,line))*sat(1.-aa*4.);
    float margin=1.-smoothstep(.009,.018+aa,abs(st.x-.49));
    color=mix(color*vec3(1.043,1.084,1.021),vec3(.26,.59,.9),grid*.42);
    color=mix(color,vec3(1.,.31,.391),margin*.64);
    color*=1.-.114*smoothstep(.485,.5,abs(fract(st.y/10.)-.5));
  `,
  laundry: `
    vec2 yarn=cos(st*82.);
    float thread=.039*yarn.x*yarn.y*fine;
    float chain=1.-smoothstep(.012,.026+aa,abs(abs(st.x-2.5)-2.344));
    float seam=1.-smoothstep(.127,.24+aa,abs(fract(st.y*3.)-.5));
    color*=.963+thread+.066*sin(st.y*.8976);
    color=mix(color,vec3(.997,.943,1.),chain*seam*sat(1.-aa*4.));
  `,
  toys: `
    vec2 block=fract(st*vec2(1.,.5))-.5;
    vec2 border=(.5-abs(block))*vec2(1.,2.);
    float groove=1.-smoothstep(.002,.019+aa,min(border.x,border.y));
    float pattern=.5+.5*cos(4.29*floor(st.x)+floor(st.y*.5)*2.7);
    color*=vec3(1.,.90+.11*pattern,.865+.132*pattern)-groove*sat(1.-aa*2.)*.21;
    if(abs(st.x-2.5)>2.10){
      vec2 peg=vec2(abs(st.x-2.5)-2.304,fract(st.y*2.)*.5-.25);
      float r=length(peg);
      color*=1.-.29*(1.-smoothstep(.094,.135+aa,r));
      color+=vec3(.23,.19,.12)*(1.-smoothstep(.082,.109+aa,length(peg+vec2(.01,.024))));
    }
  `,
  arcade: `
    vec2 p=abs(fract(st)-.5);
    float line=.5-max(p.x,p.y);
    float beam=1.-smoothstep(.001,.011+aa*.67,line);
    float bloom=exp(-line*14.);
    float edge=pow(sat(abs(st.x-2.5)*.4),4.);
    vec3 neon=mix(vec3(.14,.75,1.),vec3(1.,.093,.58),.5+.5*sin(st.y*.359));
    color*=vec3(.58,.66,.83);
    color+=neon*((.49*beam+.16*bloom)*sat(1.-aa*1.72)+.39*edge);
    color+=vec3(.129,.075,.048)*smoothstep(.64,.74,rim);
  `,
};
