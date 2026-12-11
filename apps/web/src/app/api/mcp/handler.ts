/**
 * Hardened handler core for the hosted Management MCP endpoint (`/api/mcp`).
 *
 * Keeps Next.js `route.ts` thin while letting unit tests inject auth, rate-limit, and
 * transport dependencies cleanly.
 */
import { clientIpFrom } from '../../../lib/web-security/client-ip';
import { createPublicRateLimitGuard } from '../../../lib/web-security/public-rate-limit-guard';

export const MAX_MCP_BODY_BYTES = 512 * 1024;
const MCP_NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;
const MCP_WWW_AUTHENTICATE =
  'Bearer resource_metadata="https://blackstory.app/.well-known/oauth-protected-resource/api/mcp"';
const JWT_SHAPE_PATTERN = /^Bearer\s+[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u;

export type McpRouteDeps = {
  readonly environment?: Readonly<Record<string, string | undefined>>;
  readonly rateLimitGuard: ReturnType<typeof createPublicRateLimitGuard>;
  readonly authorizeAdminRequest: (headers: Headers) => Promise<{
    readonly admin: { readonly clientId?: string | undefined };
  }>;
  readonly handleManagementMcp: (
    request: Request,
    call: (path: string, body?: unknown) => Promise<unknown>,
  ) => Promise<Response>;
  readonly forwardWork: (authHeader: string, path: string, body?: unknown) => Promise<Response>;
};

export function createMcpRateLimitGuard(options: { readonly now?: () => number } = {}) {
  return createPublicRateLimitGuard('authentication', options);
}

function jsonWithNoStore(
  body: unknown,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return Response.json(body, {
    status,
    headers: { ...MCP_NO_STORE_HEADERS, ...extraHeaders },
  });
}

function withNoStore(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function methodNotAllowedMcpResponse(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: 'POST', ...MCP_NO_STORE_HEADERS },
  });
}

export async function handleMcpPost(request: Request, deps: McpRouteDeps): Promise<Response> {
  const environment = deps.environment ?? process.env;
  if (!environment.BLACKSTORY_MCP_ALLOWED_CLIENT_IDS?.trim()) {
    return jsonWithNoStore({ error: 'Not found' }, 404);
  }

  const origin = request.headers.get('origin');
  if (origin && origin !== 'https://blackstory.app') {
    return jsonWithNoStore({ error: 'Origin not allowed' }, 403);
  }

  const clientIp = clientIpFrom(request);
  const rateDecision = deps.rateLimitGuard.evaluate({
    subject: 'anonymous',
    ...(clientIp ? { clientIp } : {}),
    clientAttested: true,
  });
  if (!rateDecision.allowed) {
    const denied = deps.rateLimitGuard.formatDeniedResponse(rateDecision);
    return jsonWithNoStore(denied.body, denied.status, denied.headers);
  }

  try {
    const authorization = request.headers.get('authorization')?.trim() ?? '';
    if (!JWT_SHAPE_PATTERN.test(authorization)) {
      return jsonWithNoStore({ error: 'Authentication required' }, 401, {
        'WWW-Authenticate': MCP_WWW_AUTHENTICATE,
      });
    }

    const statedLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(statedLength) && statedLength > MAX_MCP_BODY_BYTES) {
      return jsonWithNoStore({ error: 'Payload too large' }, 413);
    }

    const rawBody = await request.arrayBuffer();
    if (rawBody.byteLength > MAX_MCP_BODY_BYTES) {
      return jsonWithNoStore({ error: 'Payload too large' }, 413);
    }

    try {
      const caller = await deps.authorizeAdminRequest(request.headers);
      if (!caller.admin.clientId) throw new Error('An authorized OAuth client is required');
    } catch {
      return jsonWithNoStore({ error: 'Authentication required' }, 401, {
        'WWW-Authenticate': MCP_WWW_AUTHENTICATE,
      });
    }

    const boundedRequest = new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: rawBody,
    });

    const response = await deps.handleManagementMcp(boundedRequest, async (path, body) => {
      const forwardedResponse = await deps.forwardWork(authorization, path, body);
      const value = (await forwardedResponse.json()) as { error?: string };
      if (!forwardedResponse.ok) throw new Error(value.error || 'Work operation failed');
      return value;
    });
    return withNoStore(response);
  } finally {
    deps.rateLimitGuard.release(rateDecision.key);
  }
}
