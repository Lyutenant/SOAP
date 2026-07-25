import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import type { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateLines } from "@babylonjs/core/Meshes/Builders/linesBuilder";
// LinesMesh renders with the color shader, a tree-shaken side-effect
// module; without it Babylon fetches ".fx" files that do not exist.
import "@babylonjs/core/Shaders/color.fragment";
import "@babylonjs/core/Shaders/color.vertex";
import type { MutableVec3 } from "@soap/physics";

/**
 * Debug overlay: green line for velocity, blue line for heading.
 * Lines are updatable meshes reused every frame.
 */
export class DebugVectors {
  private readonly velocityPoints = [new Vector3(), new Vector3()];
  private readonly headingPoints = [new Vector3(), new Vector3()];
  private velocityLine: LinesMesh;
  private headingLine: LinesMesh;

  constructor(scene: Scene) {
    this.velocityLine = CreateLines(
      "debug-velocity",
      { points: this.velocityPoints, updatable: true },
      scene,
    );
    this.velocityLine.color = new Color3(0.2, 0.9, 0.3);
    this.headingLine = CreateLines(
      "debug-heading",
      { points: this.headingPoints, updatable: true },
      scene,
    );
    this.headingLine.color = new Color3(0.25, 0.5, 1);
  }

  update(
    origin: Vector3,
    velocity: MutableVec3,
    heading: Vector3,
    scale = 0.05,
  ): void {
    this.velocityPoints[0]!.copyFrom(origin);
    this.velocityPoints[1]!.set(
      origin.x + velocity.x * scale,
      origin.y + velocity.y * scale,
      origin.z + velocity.z * scale,
    );
    this.velocityLine = CreateLines("debug-velocity", {
      points: this.velocityPoints,
      instance: this.velocityLine,
    });

    this.headingPoints[0]!.copyFrom(origin);
    this.headingPoints[1]!.set(
      origin.x + heading.x * scale * 2,
      origin.y + heading.y * scale * 2,
      origin.z + heading.z * scale * 2,
    );
    this.headingLine = CreateLines("debug-heading", {
      points: this.headingPoints,
      instance: this.headingLine,
    });
  }
}
