import "@fontsource/lilita-one/latin.css";
import "@fontsource/luckiest-guy/latin.css";
import "@fontsource-variable/nunito-sans";
import "./style.css";
import "./menus.css";
import "./hud.css";
import "./phone.css";
import { Engine } from "@babylonjs/core/Engines/engine";
import type { Circuit } from "@soap/track-schema";
import { Showcase } from "../art/showcase";
import { AudioDirector } from "./audio";
import { bars, courses, cups, difficulties, type Mode } from "./catalog";
import { driveKeys, type Hold } from "./controls";
import { icon } from "./icons";
import { Navigation } from "./navigation";
import {
  award,
  cameras,
  ProfileStore,
  startCup,
  standings,
  type Award,
  type Tour,
} from "./profile";
import { Race } from "./race";
import {
  confirmDialog,
  cupPicker,
  garage,
  help,
  loading,
  pause,
  results,
  settings,
  trackPicker,
} from "./screens";
import type { Session } from "./session";
import { title } from "./title";

type Screen =
  | "main"
  | "tracks"
  | "cups"
  | "garage"
  | "help"
  | "settings"
  | "loading"
  | "driving"
  | "pause"
  | "confirm"
  | "results"
  | "error";
type Page = "main" | "tracks" | "cups" | "pause";
const selector = (action: string, id?: number) =>
  `[data-action="${action}"]${id === undefined ? "" : `[data-id="${id}"]`}`;
/** What a finger on this part of the screen holds. */
const holdOf = (target: Element | null) =>
  target?.closest<HTMLElement>("[data-hold]")?.dataset.hold as Hold | undefined;
const debug = new URLSearchParams(location.search).has("debug");

class Arcade {
  private readonly store = new ProfileStore();
  private readonly profile = this.store.profile;
  private readonly audio = new AudioDirector(this.profile.options);
  private readonly canvas =
    document.querySelector<HTMLCanvasElement>("#world")!;
  private readonly root = document.querySelector<HTMLElement>("#ui")!;
  private readonly engine: Engine;
  private readonly studio: Showcase;
  private readonly navigation: Navigation;
  private readonly hud = document.createElement("div");
  private readonly notice = document.createElement("span");
  private readonly perf = document.createElement("output");
  private screen: Screen = "main";
  private drag?: { pointer: number; x: number; angle: number };
  private from: Page = "main";
  private mode: Mode = "race";
  private session?: Session;
  private result?: Award;
  private tour: Tour | null = null;
  private course = courses[0]!;
  private cupIndex = 0;
  private skin = this.profile.skin;
  private last = 0;
  private noticeTimer?: number;
  private lastMeter = 0;
  private scale = 1;
  private samples = 0;
  private slow = 0;
  private stalls = 0;
  private dirty = true;
  private time = 0;
  private hasStorage = true;

  constructor() {
    this.engine = new Engine(this.canvas, true, {
      stencil: false,
      preserveDrawingBuffer: false,
    });
    const menus = document.createElement("div");
    menus.id = "menus";
    this.navigation = new Navigation(menus, () => this.audio.cue("move"));
    this.notice.className = "toast";
    this.notice.hidden = true;
    this.perf.className = "perf";
    this.perf.hidden = !debug;
    this.root.replaceChildren(this.hud, menus, this.notice, this.perf);
    // Until there's a first key, click or touch to tell.
    document.body.classList.toggle(
      "touch",
      matchMedia("(pointer: coarse)").matches,
    );
    this.studio = new Showcase(this.engine);
    this.resize();
    this.settingsChanged();
    this.listen();
    this.show("main");
    this.engine.runRenderLoop(() => this.frame(performance.now()));
    if (debug) window.__ARCADE__ = () => this.snapshot();
  }
  private snapshot() {
    const race = this.session?.race;
    const player = race?.player.bar;
    return {
      screen: this.screen,
      phase: this.screen === "loading" ? undefined : this.session?.phase,
      elapsed: race?.elapsed,
      distance: player?.distance,
      offset: player?.offset,
      speed: player?.speed,
      broadside: player?.broadside,
      drifts: race?.player.drifts,
      boost: player?.boosts,
      lap: race?.lap,
      rank: race?.position,
      track: race?.track.id,
      fov: this.session?.view.scene.activeCamera?.fov,
      fps: this.engine.getFps(),
      scale: this.scale,
      draws: this.engine._drawCalls.current,
      studioFrame: this.studio.scene.getFrameId(),
      triangles:
        (this.session && this.screen !== "results"
          ? this.session.view.scene
          : this.studio.scene
        ).getActiveIndices() / 3,
    };
  }

  private toast(text: string, alert = false) {
    // An action such as mute may both fail to save and announce its new state.
    if (!alert && !this.notice.hidden && this.notice.role === "alert") return;
    this.notice.role = alert ? "alert" : "status";
    this.notice.textContent = text;
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(
      () => (this.notice.hidden = true),
      alert ? 4800 : 2200,
    );
  }

  private save() {
    const result = this.store.save();
    const saved = result !== "unavailable";
    if (result === "cup-conflict") {
      this.toast("Records saved. Cup standings from another tab kept.", true);
    }
    if (!saved && this.hasStorage) {
      this.toast(
        "Can’t save. Progress lasts until you reload or close this tab.",
        true,
      );
    }
    this.hasStorage = saved;
    return saved;
  }
  private settingsChanged() {
    const options = this.profile.options;
    this.audio.volume();
    document.body.classList.toggle("calm", options.calm);
    this.studio.motion = !options.calm;
    this.tools();
  }
  private tools() {
    const mute = this.navigation.root.querySelector<HTMLButtonElement>(
      selector("sound"),
    );
    if (mute) {
      const state = this.profile.options.muted;
      mute.title = state ? "Enable sound (M)" : "Mute sound (M)";
      mute.setAttribute("aria-label", state ? "Enable sound" : "Mute sound");
      mute.innerHTML = icon(state ? "mute" : "sound");
    }
    const full = this.navigation.root.querySelector<HTMLButtonElement>(
      selector("fullscreen"),
    );
    if (full) {
      full.hidden = !document.fullscreenEnabled;
      const active = !!document.fullscreenElement;
      full.title = active ? "Exit full screen (F)" : "Full screen (F)";
      full.setAttribute(
        "aria-label",
        active ? "Exit full screen" : "Full screen",
      );
      full.innerHTML = icon(active ? "shrink" : "fullscreen");
    }
  }
  private fullscreen() {
    if (!document.fullscreenEnabled) return;
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    void request.catch(() =>
      this.toast("Full screen is unavailable in this window."),
    );
  }

  private render(screen: Screen, content: string, initial?: string) {
    if (this.screen === "results") this.studio.clearPodium();
    // Options and selections can replace the DOM without changing the scene.
    this.dirty ||= screen !== this.screen || screen === "garage";
    this.screen = screen;
    if (screen !== "garage") {
      this.drag = undefined;
      this.studio.angle = 0;
    }
    this.navigation.show(content, initial);
    this.root.dataset.screen = screen;
  }
  private show(page: Page, focus?: string) {
    const p = this.profile;
    switch (page) {
      case "main":
        this.studio.setBar(bars[p.skin]!.livery);
        this.render(page, title(), focus ?? selector("race"));
        this.tools();
        break;
      case "cups":
        this.studio.setBar(bars[p.skin]!.livery);
        this.render(
          page,
          cupPicker(p),
          focus ?? selector("cup", this.cupIndex),
        );
        break;
      case "tracks":
        this.studio.setBar(bars[p.skin]!.livery);
        this.render(
          page,
          trackPicker(p, this.mode),
          focus ?? selector("track", courses.indexOf(this.course)),
        );
        break;
      case "pause":
        this.render(
          page,
          pause(this.course, true),
          focus ?? selector("resume"),
        );
        break;
    }
  }
  private modal(page: "garage" | "help" | "settings", initial?: string) {
    if (
      this.screen === "main" ||
      this.screen === "tracks" ||
      this.screen === "pause" ||
      this.screen === "cups"
    )
      this.from = this.screen;
    const p = this.profile;
    if (page === "garage") {
      this.studio.setBar(bars[this.skin]!.livery);
      this.render(page, garage(p, this.skin), selector("bar", this.skin));
    } else if (page === "help") {
      const touch = document.body.classList.contains("touch");
      this.render(page, help(touch), ".action");
    } else this.render(page, settings(p), initial ?? ".action");
  }
  private back() {
    this.audio.cue("back");
    switch (this.screen) {
      case "pause":
        this.resume();
        break;
      case "driving":
        this.pause();
        break;
      case "tracks":
      case "cups":
        this.show("main", selector(this.mode));
        break;
      case "settings":
      case "help":
      case "garage":
      case "confirm":
        this.show(this.from);
        break;
      case "results":
      case "error":
        this.home();
        break;
    }
  }
  private pause() {
    if (
      this.screen !== "driving" ||
      !this.session ||
      this.session.phase === "finished"
    )
      return;
    this.session.pause(true);
    this.audio.cue("pause");
    this.show("pause");
  }
  private resume() {
    this.session!.pause(false);
    this.last = performance.now();
    this.render("driving", "");
  }
  private home() {
    this.session?.dispose();
    this.session = undefined;
    this.tour = null;
    this.audio.play("menu");
    this.show("main");
  }
  private async start(course: Circuit) {
    const again = this.session?.race.track === course;
    const room = again ? this.session!.leave() : undefined;
    if (!again) this.session?.dispose();
    this.session = undefined;
    this.result = undefined;
    this.course = course;
    this.render("loading", loading(course));
    this.audio.pause(true);
    try {
      const [{ Session }] = await Promise.all([
        import("./session"),
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
      ]);
      const p = this.profile,
        t = this.tour;
      const race = new Race(
        course,
        t?.skin ?? p.skin,
        t?.difficulty ?? p.difficulty,
        this.mode === "timer",
        undefined,
        // Cups keep the same rivals every time. Quick races vary.
        this.mode === "race" ? Math.floor(Math.random() * 1000) : 0,
      );
      const label = t
        ? `${t.cup} · Round ${t.round + 1}`
        : race.solo
          ? "Time trial"
          : `Quick race · ${race.difficulty}`;
      const session = (this.session = new Session(
        this.engine,
        this.hud,
        race,
        p,
        label,
        this.audio,
        room,
      ));
      session.hud.root.hidden = true;
      await session.view.scene.whenReadyAsync();
      this.last = performance.now();
      this.render("driving", "");
      session.hud.root.hidden = false;
      this.audio.play(course.room);
      session.frame(0);
      if (document.hidden) this.pause();
    } catch (error) {
      console.error(error);
      this.session?.dispose();
      this.session = undefined;
      this.audio.play("menu");
      this.render(
        "error",
        `<div class="screen shade"><div class="popup"><h2>Race unavailable</h2><p>Couldn’t load this circuit. Check the connection and try again.</p><button class="action primary" data-action="home">Main menu</button></div></div>`,
        ".action",
      );
    }
  }

  private finish(session: Session, showBoard: boolean) {
    const race = session.race;
    // Persist the flag immediately, even if the player closes the tab
    // during the final camera move. Award each set of points just once.
    if (!this.result) {
      race.settle();
      // An earlier finish in a different tab may already own the ghost.
      this.store.refresh();
      this.result = award(this.profile, race, this.tour);
      // Write the smaller profile first. A full disk must not let a new
      // ghost displace the replay for the last successfully saved record.
      const saved = this.save();
      if (
        this.result.best &&
        race.solo &&
        race.player.finish === this.profile.trials[race.track.id]
      ) {
        const tape = session.saveTape(saved);
        if (saved && tape === "session")
          this.toast(
            "Time saved. This ghost is only available in this tab.",
            true,
          );
        if (saved && tape === "too-long")
          this.toast("Time saved. Ghosts are limited to six minutes.", true);
      }
    }
    if (!showBoard) return;
    const summary = this.result;
    session.hud.root.hidden = true;
    this.audio.play("results");
    if (summary.unlocks.length) this.audio.cue("unlock");
    else if (race.position === 1) this.audio.cue("win");
    const order = this.tour
      ? standings(this.tour).map((i) => race.field[i]!)
      : race.order;
    const prize = race.track.targets.findIndex((t) => race.player.finish <= t);
    this.studio.present(
      order.slice(0, 3).map((r) => bars[r.skin]!.livery),
      race.solo ? (prize < 0 ? 3 : prize) : undefined,
    );
    this.render("results", results(race, summary, this.tour), ".primary");
  }
  private cup(index: number, restart = false) {
    this.cupIndex = index;
    const p = this.profile;
    const cup = cups[index]!;
    this.mode = "trophy";
    this.tour = !restart && p.tour ? p.tour : startCup(p, cup);
    void this.start(cup.tracks[this.tour.round]!);
  }

  private option(key: string) {
    const o = this.profile.options;
    if (key === "quality") {
      o.quality =
        o.quality === "Auto" ? "High" : o.quality === "High" ? "Low" : "Auto";
      this.resize();
    } else if (key === "camera") {
      o.camera = cameras[(cameras.indexOf(o.camera) + 1) % cameras.length]!;
    } else if (
      key === "calm" ||
      key === "ghost" ||
      key === "muted" ||
      key === "hints"
    ) {
      o[key] = !o[key];
    }
    this.settingsChanged();
    this.save();
    if (this.screen === "settings")
      this.modal("settings", `[data-option="${key}"]`);
    else if (this.screen === "tracks") this.show("tracks", selector("ghost"));
  }

  private act(button: HTMLButtonElement, keyboard = false) {
    const cmd = button.dataset.action;
    const id = Number(button.dataset.id);
    const p = this.profile;
    if (cmd === "back") {
      this.back();
      return;
    }
    this.audio.cue("select");
    switch (cmd) {
      case "race":
      case "timer":
        this.store.refresh();
        this.mode = cmd;
        this.tour = null;
        this.show("tracks");
        break;
      case "trophy":
        this.store.refresh(true);
        this.mode = cmd;
        this.cupIndex = Math.max(
          0,
          cups.findIndex(({ name }) => name === p.tour?.cup),
        );
        this.show("cups");
        break;
      case "level":
        p.difficulty = difficulties[id]!;
        this.save();
        this.show(
          this.mode === "trophy" ? "cups" : "tracks",
          selector("level", id),
        );
        break;
      case "track":
        void this.start(courses[id]!);
        break;
      case "cup":
        this.cup(id);
        break;
      case "abandon":
        this.from = "cups";
        this.render(
          "confirm",
          confirmDialog(
            "Reset cup?",
            "This clears your unfinished cup standings. Your records and unlocks will stay.",
            "abandon-ok",
            "Reset cup",
          ),
          ".primary",
        );
        break;
      case "abandon-ok":
        p.tour = null;
        this.save();
        this.show("cups");
        break;
      case "soap":
        this.store.refresh();
        this.skin = p.skin;
        this.modal("garage");
        break;
      case "bar":
        if (keyboard && this.skin === id && bars[id]!.unlocked(p)) {
          this.equip();
          break;
        }
        this.skin = id;
        this.modal("garage");
        break;
      case "equip":
        this.equip();
        break;
      case "option":
        this.option(button.dataset.option!);
        break;
      case "ghost":
        this.option("ghost");
        break;
      case "sound":
        this.option("muted");
        break;
      case "fullscreen":
        this.fullscreen();
        break;
      case "help":
      case "settings":
        this.modal(cmd);
        break;
      case "launch":
        this.session?.launch();
        break;
      case "recover":
        this.recover();
        break;
      case "pause":
        this.pause();
        break;
      case "resume":
        this.resume();
        break;
      case "restart":
        if (this.tour && this.screen === "results")
          this.cup(this.cupIndex, true);
        else void this.start(this.course);
        break;
      case "tracks":
        this.session?.dispose();
        this.session = undefined;
        this.audio.play("menu");
        this.show("tracks");
        break;
      case "next":
        this.cup(this.cupIndex);
        break;
      case "quit":
        this.from = "pause";
        this.render(
          "confirm",
          confirmDialog(
            "Leave race?",
            "This run won’t count. Completed rounds and records are safe.",
            "home",
            "Leave race",
          ),
          ".primary",
        );
        break;
      case "home":
        this.home();
        break;
    }
  }
  private recover() {
    if (this.session?.phase === "racing") this.session.race.resetLine();
  }
  private equip() {
    if (!bars[this.skin]!.unlocked(this.profile)) return;
    this.profile.skin = this.skin;
    this.save();
    this.show(this.from, this.from === "main" ? selector("soap") : undefined);
    this.toast(bars[this.skin]!.name + " equipped");
  }

  private key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const code = e.code;
    if (code === "Tab") return;
    document.body.classList.remove("touch");
    this.audio.unlock();
    if (code === "Escape") {
      if (!e.repeat) this.back();
      return;
    }
    if (code === "KeyF" || code === "KeyM") {
      if (!e.repeat) {
        if (code === "KeyM") {
          this.option("muted");
          this.toast(this.profile.options.muted ? "Sound off" : "Sound on");
        } else this.fullscreen();
      }
      return;
    }
    if (this.screen === "driving" && this.session) {
      e.preventDefault();
      const session = this.session;
      if (code === "KeyP" && !e.repeat) {
        this.pause();
        return;
      }
      if (
        (code === "KeyW" ||
          code === "ArrowUp" ||
          code === "Enter" ||
          code === "Space") &&
        session.phase === "ready"
      )
        session.launch();
      // Space that chose Resume and is still held isn't the brake.
      const resumed =
        e.repeat && code === "Space" && session.phase === "racing";
      if (driveKeys.has(code) && !resumed) session.driver.key(code, true);
      if (code === "KeyR" && !e.repeat) this.recover();
      if (code === "KeyC" && !e.repeat) {
        this.option("camera");
        const view = this.profile.options.camera;
        this.toast(view === "Soap cam" ? view : view + " camera");
      }
    } else if (code === "KeyP" && this.screen === "pause" && !e.repeat) {
      this.resume();
    } else if (e.repeat && (code === "Enter" || code === "Space"))
      e.preventDefault();
    else if (this.navigation.key(code)) {
      e.preventDefault();
      if (this.screen === "garage" && code.startsWith("Arrow")) {
        const choice =
          this.navigation.root.querySelector<HTMLElement>(".swatch.selected");
        if (choice && this.skin !== Number(choice.dataset.id)) {
          this.skin = Number(choice.dataset.id);
          this.modal("garage");
        }
      }
    }
  }

  /** A finger lands during a race. Buttons act right away, because Safari may
   * send no click while another finger is down. */
  private land(event: PointerEvent, session: Session) {
    const target = event.target as Element;
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    if (button && !button.matches(".launch")) {
      this.act(button);
      return;
    }
    session.launch();
    const hold = holdOf(target);
    if (hold) session.driver.press(event.pointerId, hold);
  }

  private listen() {
    window.addEventListener("keydown", (e) => this.key(e));
    window.addEventListener("keyup", (e) =>
      this.session?.driver.key(e.code, false),
    );
    this.root.addEventListener("click", (e) => {
      const btn = (e.target as Element).closest("button");
      if (btn && this.root.contains(btn)) this.act(btn, e.detail === 0);
    });
    this.root.addEventListener("input", (event) => {
      const range = event.target as HTMLInputElement;
      const id = range.dataset.slider;
      if (id === "music" || id === "effects") {
        this.profile.options[id] = Number(range.value) / 100;
        range.nextElementSibling!.textContent = range.value + "%";
        this.profile.options.muted = false;
        this.audio.volume();
        this.save();
        const toggle = this.navigation.root.querySelector(
          '[data-option="muted"]',
        )!;
        toggle.setAttribute("aria-pressed", "false");
        toggle.querySelector("span")!.textContent = "Off";
      }
    });
    this.root.addEventListener("change", () => this.audio.cue("select"));
    // No click follows a finger. It could hit the pause menu, which opens under
    // it. Safari's magnifier doesn't come up either. A pen still clicks.
    const quiet = (event: Event) => {
      if (document.body.classList.contains("touch")) event.preventDefault();
    };
    this.hud.addEventListener("touchstart", quiet, { passive: false });
    window.addEventListener("pointerdown", (event) => {
      this.audio.unlock();
      const finger = event.pointerType === "touch";
      document.body.classList.toggle("touch", finger);
      if (
        this.screen === "garage" &&
        event.button === 0 &&
        event.target instanceof HTMLElement &&
        event.target.closest(".turntable")
      ) {
        this.drag = {
          pointer: event.pointerId,
          x: event.clientX,
          angle: this.studio.angle,
        };
        event.target.setPointerCapture(event.pointerId);
      }
      if (finger) {
        if (this.screen === "driving" && this.session)
          this.land(event, this.session);
        return;
      }
      if (
        this.screen !== "driving" ||
        (event.target as Element).closest("button:not(.launch)")
      )
        return;
      event.preventDefault();
      if (event.button === 0) this.session?.launch();
      this.session?.driver.pointer(event.buttons, event.clientX / innerWidth);
    });
    window.addEventListener("pointermove", (event) => {
      if (this.drag && this.drag.pointer === event.pointerId) {
        this.studio.angle =
          this.drag.angle - (14 * (event.clientX - this.drag.x)) / innerWidth;
        this.dirty = true;
      }
      if (this.screen !== "driving") return;
      const { pointerId, clientX, clientY } = event;
      if (event.pointerType === "touch") {
        // The event only tells where the finger landed.
        const hold = holdOf(document.elementFromPoint(clientX, clientY));
        if (hold) this.session?.driver.slide(pointerId, hold);
      } else this.session?.driver.pointer(event.buttons, clientX / innerWidth);
    });
    window.addEventListener("pointerup", (event) => {
      this.drag = undefined;
      if (event.pointerType === "touch") {
        // Browsers don't let a finger start the sound before it lifts.
        this.audio.unlock();
        this.session?.driver.lift(event.pointerId);
      } else if (this.screen === "driving")
        this.session?.driver.pointer(event.buttons, event.clientX / innerWidth);
    });
    window.addEventListener("pointercancel", (event) => {
      this.drag = undefined;
      if (event.pointerType === "touch")
        this.session?.driver.lift(event.pointerId);
      else this.session?.driver.clear();
    });
    // Turning a phone takes both hands.
    matchMedia("(orientation: portrait)").addEventListener("change", () => {
      if (
        document.body.classList.contains("touch") &&
        this.session?.phase !== "ready"
      )
        this.pause();
    });
    window.addEventListener("contextmenu", (e) => {
      if (this.screen === "driving") e.preventDefault();
    });
    window.addEventListener("blur", () => {
      this.drag = undefined;
      this.pause();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pause();
      this.audio.volume();
      this.last = performance.now();
      this.dirty = true;
    });
    document.addEventListener("fullscreenchange", () => this.tools());
    window.addEventListener("resize", () => this.resize());
    this.engine.onContextRestoredObservable.add(() => {
      this.dirty = true;
    });
    this.engine.onContextLostObservable.add(() => this.pause());
  }

  private resize() {
    const quality = this.profile.options.quality;
    const density = quality === "High" ? 2 : quality === "Low" ? 0.82 : 1.5;
    const cap = quality === "High" ? 3840 : quality === "Low" ? 1160 : 2250;
    this.scale = Math.min(devicePixelRatio, density, cap / innerWidth);
    this.engine.setHardwareScalingLevel(1 / this.scale);
    this.engine.resize();
    // As in phone.css.
    this.studio.upright = matchMedia(
      "(pointer: coarse) and (max-width: 500px)",
    ).matches;
    this.samples = this.slow = this.stalls = 0;
    this.dirty = true;
  }

  private measure(dt: number) {
    if (this.profile.options.quality !== "Auto") return;
    this.stalls = dt > 1 / 15 ? this.stalls + 1 : 0;
    if (this.scale <= 0.62) return;
    this.samples++;
    if (dt > 0.026) this.slow++;
    // Allow shader compilation spikes. Six consecutive frames under 15 FPS
    // merit a quick fallback instead of waiting for 80 very long frames.
    if (this.samples < 80 && this.stalls < 6) return;
    if (this.slow > 43 || this.stalls >= 6) {
      this.scale = this.stalls >= 6 ? 0.61 : Math.max(0.61, this.scale * 0.82);
      this.engine.setHardwareScalingLevel(1 / this.scale);
      this.dirty = true;
    }
    this.samples = this.slow = this.stalls = 0;
  }

  private frame(now: number) {
    const dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
    this.last = now;
    if (document.hidden) return;
    this.time += dt;
    if (debug) this.engine._drawCalls.fetchNewFrame();
    // Consume the redraw request before stepping the race. Crossing the
    // finish can request a new one for a still podium on the next frame.
    const redraw = this.dirty;
    this.dirty = false;
    if (this.screen === "driving" && this.session) {
      const showBoard = this.session.frame(dt);
      if (this.session.race.player.finish) this.finish(this.session, showBoard);
      this.measure(dt);
    } else if (this.screen !== "loading") {
      if (this.session && this.screen !== "results") {
        // A paused race stands still, but the window can change its shape.
        if (redraw) this.session.draw(0);
      } else {
        const animate =
          this.studio.motion &&
          this.stalls < 6 &&
          (this.screen === "main" ||
            this.screen === "garage" ||
            this.screen === "results");
        if (redraw || animate) {
          // A still scene needs a final draw once nothing is missing.
          if (redraw) this.dirty = !this.studio.ready;
          this.studio.render(this.time, this.screen === "garage");
          if (animate) this.measure(dt);
        }
      }
    }
    if (debug && now - this.lastMeter > 350) {
      this.perf.textContent = `${Math.round(this.engine.getFps())} FPS · ${this.engine._drawCalls.current} draws · ${this.engine.getRenderWidth()}×${this.engine.getRenderHeight()}`;
      this.lastMeter = now;
    }
  }
}
declare global {
  interface Window {
    __ARCADE__?: () => {
      screen: Screen;
      phase?: string;
      elapsed?: number;
      distance?: number;
      offset?: number;
      speed?: number;
      broadside?: number;
      drifts?: number;
      boost?: number;
      lap?: number;
      rank?: number;
      track?: string;
      fov?: number;
      fps: number;
      scale: number;
      draws: number;
      triangles: number;
      studioFrame: number;
    };
  }
}

try {
  new Arcade();
} catch (error) {
  console.error(error);
  document.querySelector("#ui")!.innerHTML =
    `<section class="screen shade"><div class="popup"><h2>Soap Racer</h2><p>Couldn’t start 3D graphics. Enable hardware acceleration in a WebGL browser, then reload the game.</p></div></section>`;
}
