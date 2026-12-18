import { describe, expect, it } from "vitest";
import { stampText } from "./audit";

describe("Last updated in dashboard by", () => {
  const at = new Date("2026-12-18T17:20:00Z"); // 11:20am Central
  it("names the person, when, and what changed", () => {
    expect(stampText({ actorName: "Morgan", field: "Task: Approve deck", newValue: "Done" }, at))
      .toBe("Morgan, Fri, Dec 18, 11:20am: Task: Approve deck → Done");
    expect(stampText({ actorName: "Meredith", field: "Deck link", newValue: null }, at))
      .toBe("Meredith, Fri, Dec 18, 11:20am: Deck link cleared");
  });
  it("stays short", () => {
    expect(stampText({ actorName: "Morgan", field: "Client contact logged", newValue: "x".repeat(400) }, at).length).toBe(250);
  });
});
