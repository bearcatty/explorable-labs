#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseSourcePath() {
  const idx = process.argv.indexOf('--source');
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  if (process.env.EXPLORABLE_TRACKS_CONFIG) {
    return path.resolve(process.env.EXPLORABLE_TRACKS_CONFIG);
  }
  return path.resolve(REPO_ROOT, '..', 'explorable', 'hub', 'tracks.config.json');
}

const FALLBACK_LANGS = {
  classics: ['en', 'zh'],
  papers: ['en', 'zh'],
  patents: ['en', 'zh'],
  sec: ['en', 'zh', 'ja', 'ko'],
  economics: ['en', 'zh', 'ja', 'ko'],
};

function detectWorkLangs(distDir, trackId, route) {
  if (!distDir || !fs.existsSync(distDir)) {
    return FALLBACK_LANGS[trackId] || ['en', 'zh', 'ja'];
  }
  const rel = route.replace(/^\/+/, '');
  const rest = rel.startsWith(`${trackId}/`) ? rel.slice(trackId.length + 1) : rel;
  const langs = [];
  if (fs.existsSync(path.join(distDir, rel, 'index.html'))) langs.push('en');
  for (const lang of ['zh', 'ja', 'ko']) {
    if (fs.existsSync(path.join(distDir, trackId, lang, rest, 'index.html'))) {
      langs.push(lang);
    }
  }
  return langs.length > 0 ? langs : (FALLBACK_LANGS[trackId] || ['en', 'zh']);
}

function main() {
  const sourcePath = parseSourcePath();
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`tracks.config.json not found at ${sourcePath}`);
  }

  const distDir = path.join(path.dirname(sourcePath), 'dist');
  const raw = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const siteOrigin = (raw.siteOrigin || 'https://explorablepress.com').replace(/\/+$/, '');

  const disciplines = [];
  const works = [];
  const seenSlugs = new Set();
  let totalWorkRoutes = 0;

  for (const track of raw.tracks || []) {
    const trackLangSet = new Set();
    const trackWorks = track.works || [];

    for (const work of trackWorks) {
      const route = work.route.startsWith('/') ? work.route : `/${work.route}`;
      const normalizedRoute = route.endsWith('/') ? route : `${route}/`;
      const slug = normalizedRoute.replace(/^\/+|\/+$/g, '');

      if (!slug.startsWith(`${track.id}/`)) {
        throw new Error(`Work slug "${slug}" does not start with track prefix "${track.id}/"`);
      }
      if (slug.includes('..') || /[<>"'`\s]/.test(slug)) {
        throw new Error(`Unsafe work slug detected: "${slug}"`);
      }
      if (seenSlugs.has(slug)) {
        throw new Error(`Duplicate work slug detected: "${slug}"`);
      }
      seenSlugs.add(slug);

      const langs = detectWorkLangs(distDir, track.id, normalizedRoute);
      langs.forEach((l) => trackLangSet.add(l));
      totalWorkRoutes += langs.length;

      works.push({
        slug,
        discipline: track.id,
        disciplineNum: track.num,
        route: normalizedRoute,
        url: `${siteOrigin}${normalizedRoute}`,
        title: {
          en: work.title?.en || '',
          zh: work.title?.zh || '',
        },
        identifier: work.identifier || '',
        mechanic: {
          en: work.mechanic?.en || '',
          zh: work.mechanic?.zh || '',
        },
        langs,
      });
    }

    const basePath = track.basePath.startsWith('/') ? track.basePath : `/${track.basePath}`;
    const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
    const orderedLangs = ['en', 'zh', 'ja', 'ko'].filter((l) => trackLangSet.has(l));

    disciplines.push({
      id: track.id,
      num: track.num,
      basePath: normalizedBase,
      url: `${siteOrigin}${normalizedBase}`,
      title: {
        en: track.title?.en || '',
        zh: track.title?.zh || '',
      },
      tag: {
        en: track.tag?.en || '',
        zh: track.tag?.zh || '',
      },
      primarySource: {
        en: track.primarySource?.en || '',
        zh: track.primarySource?.zh || '',
      },
      verifiedMetric: {
        en: track.verifiedMetric?.en || '',
        zh: track.verifiedMetric?.zh || '',
      },
      redTeamScore: track.redTeamScore || '',
      summary: {
        en: track.summary?.en || '',
        zh: track.summary?.zh || '',
      },
      langs: orderedLangs,
      workCount: trackWorks.length,
    });
  }

  const catalog = {
    schemaVersion: '1.0.0',
    siteOrigin,
    brandName: raw.brandName || 'Explorable Press',
    publishedDate: raw.publishedDate || '2026-12-26',
    embedScript: `${siteOrigin}/embed.js`,
    mcpEndpoint: 'https://explorable-mcp.bearcatty.workers.dev/mcp',
    stats: {
      disciplines: disciplines.length,
      works: works.length,
      workRoutes: totalWorkRoutes,
    },
    disciplines,
    works,
  };

  const outPath = path.join(REPO_ROOT, 'src', 'catalog.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(catalog) + '\n', 'utf8');

  const bytes = fs.statSync(outPath).size;
  console.log(
    `Synced ${disciplines.length} disciplines, ${works.length} works (${totalWorkRoutes} localized work routes) -> src/catalog.json (${(bytes / 1024).toFixed(1)} KB)`
  );
}

main();
