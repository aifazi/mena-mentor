import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Route protection middleware.
 *
 * SECURITY NOTE: This middleware is a routing/UX gate, NOT the security
 * boundary. It reads a non-httpOnly `session_role` cookie that the client
 * sets on login (see stores/auth-store.ts). Because the access token lives
 * in localStorage (the API backend is a separate service and cannot set an
 * httpOnly access-token cookie here), middleware cannot cryptographically
 * verify the session. A forged `session_role` cookie only yields an empty
 * page shell -- every data request still goes through the API, which
 * enforces real authorization via the Bearer token + CSRF. The purpose of
 * this gate is to stop unauthenticated or wrong-role users from ever being
 * served portal HTML before the client-side redirect fires.
 *
 * Hardening path: have the backend issue the access token as an httpOnly,
 * SameSite=Strict cookie and verify its signature here.
 */

type Role =
  | 'admin'
  | 'super_admin'
  | 'consultant'
  | 'senior_consultant'
  | 'customer'
  | 'user';

const ADMIN_ROLES: Role[] = ['admin', 'super_admin'];
const PORTAL_ROLES: Role[] = [
  'customer',
  'consultant',
  'senior_consultant',
  'admin',
  'super_admin',
];

// Where each role lands after login / when redirected out of a section.
function roleHome(role: Role | null): string {
  if (!role) return '/login';
  if (ADMIN_ROLES.includes(role)) return '/admin-portal';
  if (role === 'customer' || role === 'consultant' || role === 'senior_consultant') {
    return '/portal';
  }
  return '/user';
}

// Protected sections and the roles allowed to enter them. `null` = any
// authenticated user.
const PROTECTED: { prefix: string; allow: Role[] | null }[] = [
  { prefix: '/admin-portal', allow: ADMIN_ROLES },
  { prefix: '/portal', allow: PORTAL_ROLES },
  { prefix: '/user', allow: null },
  { prefix: '/profile', allow: null },
  { prefix: '/dashboard', allow: null },
  { prefix: '/wizard', allow: null },
];

const AUTH_PAGES = ['/login', '/register', '/forgot-password'];

function getRole(request: NextRequest): Role | null {
  const raw = request.cookies.get('session_role')?.value;
  if (!raw) return null;
  const role = raw as Role;
  const valid: Role[] = [
    'admin',
    'super_admin',
    'consultant',
    'senior_consultant',
    'customer',
    'user',
  ];
  return valid.includes(role) ? role : null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = getRole(request);
  const isAuthed = role !== null;

  // Authenticated users shouldn't sit on auth pages.
  if (AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (isAuthed) {
      return NextResponse.redirect(new URL(roleHome(role), request.url));
    }
    return NextResponse.next();
  }

  const section = PROTECTED.find(
    (r) => pathname === r.prefix || pathname.startsWith(r.prefix + '/')
  );

  if (section) {
    if (!isAuthed) {
      const url = new URL('/login', request.url);
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }
    if (section.allow && !section.allow.includes(role)) {
      return NextResponse.redirect(new URL(roleHome(role), request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
};
