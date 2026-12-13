import { NextRequest, NextResponse } from "next/server";

import { sessionCookieOptions, TOKEN_COOKIE } from "../login/route";

const API_BASE =
  process.env.API_INTERNAL_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8000";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  try {
    const upstream = await fetch(`${API_BASE}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!upstream.ok) {
      return NextResponse.json({ user: null }, { status: upstream.status });
    }
    const user = await upstream.json();
    const res = NextResponse.json({ user }, { status: 200 });
    res.cookies.set(TOKEN_COOKIE, token, sessionCookieOptions());
    return res;
  } catch {
    return NextResponse.json({ user: null }, { status: 503 });
  }
}
