import { PHYSICS_STEP_SECONDS as DT } from "@soap/physics";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { Speedway } from "../art/speedway";
import { HUD } from "./hud";
import { Driver } from "./controls";
import { loadReplay, Tape } from "./replay";
import type { Profile } from "./profile";
import type { AudioDirector } from "./audio";
import type { Race } from "./race";

export class Session {
  readonly view: Speedway;
  readonly driver = new Driver();
  readonly hud: HUD;
  private tape?: Tape;
  private ready = true;
  private count = 0;
  private accumulator = 0;
  private endTime = 0;
  private animationTime = 0;
  private paused = false;

  get phase() {
    if (this.paused) return "paused";
    if (this.ready) return "ready";
    if (this.count > 0) return "countdown";
    return this.race.player.finish ? "finished" : "racing";
  }

  constructor(
    engine: Engine,
    root: HTMLElement,
    readonly race: Race,
    private profile: Profile,
    label: string,
    private audio: AudioDirector,
  ) {
    const previous = (race.solo ? profile.trials : profile.records)[
      race.track.id
    ];
    const replay = race.solo ? loadReplay(race.track.id, previous) : null;
    if (race.solo) {
      this.tape = new Tape(race);
      this.tape.capture();
    }
    this.view = new Speedway(engine, race, replay);
    this.view.remember();
    this.hud = new HUD(root, race, previous, label, replay);
    race.onMoment = (event) => {
      this.audio.cue(event);
      this.hud.announce(event);
      if (!this.profile.options.calm) this.view.spray.burst(event);
    };
  }
  launch() {
    if (this.phase !== "ready") return;
    this.ready = false;
    this.count = 144;
    this.audio.cue("count");
  }
  pause(on: boolean) {
    this.paused = on;
    this.hud.root.hidden = on;
    this.driver.clear();
    this.audio.pause(on);
  }

  private tick() {
    if (this.count > 0) {
      this.count--;
      if (this.count === 0) this.audio.cue("go");
      else if (this.count % 48 === 0) this.audio.cue("count");
      return;
    }
    this.view.remember();
    this.race.step(this.driver.read(this.profile.options.cruise));
    this.tape?.capture();
  }

  /** Returns true when the camera is ready for the results screen.
   * Race completion and recording happen at the flag, before this. */
  frame(dt: number) {
    if (this.paused) return false;
    const { race, hud } = this;
    this.animationTime += dt;
    if (!this.ready) {
      this.accumulator += Math.min(dt, 0.25);
      while (this.accumulator >= DT && !race.player.finish) {
        this.accumulator -= DT;
        this.tick();
      }
    }
    if (race.player.finish) {
      this.endTime += dt;
      if (this.endTime > 1.59) return true;
    }
    if (this.ready) hud.count("ready", "");
    else if (this.count > 0)
      hud.count("countdown", String(Math.ceil(this.count / 48)));
    else hud.count("go", race.elapsed < 0.72 ? "Go!" : "");
    const opts = this.profile.options;
    hud.update(this.driver, opts);
    const alpha = race.player.finish ? 1 : this.accumulator / DT;
    this.view.rear = this.driver.rear;
    this.view.render(
      dt,
      this.animationTime,
      opts.camera,
      opts.calm,
      alpha,
      this.ready ? 4 : Math.ceil(this.count / 48),
      opts.ghost,
    );
    this.audio.motion(
      race.player.finish ? undefined : race.player.bar,
      race.lap === race.track.laps,
    );
    return false;
  }
  saveTape(persist: boolean) {
    return this.tape?.save(persist);
  }
  dispose() {
    this.hud.root.replaceChildren();
    this.hud.root.className = "";
    this.hud.root.hidden = false;
    this.view.dispose();
    this.audio.motion();
  }
}
