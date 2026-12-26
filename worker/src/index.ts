import catalogData from '../../src/catalog.json' with { type: 'json' };

type LangCode = 'en' | 'zh' | 'ja' | 'ko';

interface BilingualText {
  en: string;
  zh: string;
}

interface Discipline {
  id: string;
  num: string;
  basePath: string;
  url: string;
  title: BilingualText;
  tag: BilingualText;
  primarySource: BilingualText;
  verifiedMetric: BilingualText;
  redTeamScore: string;
  summary: BilingualText;
  langs: LangCode[];
  workCount: number;
}

interface Work {
  slug: string;
  discipline: string;
  disciplineNum: string;
  route: string;
  url: string;
  title: BilingualText;
  identifier: string;
  mechanic: BilingualText;
  langs: LangCode[];
}

interface Catalog {
  schemaVersion: string;
  siteOrigin: string;
  brandName: string;
  publishedDate: string;
  embedScript: string;
  mcpEndpoint: string;
  stats: {
    disciplines: number;
    works: number;
    workRoutes: number;
  };
  disciplines: Discipline[];
  works: Work[];
}

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const catalog = catalogData as unknown as Catalog;
const SITE_ORIGIN = catalog.siteOrigin;
const EMBED_SCRIPT = catalog.embedScript;
const VALID_LANGS: ReadonlySet<string> = new Set(['en', 'zh', 'ja', 'ko']);
const SERVER_INFO = {
  name: 'explorable-mcp',
  version: '1.0.0',
};
const PROTOCOL_VERSION = '2025-03-26';

const DISCIPLINE_BY_ID = new Map<string, Discipline>(
  catalog.disciplines.map((d) => [d.id, d])
);
const WORK_BY_SLUG = new Map<string, Work>(
  catalog.works.map((w) => [w.slug, w])
);

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id',
};

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function buildLocalizedUrls(work: Work): Record<string, string> {
  const urls: Record<string, string> = { en: work.url };
  const prefix = `${work.discipline}/`;
  const rest = work.slug.startsWith(prefix) ? work.slug.slice(prefix.length) : work.slug;
  for (const lang of work.langs) {
    if (lang === 'en') continue;
    urls[lang] = `${SITE_ORIGIN}/${work.discipline}/${lang}/${rest}/`;
  }
  return urls;
}

function buildEmbedSnippet(work: Work, requestedLang?: string, requestedHeight?: number): {
  html: string;
  slug: string;
  lang: LangCode;
  available_langs: LangCode[];
  height: number;
  canonical_url: string;
  localized_url: string;
  embed_script: string;
} {
  const lang: LangCode =
    requestedLang && VALID_LANGS.has(requestedLang) && work.langs.includes(requestedLang as LangCode)
      ? (requestedLang as LangCode)
      : 'en';
  let height = 740;
  if (typeof requestedHeight === 'number' && Number.isFinite(requestedHeight)) {
    height = Math.min(2400, Math.max(320, Math.round(requestedHeight)));
  }
  const localizedUrls = buildLocalizedUrls(work);
  const html = `<div data-explorable="${work.slug}" data-lang="${lang}" data-height="${height}"></div>\n<script async src="${EMBED_SCRIPT}"></script>`;
  return {
    html,
    slug: work.slug,
    lang,
    available_langs: work.langs,
    height,
    canonical_url: work.url,
    localized_url: localizedUrls[lang] || work.url,
    embed_script: EMBED_SCRIPT,
  };
}

function normalizeLookupSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 200) return null;
  if (/[<>"'`\r\n\t\0\\;]/.test(trimmed)) return null;
  if (trimmed.includes('..') || /^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return null;

  let cleaned = trimmed;
  if (/^https?:\/\//i.test(cleaned)) {
    if (!cleaned.toLowerCase().startsWith(`${SITE_ORIGIN.toLowerCase()}/`)) {
      return null;
    }
    cleaned = cleaned.slice(SITE_ORIGIN.length);
  }
  cleaned = cleaned.split('?')[0].split('#')[0].replace(/^\/+|\/+$/g, '');

  // Support localized paths like control/zh/pid-controller-instability -> control/pid-controller-instability
  const parts = cleaned.split('/');
  if (parts.length >= 3 && VALID_LANGS.has(parts[1]) && DISCIPLINE_BY_ID.has(parts[0])) {
    cleaned = [parts[0], ...parts.slice(2)].join('/');
  }

  if (!/^[a-z0-9][a-z0-9/-]*[a-z0-9]$/.test(cleaned)) return null;
  return cleaned;
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[-_/]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function scoreWork(work: Work, discipline: Discipline | undefined, rawQuery: string): number {
  const qLower = rawQuery.trim().toLowerCase();
  const qNorm = normalizeText(rawQuery);
  if (!qLower) return 0;

  const titleEn = work.title.en.toLowerCase();
  const titleZh = work.title.zh.toLowerCase();
  const idLower = work.identifier.toLowerCase();
  const slugLower = work.slug.toLowerCase();
  const mechEn = work.mechanic.en.toLowerCase();
  const mechZh = work.mechanic.zh.toLowerCase();
  const discEn = (discipline?.title.en || '').toLowerCase();
  const discZh = (discipline?.title.zh || '').toLowerCase();

  const haystackRaw = `${slugLower} ${work.discipline} ${discEn} ${discZh} ${titleEn} ${titleZh} ${idLower} ${mechEn} ${mechZh}`;
  const haystackNorm = normalizeText(haystackRaw);

  let score = 0;

  if (slugLower === qLower || titleEn === qLower || titleZh === qLower) score += 200;
  if (idLower.includes(qLower)) score += 120;
  if (titleEn.includes(qLower) || normalizeText(titleEn).includes(qNorm)) score += 100;
  if (titleZh.includes(qLower)) score += 100;
  if (slugLower.includes(qLower) || normalizeText(slugLower).includes(qNorm)) score += 80;
  if (mechEn.includes(qLower) || normalizeText(mechEn).includes(qNorm)) score += 50;
  if (mechZh.includes(qLower)) score += 50;
  if (work.discipline === qLower || discEn.includes(qLower) || discZh.includes(qLower)) score += 35;

  const tokens = qNorm.split(' ').filter((t) => t.length >= 2);
  if (tokens.length > 1) {
    let matchedTokens = 0;
    for (const tok of tokens) {
      if (haystackRaw.includes(tok) || haystackNorm.includes(tok)) {
        matchedTokens += 1;
        if (titleEn.includes(tok) || titleZh.includes(tok) || idLower.includes(tok)) {
          score += 22;
        } else {
          score += 10;
        }
      }
    }
    if (matchedTokens === tokens.length) {
      score += 40;
    } else if (score === 0) {
      return 0;
    }
  }

  return score;
}

const TOOLS = [
  {
    name: 'list_explorable_disciplines',
    description:
      'List all 33 Red-Team-verified interactive disciplines on Explorable Press (660 total interactive primary-source labs) with work counts, Red-Team scores, available languages, and canonical URLs.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        lang: {
          type: 'string',
          enum: ['en', 'zh'],
          description: 'Preferred display language for titles and summaries ("en" or "zh", default "en").',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'search_explorable_labs',
    description:
      'Full-text search across all 660 Explorable Press interactive primary-source labs by English/Chinese title, discipline, primary-source identifier (arXiv, RFC, NVDA/SEC 10-K, USPTO patent, Project Gutenberg), or interactive mechanic. Returns canonical URLs, verified localized routes, and 1-line embed.js snippets.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query in English or Chinese (e.g. "Kalman", "卡尔曼", "NVDA", "Black-Scholes", "Mercator", "arXiv:1706").',
        },
        discipline: {
          type: 'string',
          description: 'Optional discipline ID filter (e.g. "papers", "sec", "control", "cartography", "economics").',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh', 'ja', 'ko'],
          description: 'Optional preferred language for returned preferred_url and embed_snippet (default "en").',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 25,
          description: 'Maximum results to return (default 8, max 25).',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_explorable_lab',
    description:
      'Retrieve full verified primary-source metadata, Red-Team discipline score, exact localized URLs (EN/ZH/JA/KO where available), and copy-pasteable embed.js HTML snippet for a specific Explorable Press lab slug or route.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description: 'Verified lab slug or route (e.g. "control/pid-controller-instability" or "/sec/companies/nvda/").',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh', 'ja', 'ko'],
          description: 'Optional preferred language for the returned embed snippet (default "en").',
        },
      },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_embed_snippet',
    description:
      'Generate a strictly validated, zero-dependency responsive https://explorablepress.com/embed.js HTML snippet for any verified Explorable Press lab. Rejects unverified slugs or unsafe characters.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description: 'Exact verified lab slug (e.g. "papers/deepseek-r1-grpo" or "control/pid-controller-instability").',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh', 'ja', 'ko'],
          description: 'Optional embed language (default "en", falls back to "en" if unavailable for that discipline).',
        },
        height: {
          type: 'integer',
          minimum: 320,
          maximum: 2400,
          description: 'Initial iframe height in pixels (320-2400, default 740). Auto-resizes via postMessage.',
        },
      },
      required: ['slug'],
      additionalProperties: false,
    },
  },
];

function toolSuccess(payload: Record<string, unknown>) {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError: false,
  };
}

function toolError(message: string) {
  const payload = { error: message };
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError: true,
  };
}

function executeTool(name: string, args: Record<string, unknown>) {
  if (name === 'list_explorable_disciplines') {
    const lang: 'en' | 'zh' = args.lang === 'zh' ? 'zh' : 'en';
    const disciplines = catalog.disciplines.map((d) => ({
      id: d.id,
      num: d.num,
      title: d.title[lang],
      title_en: d.title.en,
      title_zh: d.title.zh,
      tag: d.tag[lang],
      work_count: d.workCount,
      red_team_score: d.redTeamScore,
      primary_source: d.primarySource[lang],
      verified_metric: d.verifiedMetric[lang],
      available_langs: d.langs,
      url: d.url,
    }));
    return toolSuccess({
      site_origin: SITE_ORIGIN,
      published_date: catalog.publishedDate,
      total_disciplines: disciplines.length,
      total_works: catalog.stats.works,
      total_work_routes: catalog.stats.workRoutes,
      disciplines,
    });
  }

  if (name === 'search_explorable_labs') {
    const rawQuery = typeof args.query === 'string' ? args.query.trim() : '';
    if (!rawQuery) {
      return toolError('Parameter "query" must be a non-empty string.');
    }
    const query = rawQuery.length > 200 ? rawQuery.slice(0, 200) : rawQuery;
    const disciplineFilter =
      typeof args.discipline === 'string' && args.discipline.trim()
        ? args.discipline.trim().toLowerCase()
        : '';
    if (disciplineFilter && !DISCIPLINE_BY_ID.has(disciplineFilter)) {
      return toolError(
        `Unknown discipline "${disciplineFilter}". Call list_explorable_disciplines to view all 33 valid discipline IDs.`
      );
    }
    const lang: LangCode =
      typeof args.lang === 'string' && VALID_LANGS.has(args.lang) ? (args.lang as LangCode) : 'en';
    const rawLimit = typeof args.limit === 'number' && Number.isFinite(args.limit) ? Math.floor(args.limit) : 8;
    const limit = Math.min(25, Math.max(1, rawLimit));

    const scored: Array<{ work: Work; score: number }> = [];
    for (const work of catalog.works) {
      if (disciplineFilter && work.discipline !== disciplineFilter) continue;
      const score = scoreWork(work, DISCIPLINE_BY_ID.get(work.discipline), query);
      if (score > 0) scored.push({ work, score });
    }

    scored.sort((a, b) => b.score - a.score || a.work.slug.localeCompare(b.work.slug));
    const matches = scored.slice(0, limit).map(({ work, score }) => {
      const localizedUrls = buildLocalizedUrls(work);
      const effectiveLang: LangCode = work.langs.includes(lang) ? lang : 'en';
      const embed = buildEmbedSnippet(work, effectiveLang);
      return {
        slug: work.slug,
        discipline: work.discipline,
        title_en: work.title.en,
        title_zh: work.title.zh,
        identifier: work.identifier,
        mechanic_en: work.mechanic.en,
        mechanic_zh: work.mechanic.zh,
        canonical_url: work.url,
        preferred_url: localizedUrls[effectiveLang] || work.url,
        available_langs: work.langs,
        localized_urls: localizedUrls,
        embed_snippet: embed.html,
        relevance_score: score,
      };
    });

    return toolSuccess({
      query,
      discipline: disciplineFilter || null,
      preferred_lang: lang,
      total_matches: scored.length,
      returned: matches.length,
      results: matches,
    });
  }

  if (name === 'get_explorable_lab') {
    const normalized = normalizeLookupSlug(args.slug);
    if (!normalized) {
      return toolError('Invalid lab slug or route. Provide a verified slug such as "control/pid-controller-instability".');
    }
    const work = WORK_BY_SLUG.get(normalized);
    if (!work) {
      return toolError(
        `Lab "${normalized}" was not found in the 660-work verified catalog. Use search_explorable_labs to find valid slugs.`
      );
    }
    const discipline = DISCIPLINE_BY_ID.get(work.discipline);
    const requestedLang = typeof args.lang === 'string' ? args.lang : 'en';
    const embed = buildEmbedSnippet(work, requestedLang);
    const localizedUrls = buildLocalizedUrls(work);

    return toolSuccess({
      slug: work.slug,
      route: work.route,
      discipline: {
        id: work.discipline,
        num: work.disciplineNum,
        title_en: discipline?.title.en || '',
        title_zh: discipline?.title.zh || '',
        red_team_score: discipline?.redTeamScore || '',
        primary_source_en: discipline?.primarySource.en || '',
        url: discipline?.url || '',
      },
      title_en: work.title.en,
      title_zh: work.title.zh,
      identifier: work.identifier,
      mechanic_en: work.mechanic.en,
      mechanic_zh: work.mechanic.zh,
      canonical_url: work.url,
      available_langs: work.langs,
      localized_urls: localizedUrls,
      embed_snippet: embed.html,
      embed_script: EMBED_SCRIPT,
    });
  }

  if (name === 'get_embed_snippet') {
    const normalized = normalizeLookupSlug(args.slug);
    if (!normalized) {
      return toolError(
        'Rejected invalid or unsafe slug. Only verified slugs from the 33-discipline Explorable Press catalog are allowed.'
      );
    }
    const work = WORK_BY_SLUG.get(normalized);
    if (!work) {
      return toolError(
        `Rejected unverified slug "${normalized}". Only the 660 verified Explorable Press labs may be embedded.`
      );
    }
    const requestedLang = typeof args.lang === 'string' ? args.lang : 'en';
    const requestedHeight = typeof args.height === 'number' ? args.height : undefined;
    return toolSuccess(buildEmbedSnippet(work, requestedLang, requestedHeight));
  }

  return toolError(`Unknown tool "${name}".`);
}

function handleSingleJsonRpc(msg: unknown): Record<string, unknown> | null {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
    };
  }

  const req = msg as JsonRpcRequest;
  const id = req.id ?? null;
  if (req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
    };
  }

  const method = req.method;
  const params: Record<string, unknown> =
    req.params && typeof req.params === 'object' && !Array.isArray(req.params) ? req.params : {};

  // Notifications without an id do not expect a JSON-RPC response body
  if (method === 'notifications/initialized' || (method.startsWith('notifications/') && req.id === undefined)) {
    return null;
  }

  if (method === 'initialize') {
    const clientVersion =
      typeof params.protocolVersion === 'string' ? params.protocolVersion : PROTOCOL_VERSION;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = typeof params.name === 'string' ? params.name : '';
    const toolArgs =
      params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {};
    if (!toolName) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: 'Missing required "name" in tools/call params.' },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: executeTool(toolName, toolArgs),
    };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export async function handleRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'GET') {
    if (pathname === '/') {
      return jsonResponse({
        service: SERVER_INFO.name,
        version: SERVER_INFO.version,
        description:
          'Zero-auth read-only MCP server for Explorable Press: 33 disciplines, 660 Red-Team-verified interactive primary-source labs.',
        homepage: SITE_ORIGIN,
        mcp_endpoint: catalog.mcpEndpoint,
        embed_script: EMBED_SCRIPT,
        published_date: catalog.publishedDate,
        stats: catalog.stats,
        tools: TOOLS.map((t) => t.name),
      });
    }

    if (pathname === '/health') {
      return jsonResponse({
        ok: true,
        status: 'healthy',
        service: SERVER_INFO.name,
        version: SERVER_INFO.version,
        disciplines: catalog.stats.disciplines,
        works: catalog.stats.works,
        work_routes: catalog.stats.workRoutes,
        published_date: catalog.publishedDate,
      });
    }

    if (pathname === '/catalog.json') {
      return jsonResponse(catalog, 200, { 'Cache-Control': 'public, max-age=3600' });
    }

    if (pathname === '/mcp') {
      return jsonResponse({
        service: SERVER_INFO.name,
        transport: 'streamable-http',
        message: 'Send HTTP POST JSON-RPC 2.0 requests (initialize, tools/list, tools/call) to this endpoint.',
        tools: TOOLS.map((t) => t.name),
      });
    }

    return jsonResponse({ error: 'Not found' }, 404);
  }

  if (request.method === 'POST' && (pathname === '/mcp' || pathname === '/')) {
    const MAX_BODY_BYTES = 65536;
    const MAX_BATCH_SIZE = 20;

    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BODY_BYTES) {
        return jsonResponse(
          {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32600, message: 'Payload too large (max 64 KB).' },
          },
          413
        );
      }
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return jsonResponse(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error: failed to read request body.' },
        },
        400
      );
    }

    if (rawBody.length > MAX_BODY_BYTES || new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return jsonResponse(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: 'Payload too large (max 64 KB).' },
        },
        413
      );
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return jsonResponse(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error: invalid JSON payload.' },
        },
        400
      );
    }

    if (Array.isArray(payload)) {
      if (payload.length === 0) {
        return jsonResponse({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: 'Invalid Request: empty JSON-RPC batch.' },
        });
      }
      if (payload.length > MAX_BATCH_SIZE) {
        return jsonResponse({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: `Invalid Request: batch size exceeds max ${MAX_BATCH_SIZE}.` },
        });
      }
      const responses = payload
        .map((item) => handleSingleJsonRpc(item))
        .filter((res): res is Record<string, unknown> => res !== null);
      if (responses.length === 0) {
        return new Response(null, { status: 202, headers: CORS_HEADERS });
      }
      return jsonResponse(responses);
    }

    const result = handleSingleJsonRpc(payload);
    if (result === null) {
      return new Response(null, { status: 202, headers: CORS_HEADERS });
    }
    return jsonResponse(result);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

export default {
  fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },
};
