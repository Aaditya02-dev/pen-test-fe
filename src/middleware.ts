import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  try {
    const session = req.cookies.get("sessionid");

    // Check if trying to access protected routes without session
    if (!session && req.nextUrl.pathname.startsWith("/dashboard")) {
      const response = NextResponse.redirect(new URL("/login", req.url));
      
      // Add cache control headers to prevent caching
      response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      response.headers.set('Pragma', 'no-cache');
      response.headers.set('Expires', '0');
      
      return response;
    }
    
    // For authenticated dashboard routes, add cache control headers
    if (session && req.nextUrl.pathname.startsWith("/dashboard")) {
      const response = NextResponse.next();
      
      // Prevent caching of authenticated pages
      response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      response.headers.set('Pragma', 'no-cache');
      response.headers.set('Expires', '0');
      
      return response;
    }
    
    // Allow the request to continue
    return NextResponse.next();
  } catch (err) {
    // On error, redirect to login as safe fallback
    const response = NextResponse.redirect(new URL("/login", req.url));
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return response;
  }
}