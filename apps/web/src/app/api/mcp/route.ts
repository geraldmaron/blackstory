import { handleManagementMcp } from '@repo/operator-mcp';
import { authorizeAdminRequest } from '../../../admin/auth/request-auth';
import { POST as submit, GET as list } from '../../admin/api/work/route';
import { GET as get } from '../../admin/api/work/[id]/route';
import { POST as decide } from '../../admin/api/work/[id]/decisions/route';
import { POST as retry } from '../../admin/api/work/[id]/retry/route';
import { POST as research } from '../../admin/api/work/[id]/research/route';
import { GET as sourceLibrary } from '../../admin/api/sources/library/route';
import { createMcpRateLimitGuard, handleMcpPost, methodNotAllowedMcpResponse } from './handler';

export const runtime = 'nodejs';

const defaultRateLimitGuard = createMcpRateLimitGuard();

async function forwardWork(authHeader: string, path: string, body?: unknown): Promise<Response> {
  const libraryRequest = path.startsWith('/source-library?');
  const forwarded = new Request(
    libraryRequest
      ? `https://blackstory.app/admin/api/sources/library${path.slice('/source-library'.length)}`
      : `https://blackstory.app/admin/api/work${path}`,
    {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
  );
  const [id, action] = path.split('/').filter(Boolean);
  if (libraryRequest) return sourceLibrary(forwarded);
  if (!id) return body === undefined ? list(forwarded) : submit(forwarded);
  const context = { params: Promise.resolve({ id }) };
  if (action === 'decisions') return decide(forwarded, context);
  if (action === 'retry') return retry(forwarded, context);
  if (action === 'research') return research(forwarded, context);
  return get(forwarded, context);
}

export async function POST(request: Request): Promise<Response> {
  return handleMcpPost(request, {
    rateLimitGuard: defaultRateLimitGuard,
    authorizeAdminRequest,
    handleManagementMcp,
    forwardWork,
  });
}

export async function GET(): Promise<Response> {
  return methodNotAllowedMcpResponse();
}

export async function DELETE(): Promise<Response> {
  return methodNotAllowedMcpResponse();
}
