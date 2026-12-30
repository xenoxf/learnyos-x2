import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "content-encoding",
]);

const FORWARD_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "if-none-match",
  "if-modified-since",
  "range",
];

const FORWARD_RESPONSE_HEADERS = [
  "accept-ranges",
  "cache-control",
  "content-disposition",
  "content-language",
  "content-range",
  "content-type",
  "etag",
  "last-modified",
  "location",
  "vary",
  "www-authenticate",
];

type RouteContext = { params: { path: string[] } };

function jsonError(status: number, message: string): Response {
  return Response.json({ message }, { status });
}

function getBackendBaseUrl(): URL | null {
  const raw = process.env.NEXT_BACKEND_URL?.trim();
  const fallback =
    process.env.NODE_ENV === "production" ? "" : "http://localhost:2300";
  const value = raw || fallback;
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url;
  } catch {
    return null;
  }
}

function isSafePathSegment(segment: string): boolean {
  if (!segment || segment === "." || segment === "..") return false;
  if (segment.includes("\\") || segment.includes("://")) return false;
  return true;
}

function buildTargetUrl(
  backendBase: URL,
  pathSegments: string[],
  search: string,
): URL | null {
  if (!pathSegments.length || pathSegments.some((segment) => !isSafePathSegment(segment))) {
    return null;
  }

  const target = new URL(backendBase.toString());
  const basePath = target.pathname.replace(/\/+$/, "");
  target.pathname = `${basePath}/${pathSegments.map(encodeURIComponent).join("/")}`;
  target.search = search;

  if (target.origin !== backendBase.origin) return null;
  return target;
}

function clientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return request.headers.get("x-real-ip");
}

function buildUpstreamHeaders(request: NextRequest): Headers {
  const headers = new Headers();

  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const apiKey = process.env.NEXT_BACKEND_API_KEY?.trim();
  if (apiKey) headers.set("x-api-key", apiKey);

  const ip = clientIp(request);
  if (ip) {
    headers.set("x-forwarded-for", ip);
    headers.set("x-real-ip", ip);
  }

  return headers;
}

function buildClientHeaders(upstream: Response): Headers {
  const headers = new Headers();

  upstream.headers.forEach((value, name) => {
    const lower = name.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) return;
    if (lower === "set-cookie") return;
    if (
      FORWARD_RESPONSE_HEADERS.includes(lower) ||
      lower.startsWith("x-ratelimit-") ||
      lower.startsWith("ratelimit-")
    ) {
      headers.set(name, value);
    }
  });

  if (!headers.has("cache-control")) {
    headers.set("cache-control", "no-store");
  }

  return headers;
}

async function proxyRequest(
  request: NextRequest,
  pathSegments: string[],
): Promise<Response> {
  const backendBase = getBackendBaseUrl();
  if (!backendBase) {
    return jsonError(503, "Backend no configurado");
  }

  const target = buildTargetUrl(
    backendBase,
    pathSegments,
    request.nextUrl.search,
  );
  if (!target) {
    return jsonError(400, "Ruta de backend inválida");
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";

  const init: RequestInit & { duplex?: "half" } = {
    method,
    headers: buildUpstreamHeaders(request),
    redirect: "manual",
    cache: "no-store",
  };

  if (hasBody) {
    init.body = request.body;
    init.duplex = "half";
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch {
    return jsonError(502, "No se pudo conectar con el backend");
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: buildClientHeaders(upstream),
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}

export async function HEAD(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}

export async function OPTIONS(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context.params.path);
}
