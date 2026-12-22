const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "The email or password is wrong.",
  "auth/wrong-password": "The email or password is wrong.",
  "auth/user-not-found": "The email or password is wrong.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/user-disabled": "This account has been turned off. Please contact us.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in instead.",
  "auth/weak-password": "Please choose a stronger password with at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/network-request-failed": "You seem to be offline. Check your connection and try again.",
  "auth/popup-closed-by-user": "The Google window was closed before you finished signing in.",
  "auth/cancelled-popup-request": "The Google window was closed before you finished signing in.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/requires-recent-login": "For your security, please sign out, sign in again and retry.",
};

/** Turns a Firebase error into something a person can act on. */
export function authErrorText(error: unknown, fallback: string): string {
  const code = (error as { code?: unknown } | null)?.code;
  return (typeof code === "string" && MESSAGES[code]) || fallback;
}
