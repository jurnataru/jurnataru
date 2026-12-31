import { describe, it, expect } from "vitest";
import {
  formatSeconds,
  billableSecs,
  formatHoursMinutes,
  totalSeconds,
  calculateAmount,
  msUntilMidnight,
  toDateInputValue,
  roundMoney,
} from "./dateUtils";

// ─── formatSeconds ──────────────────────────────────────

describe("formatSeconds", () => {
  it("formats zero seconds", () => {
    expect(formatSeconds(0)).toBe("00:00:00");
  });

  it("formats seconds only", () => {
    expect(formatSeconds(45)).toBe("00:00:45");
  });

  it("formats minutes and seconds", () => {
    expect(formatSeconds(125)).toBe("00:02:05");
  });

  it("formats hours, minutes and seconds", () => {
    expect(formatSeconds(3661)).toBe("01:01:01");
  });

  it("pads single digits with leading zero", () => {
    expect(formatSeconds(3600)).toBe("01:00:00");
  });
});

// ─── billableSecs ───────────────────────────────────────

describe("billableSecs", () => {
  it("returns 60 for any value between 1 and 60 seconds", () => {
    expect(billableSecs(1)).toBe(60);
    expect(billableSecs(30)).toBe(60);
    expect(billableSecs(60)).toBe(60);
  });

  it("returns 120 for values between 61 and 120 seconds", () => {
    expect(billableSecs(61)).toBe(120);
    expect(billableSecs(120)).toBe(120);
  });

  it("returns exact minutes when already on a minute boundary", () => {
    expect(billableSecs(300)).toBe(300);
    expect(billableSecs(3600)).toBe(3600);
  });

  it("rounds up a session of 1h 30m 01s to 1h 31m", () => {
    expect(billableSecs(5401)).toBe(5460);
  });

  it("returns 0 for 0 seconds", () => {
    expect(billableSecs(0)).toBe(0);
  });
});

// ─── formatHoursMinutes ────────────────────────────────

describe("formatHoursMinutes", () => {
  it("returns '0m' for zero or negative seconds", () => {
    expect(formatHoursMinutes(0)).toBe("0m");
    expect(formatHoursMinutes(-10)).toBe("0m");
  });

  it("returns '< 1m' for values under 60 seconds", () => {
    expect(formatHoursMinutes(30)).toBe("< 1m");
    expect(formatHoursMinutes(59)).toBe("< 1m");
  });

  it("returns minutes only when less than an hour", () => {
    expect(formatHoursMinutes(60)).toBe("1m");
    expect(formatHoursMinutes(1800)).toBe("30m");
    expect(formatHoursMinutes(3540)).toBe("59m");
  });

  it("returns hours only when minutes are zero", () => {
    expect(formatHoursMinutes(3600)).toBe("1h");
    expect(formatHoursMinutes(7200)).toBe("2h");
  });

  it("returns hours and minutes", () => {
    expect(formatHoursMinutes(3660)).toBe("1h 1m");
    expect(formatHoursMinutes(5400)).toBe("1h 30m");
    expect(formatHoursMinutes(9000)).toBe("2h 30m");
  });
});

// ─── totalSeconds ──────────────────────────────────────

describe("totalSeconds", () => {
  it("returns 0 for empty array", () => {
    expect(totalSeconds([])).toBe(0);
  });

  it("sums a single value", () => {
    expect(totalSeconds([3600])).toBe(3600);
  });

  it("sums multiple values", () => {
    expect(totalSeconds([3600, 1800, 900])).toBe(6300);
  });
});

// ─── calculateAmount ───────────────────────────────────

describe("calculateAmount", () => {
  it("returns 0 for 0 seconds", () => {
    expect(calculateAmount(0, 50)).toBe(0);
  });

  it("calculates correctly for exactly 1 hour", () => {
    expect(calculateAmount(3600, 50)).toBe(50);
  });

  it("calculates correctly for 30 minutes", () => {
    expect(calculateAmount(1800, 50)).toBe(25);
  });

  it("calculates correctly for 1h 30m", () => {
    expect(calculateAmount(5400, 40)).toBe(60);
  });

  it("handles hourly rate of 0", () => {
    expect(calculateAmount(3600, 0)).toBe(0);
  });
});

// ─── msUntilMidnight ───────────────────────────────────

describe("msUntilMidnight", () => {
  it("returns ~30 minutes when called at 23:30:00", () => {
    const now = new Date("2026-05-01T23:30:00");
    expect(msUntilMidnight(now)).toBe(30 * 60 * 1000);
  });

  it("returns ~1 hour 30 minutes when called at 22:30:00", () => {
    const now = new Date("2026-05-01T22:30:00");
    expect(msUntilMidnight(now)).toBe(90 * 60 * 1000);
  });

  it("returns exactly 24 hours at midnight (start of day)", () => {
    const now = new Date("2026-05-01T00:00:00");
    expect(msUntilMidnight(now)).toBe(24 * 60 * 60 * 1000);
  });

  it("returns 1 second when called at 23:59:59", () => {
    const now = new Date("2026-05-01T23:59:59");
    expect(msUntilMidnight(now)).toBe(1000);
  });

  it("returns a positive value — split always happens in the future", () => {
    const now = new Date("2026-05-01T23:30:00");
    expect(msUntilMidnight(now)).toBeGreaterThan(0);
  });

  it("correctly crosses month boundary (31 May → 1 June)", () => {
    const now = new Date("2026-05-31T23:30:00");
    expect(msUntilMidnight(now)).toBe(30 * 60 * 1000);
  });

  it("correctly crosses year boundary (31 Dec → 1 Jan)", () => {
    const now = new Date("2026-12-31T23:30:00");
    expect(msUntilMidnight(now)).toBe(30 * 60 * 1000);
  });
});

// ─── toDateInputValue ───────────────────────────────────

describe("toDateInputValue", () => {
  it("uses the local date, not the UTC date, just after midnight", () => {
    expect(toDateInputValue(new Date(2026, 11, 5, 0, 30))).toBe("2026-12-05");
  });

  it("uses the local date just before midnight", () => {
    expect(toDateInputValue(new Date(2026, 11, 4, 23, 59))).toBe("2026-12-04");
  });

  it("pads month and day", () => {
    expect(toDateInputValue(new Date(2026, 0, 3, 12, 0))).toBe("2026-01-03");
  });
});

// ─── roundMoney ─────────────────────────────────────────

describe("roundMoney", () => {
  it("rounds to cents", () => {
    expect(roundMoney(444.1666)).toBe(444.17);
  });

  it("rounds half up despite floating point error", () => {
    expect(roundMoney(1.005)).toBe(1.01);
  });

  it("makes rounded lines add up to the rounded total", () => {
    // 3 lines of 10 min at 65/hr = 10.833... each
    const line = roundMoney((600 / 3600) * 65);
    expect(roundMoney(line * 3)).toBe(32.49);
  });
});
