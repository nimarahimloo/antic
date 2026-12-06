interface Env {
  CACHE_KV: KVNamespace;
  SESSION_KV: KVNamespace;
  AI_KV: KVNamespace;
  AI: Ai;
  BACKEND_ORIGIN: string;
}

interface Ai {
  run(model: string, input: any): Promise<any>;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    
    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }
    
    // AI Proxy endpoints
    if (path.startsWith('/api/ai/')) {
      return handleAIProxy(request, env, corsHeaders);
    }
    
    // Cache endpoints
    if (path.startsWith('/api/cache/')) {
      return handleCache(request, env, corsHeaders);
    }
    
    // Session/Auth endpoints
    if (path.startsWith('/api/auth/') || path.startsWith('/api/session/')) {
      return handleSession(request, env, corsHeaders);
    }
    
    // Proxy to backend for everything else
    return proxyToBackend(request, env, corsHeaders);
  },
};

async function handleAIProxy(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  try {
    const url = new URL(request.url);
    const model = url.searchParams.get('model') || '@cf/meta/llama-3.1-8b-instruct';
    const body = await request.json();
    
    const response = await env.AI.run(model, body);
    
    return new Response(JSON.stringify(response), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'AI proxy failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
}

async function handleCache(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const url = new URL(request.url);
  const key = url.searchParams.get('key');
  
  if (!key) {
    return new Response(JSON.stringify({ error: 'Missing key parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  if (request.method === 'GET') {
    const value = await env.CACHE_KV.get(key);
    return new Response(JSON.stringify({ key, value }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  if (request.method === 'POST') {
    const body = await request.json();
    const ttl = body.ttl || 3600;
    await env.CACHE_KV.put(key, JSON.stringify(body.value), { expirationTtl: ttl });
    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  if (request.method === 'DELETE') {
    await env.CACHE_KV.delete(key);
    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

async function handleSession(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  
  if (path === '/api/session/verify' && request.method === 'POST') {
    const body = await request.json();
    const token = body.token;
    
    if (!token) {
      return new Response(JSON.stringify({ valid: false }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }
    
    const userId = await env.SESSION_KV.get(`session:${token}`);
    return new Response(JSON.stringify({ valid: !!userId, userId }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  if (path === '/api/session/create' && request.method === 'POST') {
    const body = await request.json();
    const userId = body.userId;
    
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Missing userId' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }
    
    // In real implementation, sign JWT and store in KV
    const token = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    await env.SESSION_KV.put(`session:${token}`, userId, { expirationTtl: 604800 });
    
    return new Response(JSON.stringify({ token }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  if (path === '/api/session/revoke' && request.method === 'POST') {
    const body = await request.json();
    const token = body.token;
    
    if (token) {
      await env.SESSION_KV.delete(`session:${token}`);
    }
    
    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  
  return new Response(JSON.stringify({ error: 'Not found' }), {
    status: 404,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

async function proxyToBackend(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const backendUrl = env.BACKEND_ORIGIN;
  const url = new URL(request.url);
  const targetUrl = backendUrl + url.pathname + url.search;
  
  const headers = new Headers(request.headers);
  headers.set('Host', new URL(backendUrl).host);
  headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
  headers.set('X-Forwarded-Proto', 'https');
  
  try {
    const response = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
      redirect: 'follow',
    });
    
    const responseHeaders = new Headers(response.headers);
    Object.entries(corsHeaders).forEach(([k, v]) => responseHeaders.set(k, v));
    
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Backend unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
}
