import { describe, expect, it } from "vitest";
import { createRateLimiter, escapeHtml, parseContactMessage } from "@/lib/contact";
import { toFirestoreData } from "@/lib/firestore-data";

const valid = { name: "Ann", email: "ann@example.com", subject: "Hi", message: "Hello" };

describe("parseContactMessage", () => {
  it("accepts a valid message and removes line breaks from headers", () => {
    expect(parseContactMessage({ ...valid, subject: "Hi\r\nBcc: x@example.com" })).toEqual({
      data: { ...valid, subject: "Hi Bcc: x@example.com" },
    });
  });

  it.each([null, {}, { ...valid, name: { a: 1 } }, { ...valid, email: "nope" }, { ...valid, email: "a@b.co, c@d.co" }, { ...valid, message: "x".repeat(5001) }])(
    "rejects invalid input %#",
    (body) => expect(parseContactMessage(body)).toHaveProperty("error"),
  );
});

it("escapes HTML", () => {
  expect(escapeHtml(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
});

it("limits each sender separately and recovers after the window", () => {
  const allow = createRateLimiter(2, 1000);
  expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2), allow("a", 1002)]).toEqual([true, true, false, true, true]);
});

it("drops undefined values that Firestore would reject", () => {
  expect(Object.keys(toFirestoreData({ wallColor: "#fff", wallColors: undefined }))).toEqual(["wallColor"]);
});
