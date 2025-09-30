import FormDataNode from 'form-data';

export interface HttpOptions {
  baseUrl: string;
  token?: string; // Bearer token
  headers?: Record<string, string>;
}

export async function postJson(path: string, body: any, opts: HttpOptions) {
  const url = joinUrl(opts.baseUrl, path);
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...opts.headers,
  };
  if (opts.token) headers['authorization'] = `Bearer ${opts.token}`;
  if (process.env.HTTP_DEBUG === '1' || process.env.HTTP_LOG === '1') {
    const safeHeaders = maskHeaders(headers);
    console.log('[HTTP] POST JSON', url, '\n  headers:', safeHeaders, '\n  body:', safeStringify(body));
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) {
    const msg = typeof json === 'object' ? JSON.stringify(json) : text;
    throw new Error(`POST ${url} failed: ${res.status} ${res.statusText} - ${msg}`);
  }
  return json;
}

export async function postJsonWithResponse(path: string, body: any, opts: HttpOptions) {
  const url = joinUrl(opts.baseUrl, path);
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...opts.headers,
  };
  if (opts.token) headers['authorization'] = `Bearer ${opts.token}`;
  if (process.env.HTTP_DEBUG === '1' || process.env.HTTP_LOG === '1') {
    const safeHeaders = maskHeaders(headers);
    console.log('[HTTP] POST JSON (with response)', url, '\n  headers:', safeHeaders, '\n  body:', safeStringify(body));
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) {
    const msg = typeof json === 'object' ? JSON.stringify(json) : text;
    throw new Error(`POST ${url} failed: ${res.status} ${res.statusText} - ${msg}`);
  }
  return { json, res };
}

export async function postFormUrlEncoded(
  path: string,
  fields: Record<string, string>,
  opts: HttpOptions
) {
  const url = joinUrl(opts.baseUrl, path);
  const headers: Record<string, string> = {
    'content-type': 'application/x-www-form-urlencoded',
    ...opts.headers,
  };
  if (opts.token) headers['authorization'] = `Bearer ${opts.token}`;
  const body = new URLSearchParams(fields).toString();
  if (process.env.HTTP_DEBUG === '1' || process.env.HTTP_LOG === '1') {
    const safeHeaders = maskHeaders(headers);
    console.log('[HTTP] POST FORM', url, '\n  headers:', safeHeaders, '\n  fields:', fields);
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body,
  });
  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) {
    const msg = typeof json === 'object' ? JSON.stringify(json) : text;
    throw new Error(`POST ${url} failed: ${res.status} ${res.statusText} - ${msg}`);
  }
  return json;
}

export async function postMultipart(
  path: string,
  fields: Record<string,string>,
  files: Array<{ field: string; filename: string; content: Buffer; contentType?: string }>,
  opts: HttpOptions
) {
  const url = joinUrl(opts.baseUrl, path);

  // Prefer Web FormData/Blob (undici) if available; fallback to node 'form-data'
  const useWebFormData = typeof (globalThis as any).FormData === 'function'
    && !('getBoundary' in (new (globalThis as any).FormData()));

  let form: any;
  let headers: Record<string, any> = { ...(opts.headers || {}) };

  if (useWebFormData) {
    const WF = (globalThis as any).FormData;
    form = new WF();
    for (const [k,v] of Object.entries(fields)) form.append(k, v);
    for (const f of files) {
      const blob = new Blob([f.content as any], { type: f.contentType || 'application/octet-stream' });
      form.append(f.field, blob, f.filename);
    }
    // Do NOT set content-type; fetch will set the boundary automatically
  } else {
    form = new FormDataNode();
    for (const [k,v] of Object.entries(fields)) form.append(k, v);
    for (const f of files) {
      form.append(f.field, f.content, { filename: f.filename, contentType: f.contentType });
    }
    // Merge form headers (includes boundary). Ensure form headers win for content-type
    headers = { ...(opts.headers || {}), ...form.getHeaders() };
    // Attempt to add content-length for some servers
    try {
      await new Promise<void>((resolve) => {
        (form as any).getLength((_: any, length: number) => {
          if (typeof length === 'number' && Number.isFinite(length)) headers['content-length'] = String(length);
          resolve();
        });
      });
    } catch {}
  }

  if (opts.token) headers['authorization'] = `Bearer ${opts.token}`;
  if (process.env.HTTP_DEBUG === '1' || process.env.HTTP_LOG === '1') {
    const safeHeaders = maskHeaders(headers as Record<string,string>);
    console.log('[HTTP] POST MULTIPART', url, '\n  headers:', safeHeaders, '\n  fields:', fields, '\n  files:', files.map(f => ({ field: f.field, filename: f.filename, bytes: f.content.length, contentType: f.contentType || 'auto' })));
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: headers as any,
    body: form as any,
  });
  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) {
    const msg = typeof json === 'object' ? JSON.stringify(json) : text;
    throw new Error(`POST multipart ${url} failed: ${res.status} ${res.statusText} - ${msg}`);
  }
  return json;
}

function joinUrl(base: string, path: string) {
  if (base.endsWith('/') && path.startsWith('/')) return base + path.slice(1);
  if (!base.endsWith('/') && !path.startsWith('/')) return base + '/' + path;
  return base + path;
}

function maskHeaders(h: Record<string, any>) {
  const mask = (v?: string) => (v ? v.replace(/([A-Za-z0-9]{6})[A-Za-z0-9_-]+/g, '$1***') : v);
  const out: Record<string,string> = {};
  for (const [k,v] of Object.entries(h)) {
    if (/authorization|cookie|user-token|token/i.test(k)) out[k] = String(mask(String(v)));
    else out[k] = String(v);
  }
  return out;
}

function safeStringify(obj: any) {
  try { return JSON.stringify(obj); } catch { return String(obj); }
}
