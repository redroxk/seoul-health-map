import { api } from '../../../server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function handle(request: Request) {
  // Next can normalize the request URL to localhost behind its proxy.
  // Use the incoming host so the shared API checks the browser's origin.
  const url = new URL(request.url);
  const host = request.headers.get('host');
  if (host) {
    url.port = '';
    url.host = host;
  }
  if (request.headers.get('x-forwarded-proto') === 'https') url.protocol = 'https:';

  return api(new Request(url, request), {
    KMA_AUTH_KEY: process.env.KMA_AUTH_KEY,
    SEOUL_API_KEY: process.env.SEOUL_API_KEY,
    PHOTON_URL: process.env.PHOTON_URL,
    OSM_TILE_URL: process.env.OSM_TILE_URL,
  });
}

export { handle as GET, handle as POST };
