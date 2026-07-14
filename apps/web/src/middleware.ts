import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'saas.aifazi.net';

type Role =
  | 'admin'
  | 'super_admin'
  | 'org_admin'
  | 'consultant'
  | 'senior_consultant'
  | 'customer'
  | 'user';

const ADMIN_ROLES: Role[] = ['admin', 'super_admin', 'org_admin'];
const PORTAL_ROLES: Role[] = [
  'customer',
  'consultant',
  'senior_consultant',
  'admin',
  'super_admin',
  'org_admin',
];

function roleHome(role: Role | null, isRootDomain = false): string {
  if (!role) return '/login';
  if (ADMIN_ROLES.includes(role)) return isRootDomain ? '/super-admin' : '/admin-portal';
  if (role === 'customer' || role === 'consultant' || role === 'senior_consultant') {
    return '/portal';
  }
  return '/user';
}

const PROTECTED: { prefix: string; allow: Role[] | null }[] = [
  { prefix: '/admin-portal', allow: ADMIN_ROLES },
  { prefix: '/portal', allow: PORTAL_ROLES },
  { prefix: '/user', allow: null },
  { prefix: '/profile', allow: null },
  { prefix: '/dashboard', allow: null },
  { prefix: '/wizard', allow: null },
  { prefix: '/super-admin', allow: ['admin', 'super_admin'] },
];

const AUTH_PAGES = ['/login', '/register', '/forgot-password'];

function getRole(request: NextRequest): Role | null {
  const raw = request.cookies.get('session_role')?.value;
  if (!raw) return null;
  const role = raw as Role;
  const valid: Role[] = [
    'admin',
    'super_admin',
    'org_admin',
    'consultant',
    'senior_consultant',
    'customer',
    'user',
  ];
  return valid.includes(role) ? role : null;
}

function getOrgSlug(host: string): string | null {
  const h = host.toLowerCase().split(':')[0];
  const root = ROOT_DOMAIN.toLowerCase();
  if (h === root || h === `www.${root}`) return null;
  const match = h.match(new RegExp(`^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\\.${root.replace(/\./g, '\\.')}$`));
  return match ? match[1] : null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get('host') || '';
  const role = getRole(request);
  const isAuthed = role !== null;
  const orgSlug = getOrgSlug(host);
  const isRootDomain = orgSlug === null;

  const response = isRootDomain ? NextResponse.next() : NextResponse.next();

  // Set org slug header for backend API calls + client-side
  if (orgSlug) {
    response.headers.set('x-org-slug', orgSlug);
    response.cookies.set('org_slug', orgSlug, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
  }

  // Redirect root domain auth pages → super admin login
  if (isRootDomain && pathname === '/login') {
    return NextResponse.next();
  }

  // Authenticated users shouldn't sit on auth pages.
  if (AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (isAuthed) {
      return NextResponse.redirect(new URL(roleHome(role, isRootDomain), request.url));
    }
    return response;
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
      return NextResponse.redirect(new URL(roleHome(role, isRootDomain), request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
};
