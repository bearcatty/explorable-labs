#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/src/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

async function rpc(method, params = {}, id = 1) {
  const req = new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const res = await worker.fetch(req);
  assert.equal(res.status, 200, `Expected HTTP 200 for ${method}`);
  return res.json();
}

async function callTool(name, args = {}) {
  const body = await rpc('tools/call', { name, arguments: args });
  assert.equal(body.jsonrpc, '2.0');
  assert.ok(body.result, `Expected result for tool ${name}`);
  return body.result;
}

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.wrangler') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

async function main() {
  let passed = 0;
  const check = (label, fn) => {
    fn();
    passed += 1;
    console.log(`PASS [${passed}] ${label}`);
  };

  // 1. GET / and GET /health and OPTIONS /mcp
  const rootRes = await worker.fetch(new Request('https://explorable-mcp.bearcatty.workers.dev/'));
  const rootJson = await rootRes.json();
  check('GET / returns 33 disciplines & 660 works', () => {
    assert.equal(rootRes.status, 200);
    assert.equal(rootJson.stats.disciplines, 33);
    assert.equal(rootJson.stats.works, 660);
    assert.equal(rootJson.tools.length, 4);
  });

  const healthRes = await worker.fetch(new Request('https://explorable-mcp.bearcatty.workers.dev/health'));
  const healthJson = await healthRes.json();
  check('GET /health returns ok:true with 33/660 counts', () => {
    assert.equal(healthRes.status, 200);
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.disciplines, 33);
    assert.equal(healthJson.works, 660);
  });

  const optRes = await worker.fetch(
    new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', { method: 'OPTIONS' })
  );
  check('OPTIONS /mcp returns 204 with CORS headers', () => {
    assert.equal(optRes.status, 204);
    assert.equal(optRes.headers.get('Access-Control-Allow-Origin'), '*');
  });

  // 2. MCP initialize & tools/list
  const initBody = await rpc('initialize', { protocolVersion: '2025-03-26' });
  check('MCP initialize returns serverInfo & tools capability', () => {
    assert.equal(initBody.result.serverInfo.name, 'explorable-mcp');
    assert.ok(initBody.result.capabilities.tools);
  });

  const listBody = await rpc('tools/list');
  check('MCP tools/list exposes all 4 read-only tools', () => {
    const names = listBody.result.tools.map((t) => t.name);
    assert.deepEqual(names, [
      'list_explorable_disciplines',
      'search_explorable_labs',
      'get_explorable_lab',
      'get_embed_snippet',
    ]);
  });

  // 3. Tool 1: list_explorable_disciplines
  const discRes = await callTool('list_explorable_disciplines', { lang: 'en' });
  check('list_explorable_disciplines returns 33 disciplines totaling 660 works', () => {
    assert.equal(discRes.isError, false);
    const data = discRes.structuredContent;
    assert.equal(data.total_disciplines, 33);
    assert.equal(data.total_works, 660);
    const sum = data.disciplines.reduce((acc, d) => acc + d.work_count, 0);
    assert.equal(sum, 660);
  });

  // 4. Tool 2: search_explorable_labs across 5 benchmark queries
  const searchCases = [
    { query: 'Kalman', expectedSlug: 'control/kalman-filter-sensor-fusion' },
    { query: '卡尔曼', expectedSlug: 'control/kalman-filter-sensor-fusion' },
    { query: 'NVDA', expectedSlug: 'sec/companies/nvda' },
    { query: 'Black-Scholes', expectedSlug: 'economics/black-scholes-greeks' },
    { query: 'Mercator', expectedSlug: 'cartography/mercator-vs-equal-earth' },
  ];

  for (const tc of searchCases) {
    const res = await callTool('search_explorable_labs', { query: tc.query, limit: 5 });
    check(`search_explorable_labs("${tc.query}") hits ${tc.expectedSlug}`, () => {
      assert.equal(res.isError, false);
      const slugs = res.structuredContent.results.map((r) => r.slug);
      assert.ok(slugs.includes(tc.expectedSlug), `Got slugs: ${JSON.stringify(slugs)}`);
      const hit = res.structuredContent.results.find((r) => r.slug === tc.expectedSlug);
      assert.ok(hit.canonical_url.startsWith('https://explorablepress.com/'));
      assert.ok(hit.embed_snippet.includes('https://explorablepress.com/embed.js'));
      if (tc.query === 'NVDA') {
        assert.ok(hit.localized_urls.ja.includes('/sec/ja/companies/nvda/'));
        assert.ok(hit.localized_urls.ko.includes('/sec/ko/companies/nvda/'));
      }
    });
  }

  // 5. Tool 3: get_explorable_lab
  const labRes = await callTool('get_explorable_lab', { slug: 'control/pid-controller-instability' });
  check('get_explorable_lab("control/pid-controller-instability") returns full verified metadata', () => {
    assert.equal(labRes.isError, false);
    const data = labRes.structuredContent;
    assert.equal(data.slug, 'control/pid-controller-instability');
    assert.equal(data.discipline.id, 'control');
    assert.equal(data.canonical_url, 'https://explorablepress.com/control/pid-controller-instability/');
    assert.equal(data.localized_urls.zh, 'https://explorablepress.com/control/zh/pid-controller-instability/');
    assert.equal(data.localized_urls.ja, 'https://explorablepress.com/control/ja/pid-controller-instability/');
    assert.equal(data.localized_urls.ko, undefined);
    assert.ok(data.embed_snippet.includes('data-explorable="control/pid-controller-instability"'));
  });

  const labUrlRes = await callTool('get_explorable_lab', {
    slug: 'https://explorablepress.com/control/zh/pid-controller-instability/',
  });
  check('get_explorable_lab normalizes full localized URL cleanly', () => {
    assert.equal(labUrlRes.isError, false);
    assert.equal(labUrlRes.structuredContent.slug, 'control/pid-controller-instability');
  });

  // 6. Tool 4: get_embed_snippet + strict XSS / injection rejection
  const embedRes = await callTool('get_embed_snippet', {
    slug: 'control/pid-controller-instability',
    lang: 'zh',
    height: 820,
  });
  check('get_embed_snippet generates exact validated HTML snippet', () => {
    assert.equal(embedRes.isError, false);
    const data = embedRes.structuredContent;
    assert.equal(
      data.html,
      '<div data-explorable="control/pid-controller-instability" data-lang="zh" data-height="820"></div>\n<script async src="https://explorablepress.com/embed.js"></script>'
    );
  });

  const xssPayloads = [
    'control/pid-controller-instability"><script>alert(1)</script>',
    'javascript:alert(1)',
    '../etc/passwd',
    'control/../../evil',
    'https://evil.example.com/control/pid-controller-instability/',
    'control/nonexistent-fake-lab',
    '<img src=x onerror=alert(1)>',
  ];

  for (const payload of xssPayloads) {
    const badRes = await callTool('get_embed_snippet', { slug: payload });
    check(`get_embed_snippet rejects unsafe/unverified payload: ${payload.slice(0, 32)}`, () => {
      assert.equal(badRes.isError, true);
    });
  }

  // 7. Regression tests: malformed JSON-RPC payloads, null params, size caps & empty/oversized batches
  const nullBodyRes = await worker.fetch(
    new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'null',
    })
  );
  const nullBodyJson = await nullBodyRes.json();
  check('POST /mcp with null JSON body returns -32600 (no crash)', () => {
    assert.equal(nullBodyRes.status, 200);
    assert.equal(nullBodyJson.error.code, -32600);
  });

  const nullInBatchRes = await worker.fetch(
    new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([null, { jsonrpc: '2.0', id: 7, method: 'ping' }]),
    })
  );
  const nullInBatchJson = await nullInBatchRes.json();
  check('POST /mcp with [null, ping] batch returns [-32600, ping] (no crash)', () => {
    assert.equal(nullInBatchRes.status, 200);
    assert.equal(Array.isArray(nullInBatchJson), true);
    assert.equal(nullInBatchJson[0].error.code, -32600);
    assert.equal(nullInBatchJson[1].id, 7);
    assert.deepEqual(nullInBatchJson[1].result, {});
  });

  const initNullParams = await rpc('initialize', null, 8);
  check('POST /mcp initialize with params: null succeeds cleanly', () => {
    assert.equal(initNullParams.id, 8);
    assert.equal(initNullParams.result.serverInfo.name, 'explorable-mcp');
  });

  const callNullParams = await rpc('tools/call', null, 9);
  check('POST /mcp tools/call with params: null returns -32602 (no crash)', () => {
    assert.equal(callNullParams.id, 9);
    assert.equal(callNullParams.error.code, -32602);
  });

  const emptyBatchRes = await worker.fetch(
    new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '[]',
    })
  );
  const emptyBatchJson = await emptyBatchRes.json();
  check('POST /mcp with empty batch [] returns -32600 per JSON-RPC 2.0', () => {
    assert.equal(emptyBatchRes.status, 200);
    assert.equal(emptyBatchJson.error.code, -32600);
  });

  const bigBatch = Array.from({ length: 21 }, (_, idx) => ({
    jsonrpc: '2.0',
    id: idx + 1,
    method: 'ping',
  }));
  const bigBatchRes = await worker.fetch(
    new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bigBatch),
    })
  );
  const bigBatchJson = await bigBatchRes.json();
  check('POST /mcp with >20 batch items returns -32600', () => {
    assert.equal(bigBatchRes.status, 200);
    assert.equal(bigBatchJson.error.code, -32600);
  });

  const oversizedBody = JSON.stringify({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/call',
    params: { name: 'search_explorable_labs', arguments: { query: 'a'.repeat(70000) } },
  });
  const oversizedRes = await worker.fetch(
    new Request('https://explorable-mcp.bearcatty.workers.dev/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedBody,
    })
  );
  check('POST /mcp with >64KB body returns HTTP 413 Payload Too Large', () => {
    assert.equal(oversizedRes.status, 413);
  });

  const longQueryRes = await callTool('search_explorable_labs', { query: 'Kalman ' + 'x'.repeat(500) });
  check('search_explorable_labs truncates query cleanly to <=200 chars', () => {
    assert.equal(longQueryRes.isError, false);
    assert.equal(longQueryRes.structuredContent.query.length, 200);
  });

  // 8. Skill mirror check
  check('SKILL.md and skills/explorable-labs/SKILL.md are identical', () => {
    const a = fs.readFileSync(path.join(REPO_ROOT, 'SKILL.md'), 'utf8');
    const b = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'explorable-labs', 'SKILL.md'), 'utf8');
    assert.equal(a, b);
  });

  // 9. Generic public repo hygiene check across every repo file
  const forbiddenPatterns = [
    ['/', 'Users', '/'].join(''),
    ['/', 'home', '/'].join(''),
    ['C:', '\\', 'Users', '\\'].join(''),
    ['ghp', '_'].join(''),
    ['github_pat', '_'].join(''),
    ['AK', 'IA'].join(''),
    ['PRIVATE', ' KEY'].join(''),
    ['@', 'internal'].join(''),
  ];
  const files = walkFiles(REPO_ROOT);
  const violations = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const pat of forbiddenPatterns) {
      if (text.includes(pat)) {
        violations.push(`${path.relative(REPO_ROOT, f)} matched "${pat}"`);
      }
    }
  }
  check(`Zero local paths or secret patterns across ${files.length} repo files`, () => {
    assert.deepEqual(violations, []);
  });

  console.log(`\nALL ${passed} TESTS PASSED.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
