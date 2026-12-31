import type { Point } from "../sculpt";

/** Geometry to light. `solid` parts cast shadows, and the `shell` is the walls,
 * the floor and the ceiling. */
export interface Part {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  kind: "solid" | "shell" | "clear";
}
/** A small flat light. */
export interface Lamp {
  at: Point;
  facing: Point;
  /** Colour times area. */
  power: Point;
  /** Higher makes a tighter beam. 1 is a plain panel. */
  beam: number;
}
/** The size of a room and the light in it. */
export interface Daylight {
  low: Readonly<Point>;
  high: Readonly<Point>;
  /** Light that the floor, the walls and the ceiling give back. */
  floor: Point;
  walls: Point;
  ceiling: Point;
  /** Light from things that stand in the way. */
  clutter: Point;
  lamps: Lamp[];
  sun: Sun;
}
export interface Sun {
  /** Towards the sun. */
  toward: Point;
  /** Corners of the window that it shines through. */
  through: Point[];
}
export interface Baked {
  /** For each part and vertex: red, green, blue and how open it is. */
  light: Float32Array[];
  /** Depth from the sun, 16 bits in red and green. */
  sun: Uint8Array;
}

/** How many directions light comes from. The few are for computers that draw
 * without a graphics card, where one of them takes a fifth of a second. */
const MANY = 144;
const FEW = 24;
/** In milliseconds. A graphics card needs a tenth of this for a direction. */
const SLOW = 40;
const SKY_MAP = 1024;
const LAMP_MAP = 1536;
export const SUN_MAP = 2048;
/** Points are lit from just off the surface, so that it doesn't shade itself. */
const LIFT = 0.35;
const ACROSS = 2048;

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function unit(a: Readonly<Point>): Point {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
}
/** Two directions square to one another and to `toward`. */
function sides(toward: Point): [Point, Point] {
  const x = unit(
    cross(Math.abs(toward[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], toward),
  );
  return [x, cross(toward, x)];
}

/** A column-major matrix that looks from the light at a box in its own axes. */
function flat(toward: Point, low: Point, high: Point) {
  const [x, y] = sides(toward);
  const axes = [x, y, toward.map((v) => -v) as Point];
  const m = new Float32Array(16);
  for (let row = 0; row < 3; row++) {
    const scale = 2 / (high[row]! - low[row]!);
    for (let j = 0; j < 3; j++) m[j * 4 + row] = axes[row]![j]! * scale;
    m[12 + row] = (-(high[row]! + low[row]!) / 2) * scale;
  }
  m[15] = 1;
  return m;
}
/** The view of the sun, which fits the window as closely as it can. */
export function sunView(
  { toward, through }: Sun,
  room: Pick<Daylight, "low" | "high">,
) {
  const to = unit(toward);
  const [x, y] = sides(to);
  const away = to.map((v) => -v) as Point;
  const span = (points: Point[], axis: Point) => {
    const all = points.map((p) => dot(p, axis));
    return [Math.min(...all), Math.max(...all)] as const;
  };
  const corners = Array.from({ length: 8 }, (_, i): Point => [
    (i & 1 ? room.high : room.low)[0],
    (i & 2 ? room.high : room.low)[1],
    (i & 4 ? room.high : room.low)[2],
  ]);
  const [a, b] = span(through, x),
    [c, d] = span(through, y),
    [e, f] = span([...corners, ...through], away);
  return flat(to, [a - 1, c - 1, e - 5], [b + 1, d + 1, f + 5]);
}
/** The view of a lamp, 150° wide. */
function wide({ at, facing }: Lamp) {
  const to = unit(facing.map((v) => -v) as Point);
  const [x, y] = sides(to);
  const near = 1,
    far = 460,
    zoom = 1 / Math.tan((75 * Math.PI) / 180);
  const m = new Float32Array(16);
  const w = to.map((v) => -v) as Point;
  const a = (far + near) / (far - near),
    b = (-2 * far * near) / (far - near);
  for (let j = 0; j < 3; j++) {
    m[j * 4] = x[j]! * zoom;
    m[j * 4 + 1] = y[j]! * zoom;
    m[j * 4 + 2] = w[j]! * a;
    m[j * 4 + 3] = w[j]!;
  }
  m[12] = -dot(x, at) * zoom;
  m[13] = -dot(y, at) * zoom;
  m[14] = -dot(w, at) * a + b;
  m[15] = -dot(w, at);
  return m;
}

const DEPTH = [
  `#version 300 es
  in vec3 at;
  uniform mat4 view;
  void main(){gl_Position=view*vec4(at,1.);}`,
  `#version 300 es
  precision highp float;
  out vec4 color;
  void main(){
    float z=gl_FragCoord.z*255.;
    color=vec4(floor(z)/255.,fract(z),0.,1.);
  }`,
] as const;
// Draws each vertex as one pixel, and adds what it gets from one light.
const GATHER = [
  `#version 300 es
  precision highp float;
  precision highp sampler2DShadow;
  in vec3 at;
  in vec3 normal;
  uniform mat4 view;
  uniform sampler2DShadow depth;
  uniform vec2 size;
  uniform vec3 low,high,ground,walls,ceiling,clutter;
  uniform vec3 toward;
  uniform vec3 lamp,facing,power;
  uniform float beam,share;
  out vec4 light;
  void main(){
    int across=int(size.x);
    vec2 pixel=vec2(float(gl_VertexID%across),float(gl_VertexID/across))+.5;
    gl_Position=vec4(pixel/size*2.-1.,0.,1.);
    gl_PointSize=1.;
    vec3 p=at+normal*${LIFT};
    vec4 seen=view*vec4(p,1.);
    vec3 s=seen.xyz/seen.w*.5+.5;
    s.z-=beam>0.?.00006:.0008;
    float open=textureLod(depth,s,0.);
    if(beam>0.){
      vec3 to=lamp-p;
      float far=dot(to,to);
      to/=sqrt(far);
      float out_=dot(-to,facing);
      float edge=smoothstep(.27,.42,out_);
      light=vec4(power*open*max(0.,dot(normal,to))*pow(max(out_,0.),beam)
        *edge/(far+6.),0.);
    }else{
      vec3 t=max((high-p)/toward,(low-p)/toward);
      vec3 hit=p+toward*min(t.x,min(t.y,t.z));
      float up=(hit.y-low.y)/(high.y-low.y);
      vec3 wall=up<.002?ground:up>.998?ceiling
        :mix(ground,walls,.55+.45*smoothstep(0.,.5,up));
      float square=max(0.,dot(normal,toward))*share;
      light=vec4(mix(clutter,wall,open),open)*square;
    }
  }`,
  `#version 300 es
  precision highp float;
  in vec4 light;
  out vec4 color;
  void main(){color=light;}`,
] as const;

function program(
  gl: WebGL2RenderingContext,
  [vertex, fragment]: readonly [string, string],
) {
  const made = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.bindAttribLocation(made, 0, "at");
  gl.bindAttribLocation(made, 1, "normal");
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(made) ?? "Couldn't light the room.");
  return { made, at: (name: string) => gl.getUniformLocation(made, name) };
}

/**
 * Works out the light on every vertex, once, while the room loads. For each of
 * many lights it draws what the light can see, then adds the light to every
 * vertex that is in that view. It uses a graphics context of its own and gives
 * back plain numbers. Without WebGL 2 it gives back nothing.
 */
export function bake(parts: Part[], room: Daylight): Baked | undefined {
  if (typeof document === "undefined") return;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl?.getExtension("EXT_color_buffer_float")) return;
  const total = parts.reduce((sum, p) => sum + p.positions.length / 3, 0);
  const down = Math.ceil(total / ACROSS);
  const buffers = [gl.createBuffer(), gl.createBuffer()];
  buffers.forEach((buffer, i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, total * 12, gl.STATIC_DRAW);
    let at = 0;
    for (const { positions, normals } of parts) {
      gl.bufferSubData(gl.ARRAY_BUFFER, at, i ? normals : positions);
      at += positions.byteLength;
    }
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
  });
  // Solid parts first, then the shell, which only the sun has to get past.
  const order = ["solid", "shell"] as const;
  const counts = order.map((kind) =>
    parts.reduce((sum, p) => sum + (p.kind === kind ? p.indices.length : 0), 0),
  );
  const joins = new Uint32Array(counts[0]! + counts[1]!);
  let filled = 0;
  for (const kind of order) {
    let first = 0;
    for (const part of parts) {
      if (part.kind === kind)
        for (const i of part.indices) joins[filled++] = first + i;
      first += part.positions.length / 3;
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, joins, gl.STATIC_DRAW);

  const target = (size: number, color = false) => {
    const depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_COMPARE_MODE,
      gl.COMPARE_REF_TO_TEXTURE,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      depth,
      0,
    );
    if (color) {
      const packed = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, packed);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, size, size);
      gl.framebufferRenderbuffer(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.RENDERBUFFER,
        packed,
      );
    }
    return { depth, frame, size };
  };
  const sum = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sum);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, ACROSS, down);
  const sums = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, sums);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    sum,
    0,
  );
  gl.clear(gl.COLOR_BUFFER_BIT);

  const depth = program(gl, DEPTH),
    gather = program(gl, GATHER);
  gl.useProgram(gather.made);
  for (const [name, value] of [
    ["low", room.low],
    ["high", room.high],
    ["ground", room.floor],
    ["walls", room.walls],
    ["ceiling", room.ceiling],
    ["clutter", room.clutter],
  ] as const)
    gl.uniform3f(gather.at(name), value[0], value[1], value[2]);
  gl.uniform2f(gather.at("size"), ACROSS, down);
  gl.blendFunc(gl.ONE, gl.ONE);

  const see = (
    on: ReturnType<typeof target>,
    view: Float32Array,
    shell = false,
  ) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, on.frame);
    gl.viewport(0, 0, on.size, on.size);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.useProgram(depth.made);
    gl.uniformMatrix4fv(depth.at("view"), false, view);
    const count = counts[0]! + (shell ? counts[1]! : 0);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
  };
  const add = (from: ReturnType<typeof target>, view: Float32Array) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, sums);
    gl.viewport(0, 0, ACROSS, down);
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(gather.made);
    gl.bindTexture(gl.TEXTURE_2D, from.depth);
    gl.uniformMatrix4fv(gather.at("view"), false, view);
    gl.drawArrays(gl.POINTS, 0, total);
  };

  // Light from all round, spread evenly over a ball.
  const sky = target(SKY_MAP);
  const middle = room.low.map((v, j) => (v + room.high[j]!) / 2) as Point;
  const reach = Math.hypot(...room.low.map((v, j) => (room.high[j]! - v) / 2));
  const shine = (i: number, directions: number) => {
    const y = 1 - (2 * i + 1) / directions,
      turn = i * Math.PI * (3 - Math.sqrt(5)),
      r = Math.sqrt(1 - y * y);
    const toward: Point = [r * Math.cos(turn), y, r * Math.sin(turn)];
    const [a, b] = sides(toward);
    const c = [dot(a, middle), dot(b, middle), -dot(toward, middle)];
    const view = flat(
      toward,
      c.map((v) => v - reach) as Point,
      c.map((v) => v + reach) as Point,
    );
    see(sky, view);
    gl.useProgram(gather.made);
    gl.uniform3f(gather.at("toward"), ...toward);
    gl.uniform1f(gather.at("share"), 4 / directions);
    gl.uniform1f(gather.at("beam"), 0);
    add(sky, view);
  };
  // Reading a pixel waits for the drawing. The first time everything still has
  // to get to the graphics card, so only the second one counts.
  const timed = () => {
    const from = performance.now();
    shine(0, MANY);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
    return performance.now() - from;
  };
  timed();
  const directions = timed() > SLOW ? FEW : MANY;
  gl.clear(gl.COLOR_BUFFER_BIT);
  for (let i = 0; i < directions; i++) shine(i, directions);
  const spot = target(LAMP_MAP);
  for (const lamp of room.lamps) {
    const view = wide(lamp);
    see(spot, view);
    gl.useProgram(gather.made);
    gl.uniform3f(gather.at("lamp"), ...lamp.at);
    gl.uniform3f(gather.at("facing"), ...unit(lamp.facing));
    gl.uniform3f(gather.at("power"), ...lamp.power);
    gl.uniform1f(gather.at("beam"), lamp.beam);
    add(spot, view);
  }

  const all = new Float32Array(ACROSS * down * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sums);
  gl.readPixels(0, 0, ACROSS, down, gl.RGBA, gl.FLOAT, all);
  const rays = target(SUN_MAP, true);
  see(rays, sunView(room.sun, room), true);
  const sun = new Uint8Array(SUN_MAP * SUN_MAP * 4);
  gl.readPixels(0, 0, SUN_MAP, SUN_MAP, gl.RGBA, gl.UNSIGNED_BYTE, sun);
  gl.getExtension("WEBGL_lose_context")?.loseContext();

  let at = 0;
  const light = parts.map(({ positions }) => {
    const size = (positions.length / 3) * 4;
    at += size;
    return all.slice(at - size, at);
  });
  return { light, sun };
}
