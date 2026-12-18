import { describe, expect, it } from "vitest";
import { moneyParts, moneyShort } from "./format";

describe("short money format", () => {
  it("shows millions to two decimals, thousands as K, and small amounts whole", () => {
    expect(moneyShort(3_500_255)).toBe("$3.50M");
    expect(moneyShort(4_200_000)).toBe("$4.20M");
    expect(moneyShort(820_800)).toBe("$821K");
    expect(moneyShort(999_600)).toBe("$1.00M"); // would round to 1000K
    expect(moneyShort(950)).toBe("$950");
    expect(moneyShort(0)).toBe("$0");
    expect(moneyShort(-699_745)).toBe("-$700K");
  });
  it("splits into pieces for big numbers", () => {
    expect(moneyParts(3_500_255)).toEqual({ sign: "", number: "3.50", unit: "M" });
  });
});
