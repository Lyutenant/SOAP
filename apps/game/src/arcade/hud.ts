import { AIR_TIME, TRICK_WINDOW, pose, wrap, type Pose } from "@soap/physics";
import type { Replay } from "./replay";
import type { Driver } from "./controls";
import type { Moment, Obstacle, Race } from "./race";
import { jetOf, rooms, thingOf } from "./rooms";
import type { Options } from "./profile";
import { icon } from "./icons";
import { bars, nextTarget, place, timeText } from "./catalog";
import { round } from "./title";

/** How much of the road the map brightens ahead of the bar, in meters. A road
 * crosses itself so often that only the part ahead can be followed. */
const LIT = 420;

/** The road from above. */
function outline({ loop }: Race) {
  // A point every three metres, about as close as the line is wide.
  const count = Math.round(loop.length / 3);
  return Array.from({ length: count }, (_, i) =>
    loop.sample((i * loop.length) / count, pose()),
  );
}
const corners = (path: Pose[]) =>
  path.map((p) => p.x.toFixed(1) + "," + (-p.z).toFixed(1));

function map(race: Race, path: Pose[]) {
  const xs = path.map((p) => p.x),
    zs = path.map((p) => -p.z);
  const x = Math.min(...xs),
    y = Math.min(...zs);
  const w = Math.max(...xs) - x,
    h = Math.max(...zs) - y;
  const size = Math.max(w, h);
  const r = size / 35;
  const line = `M${corners(path).join(" ")} Z`;
  const start = path[0]!;
  const lit = (color: string, width: number) =>
    `<polyline class="lit" fill="none" stroke="${color}" stroke-width="${r * width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<svg class="map" viewBox="${x - r * 2} ${y - r * 2} ${w + r * 4} ${h + r * 4}" aria-label="Circuit map">
    <path d="${line}" fill="none" stroke="#062360b0" stroke-width="${r * 2.5}" stroke-linejoin="round"/>
    <path d="${line}" fill="none" stroke="#7f9fc9" stroke-width="${r * 0.8}" stroke-linejoin="round"/>
    ${lit("#062360", 2.3) + lit("#ffffff", 1.3)}
    <rect transform="translate(${start.x} ${-start.z}) rotate(${(start.yaw * 180) / Math.PI})" x="${-r * 1.43}" y="${-r * 0.48}" width="${r * 2.86}" height="${r * 0.96}" fill="#1b224a"/>
    ${[...race.field]
      .reverse()
      .map(
        (racer) =>
          `<circle class="pin" r="${r * (racer === race.player ? 1.465 : 0.82)}" fill="${racer === race.player ? "#ffda09" : "#" + bars[racer.skin]!.livery.body.toString(16).padStart(6, "0")}" stroke="#061c5a" stroke-width="${0.46 * r}"/>`,
      )
      .join("")}
  </svg>`;
}
/** Tips about what's ahead come this many meters before it. */
const TIP_AHEAD = 130;
const goDuration = 0.72;
const messages: Partial<Record<Moment, string>> = {
  pickup: "+1 Boost",
  jump: "Air time!",
  trick: "Roll boost!",
  turbo: "Boost!",
  reset: "Back on track!",
  finish: "Finish!",
};

/** What to press, for each way to play. */
const words = {
  keys: {
    steer: "",
    brake: "Hold Space to brake, and steer to throw it sideways",
    press: "Press Space",
    roll: "Space to roll!",
    boost: "Tap Shift to spend a boost",
  },
  mouse: {
    steer: "Hold the left mouse button to steer",
    brake:
      "Hold the right mouse button to brake, and steer to throw it sideways",
    press: "Press the right mouse button",
    roll: "Right click to roll!",
    boost: "Click the wheel to boost",
  },
  touch: {
    steer: "Hold the left or right side to steer",
    brake: "Steer, then slide down to Brake to throw it sideways",
    press: "Tap Brake",
    roll: "Tap Brake to roll!",
    boost: "Tap Boost to spend one",
  },
};

const mark = (name: string) => `<span class="${name}"></span>`;
export class HUD {
  private time;
  private split;
  private lapSplit;
  private lastSplit = "";
  private lap;
  private rank;
  private speed;
  private pins;
  private lit;
  private road;
  private lastLit = -1;
  private boosts;
  private countdown;
  private message;
  private hint;
  private mouse;
  /** Whether the player has steered with a finger. */
  private steered = false;
  private point = pose();
  private messageEnd = 0;
  private messageQueued = false;
  private lastLap = 0;
  private lastPosition = 0;
  private lastCount = "";
  private currentHint = "";
  private lastSpeed = -1;
  private lastBoost = -1;
  private hold;
  constructor(
    readonly root: HTMLElement,
    private race: Race,
    previous: number | undefined,
    label: string,
    private rival: Replay | null,
  ) {
    const path = outline(race);
    this.road = corners(path);
    const target = race.solo ? nextTarget(race.track, previous) : "";
    root.innerHTML = `
      <div class="side left" data-hold="left"><span>Steer</span>${icon("next")}</div>
      <div class="side right" data-hold="right"><span>Steer</span>${icon("next")}</div>
      <div class="brake" data-hold="brake"><span>Brake</span><span>Brake</span></div>
      <div class="speed-lines" aria-hidden="true"></div>
      <div class="place">
        ${race.solo ? "" : mark("rank")}
        <div class="lap-tag">${icon("race")}${mark("lap")}</div>
        ${target ? `<div class="trial-target">${icon("trophy")}${target}</div>` : ""}
        <div class="lap-split" hidden></div>
      </div>
      <div class="timing"><div><div class="race-clock">${icon("timer")}${mark("time")}</div>
        ${previous ? `<span class="pb">Best ${timeText(previous)}</span>` : ""}<div class="split" hidden></div></div>
        ${round("recover", "Return to center", "refresh")}${round("pause", "Pause (Esc)", "pause")}
      </div>
      ${map(race, path)}
      <div class="dial">
        <div class="tow">${icon("fast")}Passing mode</div>
        <div class="velocity">${mark("speed")}<small>km/h</small></div>
        <div class="power">${icon("bolt").repeat(3)}</div>
        <div class="boost-prompt"><kbd>Shift</kbd> Boost</div>
      </div>
      <button type="button" class="boost" data-hold="boost"><span>${icon("bolt").repeat(3)}</span>Boost</button>
      <div class="event" aria-live="polite"></div>
      <div class="instruction"></div>
      <div class="pointer"><i></i></div>
      <div class="countdown"></div>
      <div class="grid-intro">
        <div class="grid-description"><span class="eyebrow">${label}</span><h2>${race.track.title}</h2></div>
        <button data-action="launch" class="action primary launch"><span class="by-keys">Press Space to start</span><span class="by-touch">Tap to start</span>${icon("fast")}</button>
        <div class="first-tips"><span><kbd>A</kbd><kbd>D</kbd> Steer</span><span><kbd>Space</kbd> Brake</span><span><kbd>Shift</kbd> Boost</span></div>
      </div>`;
    const get = (name: string) => root.querySelector<HTMLElement>("." + name)!;
    this.countdown = get("countdown");
    this.split = get("split");
    this.lapSplit = get("lap-split");
    this.time = get("time");
    this.rank = get("rank");
    this.lap = get("lap");
    this.speed = get("speed");
    this.pins = root.querySelectorAll<SVGCircleElement>(".pin");
    this.lit = root.querySelectorAll<SVGPolylineElement>(".lit");
    this.boosts = root.querySelectorAll<SVGElement>(
      ":is(.power, .boost) .bolt",
    );
    this.message = get("event");
    this.mouse = get("pointer");
    this.hint = get("instruction");
    this.hold = get("grid-intro");
    root.className = "hud waiting";
  }
  count(phase: "ready" | "countdown" | "go", value = "") {
    if (phase === "go" && this.race.elapsed < goDuration) value = "Go!";
    this.hold.hidden = phase !== "ready";
    this.root.classList.toggle("waiting", phase !== "go");
    if (value === this.lastCount) return;
    this.lastCount = value;
    this.countdown.textContent = value;
    if (value) this.animate(this.countdown);
  }
  private animate(el: HTMLElement) {
    el.getAnimations().forEach((anim) => anim.cancel());
    if (!document.body.classList.contains("calm")) {
      el.animate(
        [
          { scale: 1.58, opacity: 0.01 },
          { scale: 0.95, opacity: 1, offset: 0.69 },
          { scale: 1 },
        ],
        { duration: 266, easing: "ease-out" },
      );
    }
  }
  private words(event: Moment, thing?: Obstacle) {
    const { race } = this;
    const { room, laps } = race.track;
    if (event === "lap")
      return race.lap === laps ? "Final lap!" : "Lap " + race.lap;
    if (thing && event !== "pickup")
      return thingOf(room, thing, race.features).word;
    return messages[event];
  }
  announce(event: Moment, thing?: Obstacle) {
    const text = this.words(event, thing);
    if (!text) return;
    this.message.textContent = text;
    this.message.classList.toggle(
      "oops",
      event === "hit" || event === "sticky",
    );
    // A boost on the launch tick gets its own moment after the Go prompt.
    this.messageEnd =
      Math.max(goDuration, this.race.elapsed) + (event === "lap" ? 1.26 : 0.78);
    this.messageQueued = true;
  }
  /** Brightens the road ahead on the map. */
  private light(distance: number) {
    const { road, lit, race } = this;
    const { length } = race.loop;
    const from = Math.floor((wrap(distance, length) / length) * road.length);
    if (from === this.lastLit) return;
    this.lastLit = from;
    const count = Math.round((LIT / length) * road.length);
    const points = Array.from(
      { length: count },
      (_, i) => road[(from + i) % road.length],
    ).join(" ");
    for (const line of lit) line.setAttribute("points", points);
  }
  /** What to do about the next thing on the road, the first time it comes up. */
  private tip(press: string) {
    const { loop, features, player, solo, elapsed, track } = this.race;
    const { spills, pads } = rooms[track.room];
    const { distance } = player.bar;
    const { path, jets, leaps } = loop;
    const near = (at: number) => at > distance && at - distance < TIP_AHEAD;
    /** One of the first few things of these kinds, if it's just ahead. */
    const next = (few: number, ...kinds: Obstacle["kind"][]) =>
      features
        .filter((f) => kinds.includes(f.kind))
        .slice(0, few)
        .find((f) => near(f.at));
    const jet = path.find(distance, jets);
    if (jet) return jetOf(track.room, jets.indexOf(jet)).tip;
    if (
      loop.canRoll(player.bar) ||
      leaps.some(([edge]) => near(path.marks[edge]!))
    )
      return press + " in the air to roll";
    if (path.find(distance, leaps)) return "";
    if (next(1, "ramp")) return press + " in the air to roll";
    // Spills and pads take turns, so the first few are one of each.
    const thing =
      next(spills.length, "sticky") ??
      next(pads.length, "pad") ??
      next(1, "block", "sweep");
    if (thing) return thingOf(track.room, thing, features).tip;
    if (!solo && elapsed > 13.5 && elapsed < 19)
      return "Follow another soap's rainbow mark to speed up and pass";
    return undefined;
  }
  update(driver: Driver, options: Options) {
    const { race } = this;
    const me = race.player.bar;
    const seconds = race.elapsed;
    const pos = race.position;
    this.time.textContent = timeText(race.player.finish || seconds);
    if (this.rival) {
      this.split.hidden = !options.ghost || seconds < 0.5;
      const diff = seconds - this.rival.timeAt(me.distance);
      const gap = (diff < 0 ? "−" : "+") + Math.abs(diff).toFixed(2) + " s";
      if (!this.split.hidden && gap !== this.lastSplit) {
        this.split.textContent = gap;
        this.split.classList.toggle("ahead", diff <= 0);
        this.lastSplit = gap;
      }
    }
    if (this.lastPosition !== pos && this.rank) {
      this.rank.innerHTML = `<b>${pos}</b>${place(pos).slice(1)}<small>/ ${race.field.length}</small>`;
      this.lastPosition = pos;
      this.animate(this.rank);
    }
    if (this.lastLap !== race.lap) {
      this.lap.textContent = "Lap " + race.lap + " / " + race.track.laps;
      this.lastLap = race.lap;
      if (this.lastLap > 1)
        this.lapSplit.textContent = timeText(
          race.player.lapTimes[this.lastLap - 2]!,
        );
    }
    this.lapSplit.hidden =
      this.lastLap <= 1 || seconds > race.player.lapStart + 3.2;
    const speed = Math.round(me.speed * 3.6);
    if (speed !== this.lastSpeed) {
      this.lastSpeed = speed;
      this.speed.textContent = String(speed);
    }
    if (me.boosts !== this.lastBoost) {
      this.lastBoost = me.boosts;
      this.boosts.forEach((el, i) =>
        el.classList.toggle("filled", i % 3 < me.boosts),
      );
    }
    this.root.classList.toggle("surge", me.turbo > 0 && !race.player.finish);
    this.root.classList.toggle("towed", race.towed);
    this.root.classList.toggle("flag", !!race.player.finish);
    this.pins.forEach((dot, i) => {
      const r = race.field[race.field.length - 1 - i]!;
      const q = race.loop.sample(r.bar.distance, this.point);
      dot.setAttribute("cx", String(q.x));
      dot.setAttribute("cy", String(-q.z));
    });
    this.light(me.distance);
    this.message.hidden = this.lastCount !== "" || this.messageEnd <= seconds;
    if (this.messageQueued && !this.message.hidden) {
      this.animate(this.message);
      this.messageQueued = false;
    }
    this.mouse.hidden = !driver.mouse;
    if (driver.mouse)
      this.mouse.style.setProperty("--steer", String(driver.position));
    this.root.classList.toggle("braking", driver.braking);
    this.root.classList.toggle("to-left", driver.way < 0);
    this.root.classList.toggle("to-right", driver.way > 0);
    this.steered ||= seconds > 0 && driver.way !== 0;
    let hint = "";
    const say = document.body.classList.contains("touch")
      ? words.touch
      : driver.byMouse
        ? words.mouse
        : words.keys;
    if (options.hints && seconds > 1.1 && seconds < 13 && !driver.braking) {
      if (!race.player.drifts && seconds < 10)
        hint = driver.spent
          ? "Let go of the brake, then hold it to slow down"
          : say.steer && !driver.mouse && !this.steered
            ? say.steer
            : say.brake;
      else if (me.boosts > 0) hint = say.boost;
    }
    if (me.flight)
      hint =
        options.hints && me.flight > AIR_TIME - TRICK_WINDOW && !me.trickStart
          ? say.roll
          : "";
    // Once is enough, so only on the first lap. The keys are shown first.
    if (options.hints && race.lap === 1 && this.hold.hidden)
      hint = this.tip(say.press) ?? hint;
    if (driver.rear && seconds > 0) hint = "Rear view";
    if (this.currentHint !== hint) {
      this.hint.textContent = hint;
      this.currentHint = hint;
    }
  }
}
