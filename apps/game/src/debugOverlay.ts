import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Scene } from "@babylonjs/core/scene";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";

/**
 * Performance readout behind ?debug=1. See docs/technical/PERFORMANCE.md.
 * Text refreshes a few times per second; sampling runs every frame.
 */
export class DebugOverlay {
  private physicsMs = 0;
  private framesSinceUpdate = 0;

  constructor(
    private readonly element: HTMLElement,
    private readonly scene: Scene,
    private readonly engine: Engine,
    /** Heading-vs-velocity angle in degrees; null when barely moving. */
    private readonly driftAngleDeg?: () => number | null,
    /** Camera look-ahead lead in meters (plan 010 tuning readout). */
    private readonly cameraLeadM?: () => number,
  ) {
    const instrumentation = new SceneInstrumentation(scene);
    let stepStart = 0;
    scene.onBeforePhysicsObservable.add(() => {
      stepStart = performance.now();
    });
    scene.onAfterPhysicsObservable.add(() => {
      this.physicsMs =
        this.physicsMs * 0.9 + (performance.now() - stepStart) * 0.1;
    });
    // Read after render: SceneInstrumentation resets the draw-call counter
    // before animations, so earlier reads always see zero.
    scene.onAfterRenderObservable.add(() => {
      this.framesSinceUpdate += 1;
      if (this.framesSinceUpdate < 15) {
        return;
      }
      this.framesSinceUpdate = 0;
      const bodies =
        (
          scene.getPhysicsEngine() as { getBodies?(): unknown[] } | null
        )?.getBodies?.()?.length ?? 0;
      const drift = this.driftAngleDeg?.();
      const lead = this.cameraLeadM?.();
      this.element.textContent =
        `FPS ${this.engine.getFps().toFixed(0)}\n` +
        `physics ${this.physicsMs.toFixed(2)} ms\n` +
        `bodies ${bodies}\n` +
        `draw calls ${instrumentation.drawCallsCounter.current}\n` +
        `meshes ${this.scene.meshes.length}` +
        (drift == null ? "" : `\ndrift ${drift.toFixed(0)}°`) +
        (lead == null ? "" : `\nlead ${lead.toFixed(2)} m`);
    });
    element.classList.remove("hidden");
  }
}
