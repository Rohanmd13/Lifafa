import { describe, expect, it } from "vitest";
import { cleanGreeting, GREETING_MAX, greetingFromHash, greetingHash, greetingLength } from "./greeting";
import { shareLink } from "./router";

const roundTrip = (text: string) => greetingFromHash(new URL(shareLink(11, "https://lifafa.example", "diwali", text)).hash);

describe("greeting", () => {
  it("empty, blank or invisible-only text means no greeting", () => {
    for (const t of ["", "   ", "\n\t", "\u200B\u200D\u202E", null, undefined]) expect(cleanGreeting(t)).toBe("");
    expect(greetingHash("  ")).toBe("");
    expect(greetingFromHash("")).toBe("");
    expect(greetingFromHash("#x=1")).toBe("");
  });

  it("trims and puts everything on one line", () => {
    expect(cleanGreeting("  Happy \n\n Diwali\t everyone  ")).toBe("Happy Diwali everyone");
  });

  it("cuts long text to 60 characters", () => {
    expect(cleanGreeting("a".repeat(61))).toBe("a".repeat(GREETING_MAX));
    expect(cleanGreeting("a".repeat(1_000_000))).toHaveLength(GREETING_MAX);
    expect(greetingLength("a".repeat(75))).toBe(75);
  });

  it("counts an emoji or a Hindi letter as one character, and never cuts it in half", () => {
    const family = "👨‍👩‍👧";
    expect(greetingLength(family.repeat(3))).toBe(3);
    expect(cleanGreeting("a".repeat(59) + family + "b")).toBe("a".repeat(59) + family);
    expect(roundTrip("शुभ दीपावली 🪔✨")).toBe("शुभ दीपावली 🪔✨");
    expect(roundTrip("🇮🇳 " + family)).toBe("🇮🇳 " + family);
  });

  it("limits stacked accents", () => {
    expect(Array.from(cleanGreeting(("a" + "\u0301".repeat(100)).repeat(60))).length).toBeLessThanOrEqual(240);
  });

  it("removes control and text-direction tricks", () => {
    expect(cleanGreeting("pay\u202Emoc.live\u0000\u2066!")).toBe("paymoc.live!");
  });

  it("HTML and script text stays plain text, unchanged (pages show it with textContent)", () => {
    for (const t of ["<script>alert(1)</script>", '<img src=x onerror="alert(1)">', "a & b < c", "&lt;b&gt;"]) {
      expect(roundTrip(t)).toBe(t);
    }
  });

  it("survives every awkward link character, and the link has no raw ones", () => {
    const text = "Hi! (50% off) #1 & more? a=b+c 'x' *y* ~z~ /.";
    expect(roundTrip(text)).toBe(text);
    expect(greetingHash(text).slice(3)).toMatch(/^[A-Za-z0-9%_-]+$/);
  });

  it("broken links never throw", () => {
    for (const h of ["#g=%", "#g=%E0%A4", "#g=%zz", "#g", "#=&&=", "#g=a&g=b"]) expect(() => greetingFromHash(h)).not.toThrow();
  });
});
