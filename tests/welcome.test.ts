import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { firstName } from "@/lib/first-name";
import { welcomeAt } from "@/lib/time-of-day";

describe("welcome", () => {
  it("has a greeting and a real photo for every hour", () => {
    for (let hour = 0; hour < 24; hour++) {
      const { greeting, photo } = welcomeAt(hour);
      expect(greeting).toMatch(/^Good /);
      expect(existsSync(`public${photo}`)).toBe(true);
    }
  });
  it("uses the first name, or the start of the email address", () => {
    expect(firstName({ displayName: "Maya Collins", email: "m@example.com" })).toBe("Maya");
    expect(firstName({ displayName: " ", email: "maya@example.com" })).toBe("maya");
    expect(firstName({ displayName: null, email: null })).toBe("there");
  });
});
