import { expect, it } from "vitest";
import { clockTime, daylight } from "../src/lib/daylight";

it("moves the sun from east to west and lights the day", () => {
  const [morning, noon, evening] = [8, 12, 16].map(daylight);
  expect(morning.light[0]).toBeGreaterThan(0.3);
  expect(evening.light[0]).toBeLessThan(-0.3);
  expect(noon.light[1]).toBeGreaterThan(morning.light[1]);
  expect(noon.lightIntensity).toBeGreaterThan(morning.lightIntensity);
  expect(noon).toMatchObject({ stars: 0, lamps: 0, night: false });
});

it("brings out stars and lamps at night", () => {
  for (const hour of [0, 3, 22]) expect(daylight(hour)).toMatchObject({ stars: 1, lamps: 1, night: true });
  expect(daylight(18.3).lamps).toBeGreaterThan(0.5);
});

it("gives valid colours and a unit light direction all day, without sudden jumps", () => {
  for (let hour = 0; hour <= 24; hour += 0.25) {
    const now = daylight(hour);
    for (const color of [now.skyTop, now.horizon, now.lightColor]) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(Math.hypot(...now.light)).toBeCloseTo(1);
    expect(now.light[1]).toBeGreaterThan(0);
    expect(Math.abs(daylight(hour + 0.05).lightIntensity - now.lightIntensity)).toBeLessThan(0.5);
  }
});

it("writes clock times", () => {
  expect([0, 7.5, 23.999, 24].map(clockTime)).toEqual(["00:00", "07:30", "00:00", "00:00"]);
});
