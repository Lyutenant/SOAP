import {
  AIR_TIME,
  TRICK_WINDOW,
  pose,
  MINI_CHARGE,
  FULL_CHARGE,
} from "@soap/physics";
import type { Replay } from "./replay";
import type { Driver } from "./controls";
import type { Race, Moment } from "./race";
import type { Options } from "./profile";
import { icon } from "./icons";
import { bars, nextTarget, place, timeText } from "./catalog";
import { round } from "./title";

function map(race: Race) {
  const path = race.loop.path;
  const xs = path.map((p) => p.x),
    zs = path.map((p) => -p.z);
  const x = Math.min(...xs),
    y = Math.min(...zs);
  const w = Math.max(...xs) - x,
    h = Math.max(...zs) - y;
  const size = Math.max(w, h);
  const r = size / 35;
  const points = path
    .filter((_, i) => i % 6 === 0)
    .map((p) => p.x.toFixed(1) + "," + (-p.z).toFixed(1))
    .join(" ");
  const line = `M${points} Z`;
  return `<svg class="map" viewBox="${x - r * 2} ${y - r * 2} ${w + r * 4} ${h + r * 4}" aria-label="Circuit map">
    <path d="${line}" fill="none" stroke="#062360b0" stroke-width="${r * 2.5}" stroke-linejoin="round"/>
    <path d="${line}" fill="none" stroke="#eeffff" stroke-width="${r * 1.18}" stroke-linejoin="round"/>
    <rect x="${-r * 1.43}" y="${-r * 0.48}" width="${r * 2.86}" height="${r * 0.96}" fill="#1b224a"/>
    ${[...race.field]
      .reverse()
      .map(
        (racer) =>
          `<circle class="pin" r="${r * (racer === race.player ? 1.465 : 0.82)}" fill="${racer === race.player ? "#ffda09" : "#" + bars[racer.skin]!.livery.body.toString(16).padStart(6, "0")}" stroke="#061c5a" stroke-width="${0.46 * r}"/>`,
      )
      .join("")}
  </svg>`;
}
const crash = {
  bath: "Quack!",
  kitchen: "Splat!",
  office: "Clack!",
  laundry: "Pop!",
  toys: "Boing!",
  arcade: "Bzzt!",
};
const goDuration = 0.72;
const messages: Partial<Record<Moment, string>> = {
  sticky: "Sticky!",
  pad: "Go go go!",
  pickup: "+1 Boost",
  jump: "Air time!",
  trick: "Roll boost!",
  drift: "Drift boost!",
  super: "Super drift!",
  turbo: "Boost!",
  reset: "Back on track!",
  finish: "Finish!",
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
  private boosts;
  private drift;
  private countdown;
  private message;
  private hint;
  private mouse;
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
    const target = race.solo ? nextTarget(race.track, previous) : "";
    root.innerHTML = `
      <div class="speed-lines" aria-hidden="true"></div>
      <div class="place">
        ${race.solo ? "" : mark("rank")}
        <div class="lap-tag">${icon("race")}${mark("lap")}</div>
        ${target ? `<div class="trial-target">${icon("trophy")}${target}</div>` : ""}
        <div class="lap-split" hidden></div>
      </div>
      <div class="timing"><div><div class="race-clock">${icon("timer")}${mark("time")}</div>
        ${previous ? `<span class="pb">Best ${timeText(previous)}</span>` : ""}<div class="split" hidden></div></div>
        ${round("pause", "Pause (Esc)", "pause")}
      </div>
      ${map(race)}
      <div class="dial">
        <div class="velocity">${mark("speed")}<small>km/h</small></div>
        <div class="power">${icon("bolt").repeat(3)}</div>
        <div class="boost-prompt"><kbd>Shift</kbd> Boost</div>
      </div>
      <div class="drift-meter"><b></b><span>Drift</span></div>
      <div class="event" aria-live="polite"></div>
      <div class="instruction"></div>
      <div class="pointer"><i></i></div>
      <div class="countdown"></div>
      <div class="grid-intro">
        <div class="grid-description"><span class="eyebrow">${label}</span><h2>${race.track.title}</h2></div>
        <button data-action="launch" class="action primary launch">Hold W to start ${icon("fast")}</button>
        <div class="first-tips"><span><kbd>A</kbd><kbd>D</kbd> Steer</span><span><kbd>Space</kbd> Drift</span><span><kbd>Shift</kbd> Boost</span></div>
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
    this.boosts = root.querySelectorAll<SVGElement>(".power .bolt");
    this.drift = get("drift-meter");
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
  announce(event: Moment) {
    const text =
      event === "lap"
        ? this.race.lap === this.race.track.laps
          ? "Final lap!"
          : "Lap " + this.race.lap
        : event === "hit"
          ? crash[this.race.track.room]
          : messages[event];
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
        el.classList.toggle("filled", i < me.boosts),
      );
    }
    this.root.classList.toggle("surge", me.turbo > 0 && !race.player.finish);
    this.root.classList.toggle("flag", !!race.player.finish);
    this.pins.forEach((dot, i) => {
      const r = race.field[race.field.length - 1 - i]!;
      const q = race.loop.sample(r.bar.distance, this.point);
      dot.setAttribute("cx", String(q.x));
      dot.setAttribute("cy", String(-q.z));
    });
    this.drift.hidden = !me.drifting;
    if (me.drifting) {
      this.drift.style.setProperty("--charge", String(me.charge / FULL_CHARGE));
      this.drift.classList.toggle("blue", me.charge >= MINI_CHARGE);
      this.drift.classList.toggle("gold", me.charge >= FULL_CHARGE);
    }
    this.message.hidden = this.lastCount !== "" || this.messageEnd <= seconds;
    if (this.messageQueued && !this.message.hidden) {
      this.animate(this.message);
      this.messageQueued = false;
    }
    this.mouse.hidden = !driver.mouse;
    if (driver.mouse)
      this.mouse.style.setProperty("--steer", String(driver.position));
    let hint = "";
    if (options.hints && seconds > 1.1 && seconds < 13 && !me.drifting) {
      if (me.speed < 21 && !options.cruise && !driver.mouse)
        hint = "Hold W to accelerate";
      else if (seconds < 6.3)
        hint = driver.mouse
          ? "Hold right click to drift"
          : "Hold Space as you turn to drift";
      else if (me.boosts > 0)
        hint = driver.mouse
          ? "Click the wheel to boost"
          : "Tap Shift to spend a boost";
    }
    if (me.drifting && me.charge >= MINI_CHARGE) hint = "Release to boost!";
    if (me.flight)
      hint =
        options.hints && me.flight > AIR_TIME - TRICK_WINDOW && !me.trickStart
          ? driver.mouse
            ? "Right click to roll!"
            : "Space to roll!"
          : "";
    if (driver.rear && seconds > 0) hint = "Rear view";
    if (this.currentHint !== hint) {
      this.hint.textContent = hint;
      this.currentHint = hint;
    }
  }
}
