import { describe, expect, it } from "vitest";
import { centralDateString, checkLink, checkNote, contactMoment, NOTE_MAX } from "./validate";

const today = new Date("2027-04-15T15:00:00Z"); // Thu Apr 15, 10:00am Central

describe("links", () => {
  it("accepts a full https link", () => {
    expect(checkLink(" https://www.figma.com/deck/abc ")).toEqual({ ok: true, url: "https://www.figma.com/deck/abc" });
  });
  it("treats an empty box as clearing the field", () => {
    expect(checkLink("  ")).toEqual({ ok: true, url: null });
  });
  it("rejects text that isn't a link, and plain http", () => {
    expect(checkLink("figma deck").ok).toBe(false);
    expect(checkLink("http://example.com").ok).toBe(false);
  });
});

describe("log contact date", () => {
  it("today records right now", () => {
    expect(contactMoment("2027-04-15", today)).toEqual({ ok: true, at: today });
  });
  it("an earlier date records noon Central that day", () => {
    const r = contactMoment("2027-04-12", today);
    expect(r.ok && r.at.toISOString()).toBe("2027-04-12T17:00:00.000Z");
  });
  it("noon Central in winter is 6pm UTC", () => {
    const r = contactMoment("2027-01-05", today);
    expect(r.ok && r.at.toISOString()).toBe("2027-01-05T18:00:00.000Z");
  });
  it("refuses future and impossible dates", () => {
    expect(contactMoment("2027-04-16", today).ok).toBe(false);
    expect(contactMoment("2027-02-30", today).ok).toBe(false);
    expect(contactMoment("", today).ok).toBe(false);
  });
  it("uses the Central date late in the evening", () => {
    expect(centralDateString(new Date("2027-04-16T03:00:00Z"))).toBe("2027-04-15"); // 10pm Central
  });
});

describe("note", () => {
  it("squashes to one line", () => {
    expect(checkNote("  Called Ava,\n  she's in  ")).toEqual({ ok: true, note: "Called Ava, she's in" });
  });
  it("needs text and a sensible length", () => {
    expect(checkNote(" ").ok).toBe(false);
    expect(checkNote("x".repeat(NOTE_MAX + 1)).ok).toBe(false);
  });
});
