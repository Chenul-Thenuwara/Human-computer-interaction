/** What to call someone: their first name, or the start of their email address. */
export const firstName = ({ displayName, email }: { displayName: string | null; email: string | null }) =>
  displayName?.trim().split(/\s+/)[0] || email?.split("@")[0] || "there";
