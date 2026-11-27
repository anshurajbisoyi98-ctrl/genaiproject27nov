const jsonResponse = (detail, status) =>
  new Response(JSON.stringify({ detail }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

const hopByHopHeaders = [
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

export default async function apiProxy(request) {
  const configuredOrigin = process.env.RAG_API_URL?.trim();
  if (!configuredOrigin) {
    return jsonResponse("Set RAG_API_URL to the FastAPI service origin in Netlify.", 503);
  }

  let upstreamUrl;
  try {
    const origin = new URL(configuredOrigin);
    if (!["https:", "http:"].includes(origin.protocol) || origin.pathname !== "/" || origin.search || origin.hash) {
      return jsonResponse("RAG_API_URL must be an HTTP(S) origin without a path.", 500);
    }

    const incoming = new URL(request.url);
    upstreamUrl = new URL(`${incoming.pathname}${incoming.search}`, origin.origin);
  } catch {
    return jsonResponse("RAG_API_URL is not a valid HTTP(S) origin.", 500);
  }

  const headers = new Headers(request.headers);
  hopByHopHeaders.forEach((name) => headers.delete(name));
  const hasBody = !["GET", "HEAD"].includes(request.method);

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
    });
    const responseHeaders = new Headers(upstream.headers);
    [...hopByHopHeaders, "content-encoding"].forEach((name) => responseHeaders.delete(name));
    const responseBody = [204, 304].includes(upstream.status) || request.method === "HEAD"
      ? null
      : await upstream.arrayBuffer();

    return new Response(responseBody, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("FastAPI proxy request failed:", error);
    return jsonResponse("The FastAPI service is unavailable. Check its deployment and RAG_API_URL.", 502);
  }
}

export const config = {
  path: "/api/*",
};
