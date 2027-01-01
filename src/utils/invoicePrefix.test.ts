import { describe, it, expect } from "vitest";
import { defaultInvoicePrefix } from "./invoicePrefix";

describe("defaultInvoicePrefix", () => {
  it("uses the year of the date, in local time", () => {
    expect(defaultInvoicePrefix(new Date(2026, 11, 31, 23, 59))).toBe(
      "INV-2026-",
    );
    expect(defaultInvoicePrefix(new Date(2027, 0, 1, 0, 0))).toBe("INV-2027-");
  });

  it("uses the current year when no date is given", () => {
    expect(defaultInvoicePrefix()).toBe(`INV-${new Date().getFullYear()}-`);
  });
});
