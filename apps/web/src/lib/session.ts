/**
 * Non-httpOnly `session_role` cookie used by the edge middleware to gate
 * routes. This is a routing hint only -- real authorization is enforced by
 * the API via the Bearer token + CSRF. See middleware.ts for details.
 */
export function setSessionRole(role: string | null) {
  if (typeof document === 'undefined') return;
  const secure =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? '; Secure'
      : '';
  if (role) {
    document.cookie = `session_role=${encodeURIComponent(role)}; Path=/; Max-Age=604800; SameSite=Lax${secure}`;
  } else {
    document.cookie = `session_role=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  }
}
