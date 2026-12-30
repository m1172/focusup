/** Invite links (Cloudflare Pages Function, served at /g/CODE). The page itself is src/content/invite.ts. */
import { invitePage } from '../../src/content/invite';

type Context = { request: Request; params: { code?: string | string[] } };

export async function onRequestGet({ request, params }: Context): Promise<Response> {
  const page = invitePage(typeof params.code === 'string' ? params.code : '', request.headers.get('User-Agent') ?? '');
  if (!page) return new Response(null, { status: 302, headers: { Location: new URL('/', request.url).href, 'Cache-Control': 'no-store' } });
  return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', Vary: 'User-Agent' } });
}
