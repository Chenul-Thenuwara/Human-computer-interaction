/** What to say at an hour of the day, and the house photo that matches it. */
export function welcomeAt(hour: number): { greeting: string; photo: string } {
  if (hour >= 5 && hour < 11) return { greeting: "Good morning", photo: "/home/house-morning.webp" };
  if (hour >= 11 && hour < 17) return { greeting: "Good afternoon", photo: "/home/house-midday.webp" };
  if (hour >= 17 && hour < 20) return { greeting: "Good evening", photo: "/home/house-evening.webp" };
  return { greeting: "Good evening", photo: "/home/house-night.webp" };
}
