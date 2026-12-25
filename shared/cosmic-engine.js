/**
 * Shared astrophysical mapping engine for PROTON ATLAS.
 * Isomorphic ES module used by pregeneration scripts, Express server, and Vite frontend.
 */

export const LANGUAGE_ARCHETYPES = {
  forge: {
    id: 'forge',
    name: 'Forge World',
    shortLabel: 'FORGE',
    primaryColor: '#EE6344',
    secondaryColor: '#F7B955',
    darkColor: '#2B1410',
    ringColor: '#F2914B',
    atmosphereColor: '#FF784F',
    languages: ['C', 'C++', 'Rust', 'Assembly', 'Zig', 'CUDA', 'Objective-C'],
  },
  ocean: {
    id: 'ocean',
    name: 'Ionized Ocean',
    shortLabel: 'OCEAN',
    primaryColor: '#38D6E8',
    secondaryColor: '#A4F0FA',
    darkColor: '#0A2736',
    ringColor: '#56D9EC',
    atmosphereColor: '#4EE2F5',
    languages: ['TypeScript', 'JavaScript', 'Dart', 'Kotlin', 'Swift', 'Scala'],
  },
  bio: {
    id: 'bio',
    name: 'Bio-Terrestrial',
    shortLabel: 'TERRAN',
    primaryColor: '#2ED899',
    secondaryColor: '#A4F2CE',
    darkColor: '#0C2D25',
    ringColor: '#4DE2A8',
    atmosphereColor: '#3CE5A6',
    languages: ['Python', 'Jupyter Notebook', 'R', 'Julia', 'Ruby', 'Elixir'],
  },
  cryo: {
    id: 'cryo',
    name: 'Cryo-Crystalline',
    shortLabel: 'CRYO',
    primaryColor: '#8CE8F8',
    secondaryColor: '#E8FAFF',
    darkColor: '#19303E',
    ringColor: '#A7ECFA',
    atmosphereColor: '#9AEBFF',
    languages: ['Go', 'Shell', 'Dockerfile', 'Makefile', 'Nix', 'C#', 'Java', 'PHP', 'Lua', 'CMake'],
  },
  terracotta: {
    id: 'terracotta',
    name: 'Solar Terracotta',
    shortLabel: 'SOLAR',
    primaryColor: '#F2914B',
    secondaryColor: '#FFD6A5',
    darkColor: '#381E11',
    ringColor: '#F7B955',
    atmosphereColor: '#FFA861',
    languages: ['HTML', 'CSS', 'SCSS', 'Vue', 'Svelte', 'Astro', 'MDX'],
  },
  gas: {
    id: 'gas',
    name: 'Amber Gas Giant',
    shortLabel: 'GIANT',
    primaryColor: '#F7B955',
    secondaryColor: '#FFF0C7',
    darkColor: '#3B2A10',
    ringColor: '#F7C978',
    atmosphereColor: '#FFD17D',
    languages: ['Markdown', 'TeX', 'JSON', 'YAML'],
  },
};

const ICONIC_REPOS = new Set([
  'nasaspaceapp',
  'system-design-notes',
  'philosophers',
  '42_examshell',
  'cpp_modules_42',
  'so_long',
  'meteor-madness',
  'push_swap',
  'libft',
  'mini-talk',
  'linux',
  'micrograd',
  'nanogpt',
  'llm.c',
  'minbpe',
  'vue',
  'vite',
  'rolldown',
  'subsurface',
  'uemacs',
]);

export function getArchetype(language) {
  if (!language) return LANGUAGE_ARCHETYPES.gas;
  const normalized = String(language).trim().toLowerCase();
  for (const arch of Object.values(LANGUAGE_ARCHETYPES)) {
    if (arch.languages.some((l) => l.toLowerCase() === normalized)) {
      return arch;
    }
  }
  return LANGUAGE_ARCHETYPES.gas;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function formatCompactNumber(num) {
  const n = Number(num) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function deriveStarIdentity(user, totalStars, totalRepos, topArchetype) {
  const login = (user.login || 'unknown').toLowerCase();
  const bio = (user.bio || '').toLowerCase();

  if (login === 'basil-ismail' || bio.includes('proton')) {
    return {
      spectralClass: `CLASS P-${user.public_repos || totalRepos || 51} // PROTON CORE`,
      spectralShort: 'PROTON CORE',
      coreColor: '#F7B955',
      secondaryColor: '#FFF0C2',
      coronaColor: '#EE6344',
      temperatureK: 5840,
      starRadius: 3.15,
    };
  }

  const gravity = totalStars * 1.4 + (user.followers || 0) * 1.1 + (user.public_repos || totalRepos) * 12;

  if (gravity > 25000) {
    return {
      spectralClass: 'CLASS O-9 // BLUE HYPERGIANT',
      spectralShort: 'HYPERGIANT',
      coreColor: '#7BE4F7',
      secondaryColor: '#F2FCFF',
      coronaColor: '#38B6E8',
      temperatureK: 31200,
      starRadius: 3.45,
    };
  }

  if (gravity > 4000) {
    return {
      spectralClass: 'CLASS B-2 // IONIC LUMINARY',
      spectralShort: 'LUMINARY',
      coreColor: '#9CEBF9',
      secondaryColor: '#FFF9E8',
      coronaColor: '#38D6E8',
      temperatureK: 18400,
      starRadius: 3.25,
    };
  }

  if (topArchetype?.id === 'forge') {
    return {
      spectralClass: 'CLASS K-4 // FORGE DYNAMO',
      spectralShort: 'FORGE DYNAMO',
      coreColor: '#F59352',
      secondaryColor: '#FFE5B8',
      coronaColor: '#EE6344',
      temperatureK: 4720,
      starRadius: 3.05,
    };
  }

  if (topArchetype?.id === 'bio') {
    return {
      spectralClass: 'CLASS G-2 // VERDANT MAIN SEQUENCE',
      spectralShort: 'MAIN SEQUENCE',
      coreColor: '#F7D070',
      secondaryColor: '#FFF8DC',
      coronaColor: '#2ED899',
      temperatureK: 5780,
      starRadius: 3.05,
    };
  }

  return {
    spectralClass: `CLASS A-7 // SOLAR CORE`,
    spectralShort: 'SOLAR CORE',
    coreColor: '#F7B955',
    secondaryColor: '#FFF3D1',
    coronaColor: '#F2914B',
    temperatureK: 6420,
    starRadius: 3.0,
  };
}

export function buildGalaxyModel(user, rawRepos = []) {
  const safeUser = {
    login: user?.login || 'explorer',
    name: user?.name || user?.login || 'Explorer',
    bio: user?.bio || '',
    avatar_url: user?.avatar_url || '',
    public_repos: Number(user?.public_repos ?? rawRepos.length ?? 0),
    followers: Number(user?.followers ?? 0),
    following: Number(user?.following ?? 0),
    created_at: user?.created_at || null,
    html_url: user?.html_url || `https://github.com/${user?.login || ''}`,
  };

  const seen = new Set();
  const deduped = [];
  for (const r of Array.isArray(rawRepos) ? rawRepos : []) {
    if (!r || !r.name) continue;
    const key = r.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({
      name: r.name,
      description: r.description || '',
      language: r.language || null,
      stargazers_count: Number(r.stargazers_count || 0),
      forks_count: Number(r.forks_count || 0),
      size: Number(r.size || 0),
      updated_at: r.updated_at || null,
      fork: Boolean(r.fork),
      html_url: r.html_url || `https://github.com/${safeUser.login}/${r.name}`,
      topics: Array.isArray(r.topics) ? r.topics : [],
    });
  }

  const nonForks = deduped.filter((r) => !r.fork);
  const pool = nonForks.length >= 10 ? nonForks : deduped;

  const nowMs = Date.now();
  const scored = pool.map((repo) => {
    const lower = repo.name.toLowerCase();
    const ageDays = repo.updated_at
      ? clamp((nowMs - new Date(repo.updated_at).getTime()) / 86_400_000, 0, 2500)
      : 1000;
    const recencyBoost = clamp(24 - ageDays / 45, 0, 24);
    const iconicBoost = ICONIC_REPOS.has(lower) ? 45 : 0;
    const score =
      Math.log10(repo.stargazers_count + 1) * 58 +
      Math.log10(repo.forks_count + 1) * 26 +
      Math.log10(repo.size + 10) * 14 +
      recencyBoost +
      (repo.description ? 12 : 0) +
      (repo.language ? 8 : 0) +
      iconicBoost;

    return { repo, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const selected = scored.slice(0, 28);

  const totalStars = deduped.reduce((sum, r) => sum + r.stargazers_count, 0);
  const totalForks = deduped.reduce((sum, r) => sum + r.forks_count, 0);

  // Language spectrum across selected / deduped repos
  const langCounts = new Map();
  for (const r of deduped) {
    const lang = r.language || 'Docs & Notes';
    langCounts.set(lang, (langCounts.get(lang) || 0) + 1);
  }
  const totalLangEntries = Math.max(1, deduped.length);
  const languages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => {
      const arch = getArchetype(name === 'Docs & Notes' ? null : name);
      return {
        name,
        count,
        share: Math.round((count / totalLangEntries) * 100),
        color: arch.primaryColor,
        archetype: arch.name,
      };
    });

  const topArchetype = languages.length > 0
    ? getArchetype(languages[0].name === 'Docs & Notes' ? null : languages[0].name)
    : LANGUAGE_ARCHETYPES.gas;

  const star = deriveStarIdentity(safeUser, totalStars, deduped.length, topArchetype);

  // Arrange selected repos in balanced Keplerian orbital shells
  // Top 5 flagship repos get prime inner-to-mid orbits (indices 0..4 visually distinct)
  const goldenAngle = 2.399963229728653;
  const flagshipSet = new Set(selected.slice(0, 5).map((item) => item.repo.name));

  // Distribute orbits cleanly with non-overlapping spacing
  const totalCount = selected.length;
  const orderedForOrbit = [...selected];
  // Put flagship worlds across well-separated mid-inner orbits rather than all crammed at radius 7
  const planets = orderedForOrbit.map((entry, rank) => {
    const { repo, score } = entry;
    const arch = getArchetype(repo.language);
    const seed = hashString(`${safeUser.login}/${repo.name}`);
    const isFlagship = flagshipSet.has(repo.name);

    let orbitRadius;
    if (isFlagship) {
      const flagshipSlots = [9.2, 13.8, 18.6, 23.4, 28.5];
      orbitRadius = flagshipSlots[rank] + ((seed % 100) / 100 - 0.5) * 0.6;
    } else {
      const outerRank = rank - 5;
      const outerCount = Math.max(1, totalCount - 5);
      const t = outerRank / outerCount;
      // Interleave some minor inner satellites at 6.6 and 11.4, and fill outer belt up to 43
      if (outerRank === 0) orbitRadius = 6.7;
      else if (outerRank === 1) orbitRadius = 11.4;
      else if (outerRank === 2) orbitRadius = 16.1;
      else if (outerRank === 3) orbitRadius = 21.0;
      else orbitRadius = 31.2 + (t * 14.5) + ((seed % 100) / 100 - 0.5) * 1.1;
    }

    const sizeFactor =
      Math.log10(repo.size + 40) * 0.24 +
      Math.log10(repo.stargazers_count + 1) * 0.28 +
      (isFlagship ? 0.28 : 0);
    const planetRadius = clamp(0.46 + sizeFactor * 0.72, 0.52, isFlagship ? 1.85 : 1.38);

    const hasRings = isFlagship || repo.stargazers_count >= 1 || repo.size >= 15000;
    const moonCount = clamp(
      repo.forks_count > 0
        ? Math.min(4, Math.ceil(Math.log2(repo.forks_count + 1)))
        : repo.stargazers_count >= 3
          ? 2
          : isFlagship
            ? 1
            : 0,
      0,
      4
    );

    const initialAngle = (rank * goldenAngle + (seed % 360) * (Math.PI / 180) * 0.25) % (Math.PI * 2);
    const orbitSpeed = clamp(0.48 / Math.pow(orbitRadius, 0.74), 0.032, 0.16);
    const inclination = ((seed % 200) / 100 - 1) * (isFlagship ? 0.06 : 0.11);
    const eccentricity = 0.015 + ((seed % 45) / 1000);
    const axialTilt = ((seed % 60) - 30) * (Math.PI / 180);

    return {
      id: repo.name,
      name: repo.name,
      description: repo.description,
      language: repo.language || 'Docs & Notes',
      stargazers_count: repo.stargazers_count,
      forks_count: repo.forks_count,
      size: repo.size,
      updated_at: repo.updated_at,
      html_url: repo.html_url,
      rank,
      score: Math.round(score),
      isFlagship,
      archetype: arch,
      orbitRadius: Number(orbitRadius.toFixed(2)),
      orbitSpeed: Number(orbitSpeed.toFixed(4)),
      initialAngle: Number(initialAngle.toFixed(4)),
      inclination: Number(inclination.toFixed(4)),
      eccentricity: Number(eccentricity.toFixed(4)),
      axialTilt: Number(axialTilt.toFixed(4)),
      planetRadius: Number(planetRadius.toFixed(3)),
      hasRings,
      moonCount,
      seed,
    };
  });

  // Sort planets by orbitRadius for clean UI ordering if desired, while keeping flagship list
  const flagships = planets.filter((p) => p.isFlagship);

  // Constellation links: connect sequential flagships and same-archetype neighbors
  const constellations = [];
  for (let i = 0; i < flagships.length - 1; i += 1) {
    constellations.push({ from: flagships[i].id, to: flagships[i + 1].id, tier: 'primary' });
  }
  const byArch = new Map();
  for (const p of planets) {
    const list = byArch.get(p.archetype.id) || [];
    list.push(p);
    byArch.set(p.archetype.id, list);
  }
  for (const list of byArch.values()) {
    for (let i = 0; i < list.length - 1 && i < 6; i += 1) {
      if (constellations.length > 26) break;
      constellations.push({ from: list[i].id, to: list[i + 1].id, tier: 'secondary' });
    }
  }

  return {
    user: safeUser,
    star,
    stats: {
      totalRepos: safeUser.public_repos || deduped.length,
      mappedWorlds: planets.length,
      totalStars,
      totalForks,
      followers: safeUser.followers,
      languages,
    },
    planets,
    flagships,
    constellations,
  };
}

export function buildFallbackBriefing(galaxy) {
  const { user, star, stats, flagships } = galaxy;
  const f1 = flagships[0];
  const f2 = flagships[1];
  const f3 = flagships[2];
  const primaryLang = stats.languages[0]?.name || 'systems engineering';
  const displayName = user.name || user.login;

  const planetNotes = {};
  for (const p of flagships.slice(0, 5)) {
    const starWord = p.stargazers_count === 1 ? 'star' : 'stars';
    planetNotes[p.name] = p.description
      ? p.description
      : `An orbiting ${p.archetype.name.toLowerCase()} forged in ${p.language}, carrying ${formatCompactNumber(p.stargazers_count)} ${starWord} and ${formatCompactNumber(p.size)} KB of orbital mass.`;
  }

  const soloParts = [
    `Entering sector ${displayName}... <short pause> locked onto a ${star.spectralShort.toLowerCase()} burning at ${star.temperatureK} Kelvin.`,
    `Across ${stats.totalRepos} charted repositories, ${stats.mappedWorlds} primary worlds hold orbit, dominated by ${primaryLang}.`,
  ];
  if (f1 && f2) {
    soloParts.push(
      `Inner telemetry highlights ${f1.name} and ${f2.name} anchoring the orbital plane${f3 ? `, flanked by ${f3.name}` : ''}.`
    );
  }
  soloParts.push('Telemetry stabilized. Welcome to the observatory.');

  const duetTurns = [
    {
      speaker: 'Nova',
      style: 'curious, crisp orbital navigator',
      text: `Orion, sensors are locking onto ${displayName}. Look at that ${star.spectralShort.toLowerCase()} signature.`,
    },
    {
      speaker: 'Orion',
      style: 'awestruck, charismatic astrophysicist',
      text: `Incredible density... <short pause> ${stats.totalRepos} worlds in alignment, with ${f1 ? f1.name : 'a flagship core'} blazing right in the inner orbit.`,
    },
    {
      speaker: 'Nova',
      style: 'engaged, analytical mission specialist',
      text: `And ${stats.languages[0]?.name || 'multi-language'} mass shapes the whole rim${f2 ? `, pulling ${f2.name} into clean resonance` : ''}.`,
    },
    {
      speaker: 'Orion',
      style: 'warm, cinematic narrator',
      text: 'This is a serious builder galaxy. Initiating flyby telemetry now.',
    },
  ];

  return {
    sectorTitle: `${displayName.toUpperCase()} SECTOR`,
    spectralSummary: `${stats.totalRepos} repositories orbiting a ${star.spectralShort.toLowerCase()} anchored by ${primaryLang} architecture and ${formatCompactNumber(stats.totalStars)} observed stars across ${stats.mappedWorlds} mapped worlds.`,
    planetNotes,
    soloScript: soloParts.join(' '),
    duetTurns,
  };
}

export function normalizeBriefing(raw, galaxy) {
  const fallback = buildFallbackBriefing(galaxy);
  if (!raw || typeof raw !== 'object') return fallback;

  const planetNotes = { ...fallback.planetNotes };
  if (Array.isArray(raw.planetNotes)) {
    for (const item of raw.planetNotes) {
      if (item && item.repoName && item.note) {
        planetNotes[String(item.repoName)] = String(item.note);
      }
    }
  } else if (raw.planetNotes && typeof raw.planetNotes === 'object') {
    for (const [k, v] of Object.entries(raw.planetNotes)) {
      if (typeof v === 'string' && v.trim()) {
        planetNotes[k] = v.trim();
      }
    }
  }

  const duetTurns = Array.isArray(raw.duetTurns) && raw.duetTurns.length >= 2
    ? raw.duetTurns
        .filter((t) => t && t.text)
        .map((t, idx) => ({
          speaker: t.speaker === 'Orion' || t.speaker === 'Nova' ? t.speaker : idx % 2 === 0 ? 'Nova' : 'Orion',
          style: typeof t.style === 'string' && t.style.trim() ? t.style.trim() : idx % 2 === 0 ? 'curious orbital navigator' : 'charismatic astrophysicist',
          text: String(t.text).trim(),
        }))
    : fallback.duetTurns;

  return {
    sectorTitle: typeof raw.sectorTitle === 'string' && raw.sectorTitle.trim() ? raw.sectorTitle.trim() : fallback.sectorTitle,
    spectralSummary: typeof raw.spectralSummary === 'string' && raw.spectralSummary.trim() ? raw.spectralSummary.trim() : fallback.spectralSummary,
    planetNotes,
    soloScript: typeof raw.soloScript === 'string' && raw.soloScript.trim() ? raw.soloScript.trim() : fallback.soloScript,
    duetTurns,
  };
}
