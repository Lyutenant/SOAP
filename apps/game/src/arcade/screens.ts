import type { Circuit } from "@soap/track-schema";
import {
  bars,
  courses,
  cups,
  difficulties,
  medal,
  medals,
  nextTarget,
  timeText,
  place,
  points,
  triedCircuits,
  type Mode,
} from "./catalog";
import { icon, type Icon } from "./icons";
import { rooms } from "./rooms";
import { round } from "./title";
import { standings, type Award, type Profile, type Tour } from "./profile";
import type { Race } from "./race";

const photo = (track: Circuit) =>
  new URL(`./photos/${track.id}.webp`, import.meta.url).href;
const color = (hex: number) => "#" + hex.toString(16).padStart(6, "0");
const names = { race: "Quick Race", trophy: "Grand Prix", timer: "Time Trial" };
export function badge(i: number) {
  const { body, stripe } = bars[i]!.livery;
  return `<span class="bar-badge" aria-hidden="true" style="--bar:${color(body)};--stripe:${color(stripe)}"><i></i></span>`;
}
function heading(title: string, extra = "") {
  return `<header>${round("back", "Back", "back")}<h2>${title}</h2>${extra}</header>`;
}
function placement(rank: number | undefined) {
  if (!rank) return "";
  const medal = medals[rank - 1];
  return `<span class="placement ${medal ?? ""}">${medal ? icon("trophy") : "Best"} ${place(rank)}</span>`;
}
function difficulty(p: Profile) {
  return `<div class="difficulty" role="group" aria-label="Opponent difficulty">Rivals
    <div class="segments">${difficulties.map((d, i) => `<button aria-pressed="${p.difficulty === d}" data-action="level" data-id="${i}">${d}</button>`).join("")}</div></div>`;
}
export function action(
  cmd: string,
  label: string,
  glyph: Icon = "fast",
  primary = false,
) {
  return `<button data-action="${cmd}" class="action${primary ? " primary" : ""}">${icon(glyph)}${label}</button>`;
}
function footer(p: Profile, info: string) {
  return `<footer><button class="equip" data-action="soap" title="Garage">${badge(p.skin)}${bars[p.skin]!.name}${icon("next")}</button>
    <span class="caption">${info}</span><span class="nav-hints"><kbd>Enter</kbd> Select</span></footer>`;
}
export function trackPicker(p: Profile, mode: Mode) {
  const trial = mode === "timer";
  return `<section class="screen shade"><div class="chooser">
    ${heading(names[mode], trial ? `<button class="guide" data-action="ghost">${icon("ghost")} Ghost ${p.options.ghost ? "on" : "off"}</button>` : difficulty(p))}
    <div class="courses">${courses
      .map((track, i) => {
        const best = (trial ? p.trials : p.records)[track.id];
        const prize = trial && medal(track, best);
        const rank = p.placings[p.difficulty][track.id];
        return `<button class="course" data-action="track" data-id="${i}">
        <img src="${photo(track)}" alt="" draggable="false">
        <span class="index">0${i + 1}</span>
        ${trial ? `<span class="target">${prize ? `<span class="${prize}">${icon("trophy")} ${prize}</span>` : ""}${nextTarget(track, best)}</span>` : ""}
        ${!trial && rank ? `<span class="target">${p.difficulty} ${placement(rank)}</span>` : ""}
        <div class="track-label"><strong>${track.title}</strong>
        <span>${best ? `${icon("timer")}${timeText(best)}` : `${track.laps} laps`}</span></div>
      </button>`;
      })
      .join("")}</div>
    ${footer(p, trial ? "Beat your ghost and earn a medal." : "Beat five rivals to the flag.")}
  </div></section>`;
}
export function cupPicker(p: Profile) {
  return `<section class="screen shade"><div class="chooser">
    ${heading("Grand Prix", difficulty(p))}
    <div class="cups">${cups
      .map((cup, i) => {
        const resume = p.tour?.cup === cup.name;
        const level = resume ? p.tour!.difficulty : p.difficulty;
        const best = p.placings[level][cup.name];
        return `<button class="cup" data-action="cup" data-id="${i}">
        <div class="cup-title">${icon("trophy")} ${cup.name} ${best ? `<span class="cup-place">${level} ${placement(best)}</span>` : ""}</div>
        ${cup.tracks.map((track) => `<div class="round-shot"><img src="${photo(track)}" alt="" draggable="false"><span>${track.title}</span></div>`).join("")}
        <div class="cup-start">${resume ? `Resume round ${p.tour!.round + 1} · ${p.tour!.difficulty}` : "Start cup"}${icon("fast")}</div>
      </button>`;
      })
      .join("")}</div>
    ${footer(p, "Three races. Most points wins. Ties go to the better final finish.")}
    ${p.tour ? `<button class="restart-tour" data-action="abandon">${icon("refresh")} Reset saved cup</button>` : ""}
  </div></section>`;
}

export function garage(p: Profile, i: number) {
  const b = bars[i]!;
  const available = b.unlocked(p);
  const progress = [0, 0, 0, p.bubbles, p.drifts, 0, triedCircuits(p), 0][i]!;
  const total = [0, 0, 0, 15, 10, 0, 3, 0][i]!;
  const counter = total ? `<small>${progress} / ${total}</small>` : "";
  const stat = (label: string, value: number) =>
    `<div class="stat"><span>${label}</span><i><b style="width:${value * 100}%"></b></i></div>`;
  return `<section class="screen garage">
    <div class="locker">
      ${heading("Garage", `<span class="tally">${bars.filter((b) => b.unlocked(p)).length} / ${bars.length}</span>`)}
      <div class="collection">${bars
        .map(
          (
            bar,
            j,
          ) => `<button aria-label="${bar.name}" aria-pressed="${i === j}" data-action="bar" data-id="${j}" class="swatch" title="${bar.name}">
        ${badge(j)}${!bar.unlocked(p) ? icon("lock") : j === p.skin ? icon("check") : ""}
      </button>`,
        )
        .join("")}</div>
      <article class="stats">
        <h3>${b.name}</h3>
        ${stat("Speed", (b.handling.speed - 25) / 7.5)}
        ${stat("Grip", b.handling.grip / 1.32)}
        ${stat("Boost", b.handling.burst / 1.33)}
      </article>
      ${available ? action("equip", p.skin === i ? "Equipped" : "Equip soap", "check", true) : `<div class="locked">${icon("lock")}${b.goal}${counter}</div>`}
    </div>
    <div class="turntable"><span>${icon("refresh")} Drag to rotate</span></div>
  </section>`;
}
export function help(touch: boolean) {
  const row = (keys: string[], desc: string) =>
    `<div class="binding"><span>${keys.map((k) => `<kbd>${k}</kbd>`).join("")}</span>${desc}</div>`;
  const rows = touch
    ? [
        row(["Left", "Right"], "Hold to steer"),
        row(["Bottom"], "Brake, or roll in the air"),
        row(["Boost"], "Spend a boost"),
        row([icon("refresh")], "Return to center"),
        row([icon("pause")], "Pause, or switch camera in Settings"),
      ]
    : [
        row(["A", "D", "←", "→"], "Steer"),
        row(["Space", "S", "↓"], "Brake, or roll in the air"),
        row(["Shift"], "Spend a boost"),
        row(["R"], "Return to center"),
        row(["C"], "Switch camera"),
        row(["Q"], "Hold to look back"),
        row(["Esc"], "Pause"),
      ];
  const hold = touch ? "Hold the bottom of the screen" : "Hold Space";
  const press = touch ? "Tap there" : "Press Space";
  return `<section class="screen shade"><div class="manual">
    ${heading("How to play")}
    <div class="instructions">
      <div class="bindings">
        ${rows.join("")}
      </div>
      <div class="lessons">
        <article>${icon("race")}<div><h3>Slide into turns</h3><p>A bar of soap has no front, and it speeds up by itself. End-on it runs fast. Sideways it slows down and digs in.</p></div></article>
        <article>${icon("fast")}<div><h3>Follow and pass</h3><p>A soap's rainbow mark lasts a second and pulls along whoever follows. Running water and paper rollers carry you on too. Spills slow you down.</p></div></article>
        <article>${icon("bolt")}<div><h3>Brake, roll and boost</h3><p>${hold} to slow down. Steer as well to throw the bar sideways, which brakes harder. ${press} over a gap to roll and boost on landing. Collect lightning bubbles to boost${touch ? "" : " with Shift"}.</p></div></article>
        <article>${icon("keys")}<div>${
          touch
            ? "<h3>One thumb or two</h3><p>Hold the left or right side of the screen to steer. Slide down to the bottom, and the bar brakes while it goes on steering. Turning the phone pauses the race.</p>"
            : "<h3>Prefer a mouse?</h3><p>Hold the left button to steer toward the pointer. Hold the right button to brake, and press it in the air to roll. Click the wheel to boost.</p>"
        }</div></article>
      </div>
    </div>
    ${action("back", "Got it", "check", true)}
  </div></section>`;
}

export function settings(p: Profile) {
  const o = p.options;
  const range = (id: "music" | "effects", label: string) =>
    `<label>${label}<input type="range" data-slider="${id}" aria-label="${label}" min="0" max="100" value="${Math.round(o[id] * 100)}"><output>${Math.round(o[id] * 100)}%</output></label>`;
  const toggle = (key: keyof typeof o, label: string, text?: string) =>
    `<button data-action="option" data-option="${key}" ${typeof o[key] === "boolean" ? `aria-pressed="${o[key]}"` : ""}>${label}<span>${text ?? (o[key] ? "On" : "Off")}</span></button>`;
  return `<section class="screen shade"><div class="settings">
    ${heading("Settings")}
    <div class="options">
      ${range("music", "Music")}${range("effects", "Effects")}
      ${toggle("muted", "Mute all")}
      ${toggle("quality", "Resolution", o.quality)}
      ${toggle("camera", "Camera", o.camera)}
      ${toggle("calm", "Reduced motion")}
      ${toggle("hints", "Driving tips")}
      ${toggle("ghost", "Time trial ghost")}
    </div>
    ${action("back", "Done", "check", true)}
  </div></section>`;
}
export function pause(track: Circuit, canRestart: boolean) {
  return `<section class="screen shade"><div class="popup">
    <span class="eyebrow">${track.title}</span><h2>Paused</h2>
    ${action("resume", "Resume", "start", true)}
    ${canRestart ? action("restart", "Restart race", "refresh") : ""}
    ${action("help", "How to play", "keys")}${action("settings", "Settings", "gear")}
    ${action("quit", "Leave race", "home")}
  </div></section>`;
}
export function confirmDialog(
  heading: string,
  message: string,
  cmd: string,
  label: string,
) {
  return `<section class="screen shade"><div class="popup confirm">
    <h2>${heading}</h2><p>${message}</p>
    ${action("back", "Cancel", "back", true)}
    ${action(cmd, label, cmd === "home" ? "home" : "refresh")}
  </div></section>`;
}

export function loading(track: Circuit) {
  return `<div class="screen loading">
    <img src="${photo(track)}" alt="">
    <div><span class="eyebrow">${rooms[track.room].title}</span>
    <h2>${track.title}</h2><div class="loader"></div></div>
  </div>`;
}

function confetti() {
  const colors = ["#ffda13", "#18f4f6", "#ff598c", "#fcffff", "#85fc86"];
  const pieces = Array.from({ length: 66 }, (_, i) => {
    const x = (i * 53) % 101;
    const delay = ((i * 73) % 181) / 100;
    const dx = ((i * 41) % 24) - 12;
    const duration = 2.35 + ((i * 31) % 19) * 0.07;
    return `<i style="left:${x}%;background:${colors[i % 5]};--sway:${dx}vw;animation-duration:${duration}s;animation-delay:${delay}s"></i>`;
  });
  return `<div class="confetti" aria-hidden="true">${pieces.join("")}</div>`;
}
export function results(race: Race, award: Award, tour: Tour | null) {
  const win = race.position === 1;
  const done = tour && tour.round === 3;
  const king = tour ? standings(tour).indexOf(0) === 0 : false;
  const trial = race.solo;
  const heading = done
    ? king
      ? "Cup champion!"
      : "Cup complete"
    : trial
      ? award.best
        ? "New record!"
        : "Time trial"
      : win
        ? "Victory!"
        : "Race complete";
  const title = tour
    ? `${tour.cup} · ${tour.difficulty} · Round ${tour.round} of 3`
    : trial
      ? race.track.title
      : `${race.track.title} · ${race.difficulty}`;
  const unlock = award.unlocks.length
    ? `<div class="unlock">${icon("star")}Unlocked ${award.unlocks.map((b) => b.name).join(" + ")}</div>`
    : "";
  const count = (n: number, name: string) =>
    n + " " + name + (n === 1 ? "" : "s");
  const fastest = Math.min(...race.player.lapTimes);
  const prize = trial && medal(race.track, race.player.finish);
  const targets = trial
    ? `<div class="targets">${medals.map((name, i) => `<span class="${name}">${icon("trophy")} ${timeText(race.track.targets[i]!)}</span>`).join("")}</div>`
    : "";
  const celebrate = done ? king : trial ? award.best : win;
  const list = trial
    ? race.player.lapTimes
        .map(
          (time, i) =>
            `<li class="${time === fastest ? "you" : ""}"><span>Lap ${i + 1}</span>${time === fastest ? "<small>Fastest</small>" : ""}<b>${timeText(time)}</b></li>`,
        )
        .join("")
    : (tour ? standings(tour).map((j) => race.field[j]!) : race.order)
        .map(
          (r, i) => `
      <li class="${r === race.player ? "you" : ""}"><strong>${i + 1}</strong>${badge(r.skin)}<span>${r === race.player ? "You" : bars[r.skin]!.name}</span>
        ${tour ? `<small>+${points[race.order.indexOf(r)]}</small><b>${tour.scores[r.grid]} ${tour.scores[r.grid] === 1 ? "pt" : "pts"}</b>` : `<b>${r.finish ? timeText(r.finish) : `−${Math.ceil(race.finishLine - r.bar.distance)} m`}</b>`}
      </li>`,
        )
        .join("");
  return `<section class="screen ceremony">${celebrate ? confetti() : ""}<div class="finish">
    <div class="result-board">
    <span class="eyebrow">${title}</span>
    <h2>${heading}</h2>
    <div class="summary">
      <div class="result-hero">
        ${trial ? (prize ? `<div class="trial-medal ${prize}">${icon("trophy")}${prize}</div>` : icon("timer")) : `<div class="big-place">${place(done ? standings(tour).indexOf(0) + 1 : race.position)}</div>`}
        <strong>${timeText(race.player.finish)}</strong>
        <span>${award.best ? "Personal best" : `Best ${timeText(award.previous)}`}</span>
        <div class="stat-line">${icon("bolt")}${count(race.player.pickups, "bubble")} · ${count(race.player.drifts, "throw")} · ${count(race.player.tricks, "roll")}</div>
      </div>
      <div class="ranking"><h3>${tour ? "Cup standings" : trial ? "Lap times" : "Finish order"}</h3><ol>${list}</ol>${targets}</div>
    </div>
    </div><div class="result-controls">${unlock}
    <div class="actions">
      ${tour && !done ? action("next", "Next race", "fast", true) : action("restart", tour ? "Race cup again" : "Race again", "refresh", true)}
      ${!tour ? action("tracks", "Change track", "race") : ""}
      ${action("home", "Main menu", "home")}
    </div></div>
  </div></section>`;
}
