import { NextRequest, NextResponse } from "next/server";

import { TOKEN_COOKIE } from "../../auth/login/route";

const API_BASE =
  process.env.API_INTERNAL_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8000";

async function forward(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = path.join("/");
  const search = req.nextUrl.search;
  const url = `${API_BASE}/api/v1/${targetPath}${search}`;

  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers["Content-Type"] = contentType;
  }

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
  };
  if (!["GET", "HEAD"].includes(req.method)) {
    const raw = await req.arrayBuffer();
    if (raw.byteLength > 0) {
      init.body = raw;
    }
  }

  const upstream = await fetch(url, init);
  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const bodyBytes = await upstream.arrayBuffer();
  const outHeaders = new Headers();
  const upstreamCt = upstream.headers.get("content-type");
  if (upstreamCt) outHeaders.set("Content-Type", upstreamCt);
  const upstreamCd = upstream.headers.get("content-disposition");
  if (upstreamCd) outHeaders.set("Content-Disposition", upstreamCd);

  if (req.method === "GET" && upstream.ok) {
    if (targetPath === "catalog/genres") {
      outHeaders.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=7200");
    } else if (!token && targetPath.startsWith("catalog/")) {
      outHeaders.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    }
  }

  return new NextResponse(bodyBytes, {
    status: upstream.status,
    headers: outHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
