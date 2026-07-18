/**
 * Generates tracks/test-flat/{visual,collision}.glb: a flat floor with side
 * and end walls, built from boxes. Deterministic; rerun after changing the
 * layout and commit the result. Usage: pnpm generate:test-track
 */
import { Document, NodeIO } from "@gltf-transform/core";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  "test-flat",
);

// One box = 24 vertices (4 per face) so normals stay flat.
function boxGeometry(w, h, d) {
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const faces = [
    {
      n: [0, 0, 1],
      corners: [
        [-x, -y, z],
        [x, -y, z],
        [x, y, z],
        [-x, y, z],
      ],
    },
    {
      n: [0, 0, -1],
      corners: [
        [x, -y, -z],
        [-x, -y, -z],
        [-x, y, -z],
        [x, y, -z],
      ],
    },
    {
      n: [0, 1, 0],
      corners: [
        [-x, y, z],
        [x, y, z],
        [x, y, -z],
        [-x, y, -z],
      ],
    },
    {
      n: [0, -1, 0],
      corners: [
        [-x, -y, -z],
        [x, -y, -z],
        [x, -y, z],
        [-x, -y, z],
      ],
    },
    {
      n: [1, 0, 0],
      corners: [
        [x, -y, z],
        [x, -y, -z],
        [x, y, -z],
        [x, y, z],
      ],
    },
    {
      n: [-1, 0, 0],
      corners: [
        [-x, -y, -z],
        [-x, -y, z],
        [-x, y, z],
        [-x, y, -z],
      ],
    },
  ];
  const positions = [];
  const normals = [];
  const indices = [];
  faces.forEach((face, f) => {
    for (const corner of face.corners) {
      positions.push(...corner);
      normals.push(...face.n);
    }
    const base = f * 4;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

const BOXES = [
  // name, size [w,h,d], center [x,y,z], color [r,g,b]
  ["floor", [4, 0.1, 13], [0, -0.05, 5.5], [0.72, 0.76, 0.8]],
  ["wall-left", [0.1, 0.2, 13], [-2.05, 0.1, 5.5], [0.85, 0.7, 0.5]],
  ["wall-right", [0.1, 0.2, 13], [2.05, 0.1, 5.5], [0.85, 0.7, 0.5]],
  ["wall-near", [4.2, 0.2, 0.1], [0, 0.1, -1.05], [0.85, 0.7, 0.5]],
  ["wall-far", [4.2, 0.2, 0.1], [0, 0.1, 12.05], [0.85, 0.7, 0.5]],
];

async function buildGlb(withMaterials) {
  const doc = new Document();
  const scene = doc.createScene("scene");
  doc.getRoot().setDefaultScene(scene);
  const buffer = doc.createBuffer();
  for (const [name, size, center, color] of BOXES) {
    const geometry = boxGeometry(...size);
    const position = doc
      .createAccessor()
      .setType("VEC3")
      .setArray(geometry.positions)
      .setBuffer(buffer);
    const normal = doc
      .createAccessor()
      .setType("VEC3")
      .setArray(geometry.normals)
      .setBuffer(buffer);
    const indices = doc
      .createAccessor()
      .setType("SCALAR")
      .setArray(geometry.indices)
      .setBuffer(buffer);
    const primitive = doc
      .createPrimitive()
      .setAttribute("POSITION", position)
      .setAttribute("NORMAL", normal)
      .setIndices(indices);
    if (withMaterials) {
      const material = doc
        .createMaterial(`${name}-mat`)
        .setBaseColorFactor([...color, 1])
        .setMetallicFactor(0)
        .setRoughnessFactor(1);
      primitive.setMaterial(material);
    }
    const mesh = doc.createMesh(name).addPrimitive(primitive);
    const node = doc.createNode(name).setMesh(mesh).setTranslation(center);
    scene.addChild(node);
  }
  return new NodeIO().writeBinary(doc);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "visual.glb"), await buildGlb(true));
writeFileSync(join(outDir, "collision.glb"), await buildGlb(false));
console.log(`wrote visual.glb and collision.glb to ${outDir}`);
