import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  buildFallbackBriefing,
  buildGalaxyModel,
  normalizeBriefing,
} from './shared/cosmic-engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PUBLIC_DIR = path.join(__dirname, 'public');

const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const GITHUB_CACHE_TTL_MS = 15 * 60 * 1000;
const githubCache = new Map();
const narrationCache = new Map();
const MAX_GITHUB_CACHE = 100;
const MAX_NARRATION_CACHE = 25;

const BRIEFING_SCHEMA = {
  type: 'object',
  properties: {
    sectorTitle: { type: 'string' },
    spectralSummary: { type: 'string' },
    planetNotes: {
      type: 'array',
      minItems: 3,
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          repoName: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['repoName', 'note'],
      },
    },
    soloScript: { type: 'string' },
    duetTurns: {
      type: 'array',
      minItems: 4,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          speaker: { type: 'string', enum: ['Nova', 'Orion'] },
          style: { type: 'string' },
          text: { type: 'string' },
        },
        required: ['speaker', 'style', 'text'],
      },
    },
  },
  required: ['sectorTitle', 'spectralSummary', 'planetNotes', 'soloScript', 'duetTurns'],
};

function getServerGeminiClient() {
  const apiKey = process.env.GEMINI_STUDIO_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length < 10) return null;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { apiVersion: 'v1beta', timeout: 120_000 },
  });
}

function setBoundedMap(map, key, value, maxSize) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > maxSize) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

function readFeaturedPayload(slug) {
  const candidates = [
    path.join(DIST_DIR, 'featured', `${slug}.json`),
    path.join(PUBLIC_DIR, 'featured', `${slug}.json`),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function trimUser(user) {
  return {
    login: user.login,
    name: user.name || user.login,
    bio: user.bio || '',
    avatar_url: user.avatar_url || '',
    public_repos: user.public_repos ?? 0,
    followers: user.followers ?? 0,
    following: user.following ?? 0,
    created_at: user.created_at || null,
    html_url: user.html_url || `https://github.com/${user.login}`,
  };
}

function trimRepos(repos) {
  return (Array.isArray(repos) ? repos : []).map((r) => ({
    name: r.name,
    description: r.description || '',
    language: r.language || null,
    stargazers_count: r.stargazers_count || 0,
    forks_count: r.forks_count || 0,
    size: r.size || 0,
    updated_at: r.updated_at || null,
    fork: Boolean(r.fork),
    html_url: r.html_url || '',
    topics: Array.isArray(r.topics) ? r.topics : [],
  }));
}

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '256kb' }));
app.use((err, _req, res, next) => {
  if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }
  return next(err);
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasLiveNarrator: Boolean(process.env.GEMINI_STUDIO_KEY || process.env.GEMINI_API_KEY),
  });
});

app.get('/api/github/:username', async (req, res) => {
  const username = String(req.params.username || '').trim();
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'Invalid GitHub username format.' });
  }

  const slug = username.toLowerCase();
  const featured = readFeaturedPayload(slug);
  if (featured) {
    return res.json({ ...featured, source: 'featured' });
  }

  const cached = githubCache.get(slug);
  if (cached && Date.now() - cached.ts < GITHUB_CACHE_TTL_MS) {
    return res.json({ ...cached.data, source: 'cache' });
  }

  try {
    const headers = {
      'User-Agent': 'ProtonAtlas/1.0',
      Accept: 'application/vnd.github+json',
    };
    const [uRes, rRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=40&sort=updated`, { headers }),
    ]);

    if (uRes.status === 404) {
      return res.status(404).json({ error: `GitHub explorer "${username}" was not found.` });
    }
    if (!uRes.ok) {
      return res.status(uRes.status === 403 ? 429 : 502).json({
        error: uRes.status === 403 ? 'GitHub rate limit reached. Try again shortly.' : 'Unable to fetch GitHub profile.',
      });
    }

    const rawUser = await uRes.json();
    const rawRepos = rRes.ok ? await rRes.json() : [];
    const data = {
      user: trimUser(rawUser),
      repos: trimRepos(rawRepos),
    };
    setBoundedMap(githubCache, slug, { ts: Date.now(), data }, MAX_GITHUB_CACHE);
    return res.json({ ...data, source: 'live' });
  } catch (err) {
    return res.status(502).json({ error: 'Network error contacting GitHub observatory feed.' });
  }
});

app.post('/api/narrate', async (req, res) => {
  const username = String(req.body?.username || req.body?.user?.login || '').trim();
  const mode = req.body?.mode === 'duet' ? 'duet' : 'solo';

  if (!username || !USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'Valid username is required.' });
  }

  const slug = username.toLowerCase();
  const featured = readFeaturedPayload(slug);
  if (featured && featured.audioUrls?.[mode]) {
    return res.json({
      briefing: featured.briefing,
      audioUrl: featured.audioUrls[mode],
      source: 'featured',
    });
  }

  const user = req.body?.user || { login: username, name: username };
  const repos = Array.isArray(req.body?.repos) ? req.body.repos : [];
  const galaxy = buildGalaxyModel(user, repos);
  const cacheKey = `${slug}:${mode}`;

  const cached = narrationCache.get(cacheKey);
  if (cached) {
    return res.json({ ...cached, source: 'cache' });
  }

  const ai = getServerGeminiClient();
  if (!ai) {
    return res.json({
      briefing: featured?.briefing || buildFallbackBriefing(galaxy),
      audioBase64: null,
      mimeType: null,
      source: 'fallback',
    });
  }

  try {
    const repoDigest = galaxy.flagships
      .concat(galaxy.planets.filter((p) => !p.isFlagship).slice(0, 6))
      .map(
        (p) =>
          `- ${p.name} (${p.language}, ${p.archetype.name}, ${p.stargazers_count} stars, ${p.size} KB): ${p.description || 'no description'}`
      )
      .join('\n');

    const briefingPrompt = [
      'You are the Chief Cartographer of PROTON ATLAS, an orbital observatory mapping GitHub profiles into 3D star systems.',
      `Developer: ${galaxy.user.name} (@${galaxy.user.login})`,
      `Bio: ${galaxy.user.bio || 'Not specified'}`,
      `Spectral Class: ${galaxy.star.spectralClass}`,
      `Repos: ${galaxy.stats.totalRepos} | Mapped Worlds: ${galaxy.stats.mappedWorlds} | Stars: ${galaxy.stats.totalStars} | Followers: ${galaxy.stats.followers}`,
      `Top Languages: ${galaxy.stats.languages.map((l) => `${l.name} (${l.share}%)`).join(', ')}`,
      'Orbiting Worlds:',
      repoDigest,
      'Write vivid, spoken astronomy narration. Keep soloScript 45 to 58 words with 1 or 2 <short pause> cues. Keep duetTurns to 4 short alternating turns (Nova, Orion, Nova, Orion) totaling ~65 words.',
    ].join('\n');

    const briefingRes = await ai.interactions.create({
      model: 'gemini-helium',
      input: briefingPrompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: BRIEFING_SCHEMA,
      },
    });

    const briefing = normalizeBriefing(JSON.parse(briefingRes.output_text), galaxy);

    const ttsInput =
      mode === 'duet'
        ? [
            {
              type: 'user_input',
              content: briefing.duetTurns.map((turn) => ({
                type: 'text',
                text: turn.text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    speaker: turn.speaker,
                    style: turn.style,
                  },
                ],
              })),
            },
          ]
        : [
            {
              type: 'user_input',
              content: [
                {
                  type: 'text',
                  text: briefing.soloScript,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style: 'cinematic deep-space astronomer, warm, resonant, articulate',
                    },
                  ],
                },
              ],
            },
          ];

    const speechConfig =
      mode === 'duet'
        ? {
            speakers: [
              { speaker: 'Nova', voice: 'Kore' },
              { speaker: 'Orion', voice: 'Puck' },
            ],
          }
        : [{ voice: 'Sadaltager' }];

    const ttsRes = await ai.interactions.create({
      model: 'gemini-3.8-flash-tts',
      store: false,
      input: ttsInput,
      response_format: { type: 'audio' },
      generation_config: { speech_config: speechConfig },
    });

    const audioBase64 = ttsRes.output_audio?.data || null;
    const payload = {
      briefing,
      audioBase64,
      mimeType: audioBase64 ? 'audio/wav' : null,
    };
    if (audioBase64) {
      setBoundedMap(narrationCache, cacheKey, payload, MAX_NARRATION_CACHE);
    }
    return res.json({ ...payload, source: audioBase64 ? 'live' : 'fallback' });
  } catch {
    return res.json({
      briefing: featured?.briefing || buildFallbackBriefing(galaxy),
      audioBase64: null,
      mimeType: null,
      source: 'fallback',
    });
  }
});

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setFeaturedCacheHeaders(res, filePath) {
  if (filePath.endsWith('.json')) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=604800');
  }
}

// Backwards-compatible redirect for cached JSON references pointing to legacy .wav narrations
app.get('/featured/:file.wav', (req, res) => {
  const safe = String(req.params.file || '').replace(/[^a-z0-9-]/gi, '');
  if (!safe) return res.status(404).end();
  return res.redirect(301, `/featured/${safe}.mp3`);
});

// Serve built production bundle with tiered Cache-Control headers
if (fs.existsSync(DIST_DIR)) {
  app.use('/assets', express.static(path.join(DIST_DIR, 'assets'), { maxAge: '365d', immutable: true }));
  app.use('/featured', express.static(path.join(DIST_DIR, 'featured'), { setHeaders: setFeaturedCacheHeaders }));
  app.use(express.static(DIST_DIR, { maxAge: '1d', index: false }));
}
if (fs.existsSync(PUBLIC_DIR)) {
  app.use('/featured', express.static(path.join(PUBLIC_DIR, 'featured'), { setHeaders: setFeaturedCacheHeaders }));
  app.use(express.static(PUBLIC_DIR, { maxAge: '1d', index: false }));
}

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  const distIndex = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndex)) {
    return res.status(503).send('Observatory build not found. Run npm run build first.');
  }

  const rawUser = String(req.query?.user || '').trim().replace(/^@+/, '');
  if (rawUser && USERNAME_RE.test(rawUser)) {
    const featured = readFeaturedPayload(rawUser.toLowerCase());
    const login = featured?.user?.login || rawUser;
    const sectorTitle = featured?.briefing?.sectorTitle || '';
    const title = `@${login}'s 3D Star System — PROTON ATLAS`;
    const desc = sectorTitle
      ? `Explore @${login}'s ${sectorTitle} star system in 3D WebGL with narrated flyby tours on PROTON ATLAS.`
      : `Explore @${login}'s GitHub repositories as a live 3D Keplerian star system on PROTON ATLAS.`;
    const pageUrl = `https://proton-atlas.cloud.run/?user=${encodeURIComponent(login)}`;

    const safeLogin = escapeHtmlAttr(login);
    const safeTitle = escapeHtmlAttr(title);
    const safeDesc = escapeHtmlAttr(desc);
    const safeUrl = escapeHtmlAttr(pageUrl);

    let html = fs.readFileSync(distIndex, 'utf8');
    html = html.replace(/<title>[^<]*<\/title>/, `<title>@${safeLogin}'s Star System — PROTON ATLAS</title>`);
    html = html.replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${safeTitle}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${safeTitle}" />`
    );
    html = html.replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${safeDesc}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${safeDesc}" />`
    );
    html = html.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:url" content="${safeUrl}" />`
    );

    res.setHeader('Cache-Control', 'no-cache');
    return res.type('html').send(html);
  }

  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(distIndex);
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`PROTON ATLAS listening at http://localhost:${port}`);
});
