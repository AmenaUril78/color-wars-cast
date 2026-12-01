// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// Rules (specs/module-6/spec.md section 1): the energy tag first, at most 60
// words, both players named, the score only when update.showScore, the swing
// with its number, no spoilers before the final.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

const MAX_WORDS = 60;

const wordCount = (text: string) =>
  text.trim().split(/\s+/).filter(Boolean).length;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Pick one of several phrasings, rotating with the line number. */
const pick = (line: number, options: string[]) =>
  options[Math.abs(line) % options.length];

function describeStanding(
  name: string,
  side: Side,
  standing: Standing | null,
): string {
  if (!standing) return `${name} takes ${side}, with no record yet.`;
  const record = `${standing.w}-${standing.d}-${standing.l}`;
  return `Seed ${standing.rank} ${name} (${record}, ${plural(standing.points, "point")}) takes ${side}.`;
}

/** How many squares a side gained since the last update, in words. */
function gainWords(name: string, n: number): string {
  if (n > 0) return `${name} added ${plural(n, "square")}`;
  if (n < 0) return `${name} gave up ${plural(-n, "square")}`;
  return `${name} stood still`;
}

/** The official result in words. Only "final" and "postgame" may use it. */
function resultWords(state: LiveState): string {
  const result = state.result;
  if (!result || result.winner === null) return "The result is in.";
  if (result.winner === "draw")
    return `It ends in a draw between ${state.red} and ${state.blue}.`;
  const loser = result.winner === "red" ? "blue" : "red";
  const territory = result.territory
    ? `, ${result.territory[result.winner]} to ${result.territory[loser]} in territory`
    : "";
  return `${state[result.winner]} wins${territory}.`;
}

function pregame(update: LiveUpdate, state: LiveState): string[] {
  const reds = describeStanding(state.red, "red", state.stakes.red);
  const blues = describeStanding(state.blue, "blue", state.stakes.blue);
  return [
    pick(update.line, [
      `${reds} ${blues}`,
      `Tonight it is ${state.red} against ${state.blue}. ${reds} ${blues}`,
    ]),
  ];
}

function start(update: LiveUpdate, state: LiveState): string[] {
  return [
    pick(update.line, [
      `The game is on! ${state.red} on red, ${state.blue} on blue, and the board is wide open.`,
      `They are off! ${state.blue} on blue faces ${state.red} on red, and nobody has a lead yet.`,
    ]),
  ];
}

function final(update: LiveUpdate, state: LiveState): string[] {
  return [
    pick(update.line, [
      `That is it, the game is over! ${resultWords(state)}`,
      `The game is over between ${state.red} and ${state.blue}. ${resultWords(state)}`,
    ]),
  ];
}

function postgame(update: LiveUpdate, state: LiveState): string[] {
  const swing = state.biggestSwing;
  const story =
    state.leadChanges > 0
      ? `The lead changed hands ${plural(state.leadChanges, "time")}.`
      : swing
        ? `${state[swing.side]} had the biggest swing, ${plural(swing.amount, "square")}.`
        : "It stayed calm from start to end.";
  return [
    pick(update.line, [
      `Wrap-up time for ${state.red} and ${state.blue}. ${resultWords(state)} ${story}`,
      `And that was ${state.red} against ${state.blue}. ${resultWords(state)} ${story}`,
    ]),
  ];
}

/** The swing sentence: the side, the number of squares, and who leads now. */
function swingFact(update: LiveUpdate, state: LiveState): string | null {
  const swing = update.swing;
  if (!swing) return null;
  const side = state[swing.side];
  const other = swing.side === "red" ? state.blue : state.red;
  const gapNow = state.score.red - state.score.blue;
  const gap =
    gapNow === 0
      ? "it is dead level"
      : `${state[gapNow > 0 ? "red" : "blue"]} leads by ${Math.abs(gapNow)}`;
  return pick(update.line, [
    `${side} moves the gap by ${plural(swing.amount, "square")} in a few turns against ${other}, and ${gap}!`,
    `A big push: ${side} swings ${plural(swing.amount, "square")} against ${other}, and ${gap}.`,
  ]);
}

/** The facts for a game in progress, best one first. */
function playFacts(update: LiveUpdate, state: LiveState): string[] {
  const facts: string[] = [];
  const line = update.line;
  const { comeback, leadChanges } = update;

  if (comeback) {
    const side = state[comeback.side];
    facts.push(
      pick(line, [
        `Comeback! ${side} was ${plural(comeback.behind, "square")} behind and now leads.`,
        `What a turnaround: ${side} climbed out of a ${comeback.behind} square hole and leads now.`,
      ]),
    );
  }
  if (leadChanges.length > 0) {
    const leader = state[leadChanges[leadChanges.length - 1].side];
    const other = leader === state.red ? state.blue : state.red;
    facts.push(
      pick(line, [
        `${leader} takes the lead from ${other}.`,
        `The lead changes hands, and ${leader} is in front of ${other}.`,
      ]),
    );
  }
  const swing = swingFact(update, state);
  if (swing) facts.push(swing);
  if (update.flipped > 0 || update.bombs > 0) {
    const flips =
      update.flipped > 0
        ? `${plural(update.flipped, "square")} changed color`
        : "";
    const bombs =
      update.bombs > 0 ? `${plural(update.bombs, "bomb")} went off` : "";
    const both = [flips, bombs].filter(Boolean).join(" and ");
    facts.push(
      pick(line, [
        `${both} between ${state.red} and ${state.blue}.`,
        `Fireworks on the board! ${both}, and ${state.red} and ${state.blue} keep trading blows.`,
      ]),
    );
  }
  if (update.gained.red !== 0 || update.gained.blue !== 0) {
    const gapNow = state.score.red - state.score.blue;
    facts.push(
      pick(line, [
        `${gainWords(state.red, update.gained.red)}, ${gainWords(state.blue, update.gained.blue)}. The gap went from ${update.gapThen} to ${gapNow}.`,
        `Since the last update, ${gainWords(state.blue, update.gained.blue)} while ${gainWords(state.red, update.gained.red)}. The gap is ${gapNow}, it was ${update.gapThen}.`,
      ]),
    );
  }
  return facts;
}

/** A story from the running stats, for a stretch where nothing new happened. */
function story(update: LiveUpdate, state: LiveState): string {
  const options: string[] = [];
  const toGo = Math.max(0, state.lastTurn - state.turn);
  if (state.stalled) {
    const stalledName = state[state.stalled.side];
    const other = state.stalled.side === "red" ? state.blue : state.red;
    options.push(
      `${stalledName} has not added a square in ${plural(state.stalled.turns, "turn")}. ${other} is pulling away.`,
    );
  }
  if (state.momentum.red !== 0 || state.momentum.blue !== 0) {
    options.push(
      `${state.red} and ${state.blue} are still at it. Lately red gained ${state.momentum.red} and blue ${state.momentum.blue}.`,
    );
  }
  if (state.longestLead) {
    options.push(
      `${state[state.longestLead.side]} has held the longest lead so far, ${plural(state.longestLead.turns, "turn")}, but ${state.red} against ${state.blue} is far from settled.`,
    );
  }
  if (state.biggestSwing) {
    options.push(
      `The biggest swing so far was ${plural(state.biggestSwing.amount, "square")} for ${state[state.biggestSwing.side]}. ${state.red} and ${state.blue} both know it can happen again.`,
    );
  }
  options.push(
    `${Math.round(state.painted)} percent of the board is painted, with ${plural(toGo, "turn")} to go between ${state.red} and ${state.blue}.`,
  );
  if (state.leadChanges > 0) {
    options.push(
      `The lead has changed ${plural(state.leadChanges, "time")} so far, ${state.red} against ${state.blue}.`,
    );
  }
  return options[Math.abs(update.line) % options.length];
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];
  let facts: string[];

  switch (update.kind) {
    case "pregame":
      facts = pregame(update, state);
      break;
    case "start":
      facts = start(update, state);
      break;
    case "final":
      facts = final(update, state);
      break;
    case "postgame":
      facts = postgame(update, state);
      break;
    default:
      facts = playFacts(update, state);
      if (facts.length === 0) facts = [story(update, state)];
  }

  // The swing (with its number) always stays; other facts drop when it is long.
  const swing = update.kind === "play" ? swingFact(update, state) : null;
  let kept = facts.slice(0, 2);
  if (swing && !kept.includes(swing)) kept = [kept[0], swing];

  const score = update.showScore
    ? `Score: ${state.red} ${state.score.red}, ${state.blue} ${state.score.blue}.`
    : "";
  const build = (parts: string[]) =>
    [tag, ...parts, score].filter(Boolean).join(" ");
  let text = build(kept);
  while (wordCount(text) > MAX_WORDS && kept.length > 1) {
    const dropAt = kept.findIndex((fact) => fact !== swing);
    kept = kept.filter((_, i) => i !== dropAt);
    text = build(kept);
  }
  if (!text.includes(state.red) || !text.includes(state.blue)) {
    text = `${text} ${state.red} against ${state.blue}.`;
  }
  return text;
}
