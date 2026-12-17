import { describe, expect, it } from "vitest";
import { clientParts, contractStatus, isContract, matchDeal, matchScore, squash } from "./match";

const deal = (id: string, name: string, contractUrl: string | null = null, createdAt = "2026-11-01T00:00:00Z") =>
  ({ id, name, contractUrl, createdAt });

// Real document names from Flagship's PandaDoc, Dec 17 2026
const deals = [
  deal("tri", "Trivergys"), deal("rob", "Robles BioCeutics"), deal("mim", "MIMOA"),
  deal("gg", "GG Soto Performance Apparel"), deal("ami", "Amico"), deal("she", "SHEGLAM"),
  deal("cam", "Camli"), deal("dose", "DŌSE"), deal("chr", "Christine Beebe - Beverage Brand"),
  deal("in", "Input"), deal("inb", "Inner Beauty"),
];

describe("PandaDoc matching", () => {
  it.each([
    ["Flagship | Master Service Agreement and SOW | TriVergys Dec 2026", "tri"],
    ["Flagship | Master Service Agreement_Robles BioCeutics", "rob"],
    ["Flagship | MSA & SOW_Brand Messaging_SHEGLAM_Nov 2026", "she"],
    ["Flagship | Master Service Agreement_MIMOA", "mim"],
    ["Statement of Work_GG Soto", "gg"],
    ["Flagship | Master Service Agreement_GG Soto", "gg"],
    ["Amico – MSA & SOW", "ami"],
    ["Flagship | Master Service Agreement_Amico", "ami"],
    ["Camli MSA SOW 1.1 - Signed", "cam"],
    ["Flagship | Master Service Agreement and SOW | DŌSE", "dose"],
    ["Flagship | Master Service Agreement and SOW | Christine Beebe", "chr"],
    ["Flagship | AI Automation Consulting Agreement | Houston Windle Dec 2026", null],
    ["Fractional Sales Partner Agreement - Flagship, Inc. & Bird Dogger Holdings, LLC (v2)", null],
  ])("%s → %s", (name, id) => {
    expect(matchDeal({ id: "x", name, status: "document.sent" }, deals)).toBe(id);
  });

  it("only treats agreements, MSAs and SOWs as contracts", () => {
    expect(isContract("Flagship | Mutual NDA_ChristineBeeBe")).toBe(false);
    expect(isContract("Statement of Work_ClientName")).toBe(false);
    expect(isContract("Master Services Agreement — Template (draft)")).toBe(false);
    expect(isContract("Flagship MSA & SOW Template")).toBe(false);
    expect(isContract("Statement of Work_GG Soto")).toBe(true);
    expect(isContract("Flagship | AI Automation Consulting Agreement | Houston Windle Dec 2026")).toBe(true);
  });

  it("a Contract link pointing at the document wins over the name", () => {
    const withLink = [...deals, deal("other", "Someone else", "https://app.pandadoc.com/a/#/documents/ABC123")];
    expect(matchDeal({ id: "ABC123", name: "Flagship | Master Service Agreement_MIMOA", status: "Sent" }, withLink)).toBe("other");
  });

  it("an exact name beats a partial one, and a tie goes to the newer deal", () => {
    expect(matchScore("MSA_Input", "Input")).toBeGreaterThan(matchScore("MSA_Input", "Inputs Co"));
    const twins = [deal("old", "Bexo", null, "2026-01-01T00:00:00Z"), deal("new", "Bexo", null, "2026-11-01T00:00:00Z")];
    expect(matchDeal({ id: "y", name: "Flagship | Master Service Agreement_Bexo", status: "Draft" }, twins)).toBe("new");
  });

  it("ignores the generic parts of the name", () => {
    expect(clientParts("Flagship | Master Service Agreement and SOW | TriVergys Dec 2026")).toEqual(["trivergys"]);
    expect(squash("DŌSE")).toBe("dose");
  });

  it("maps statuses", () => {
    expect(contractStatus("document.viewed")).toBe("viewed");
    expect(contractStatus("Completed")).toBe("completed");
    expect(contractStatus("document.waiting_approval")).toBe("other");
    expect(contractStatus("Expired")).toBe("other");
  });
});
