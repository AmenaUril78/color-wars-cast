// @vitest-environment node
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  type LiveUpdate,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import { fakeGame } from "./helpers/game";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

// Red leads early, blue storms back, then both grow slowly. 200 turns.
function story() {
  const scores: [number, number][] = [];
  for (let i = 0; i < 60; i++) scores.push([5 + i, 5]);
  for (let i = 0; i < 60; i++) scores.push([65, 5 + i * 2]);
  for (let i = 0; i < 80; i++) scores.push([65 + i, 125 + i]);
  const game = fakeGame(scores, {
    winner: "blue",
    territory: { red: 300, blue: 400 },
  });
  game.stakes = {
    red: { rank: 2, points: 30, w: 10, d: 0, l: 5 },
    blue: { rank: 5, points: 20, w: 7, d: 0, l: 8 },
  };
  return game;
}

const spoilers = /\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i;

describe("describeUpdate", () => {
  it("starts with the energy tag, and stays short and plain", () => {
    const game = story();
    for (const [from, to] of [
      [0, 0],
      [59, 118],
      [120, 150],
      [150, 190],
    ]) {
      const update = summarizeSince(game, from, to, 2);
      const text = describeUpdate(update, stateAt(game, to));
      expect(text.startsWith(`${ENERGY_TAGS[update.energy]} `)).toBe(true);
      expect(words(text)).toBeLessThanOrEqual(60);
      expect(text.replace(/^\[[^\]]*\]/, "")).not.toMatch(/[{}[\]]/);
      expect(text).toContain("Ada");
      expect(text).toContain("Bo");
    }
  });

  it("gives both records and the stakes before the game", () => {
    const game = story();
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("10-0-5");
    expect(text).toContain("7-0-8");
    expect(text).toContain("30 points");
    expect(text).toMatch(/red/);
    expect(text).toMatch(/blue/);
  });

  it("says the game is on at the start", () => {
    const game = story();
    const text = describeUpdate(
      summarizeSince(game, 0, 0, 1),
      stateAt(game, 0),
    );
    expect(text).toMatch(/game is on|off/i);
  });

  it("gives the swing with its number", () => {
    const game = story();
    const update = summarizeSince(game, 59, 118, 3);
    expect(update.swing).not.toBeNull();
    const text = describeUpdate(update, stateAt(game, 118));
    expect(text).toContain(String(update.swing!.amount));
  });

  it("names the comeback side and how far behind it was", () => {
    const game = story();
    const update = summarizeSince(game, 59, 118, 3);
    expect(update.comeback).not.toBeNull();
    const text = describeUpdate(update, stateAt(game, 118));
    expect(text).toContain(String(update.comeback!.behind));
    expect(text).toMatch(/Bo/);
  });

  it("gives the score only when showScore is true", () => {
    const game = story();
    const state = stateAt(game, 190);
    const base = summarizeSince(game, 150, 190, 4);
    const withScore = describeUpdate({ ...base, showScore: true }, state);
    const without = describeUpdate({ ...base, showScore: false }, state);
    expect(withScore).toContain(String(state.score.red));
    expect(withScore).toContain(String(state.score.blue));
    expect(without).not.toMatch(/Score:/);
  });

  it("tells a story from the running stats when nothing is new", () => {
    const game = story();
    const base = summarizeSince(game, 150, 190, 5);
    const quiet: LiveUpdate = {
      ...base,
      kind: "play",
      leadChanges: [],
      swing: null,
      comeback: null,
      flipped: 0,
      bombs: 0,
      gained: { red: 0, blue: 0 },
    };
    const state = stateAt(game, 190);
    const seen = new Set<string>();
    for (let line = 1; line <= 6; line++) {
      const text = describeUpdate({ ...quiet, line }, state);
      expect(text.length).toBeGreaterThan(
        ENERGY_TAGS[quiet.energy].length + 10,
      );
      expect(text).not.toMatch(spoilers);
      seen.add(text);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("mentions flipped squares and bombs", () => {
    const game = story();
    const base = summarizeSince(game, 150, 190, 5);
    const text = describeUpdate(
      {
        ...base,
        swing: null,
        comeback: null,
        leadChanges: [],
        flipped: 7,
        bombs: 2,
      },
      stateAt(game, 190),
    );
    expect(text).toContain("7 squares");
    expect(text).toContain("2 bombs");
  });

  it("names the new leader on a lead change", () => {
    const game = story();
    const base = summarizeSince(game, 150, 190, 5);
    const text = describeUpdate(
      {
        ...base,
        swing: null,
        comeback: null,
        leadChanges: [{ turn: 170, side: "red" }],
      },
      stateAt(game, 190),
    );
    expect(text).toMatch(/Ada takes the lead|Ada is in front/);
  });

  it("changes its opening on two lines in a row", () => {
    const game = story();
    const state = stateAt(game, 190);
    const opening = (text: string) =>
      text
        .replace(/^\[[^\]]*\]\s*/, "")
        .split(/\s+/)
        .slice(0, 3)
        .join(" ");
    for (const kind of ["gain", "lead", "swing"] as const) {
      const base = summarizeSince(game, 150, 190, 1);
      const update: LiveUpdate =
        kind === "gain"
          ? {
              ...base,
              swing: null,
              comeback: null,
              leadChanges: [],
              flipped: 0,
              bombs: 0,
              gained: { red: 5, blue: 9 },
            }
          : kind === "lead"
            ? {
                ...base,
                swing: null,
                comeback: null,
                leadChanges: [{ turn: 170, side: "blue" }],
              }
            : {
                ...base,
                comeback: null,
                leadChanges: [],
                flipped: 0,
                bombs: 0,
                gained: { red: 0, blue: 0 },
                swing: { side: "blue", amount: 12 },
              };
      const a = describeUpdate({ ...update, line: 10 }, state);
      const b = describeUpdate({ ...update, line: 11 }, state);
      expect(opening(a)).not.toBe(opening(b));
    }
  });

  it("does not spoil the result before the last turn", () => {
    const game = story();
    for (const [from, to] of [
      [0, 0],
      [0, 59],
      [59, 118],
      [118, 160],
      [160, 190],
    ]) {
      const text = describeUpdate(
        summarizeSince(game, from, to, 3),
        stateAt(game, to),
      );
      expect(text).not.toMatch(spoilers);
      expect(text).not.toMatch(/\b300\b|\b400\b/);
    }
    expect(describeUpdate(pregameUpdate(game), stateAt(game, 0))).not.toMatch(
      spoilers,
    );
  });

  it("says who won in the final and the wrap-up", () => {
    const game = story();
    const last = game.turns.length - 1;
    const final = describeUpdate(
      summarizeSince(game, 190, last, 8),
      stateAt(game, last),
    );
    expect(final).toMatch(/Bo wins/);
    expect(final).toMatch(/over/);
    const wrap = describeUpdate(postgameUpdate(game, 9), stateAt(game, last));
    expect(wrap).toMatch(/Bo wins/);
    expect(words(final)).toBeLessThanOrEqual(60);
    expect(words(wrap)).toBeLessThanOrEqual(60);
  });

  it("handles a draw and a game with no records", () => {
    const game = fakeGame(
      Array.from({ length: 30 }, (_, i) => [5 + i, 5 + i]),
      { winner: "draw" },
    );
    const last = game.turns.length - 1;
    const pre = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(pre).toContain("Ada");
    expect(pre).toContain("Bo");
    const final = describeUpdate(
      summarizeSince(game, 20, last, 4),
      stateAt(game, last),
    );
    expect(final).toMatch(/draw/);
  });
});
