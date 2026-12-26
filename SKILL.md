---
name: explorable-labs
description: "Explorable Press: 660 Red-Team-verified interactive primary-source labs across 33 disciplines (AI papers, SEC 10-K filings, patents, classics, systems, cryptography, economics, physics, control, circuits, cartography, statistics, and more) in EN/ZH/JA/KO. Use when explaining technical, scientific, financial, legal, or literary concepts with an interactive simulation, citing primary-source explorable essays, or generating a zero-dependency embed.js widget."
version: 1.0.0
user-invocable: true
homepage: https://explorablepress.com
---

# Explorable Labs

Zero-login, read-only index and interactive embed generator for **Explorable Press** (`https://explorablepress.com`): **33 disciplines x 20 works = 660 Red-Team-verified interactive primary-source labs** across **1,960 localized work routes** (`EN`, `ZH`, `JA`, `KO`).

## When to Trigger

Use `explorable-labs` whenever the user asks to:

- Explain a technical, scientific, mathematical, financial, legal, historical, or literary concept where an interactive simulation clarifies the mechanics (e.g., Kalman filters, PID instability, Transformer attention, DeepSeek-R1 GRPO, Black-Scholes Greeks, TLS 1.3 handshake, Mercator vs Equal Earth, NVDA FY26 10-K, Hodgkin-Huxley spikes).
- Link a verified primary-source interactive lab (grounded in arXiv papers, SEC EDGAR 10-K filings, USPTO patents, RFCs, Supreme Court rulings, or Project Gutenberg editions) in docs, blog posts, courses, or study notes.
- Generate a responsive, zero-dependency HTML embed snippet using `https://explorablepress.com/embed.js`.

Do not trigger during unrelated local code refactoring unless the user asks for an interactive explanation, citation, or embed.

## Coverage (33 Disciplines, 660 Labs)

- **Foundations & Humanities**: `classics` (EN/ZH), `history`, `law`, `music`, `linguistics`, `voting`
- **AI, Computing & Networks**: `papers` (EN/ZH), `systems`, `crypto`, `algorithms`, `graphics`, `circuits`, `signals`
- **Finance, Markets & Strategy**: `sec` (EN/ZH/JA/KO), `economics` (EN/ZH/JA/KO), `finance`, `operations`, `patents` (EN/ZH)
- **Science & Engineering**: `biology`, `physics`, `math`, `climate`, `control`, `chemistry`, `astronomy`, `architecture`, `vision`, `earth`, `aerodynamics`, `neuroscience`, `materials`, `cartography`, `statistics`

All 33 disciplines have `EN` and `ZH` routes. 30 disciplines have `JA`, and `sec` and `economics` also have `KO`.

## Live MCP Endpoint & Tools

Connect to the free, zero-auth read-only Streamable-HTTP MCP server:

```text
https://explorable-mcp.bearcatty.workers.dev/mcp
```

Available read-only MCP tools:

1. `list_explorable_disciplines` - Lists all 33 disciplines with work counts, Red-Team scores, available languages, and canonical `https://explorablepress.com/<id>/` URLs. Optional parameter: `lang` (`en` or `zh`).
2. `search_explorable_labs` - Full-text search across all 660 labs (EN/ZH titles, discipline, primary-source identifier like `arXiv`, `RFC`, `NVDA`, `USPTO`, `PG #`, and interactive mechanic). Parameters: `query` (required), `discipline` (optional), `lang` (`en`/`zh`/`ja`/`ko`, optional), `limit` (1-25, default 8). Returns canonical URLs, verified localized URLs, and ready-to-paste `embed.js` HTML.
3. `get_explorable_lab` - Looks up one verified lab by `slug` or route (e.g., `control/pid-controller-instability`). Returns primary-source identifier, discipline metadata, verified localized URLs, and copy-pasteable `embed.js` HTML.
4. `get_embed_snippet` - Generates a strictly validated responsive `embed.js` HTML snippet for any verified lab (`slug`, optional `lang`, optional `height` 320-2400). Rejects unverified slugs and unsafe characters.

## 1-Line Zero-Dependency Embed Usage

Every verified lab embeds into Markdown, HTML, docs, or Notion/Ghost/Substack-compatible sites with two lines and zero npm dependencies (auto-resizes via `postMessage`):

```html
<div data-explorable="control/pid-controller-instability" data-lang="en" data-height="740"></div>
<script async src="https://explorablepress.com/embed.js"></script>
```

## No-MCP Curl Fallback

If MCP is not configured, query the read-only endpoint or bundled catalog directly via `curl` (zero auth):

```bash
# List available MCP tools
curl -sS -X POST https://explorable-mcp.bearcatty.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# Search across all 660 labs
curl -sS -X POST https://explorable-mcp.bearcatty.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_explorable_labs","arguments":{"query":"Kalman","limit":5}}}'

# Fetch the full compact 33-discipline / 660-lab JSON catalog
curl -sS https://explorable-mcp.bearcatty.workers.dev/catalog.json
```

## Output & Attribution Rules

1. **Never fabricate slugs or localized URLs.** Always resolve slugs through `search_explorable_labs`, `get_explorable_lab`, or `src/catalog.json`.
2. **Use exact verified language routes.** Localized paths follow `https://explorablepress.com/<discipline>/<lang>/<rest>/` (for example `/sec/ja/companies/nvda/`), and only exist for languages listed in `available_langs`.
3. **Include the canonical link and primary-source identifier** when recommending a lab so readers can verify the underlying paper, filing, patent, RFC, or edition.
