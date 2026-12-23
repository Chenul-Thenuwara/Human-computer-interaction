import { createHash, randomBytes } from "node:crypto";

/** How long an invitation works */
export const INVITE_DAYS = 7;

/** The link holds the token, and the database only its fingerprint, so nobody can use what they read there. */
export const newInviteToken = () => randomBytes(24).toString("base64url");
export const inviteId = (token: string) => createHash("sha256").update(token).digest("hex");

export interface Invite { email: string; createdAt: string; expiresAt: string; createdBy: string; usedAt?: string; usedBy?: string }

/** Why an invitation can't be used, or null when it can. */
export function inviteProblem(invite: Invite | undefined, email: string | undefined, now = new Date().toISOString()): string | null {
  if (!invite) return "This invitation doesn't exist any more. Ask for a new one.";
  if (invite.usedAt) return "This invitation was used already. Ask for a new one.";
  if (invite.expiresAt < now) return "This invitation is too old. Ask for a new one.";
  if (invite.email && invite.email !== email?.toLowerCase()) return `This invitation is for ${invite.email}. Sign in with that address.`;
  return null;
}
