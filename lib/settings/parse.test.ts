import { describe, expect, it } from "vitest";
import { parseDays, parseEmail, parseMoney, parseText, parseYear, slugFrom } from "./parse";

describe("settings checks", () => {
  it("reads dollar amounts the way people type them", () => {
    expect(parseMoney("$4,700,000", "Goal")).toEqual({ ok: true, value: 4_700_000 });
    expect(parseMoney("4.7M", "Goal")).toEqual({ ok: true, value: 4_700_000 });
    expect(parseMoney("391666.67", "Goal")).toEqual({ ok: true, value: 391_666.67 });
    expect(parseMoney("250k", "Goal")).toEqual({ ok: true, value: 250_000 });
    expect(parseMoney("", "Goal").ok).toBe(false);
    expect(parseMoney("lots", "Goal").ok).toBe(false);
    expect(parseMoney("-5", "Goal").ok).toBe(false);
  });
  it("reads days, with blank meaning none", () => {
    expect(parseDays("7", "Limit")).toEqual({ ok: true, value: 7 });
    expect(parseDays(" ", "Limit")).toEqual({ ok: true, value: null });
    expect(parseDays("2.5", "Limit").ok).toBe(false);
    expect(parseDays("400", "Limit").ok).toBe(false);
  });
  it("checks years, text and emails", () => {
    expect(parseYear("2028")).toEqual({ ok: true, value: 2028 });
    expect(parseYear("28").ok).toBe(false);
    expect(parseText("  Send   NDA ", "Task")).toEqual({ ok: true, value: "Send NDA" });
    expect(parseText("", "Task").ok).toBe(false);
    expect(parseEmail(" Leo@Servant.io ")).toEqual({ ok: true, value: "leo@servant.io" });
    expect(parseEmail("")).toEqual({ ok: true, value: null });
    expect(parseEmail("leo at servant").ok).toBe(false);
    expect(slugFrom("Mary Ann O'Neil")).toBe("mary-ann-o-neil");
  });
});
