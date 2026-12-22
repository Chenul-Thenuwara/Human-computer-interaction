/** The page someone was sent to sign in from. Only pages of this site count. */
export function pageAfterSignIn(search: string): string | null {
  const next = new URLSearchParams(search).get("next");
  return next && /^\/(?![/\\])/.test(next) ? next : null;
}

export const signInAddress = (page: string) => `/login?next=${encodeURIComponent(page)}`;
