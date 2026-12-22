/** Mixes a #RRGGBB colour towards black (-1) or white (1). Anything else is returned unchanged. */
export function shadeColor(color: string, shade = 0): string {
  if (!shade || !/^#[0-9a-f]{6}$/i.test(color)) return color;
  const amount = Math.max(-1, Math.min(1, shade));
  const target = amount < 0 ? 0 : 255;
  const channels = [1, 3, 5].map(start => {
    const value = parseInt(color.slice(start, start + 2), 16);
    return Math.round(value + (target - value) * Math.abs(amount)).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}
