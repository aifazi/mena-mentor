import { describe, it, expect, beforeEach } from 'vitest';
import { setSessionRole } from './session';

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

describe('setSessionRole', () => {
  beforeEach(() => {
    // Clear any existing cookie between tests.
    document.cookie = 'session_role=; Path=/; Max-Age=0';
  });

  it('writes the role to the session_role cookie', () => {
    setSessionRole('admin');
    expect(readCookie('session_role')).toBe('admin');
  });

  it('clears the cookie when given null', () => {
    setSessionRole('customer');
    expect(readCookie('session_role')).toBe('customer');
    setSessionRole(null);
    expect(readCookie('session_role')).toBeNull();
  });
});
