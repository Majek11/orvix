import { NextRequest, NextResponse } from 'next/server';

/**
 * Route gating for the signed-in app.
 *
 * This only checks that a session cookie is present, so it is a UX layer, not security: every API
 * endpoint independently rejects unauthenticated requests. It redirects logged-out visitors away
 * from app sections, and logged-in visitors away from the login page. Every other path (marketing,
 * legal, auth flows, unknown URLs) is passed through so Next.js can render the page or a real 404.
 *
 * Add new signed-in app sections here (and to NOINDEX_PATHS in next.config.ts).
 */
const PROTECTED_PREFIXES = [
  '/today',
  '/welcome',
  '/journey',
  '/experiences',
  '/incidents',
  '/decisions',
  '/outcomes',
  '/reviews',
  '/reviewer',
  '/record',
  '/competency',
  '/timeline',
  '/mentors',
  '/mentor',
  '/sessions',
  '/onboarding',
  '/meet',
  '/admin',
  '/billing',
];

const AUTH_PATHS = ['/login'];

const matches = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(p + '/'));

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Session cookies are HttpOnly (set by the /api/backend proxy); the server can still read them.
  // A refresh cookie alone counts: the proxy renews the access token on the next API call.
  const isAuthenticated = Boolean(request.cookies.get('orvix_at')?.value || request.cookies.get('orvix_rt')?.value);

  // Authenticated users should not see the login page
  if (isAuthenticated && matches(pathname, AUTH_PATHS)) {
    return NextResponse.redirect(new URL('/today', request.url));
  }

  // Unauthenticated users cannot access protected routes
  if (!isAuthenticated && matches(pathname, PROTECTED_PREFIXES)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  /*
   * Match all request paths EXCEPT:
   * - _next/static (static files)
   * - _next/image (image optimization)
   * - favicon.ico
   * - api routes (handled server-side, no redirect needed)
   */
  // The `.*\\..*` clause excludes any path containing a file extension (e.g. /avatars/mentor.jpg,
  // /icon.png). Without it the middleware redirects static asset requests to /login for logged-out
  // visitors, which breaks every image on public pages.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*|api/).*)'],
};
