import { PHYSICS_STEP_SECONDS as DT } from "@soap/physics";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { RoomView } from "../art/kit/view";
import { plans } from "../art/plans";
import { HUD } from "./hud";
import { Driver } from "./controls";
import { loadReplay, Tape } from "./replay";
import type { Profile } from "./profile";
import type { AudioDirector } from "./audio";
import type { Race } from "./race";
import { jetOf, rooms, thingOf } from "./rooms";

export class Session {
  readonly view: RoomView;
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
    /** The room from `leave`, if there is one. */
    room?: RoomView,
  ) {
    const previous = (race.solo ? profile.trials : profile.records)[
      race.track.id
    ];
    const replay = race.solo ? loadReplay(race.track.id, previous) : null;
    if (race.solo) {
      this.tape = new Tape(race);
      this.tape.capture();
    }
    this.view = room ?? new RoomView(engine, plans[race.track.room], race);
    this.view.enter(race, replay);
    this.view.phone = matchMedia(
      "(pointer: coarse) and (max-width: 500px), (pointer: coarse) and (max-height: 500px)",
    ).matches;
    this.hud = new HUD(root, race, previous, label, replay);
    const { room: name } = race.track;
    race.onMoment = (event, thing) => {
      if (event === "sticky" || event === "pad" || event === "hit")
        this.audio.cue(thingOf(name, thing!, race.features).sound);
      else this.audio.cue(event);
      // A roll ends in a landing too.
      if (event === "trick") this.audio.cue("land");
      this.hud.announce(event, thing);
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
      if (this.count === 0) {
        this.audio.cue("go");
        this.driver.go();
      } else if (this.count % 48 === 0) this.audio.cue("count");
      return;
    }
    this.view.remember();
    this.race.step(this.driver.read(this.race.player.bar));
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
    if (this.ready) hud.count("ready");
    else if (this.count > 0)
      hud.count("countdown", String(Math.ceil(this.count / 48)));
    else hud.count("go");
    hud.update(this.driver, this.profile.options);
    this.view.rear = this.driver.rear;
    this.draw(dt);
    const { bar, finish, carried } = race.player;
    const { jets, path } = race.loop;
    const { room } = race.track;
    const jet = path.find(bar.distance, jets);
    this.audio.motion(
      finish ? undefined : bar,
      race.lap === race.track.laps,
      jet
        ? jetOf(room, jets.indexOf(jet)).flow
        : carried
          ? rooms[room].carrying
          : undefined,
      race.towed,
    );
    return false;
  }
  /** Draws the race as it stands. */
  draw(dt: number) {
    const { camera, calm, ghost } = this.profile.options;
    this.view.render(
      dt,
      this.animationTime,
      camera,
      calm,
      this.race.player.finish ? 1 : this.accumulator / DT,
      this.ready ? 4 : Math.ceil(this.count / 48),
      ghost,
    );
  }
  saveTape(persist: boolean) {
    return this.tape?.save(persist);
  }
  /** Ends the session, but hands over the room, which takes long to build. */
  leave() {
    this.close();
    return this.view;
  }
  dispose() {
    this.view.dispose();
    this.close();
  }
  private close() {
    this.hud.root.replaceChildren();
    this.hud.root.className = "";
    this.hud.root.hidden = false;
    this.audio.motion();
  }
}
