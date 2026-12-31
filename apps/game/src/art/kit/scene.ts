import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Constants } from "@babylonjs/core/Engines/constants";
import type { Engine } from "@babylonjs/core/Engines/engine";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { SubMesh } from "@babylonjs/core/Meshes/subMesh";
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe";
import { Scene } from "@babylonjs/core/scene";
import { JET_EDGE, JET_SPEED, JET_TOP } from "@soap/physics";
import { jetOf } from "../../arcade/rooms";
import { Sculpt, type Point } from "../sculpt";
import { bake, SUN_MAP, sunView, type Part } from "./bake";
import { Clearance } from "./clearance";
import { Foam } from "./foam";
import type { Plan } from "./plan";
import { Ribbons } from "./ribbons";
import { shadowMaterial } from "./shadow";
import { surfaces } from "./surface";
import { buildThings, type Place } from "./things";
import {
  buildHoops,
  buildRoad,
  buildRods,
  lightOnRoad,
  lightSheet,
  startLights,
  streaks,
  jetSheet,
} from "./track";

/** Longest side of a triangle in the room. Light is stored at corners. */
const SPLIT = 6;
/** The light where nothing has been worked out. */
const PLAIN = [0.6, 0.58, 0.55, 0.8] as const;
/** Size of the blocks of room that are skipped when they're out of view. */
const BLOCK = 60;

/** Splits long edges of a mesh in two until all are short. Triangles that share
 * an edge split it at the same place, so no gaps open. */
function split(mesh: Mesh, longest: number) {
  const kinds = [
    [VertexBuffer.PositionKind, 3],
    [VertexBuffer.NormalKind, 3],
    [VertexBuffer.ColorKind, 4],
    [VertexBuffer.UVKind, 2],
  ] as const;
  const data = kinds.map(([kind]) => Array.from(mesh.getVerticesData(kind)!));
  let joins = Array.from(mesh.getIndices()!);
  const at = data[0]!;
  const limit = longest ** 2;
  for (let again = true; again;) {
    again = false;
    const middles = new Map<number, number>();
    const size = at.length / 3;
    const middle = (a: number, b: number) => {
      const long =
        (at[a * 3]! - at[b * 3]!) ** 2 +
        (at[a * 3 + 1]! - at[b * 3 + 1]!) ** 2 +
        (at[a * 3 + 2]! - at[b * 3 + 2]!) ** 2;
      if (long <= limit) return -1;
      const key = Math.min(a, b) * size * 2 + Math.max(a, b);
      let made = middles.get(key);
      if (made === undefined) {
        made = at.length / 3;
        middles.set(key, made);
        for (const [n, [, width]] of kinds.entries())
          for (let j = 0; j < width; j++)
            data[n]!.push(
              (data[n]![a * width + j]! + data[n]![b * width + j]!) / 2,
            );
      }
      return made;
    };
    const next: number[] = [];
    for (let i = 0; i < joins.length; i += 3) {
      let [a, b, c] = [joins[i]!, joins[i + 1]!, joins[i + 2]!];
      let ab = middle(a, b),
        bc = middle(b, c),
        ca = middle(c, a);
      const cuts = Number(ab >= 0) + Number(bc >= 0) + Number(ca >= 0);
      if (!cuts) {
        next.push(a, b, c);
        continue;
      }
      again = true;
      if (cuts === 3) {
        next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        continue;
      }
      // Turn it until the first edge is cut and the last one isn't.
      while (ab < 0 || ca >= 0) {
        [a, b, c] = [b, c, a];
        [ab, bc, ca] = [bc, ca, ab];
      }
      if (bc < 0) next.push(a, ab, c, ab, b, c);
      else next.push(a, ab, c, ab, bc, c, ab, b, bc);
    }
    joins = next;
  }
  const made = new VertexData();
  [made.positions, made.normals, made.colors, made.uvs] = data as [
    number[],
    number[],
    number[],
    number[],
  ];
  made.indices = joins;
  made.applyToMesh(mesh);
  mesh.hasVertexAlpha = false;
}

/** Sorts a mesh into blocks, so that only those in view are drawn. */
function chunk(mesh: Mesh) {
  const at = mesh.getVerticesData(VertexBuffer.PositionKind)!,
    joins = mesh.getIndices()!;
  const blocks = new Map<string, number[]>();
  for (let i = 0; i < joins.length; i += 3) {
    const corner = joins[i]! * 3;
    const key = [0, 1, 2]
      .map((j) => Math.floor(at[corner + j]! / BLOCK))
      .join();
    let block = blocks.get(key);
    if (!block) blocks.set(key, (block = []));
    block.push(joins[i]!, joins[i + 1]!, joins[i + 2]!);
  }
  const sorted = new Uint32Array(joins.length);
  let start = 0;
  const count = at.length / 3;
  const ranges = [...blocks.values()].map((block) => {
    sorted.set(block, start);
    start += block.length;
    return [start - block.length, block.length] as const;
  });
  mesh.setIndices(sorted);
  mesh.subMeshes = [];
  for (const [from, size] of ranges) new SubMesh(0, 0, count, from, size, mesh);
}

/** The soft shadow right under a bar. */
export function shade(scene: Scene, strength = 0.6) {
  const s = new Sculpt();
  const [x, z] = [1.72, 1.96];
  s.quad(
    [-x, 0, -z],
    [x, 0, -z],
    [x, 0, z],
    [-x, 0, z],
    [0, 1, 0],
    0x0d0b0a,
    strength,
  );
  return s.mesh(scene, shadowMaterial(scene), "shadow");
}

/** A room's furniture, walls and glass, with a stand-in material until `lightUp`. */
export function furnish(engine: Engine, plan: Plan) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(...plan.sky, 1);
  scene.skipPointerMovePicking = true;
  const waiting = shadowMaterial(scene);
  const things = new Sculpt(),
    glassware = new Sculpt(),
    walls = new Sculpt();
  plan.furnish({ s: things, glass: glassware });
  plan.shell(walls);
  const furniture = things.mesh(scene, waiting, "furniture");
  split(furniture, SPLIT);
  return {
    scene,
    waiting,
    furniture,
    shell: walls.mesh(scene, waiting, "shell"),
    glass: glassware.mesh(scene, waiting, "glass"),
  };
}

/** Works out the light in a room, on it and on whatever else is in it, and makes
 * the materials. The light on the other things comes back in their order. */
export function lightUp(
  { scene, waiting, furniture, shell, glass }: ReturnType<typeof furnish>,
  plan: Plan,
  others: [Mesh, Part["kind"]][],
  /** What the mirror shows besides the room. Anywhere else it passes too close
   * to look right. */
  mirrored: Mesh[] = [],
  lens = false,
) {
  const { light } = plan;
  const parts = (
    [
      [furniture, "solid"],
      [shell, "shell"],
      [glass, "clear"],
      ...others,
    ] as typeof others
  ).map(([mesh, kind]) => ({
    mesh,
    kind,
    positions: Float32Array.from(
      mesh.getVerticesData(VertexBuffer.PositionKind)!,
    ),
    normals: Float32Array.from(mesh.getVerticesData(VertexBuffer.NormalKind)!),
    indices: Uint32Array.from(mesh.getIndices()!),
  }));
  const baked = bake(parts, light);
  const lights =
    baked?.light ??
    parts.map((p) =>
      Float32Array.from(
        { length: (p.positions.length / 3) * 4 },
        (_, i) => PLAIN[i % 4]!,
      ),
    );
  for (const [i, { mesh, kind }] of parts.entries()) {
    mesh.setVerticesData("lit", lights[i]!, false, 4);
    if (kind !== "clear") chunk(mesh);
    mesh.freezeWorldMatrix();
  }
  const rays = RawTexture.CreateRGBATexture(
    baked?.sun ?? new Uint8Array(4),
    baked ? SUN_MAP : 1,
    baked ? SUN_MAP : 1,
    scene,
    false,
    false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE,
  );

  const probe = (name: string, at: Point) => {
    const made = new ReflectionProbe(name, 512, scene, true, true);
    made.position = new Vector3(...at);
    return made;
  };
  const middle = probe("room", plan.middle),
    mirror = plan.mirror ? probe("mirror", plan.mirror) : middle;
  const looks = surfaces(
    scene,
    {
      low: light.low,
      high: light.high,
      probe: plan.middle,
      toward: light.sun.toward,
      sunshine: plan.sunshine,
      sunView: sunView(light.sun, light),
      rays,
      room: middle.cubeTexture,
      mirror: mirror.cubeTexture,
      glass: plan.mirror ?? plan.middle,
      haze: plan.haze,
    },
    lens,
  );
  furniture.material = shell.material = looks.solid;
  glass.material = looks.glass;
  // The reflections are drawn once, when the shaders are ready.
  for (const { cubeTexture } of new Set([middle, mirror])) {
    const meshes = [furniture, shell];
    if (cubeTexture !== middle.cubeTexture) meshes.push(...mirrored);
    cubeTexture.renderList!.push(...meshes);
    cubeTexture.setMaterialForRendering(meshes, looks.probe);
    scene.customRenderTargets.push(cubeTexture);
    const drawn = scene.onAfterRenderObservable.add(() => {
      if (!cubeTexture.isReadyForRendering()) return;
      // Once more, now that nothing is missing, and then never again.
      cubeTexture.refreshRate = 0;
      drawn.remove();
    });
  }
  waiting.dispose();
  return { looks, lights: lights.slice(3) };
}

/** The room, the road through it and what's on the road. */
export function buildScene(engine: Engine, plan: Plan, place: Place) {
  const { loop: ride, track } = place;
  const room = furnish(engine, plan);
  const { scene, waiting, furniture } = room;
  const road = new Sculpt();
  // Rods can't go through the furniture.
  const taken = new Set<string>();
  const at = furniture.getVerticesData(VertexBuffer.PositionKind)!;
  const cell = (x: number, z: number) =>
    `${Math.round(x / 2)},${Math.round(z / 2)}`;
  for (let i = 0; i < at.length; i += 3) taken.add(cell(at[i]!, at[i + 2]!));
  buildRoad(road, ride, plan);
  buildHoops(road, ride, plan);
  const pours = buildThings(road, plan, place);
  const lamps = startLights(road, ride);
  buildRods(road, ride, plan, new Clearance(ride), (x, z) =>
    [-2, 0, 2].some((a) =>
      [-2, 0, 2].some((b) => taken.has(cell(x + a, z + b))),
    ),
  );
  const roadMesh = road.mesh(scene, waiting, "road"),
    sheet = lightSheet(ride).mesh(scene, waiting, "sheet"),
    water = ride.jets.map((jet, i) =>
      jetSheet(ride, jet, jetOf(track.room, i).flow).mesh(
        scene,
        waiting,
        "water",
      ),
    ),
    streams = pours.map((pour) => pour.mesh(scene, waiting, "stream"));
  const { looks, lights } = lightUp(
    room,
    plan,
    [
      [roadMesh, "solid"],
      [sheet, "clear"],
      ...[...water, ...streams].map((mesh): [Mesh, "clear"] => [mesh, "clear"]),
    ],
    [roadMesh],
  );
  roadMesh.material = looks.solid;
  for (const mesh of streams) mesh.material = looks.stream;

  const fast = `${((JET_SPEED + JET_TOP) / 2).toFixed(1)}-${JET_EDGE.toFixed(1)}*lane*lane`;
  for (const [i, mesh] of water.entries()) {
    const material = looks.jet(jetOf(track.room, i).flow, fast);
    const [from, to] = ride.jets[i]!.map((k) => ride.path.marks[k]!) as [
      number,
      number,
    ];
    material.setFloat("size", to - from);
    mesh.material = material;
  }
  sheet.dispose();

  const lightAt = lightOnRoad(ride, lights[1]!);
  /** Lights something that moves like the road below it. A material keeps the
   * vector it's given, so each needs its own. */
  const lighter = (material: ShaderMaterial) => {
    const lit = new Vector4();
    material.setVector4("lit", lit);
    return (distance: number, offset: number) =>
      lit.set(
        lightAt(distance, offset, 0),
        lightAt(distance, offset, 1),
        lightAt(distance, offset, 2),
        lightAt(distance, offset, 3),
      );
  };
  /** What a bar needs to move through the light. */
  const rig = (beads: number) => {
    const material = looks.moving();
    return {
      material,
      light: lighter(material),
      foam: new Foam(scene, material, beads),
    };
  };
  const glow = looks.moving();
  lighter(glow)(0, 0);
  const signals = lamps.map((lamp) => {
    const mesh = lamp.mesh(scene, glow, "signal");
    mesh.freezeWorldMatrix();
    return mesh;
  });
  return {
    scene,
    rig,
    /** A bar to see through. */
    ghost: looks.ghost,
    solid: looks.solid,
    bubble: looks.bubble,
    lightAt,
    ribbons: new Ribbons(scene, looks.mark, ride, lightAt),
    flow: looks.flow,
    signals,
    lightGhost: lighter(looks.ghost),
    streaks: streaks(scene, ride),
  };
}
