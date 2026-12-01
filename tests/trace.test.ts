// @vitest-environment node
import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { traceLine } from "@/lib/cast/trace";
import type { TracedLine } from "@/lib/live/report";

// A fake Langfuse: records every observation and the trace attributes around
// it. Nothing is sent: no network, no keys.
type Body = Record<string, unknown>;
const recorded: Body[] = [];
const attributes = new AsyncLocalStorage<Body>();

vi.mock("@langfuse/tracing", () => ({
  propagateAttributes: <T>(params: Body, fn: () => T): T =>
    attributes.run(params, fn),
  startObservation: (
    name: string,
    body: Body,
    options: { asType?: string; startTime?: Date; parentSpanContext?: Body },
  ) => {
    const record: Body = {
      name,
      ...body,
      options,
      trace: attributes.getStore(),
    };
    recorded.push(record);
    return { end: (endTime: Date) => void (record.endTime = endTime) };
  },
  createTraceId: async (seed: string) => `trace-${seed}`,
}));

function line(overrides: Partial<TracedLine> = {}): TracedLine {
  return {
    broadcastId: "b-1",
    gameId: "g1",
    line: 2,
    kind: "play",
    energy: "HUGE",
    update: "[HUGE MOMENT, go wild] Ada takes the lead from Bo.",
    transcript: "Ada surges ahead!",
    usage: {},
    sentAt: "2026-01-01T00:00:00.000Z",
    firstAudioAt: "2026-01-01T00:00:00.850Z",
    endedAt: "2026-01-01T00:00:03.000Z",
    latencyMs: 850,
    audioSeconds: 2.1,
    model: "gemini-3.8-live",
    voice: "Fenrir",
    persona: "Dash",
    tokens: {
      input: 100,
      output: 50,
      total: 150,
      input_text: 60,
      input_audio: 40,
      output_text: 10,
      output_audio: 40,
      thoughts: 0,
    },
    cost: { input: 0.001, output: 0.002, total: 0.003 },
    ...overrides,
  };
}

beforeEach(() => {
  recorded.length = 0;
  vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
  vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
});
afterEach(() => vi.unstubAllEnvs());

describe("traceLine", () => {
  it("sends nothing without Langfuse keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(line());
    expect(recorded).toHaveLength(0);
  });

  it("sends one commentary-line generation with the right fields", async () => {
    await traceLine(line());
    expect(recorded).toHaveLength(1);
    const g = recorded[0];
    expect(g.name).toBe("commentary-line");
    expect(g.options).toMatchObject({ asType: "generation" });
    expect((g.options as { startTime: Date }).startTime).toEqual(
      new Date("2026-01-01T00:00:00.000Z"),
    );
    expect(g.endTime).toEqual(new Date("2026-01-01T00:00:03.000Z"));
    expect(g.model).toBe("gemini-3.8-live");
    expect(g.input).toBe("[HUGE MOMENT, go wild] Ada takes the lead from Bo.");
    expect(g.output).toBe("Ada surges ahead!");
    expect(g.completionStartTime).toEqual(new Date("2026-01-01T00:00:00.850Z"));
    expect(g.usageDetails).toMatchObject({
      input: 100,
      output: 50,
      total: 150,
    });
    expect(g.costDetails).toEqual({
      input: 0.001,
      output: 0.002,
      total: 0.003,
    });
    expect(g.metadata).toEqual({
      gameId: "g1",
      line: 2,
      energy: "HUGE",
      persona: "Dash",
      voice: "Fenrir",
      latencyMs: 850,
      audioSeconds: 2.1,
    });
  });

  it("leaves out the first-audio time when no audio came", async () => {
    await traceLine(line({ firstAudioAt: null, latencyMs: null }));
    expect(recorded[0]).not.toHaveProperty("completionStartTime");
  });

  it("puts every line of a broadcast in one trace, with a session id and name", async () => {
    await traceLine(line({ line: 1 }));
    await traceLine(line({ line: 2 }));
    await traceLine(line({ broadcastId: "b-2", line: 1 }));
    const traceId = (r: Body) =>
      (r.options as { parentSpanContext: { traceId: string } })
        .parentSpanContext.traceId;
    expect(traceId(recorded[0])).toBe(traceId(recorded[1]));
    expect(traceId(recorded[2])).not.toBe(traceId(recorded[0]));
    expect(recorded[0].trace).toEqual({
      sessionId: "b-1",
      traceName: "broadcast",
    });
    expect(recorded[2].trace).toMatchObject({ sessionId: "b-2" });
  });
});
