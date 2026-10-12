import { NextRequest, NextResponse } from 'next/server';

/**
 * Server-side route protection middleware.
 * Runs on every request before the page is rendered.
 * Redirects unauthenticated users to /login.
 * Redirects authenticated users away from auth pages.
 */

const PUBLIC_PATHS = [
  '/',
  '/login',
  '/signup',
  '/about',
  '/pricing',
  '/program',
  // Unauthenticated onboarding/OAuth flows must be reachable without a session cookie.
  '/verify-email',
  '/verify-email-sent',
  '/github/callback',
  '/reset-password',
  // Design prototypes (noindex) for review without an account.
  '/preview',
  // Generated share image: crawlers and link unfurlers must fetch it without a session.
  '/opengraph-image',
];

const AUTH_PATHS = ['/login'];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );
}

function isAuthPage(pathname: string): boolean {
  return AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Read the access token from cookies (set by api.ts on login/signup)
  const token = request.cookies.get('orvix_token')?.value;
  const isAuthenticated = Boolean(token);

  // Authenticated users should not see the login page
  if (isAuthenticated && isAuthPage(pathname)) {
    return NextResponse.redirect(new URL('/journey', request.url));
  }

  // Unauthenticated users cannot access protected routes
  if (!isAuthenticated && !isPublic(pathname)) {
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
