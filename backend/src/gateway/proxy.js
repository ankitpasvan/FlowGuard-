import http from 'node:http';
import https from 'node:https';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);

export function buildUpstreamUrl(route, originalUrl) {
  const incoming = new URL(originalUrl, 'http://gateway.local');
  let upstreamPath = incoming.pathname;

  if (route.stripPrefix && route.pathPrefix !== '/') {
    upstreamPath = incoming.pathname.slice(route.pathPrefix.length) || '/';
  }

  const base = new URL(route.baseUrl);
  const basePath = base.pathname.replace(/\/+$/, '');
  base.pathname = `${basePath}${upstreamPath.startsWith('/') ? upstreamPath : `/${upstreamPath}`}`;
  base.search = incoming.search;
  return base;
}

export function proxyRequest(req, res, route, tenantId, extraResponseHeaders = {}, onComplete) {
  const upstreamUrl = buildUpstreamUrl(route, req.originalUrl);
  const transport = upstreamUrl.protocol === 'https:' ? https : http;

  const headers = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (!HOP_BY_HOP_HEADERS.has(name.toLowerCase()) && value !== undefined) {
      headers[name] = value;
    }
  }
  headers['x-request-id'] = req.id;
  headers['x-tenant-id'] = tenantId;
  headers['x-forwarded-for'] = req.ip;
  headers['x-forwarded-host'] = req.headers.host;
  headers['x-forwarded-proto'] = req.protocol;
  // Do not leak the gateway API key to upstream services.
  delete headers['x-api-key'];

  const upstreamRequest = transport.request(
    upstreamUrl,
    {
      method: req.method,
      headers,
      timeout: route.timeoutMs || 10000,
    },
    (upstreamResponse) => {
      const responseHeaders = {};
      for (const [name, value] of Object.entries(upstreamResponse.headers)) {
        if (!HOP_BY_HOP_HEADERS.has(name.toLowerCase()) && value !== undefined) {
          responseHeaders[name] = value;
        }
      }
      responseHeaders['x-request-id'] = req.id;
      responseHeaders['x-flowguard-route'] = route.name;
      Object.assign(responseHeaders, extraResponseHeaders);

      res.writeHead(upstreamResponse.statusCode || 502, responseHeaders);
      upstreamResponse.pipe(res);
      res.on('finish', () => onComplete?.(upstreamResponse.statusCode || 502));
    },
  );

  upstreamRequest.on('timeout', () => {
    upstreamRequest.destroy(new Error('UPSTREAM_TIMEOUT'));
  });

  upstreamRequest.on('error', (error) => {
    if (res.headersSent) {
      res.destroy(error);
      return;
    }

    const isTimeout = error.message === 'UPSTREAM_TIMEOUT';
    onComplete?.(isTimeout ? 504 : 502);
    res.status(isTimeout ? 504 : 502).json({
      success: false,
      error: {
        code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE',
        message: isTimeout
          ? 'Upstream service did not respond in time'
          : 'Upstream service is unavailable',
      },
      requestId: req.id,
    });
  });

  req.pipe(upstreamRequest);
}
