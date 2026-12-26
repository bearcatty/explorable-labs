# Explorable Labs

Open-source Agent Skill and zero-auth Cloudflare Workers read-only MCP server for **[Explorable Press](https://explorablepress.com/)**: **33 disciplines x 20 works = 660 Red-Team-verified interactive primary-source labs** across `EN`, `ZH`, `JA`, and `KO`.

Give Claude Code, Cursor, Codex, Windsurf, or ChatGPT direct access to search all 660 interactive labs, retrieve verified primary-source citations (arXiv, SEC 10-K, USPTO, RFC, Project Gutenberg), and generate responsive zero-dependency `embed.js` snippets.

## 30-Second Quickstart

Install the agent skill in one command:

```bash
npx skills add bearcatty/explorable-labs
```

Add the free, zero-auth read-only MCP server to Claude Desktop, Cursor, Claude Code, or Windsurf (`mcp-config.json`):

```json
{
  "mcpServers": {
    "explorable-labs": {
      "url": "https://explorable-mcp.bearcatty.workers.dev/mcp"
    }
  }
}
```

No API key, OAuth, or account is required.

## 4 Read-Only MCP Tools

Endpoint: `https://explorable-mcp.bearcatty.workers.dev/mcp`

| Tool | Purpose |
|---|---|
| `list_explorable_disciplines` | Lists all 33 disciplines with work counts, Red-Team scores, available languages, and canonical URLs |
| `search_explorable_labs` | Full-text search across all 660 labs by EN/ZH title, discipline, primary-source ID (`arXiv`, `RFC`, `NVDA`, `USPTO`), or interactive mechanic |
| `get_explorable_lab` | Retrieves full primary-source metadata, verified localized routes, and copy-pasteable `embed.js` HTML for a lab slug |
| `get_embed_snippet` | Generates a strictly validated responsive `https://explorablepress.com/embed.js` snippet (rejects unverified slugs and unsafe characters) |

Direct `curl` check:

```bash
curl -sS https://explorable-mcp.bearcatty.workers.dev/health

curl -sS -X POST https://explorable-mcp.bearcatty.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_explorable_labs","arguments":{"query":"Black-Scholes","limit":3}}}'
```

## 1-Line Zero-Dependency Embed

Embed any verified lab into blogs, documentation, or course pages with automatic height resizing:

```html
<div data-explorable="control/pid-controller-instability" data-lang="en" data-height="740"></div>
<script async src="https://explorablepress.com/embed.js"></script>
```

## All 33 Disciplines (660 Verified Labs)

| # | ID | Discipline | Labs | Red-Team Score | Languages |
|---|---|---|---:|---:|---|
| 01 | `classics` | [Explorable Classics](https://explorablepress.com/classics/) | 20 | 9.38 / 10 | EN, ZH |
| 02 | `papers` | [Explorable Papers](https://explorablepress.com/papers/) | 20 | 9.42 / 10 | EN, ZH |
| 03 | `patents` | [Patent & Failure Visual Atlas](https://explorablepress.com/patents/) | 20 | 9.45 / 10 | EN, ZH |
| 04 | `sec` | [SEC 10-K Redline Atlas](https://explorablepress.com/sec/) | 20 | 9.52 / 10 | EN, ZH, JA, KO |
| 05 | `systems` | [Explorable Systems](https://explorablepress.com/systems/) | 20 | 9.32 / 10 | EN, ZH, JA |
| 06 | `economics` | [Explorable Economics](https://explorablepress.com/economics/) | 20 | 9.48 / 10 | EN, ZH, JA, KO |
| 07 | `history` | [Explorable History](https://explorablepress.com/history/) | 20 | 9.37 / 10 | EN, ZH, JA |
| 08 | `law` | [Explorable Law](https://explorablepress.com/law/) | 20 | 9.30 / 10 | EN, ZH, JA |
| 09 | `music` | [Explorable Music & Acoustics](https://explorablepress.com/music/) | 20 | 9.33 / 10 | EN, ZH, JA |
| 10 | `crypto` | [Explorable Cryptography](https://explorablepress.com/crypto/) | 20 | 9.48 / 10 | EN, ZH, JA |
| 11 | `biology` | [Explorable Biology](https://explorablepress.com/biology/) | 20 | 9.45 / 10 | EN, ZH, JA |
| 12 | `physics` | [Explorable Physics](https://explorablepress.com/physics/) | 20 | 9.63 / 10 | EN, ZH, JA |
| 13 | `math` | [Explorable Probability & Math](https://explorablepress.com/math/) | 20 | 9.43 / 10 | EN, ZH, JA |
| 14 | `algorithms` | [Explorable Algorithms](https://explorablepress.com/algorithms/) | 20 | 9.53 / 10 | EN, ZH, JA |
| 15 | `graphics` | [Explorable Graphics & Optics](https://explorablepress.com/graphics/) | 20 | 9.45 / 10 | EN, ZH, JA |
| 16 | `climate` | [Explorable Climate & Grids](https://explorablepress.com/climate/) | 20 | 9.60 / 10 | EN, ZH, JA |
| 17 | `linguistics` | [Explorable Language & Info](https://explorablepress.com/linguistics/) | 20 | 9.57 / 10 | EN, ZH, JA |
| 18 | `control` | [Explorable Control & Robotics](https://explorablepress.com/control/) | 20 | 9.55 / 10 | EN, ZH, JA |
| 19 | `circuits` | [Explorable Circuits & Logic](https://explorablepress.com/circuits/) | 20 | 9.55 / 10 | EN, ZH, JA |
| 20 | `chemistry` | [Explorable Chemistry & Thermo](https://explorablepress.com/chemistry/) | 20 | 9.62 / 10 | EN, ZH, JA |
| 21 | `astronomy` | [Explorable Astronomy](https://explorablepress.com/astronomy/) | 20 | 9.60 / 10 | EN, ZH, JA |
| 22 | `architecture` | [Explorable Architecture](https://explorablepress.com/architecture/) | 20 | 9.63 / 10 | EN, ZH, JA |
| 23 | `finance` | [Explorable Financial Math](https://explorablepress.com/finance/) | 20 | 9.58 / 10 | EN, ZH, JA |
| 24 | `vision` | [Explorable Vision Science](https://explorablepress.com/vision/) | 20 | 9.55 / 10 | EN, ZH, JA |
| 25 | `voting` | [Explorable Voting Systems](https://explorablepress.com/voting/) | 20 | 9.68 / 10 | EN, ZH, JA |
| 26 | `signals` | [Explorable Signal Processing](https://explorablepress.com/signals/) | 20 | 9.38 / 10 | EN, ZH, JA |
| 27 | `earth` | [Explorable Earth Science](https://explorablepress.com/earth/) | 20 | 9.33 / 10 | EN, ZH, JA |
| 28 | `aerodynamics` | [Explorable Aerodynamics](https://explorablepress.com/aerodynamics/) | 20 | 9.30 / 10 | EN, ZH, JA |
| 29 | `neuroscience` | [Explorable Neuroscience](https://explorablepress.com/neuroscience/) | 20 | 9.32 / 10 | EN, ZH, JA |
| 30 | `operations` | [Explorable Operations Research](https://explorablepress.com/operations/) | 20 | 9.47 / 10 | EN, ZH, JA |
| 31 | `materials` | [Explorable Materials Science](https://explorablepress.com/materials/) | 20 | 9.38 / 10 | EN, ZH, JA |
| 32 | `cartography` | [Explorable Cartography](https://explorablepress.com/cartography/) | 20 | 9.30 / 10 | EN, ZH, JA |
| 33 | `statistics` | [Explorable Causal Statistics](https://explorablepress.com/statistics/) | 20 | 9.38 / 10 | EN, ZH, JA |

## Local Verification & Self-Hosting

Zero runtime dependencies. Requires Node.js 22+ to run local tests directly against `worker/src/index.ts`.

```bash
# Run full MCP + security + hygiene test suite
node scripts/test-mcp.mjs

# Re-sync src/catalog.json from Explorable Press tracks.config.json
node scripts/sync-catalog.mjs --source /path/to/tracks.config.json

# Deploy to Cloudflare Workers free tier (0 KV writes, 0 paid APIs)
npx wrangler deploy --config worker/wrangler.toml
```

## License

MIT. See [LICENSE](LICENSE).
