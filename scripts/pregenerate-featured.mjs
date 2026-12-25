import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { buildGalaxyModel, normalizeBriefing } from '../shared/cosmic-engine.js';

const OUTPUT_DIR = path.resolve('public/featured');

const TARGETS = [
  { login: 'Basil-Ismail', soloVoice: 'Sadaltager', includeDuet: true },
  { login: 'torvalds', soloVoice: 'Charon', includeDuet: false },
  { login: 'karpathy', soloVoice: 'Sadaltager', includeDuet: false },
  { login: 'yyx990803', soloVoice: 'Sulafat', includeDuet: false },
];

const apiKey = process.env.GEMINI_STUDIO_KEY || process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Missing GEMINI_STUDIO_KEY or GEMINI_API_KEY environment variable.');
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { apiVersion: 'v1beta', timeout: 120_000 },
});

function fetchJsonViaGh(endpoint) {
  const out = execFileSync('gh', ['api', endpoint], {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  return JSON.parse(out);
}

async function fetchGitHubProfile(login) {
  try {
    const user = fetchJsonViaGh(`users/${login}`);
    const repos = fetchJsonViaGh(`users/${login}/repos?per_page=40&sort=updated`);
    return { user, repos };
  } catch (err) {
    console.warn(`gh api fallback to REST fetch for ${login}: ${err.message}`);
    const headers = { 'User-Agent': 'ProtonAtlas/1.0', Accept: 'application/vnd.github+json' };
    const [uRes, rRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, { headers }),
      fetch(`https://api.github.com/users/${encodeURIComponent(login)}/repos?per_page=40&sort=updated`, { headers }),
    ]);
    if (!uRes.ok) throw new Error(`GitHub user fetch failed (${uRes.status}) for ${login}`);
    if (!rRes.ok) throw new Error(`GitHub repos fetch failed (${rRes.status}) for ${login}`);
    return { user: await uRes.json(), repos: await rRes.json() };
  }
}

const BRIEFING_SCHEMA = {
  type: 'object',
  properties: {
    sectorTitle: { type: 'string', description: 'Evocative uppercase celestial sector name (2 to 4 words).' },
    spectralSummary: { type: 'string', description: 'Two crisp, awe-inspired sentences summarizing this developer star system based on real repos and bio.' },
    planetNotes: {
      type: 'array',
      description: 'Exactly 4 flagship repository astronomical field notes.',
      minItems: 3,
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          repoName: { type: 'string' },
          note: { type: 'string', description: 'One vivid sentence treating the repo as a planet.' },
        },
        required: ['repoName', 'note'],
      },
    },
    soloScript: {
      type: 'string',
      description: '45 to 60 word verbatim spoken astronomy narration (~18-22 seconds). Include 1 or 2 <short pause> tags for dramatic pacing. No markdown, no hashtags, no emojis.',
    },
    duetTurns: {
      type: 'array',
      description: '4-turn lively space-observatory dialogue between Nova and Orion (~65 words total). Use plain text with optional <short pause> tags.',
      minItems: 4,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          speaker: { type: 'string', enum: ['Nova', 'Orion'] },
          style: { type: 'string', description: 'Short delivery style direction for TTS.' },
          text: { type: 'string', description: 'Verbatim spoken line without speaker name prefix.' },
        },
        required: ['speaker', 'style', 'text'],
      },
    },
  },
  required: ['sectorTitle', 'spectralSummary', 'planetNotes', 'soloScript', 'duetTurns'],
};

async function generateBriefing(galaxy, includeDuet) {
  const repoDigest = galaxy.flagships
    .concat(galaxy.planets.filter((p) => !p.isFlagship).slice(0, 7))
    .map(
      (p) =>
        `- ${p.name} (${p.language}, ${p.archetype.name}, ${p.stargazers_count} stars, ${p.forks_count} forks, ${p.size} KB): ${p.description || 'no description'}`
    )
    .join('\n');

  const personalizedCue =
    galaxy.user.login.toLowerCase() === 'basil-ismail'
      ? `Personalize prominently around Basil Ismail's Proton identity from his bio ("positive, stable, and stubbornly fundamental"), his 42 School low-level C and C++ forge worlds (like Philosophers, push_swap, 42_examshell, CPP_modules_42, so_long), his space hackathon worlds (NasaSpaceApp, Meteor-Madness), and his massive amber gas giant system-design-notes. Make the duet feel thrilling and showcase-worthy for a LinkedIn audience discovering this 3D developer galaxy.`
      : `Highlight the real landmark repositories and engineering legacy that made ${galaxy.user.name} (${galaxy.user.login}) famous.`;

  const prompt = [
    'You are the Chief Cartographer of PROTON ATLAS, a cinematic 3D orbital observatory turning GitHub profiles into living star systems.',
    `Developer: ${galaxy.user.name} (@${galaxy.user.login})`,
    `Bio: ${galaxy.user.bio || 'Not specified'}`,
    `Spectral Class: ${galaxy.star.spectralClass} (${galaxy.star.temperatureK}K)`,
    `Total Public Repos: ${galaxy.stats.totalRepos} | Mapped Worlds: ${galaxy.stats.mappedWorlds} | Stars: ${galaxy.stats.totalStars} | Followers: ${galaxy.stats.followers}`,
    `Top Languages: ${galaxy.stats.languages.map((l) => `${l.name} (${l.share}%)`).join(', ')}`,
    'Key Orbiting Worlds:',
    repoDigest,
    '',
    personalizedCue,
    'Write concise, vivid, non-cheesy astronomical narration that sounds awesome when spoken aloud. Pronounce underscores as spaces naturally when mentioning repo names (e.g., "forty-two exam shell", "push swap", "NASA Space App", "system design notes").',
    includeDuet
      ? 'Keep soloScript between 48 and 60 words with <short pause> cues. Keep duetTurns to 4 snappy alternating turns (Nova, Orion, Nova, Orion) totaling ~65 to 75 words.'
      : 'Keep soloScript between 42 and 56 words with <short pause> cues. Still populate duetTurns with 4 brief alternating lines.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: BRIEFING_SCHEMA,
    },
  });

  const parsed = JSON.parse(interaction.output_text);
  return normalizeBriefing(parsed, galaxy);
}

async function synthesizeSoloWav(text, voice) {
  const interaction = await ai.interactions.create({
    model: 'gemini-3.8-flash-tts',
    store: false,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'cinematic deep-space astronomer, warm, resonant, articulate, slightly awe-inspired',
              },
            ],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice }],
    },
  });

  if (!interaction.output_audio?.data) {
    throw new Error(`No audio data returned for voice ${voice}`);
  }
  return Buffer.from(interaction.output_audio.data, 'base64');
}

async function synthesizeDuetWav(turns) {
  const interaction = await ai.interactions.create({
    model: 'gemini-3.8-flash-tts',
    store: false,
    input: [
      {
        type: 'user_input',
        content: turns.map((turn) => ({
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
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: {
        speakers: [
          { speaker: 'Nova', voice: 'Kore' },
          { speaker: 'Orion', voice: 'Puck' },
        ],
      },
    },
  });

  if (!interaction.output_audio?.data) {
    throw new Error('No audio data returned for multi-speaker duet');
  }
  return Buffer.from(interaction.output_audio.data, 'base64');
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const target of TARGETS) {
    const slug = target.login.toLowerCase();
    console.log(`\n=== Generating ${target.login} (${slug}) ===`);
    const { user, repos } = await fetchGitHubProfile(target.login);
    const trimmedUser = {
      login: user.login,
      name: user.name,
      bio: user.bio,
      avatar_url: user.avatar_url,
      public_repos: user.public_repos,
      followers: user.followers,
      following: user.following,
      created_at: user.created_at,
      html_url: user.html_url,
    };
    const trimmedRepos = (Array.isArray(repos) ? repos : []).map((r) => ({
      name: r.name,
      description: r.description,
      language: r.language,
      stargazers_count: r.stargazers_count,
      forks_count: r.forks_count,
      size: r.size,
      updated_at: r.updated_at,
      fork: r.fork,
      html_url: r.html_url,
      topics: r.topics || [],
    }));

    const galaxy = buildGalaxyModel(trimmedUser, trimmedRepos);
    console.log(`Mapped ${galaxy.stats.mappedWorlds} worlds | Flagships: ${galaxy.flagships.map((f) => f.name).join(', ')}`);

    const briefing = await generateBriefing(galaxy, target.includeDuet);
    console.log(`Sector title: ${briefing.sectorTitle}`);

    const soloWav = await synthesizeSoloWav(briefing.soloScript, target.soloVoice);
    const soloFile = `${slug}-solo.wav`;
    fs.writeFileSync(path.join(OUTPUT_DIR, soloFile), soloWav);
    console.log(`Wrote ${soloFile} (${Math.round(soloWav.length / 1024)} KB)`);

    const audioUrls = { solo: `/featured/${soloFile}` };

    if (target.includeDuet) {
      const duetWav = await synthesizeDuetWav(briefing.duetTurns);
      const duetFile = `${slug}-duet.wav`;
      fs.writeFileSync(path.join(OUTPUT_DIR, duetFile), duetWav);
      console.log(`Wrote ${duetFile} (${Math.round(duetWav.length / 1024)} KB)`);
      audioUrls.duet = `/featured/${duetFile}`;
    }

    const payload = {
      user: trimmedUser,
      repos: trimmedRepos,
      briefing,
      audioUrls,
      soloVoice: target.soloVoice,
      generatedAt: new Date().toISOString(),
    };

    const jsonFile = `${slug}.json`;
    fs.writeFileSync(path.join(OUTPUT_DIR, jsonFile), JSON.stringify(payload, null, 2));
    console.log(`Wrote ${jsonFile}`);
  }

  console.log('\nAll featured star systems pre-generated successfully.');
}

main().catch((err) => {
  console.error('Pre-generation failed:', err);
  process.exit(1);
});
