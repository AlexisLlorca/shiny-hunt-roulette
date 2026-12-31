// Módulo Mini-Wiki en español de España: carga bajo demanda desde PokéAPI
// estadísticas base, tipos, habilidades oficiales en español y rutas con % de aparición

import { getLang, t } from './i18n.js?v=10';

const wikiCache = new Map();
const abilityNameCache = new Map();
const moveInfoCache = new Map();

// Movimientos peligrosos en Shiny Hunting (autodestrucción, huida o retroceso fuerte)
const SHINY_HAZARD_MOVES = new Set([
  'self-destruct', 'explosion', 'memento', 'healing-wish', 'lunar-dance', 'final-gamble', 'misty-explosion',
  'teleport', 'roar', 'whirlwind', 'dragon-tail', 'circle-throw', 'perish-song', 'curse',
  'take-down', 'double-edge', 'submission', 'volt-tackle', 'flare-blitz', 'brave-bird',
  'wood-hammer', 'head-smash', 'wild-charge', 'head-charge', 'wave-crash', 'chloroblast',
]);

const VERSION_GROUP_ORDER = [
  'legends-za',
  'scarlet-violet',
  'legends-arceus',
  'brilliant-diamond-and-shining-pearl',
  'sword-shield',
  'lets-go-pikachu-lets-go-eevee',
  'ultra-sun-ultra-moon',
  'sun-moon',
  'omega-ruby-alpha-sapphire',
  'x-y',
  'black-2-white-2',
  'black-white',
  'heartgold-soulsilver',
  'platinum',
  'diamond-pearl',
  'firered-leafgreen',
  'emerald',
  'ruby-sapphire',
  'crystal',
  'gold-silver',
  'yellow',
  'red-blue',
];

const VERSION_GROUP_LABELS = {
  'red-blue': { es: 'Rojo / Azul', en: 'Red / Blue' },
  yellow: { es: 'Amarillo', en: 'Yellow' },
  'gold-silver': { es: 'Oro / Plata', en: 'Gold / Silver' },
  crystal: { es: 'Cristal', en: 'Crystal' },
  'ruby-sapphire': { es: 'Rubí / Zafiro', en: 'Ruby / Sapphire' },
  emerald: { es: 'Esmeralda', en: 'Emerald' },
  'firered-leafgreen': { es: 'Rojo Fuego / Verde Hoja', en: 'FireRed / LeafGreen' },
  'diamond-pearl': { es: 'Diamante / Perla', en: 'Diamond / Pearl' },
  platinum: { es: 'Platino', en: 'Platinum' },
  'heartgold-soulsilver': { es: 'HeartGold / SoulSilver', en: 'HeartGold / SoulSilver' },
  'black-white': { es: 'Negro / Blanco', en: 'Black / White' },
  'black-2-white-2': { es: 'Negro 2 / Blanco 2', en: 'Black 2 / White 2' },
  'x-y': { es: 'Pokémon X / Y', en: 'Pokémon X / Y' },
  'omega-ruby-alpha-sapphire': { es: 'Rubí Omega / Zafiro Alfa', en: 'Omega Ruby / Alpha Sapphire' },
  'sun-moon': { es: 'Sol / Luna', en: 'Sun / Moon' },
  'ultra-sun-ultra-moon': { es: 'Ultrasol / Ultraluna', en: 'Ultra Sun / Ultra Moon' },
  'lets-go-pikachu-lets-go-eevee': { es: "Let's Go, Pikachu! / Eevee!", en: "Let's Go, Pikachu! / Eevee!" },
  'sword-shield': { es: 'Espada / Escudo', en: 'Sword / Shield' },
  'brilliant-diamond-and-shining-pearl': { es: 'Diamante Brillante / Perla Reluciente', en: 'Brilliant Diamond / Shining Pearl' },
  'legends-arceus': { es: 'Leyendas: Arceus', en: 'Legends: Arceus' },
  'scarlet-violet': { es: 'Escarlata / Púrpura', en: 'Scarlet / Violet' },
  'legends-za': { es: 'Leyendas: Z-A', en: 'Legends: Z-A' },
};

const DAMAGE_CLASS_LABELS = {
  physical: 'Físico',
  special: 'Especial',
  status: 'Estado',
};

const TYPE_INFO = {
  normal: { es: 'Normal', en: 'Normal', color: '#9ca3af' },
  fire: { es: 'Fuego', en: 'Fire', color: '#f97316' },
  water: { es: 'Agua', en: 'Water', color: '#3b82f6' },
  electric: { es: 'Eléctrico', en: 'Electric', color: '#eab308' },
  grass: { es: 'Planta', en: 'Grass', color: '#22c55e' },
  ice: { es: 'Hielo', en: 'Ice', color: '#38bdf8' },
  fighting: { es: 'Lucha', en: 'Fighting', color: '#dc2626' },
  poison: { es: 'Veneno', en: 'Poison', color: '#a855f7' },
  ground: { es: 'Tierra', en: 'Ground', color: '#d97706' },
  flying: { es: 'Volador', en: 'Flying', color: '#818cf8' },
  psychic: { es: 'Psíquico', en: 'Psychic', color: '#ec4899' },
  bug: { es: 'Bicho', en: 'Bug', color: '#84cc16' },
  rock: { es: 'Roca', en: 'Rock', color: '#b45309' },
  ghost: { es: 'Fantasma', en: 'Ghost', color: '#7c3aed' },
  dragon: { es: 'Dragón', en: 'Dragon', color: '#4f46e5' },
  dark: { es: 'Siniestro', en: 'Dark', color: '#475569' },
  steel: { es: 'Acero', en: 'Steel', color: '#64748b' },
  fairy: { es: 'Hada', en: 'Fairy', color: '#f472b6' },
};

const STAT_LABELS = {
  hp: { es: 'PS', en: 'HP' },
  attack: { es: 'Ataque', en: 'Attack' },
  defense: { es: 'Defensa', en: 'Defense' },
  'special-attack': { es: 'At. Esp.', en: 'Sp. Atk' },
  'special-defense': { es: 'Def. Esp.', en: 'Sp. Def' },
  speed: { es: 'Velocidad', en: 'Speed' },
};

const METHOD_LABELS = {
  walk: 'Hierba / Cueva',
  static: 'Encuentro Fijo',
  'only-one': 'Encuentro Único',
  'old-rod': 'Caña Vieja',
  'good-rod': 'Caña Buena',
  'super-rod': 'Supercaña',
  surf: 'Surf',
  'rock-smash': 'Golpe Roca',
  headbutt: 'Golpe Cabeza',
  'headbutt-normal': 'Golpe Cabeza',
  'headbutt-high': 'Golpe Cabeza (Árbol especial)',
  'dark-grass': 'Hierba Oscura',
  'grass-spots': 'Hierba Agitada',
  'cave-spots': 'Nube de Polvo',
  'bridge-spots': 'Sombra en Puente',
  'super-rod-spots': 'Pesca (Burbujas)',
  'surf-spots': 'Surf (Burbujas)',
  'yellow-flowers': 'Flores Amarillas',
  'purple-flowers': 'Flores Moradas',
  'red-flowers': 'Flores Rojas',
  'rough-terrain': 'Terreno Áspero',
  'tall-grass': 'Hierba Alta',
  'swamp': 'Pantano',
  'sos-encounter': 'Cadena S.O.S.',
  'island-scan': 'Escáner Insular',
  'bubbling-spots': 'Burbujas',
  'berry-piles': 'Montón de Bayas',
  'npc-trade': 'Intercambio en el juego',
  gift: 'Regalo',
  'gift-egg': 'Huevo Regalo',
  pokeflute: 'Pokéflauta',
  'squirt-bottle': 'Regadera',
  'wailmer-pail': 'Cubo Wailmer',
  seaweed: 'Buceo',
  'roaming-grass': 'Errante',
  'feebas-tile-fishing': 'Pesca (casilla especial)',
  'dynamax-adventure': 'Aventura Dinamax',
  'max-raid': 'Incursión Dinamax',
  'overworld': 'Mapa (Overworld)',
};

const VERSION_LABELS = {
  red: 'Rojo',
  blue: 'Azul',
  yellow: 'Amarillo',
  gold: 'Oro',
  silver: 'Plata',
  crystal: 'Cristal',
  ruby: 'Rubí',
  sapphire: 'Zafiro',
  emerald: 'Esmeralda',
  firered: 'Rojo Fuego',
  leafgreen: 'Verde Hoja',
  diamond: 'Diamante',
  pearl: 'Perla',
  platinum: 'Platino',
  heartgold: 'Oro HeartGold',
  soulsilver: 'Plata SoulSilver',
  black: 'Negro',
  white: 'Blanco',
  'black-2': 'Negro 2',
  'white-2': 'Blanco 2',
  x: 'Pokémon X',
  y: 'Pokémon Y',
  'omega-ruby': 'Rubí Omega',
  'alpha-sapphire': 'Zafiro Alfa',
  sun: 'Sol',
  moon: 'Luna',
  'ultra-sun': 'Ultrasol',
  'ultra-moon': 'Ultraluna',
  'lets-go-pikachu': "Let's Go, Pikachu!",
  'lets-go-eevee': "Let's Go, Eevee!",
  sword: 'Espada',
  shield: 'Escudo',
  'the-isle-of-armor': 'La Isla de la Armadura',
  'the-isle-of-armor-sword': 'Isla de la Armadura (Espada)',
  'the-isle-of-armor-shield': 'Isla de la Armadura (Escudo)',
  'the-crown-tundra': 'Las Nieves de la Corona',
  'the-crown-tundra-sword': 'Nieves de la Corona (Espada)',
  'the-crown-tundra-shield': 'Nieves de la Corona (Escudo)',
  'brilliant-diamond': 'Diamante Brillante',
  'shining-pearl': 'Perla Reluciente',
  'legends-arceus': 'Leyendas: Arceus',
  scarlet: 'Escarlata',
  violet: 'Púrpura',
  'the-teal-mask': 'La Máscara Turquesa',
  'the-indigo-disk': 'El Disco Índigo',
  'legends-za': 'Leyendas Pokémon: Z-A',
  'mega-dimension': 'DLC Megadimensión (Z-A)',
};

// Traducciones exactas de zonas y sufijos frecuentes al español de España (sin mezclar spanglish)
const LOCATION_EXACT = {
  'ultra-space-ultra-ruin': 'Ultraumbral: Ultrarruinas',
  'ultra-space-ultra-deep-sea': 'Ultraumbral: Ultramar Profundo',
  'ultra-space-ultra-jungle': 'Ultraumbral: Ultraselva',
  'ultra-space-ultra-desert': 'Ultraumbral: Ultradesierto',
  'ultra-space-ultra-plant': 'Ultraumbral: Ultracentral',
  'ultra-space-ultra-crater': 'Ultraumbral: Ultracráter',
  'ultra-space-ultra-forest': 'Ultraumbral: Ultrabosque',
  'viridian-forest': 'Bosque Verde',
  'victory-road': 'Calle Victoria',
  'safari-zone': 'Zona Safari',
  'cerulean-cave': 'Cueva Celeste',
  'mt-moon': 'Monte Moon',
  'mt-silver': 'Monte Plateado',
  'mt-coronet': 'Monte Corona',
  'mt-pyre': 'Monte Pírico',
  'power-plant': 'Central de Energía',
  'pokemon-mansion': 'Mansión Pokémon',
  'pokemon-tower': 'Torre Pokémon',
  'seafoam-islands': 'Islas Espuma',
  'rock-tunnel': 'Túnel Roca',
  'digletts-cave': 'Cueva Diglett',
  'max-lair': 'Supernido Dinamax',
  'distortion-world': 'Mundo Distorsión',
  'spear-pillar': 'Columna Lanza',
  'sky-pillar': 'Pilar Celeste',
  'great-marsh': 'Gran Pantano',
  'trophy-garden': 'Jardín Trofeo',
  'postwick-leons-room': 'Pueblo Yarda (Habitación de Lionel)',
};

const GALAR_ZONES = {
  'lake-of-outrage': 'Lago del Enfado',
  'hammerlocke-hills': 'Colina Artejo',
  'fields-of-honor': 'Prado Reverencia',
  'challenge-beach': 'Playa Desafío',
  'loop-lagoon': 'Mar Meloso',
  'soothing-wetlands': 'Humedal Frescor',
  'forest-of-focus': 'Bosque Concentración',
  'workout-sea': 'Mar Gimnasio',
  'stepping-stone-sea': 'Mar Andador',
  'insane-sea': 'Mar Insular',
  'honeycalm-sea': 'Mar Calma',
  'honeycalm-island': 'Isla Calma',
  'rolling-fields': 'Pradera Radiante',
  'dappled-grove': 'Arboleda Claroscuro',
  'watchtower-ruins': 'Torre en Ruinas',
  'east-lake-axewell': 'Lago Axew (Este)',
  'west-lake-axewell': 'Lago Axew (Oeste)',
  'axews-eye': 'Ojo de Axew',
  'south-lake-miloch': 'Lago Milotic (Sur)',
  'north-lake-miloch': 'Lago Milotic (Norte)',
  'giants-seat': 'Silla del Gigante',
  'motostoke-riverbank': 'Ribera de Pistón',
  'bridge-field': 'Valle Entrepuentes',
  'stony-wilderness': 'Cornisa de Artejo',
  'dusty-bowl': 'Cuenca Polvorienta',
  'giants-mirror': 'Espejo del Gigante',
  'giants-cap': 'Gorro del Gigante',
  'slumbering-weald': 'Bosque Oniria',
};

const REGION_ES = {
  kanto: 'Kanto',
  johto: 'Johto',
  hoenn: 'Hoenn',
  sinnoh: 'Sinnoh',
  unova: 'Teselia',
  kalos: 'Kalos',
  alola: 'Alola',
  galar: 'Galar',
  paldea: 'Paldea',
  hisui: 'Hisui',
};

function formatSlug(slug) {
  return slug
    .replace(/-area$/i, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function translateLocationName(rawSlug) {
  const clean = rawSlug.replace(/-area$/i, '').toLowerCase();
  if (LOCATION_EXACT[clean]) return LOCATION_EXACT[clean];

  // Rutas numeradas: kanto-route-1 -> Ruta 1 — Kanto
  const routeMatch = clean.match(/^(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|paldea)-route-(\d+)(.*)$/);
  if (routeMatch) {
    const region = REGION_ES[routeMatch[1]] || formatSlug(routeMatch[1]);
    const num = routeMatch[2];
    return `Ruta ${num} — ${region}`;
  }

  // Nidos Dinamax de Galar: lake-of-outrage-max-den-c -> Lago del Enfado (Nido Dinamax C)
  const denMatch = clean.match(/^(.+)-max-den-([a-z0-9]+)$/);
  if (denMatch) {
    const zoneEs = GALAR_ZONES[denMatch[1]] || formatSlug(denMatch[1]);
    return `${zoneEs} (Nido Dinamax ${denMatch[2].toUpperCase()})`;
  }

  // Zonas exactas de Galar
  if (GALAR_ZONES[clean]) return GALAR_ZONES[clean];

  // Si no tenemos traducción completa exacta, devolvemos el nombre limpio sin mezclar spanglish
  return formatSlug(clean);
}

function getStatColor(val) {
  if (val >= 120) return '#38bdf8';
  if (val >= 95) return '#22c55e';
  if (val >= 70) return '#facc15';
  if (val >= 50) return '#fb923c';
  return '#ef4444';
}

/**
 * Obtiene el nombre oficial en español o inglés de una habilidad desde PokéAPI (con caché).
 */
async function fetchAbilityLocalizedName(abilityUrl, fallbackSlug) {
  const lang = getLang();
  const cacheKey = `${lang}:${fallbackSlug}`;
  if (abilityNameCache.has(cacheKey)) {
    return abilityNameCache.get(cacheKey);
  }
  if (lang === 'en') {
    const enName = formatSlug(fallbackSlug);
    abilityNameCache.set(cacheKey, enName);
    return enName;
  }
  try {
    const res = await fetch(abilityUrl);
    if (!res.ok) throw new Error('HTTP error');
    const json = await res.json();
    const entry = json.names?.find((n) => n.language?.name === lang);
    const translated = entry ? entry.name : formatSlug(fallbackSlug);
    abilityNameCache.set(cacheKey, translated);
    return translated;
  } catch {
    return formatSlug(fallbackSlug);
  }
}

/**
 * Obtiene nombre oficial en español/inglés, tipo, categoría y potencia de un movimiento desde PokéAPI (con caché).
 */
async function fetchMoveLocalizedInfo(moveUrl, fallbackSlug) {
  const lang = getLang();
  const cacheKey = `${lang}:${fallbackSlug}`;
  if (moveInfoCache.has(cacheKey)) {
    return moveInfoCache.get(cacheKey);
  }
  try {
    const res = await fetch(moveUrl);
    if (!res.ok) throw new Error('HTTP error');
    const json = await res.json();
    const entry = json.names?.find((n) => n.language?.name === lang);
    const dmgEn = formatSlug(json.damage_class?.name || '');
    const info = {
      name: entry ? entry.name : formatSlug(fallbackSlug),
      type: json.type?.name || 'normal',
      power: json.power,
      damageClass: lang === 'en' ? dmgEn : (DAMAGE_CLASS_LABELS[json.damage_class?.name] || dmgEn),
    };
    moveInfoCache.set(cacheKey, info);
    return info;
  } catch {
    return { name: formatSlug(fallbackSlug), type: 'normal', power: null, damageClass: '' };
  }
}

/**
 * Descarga (o recupera de caché) los datos completos y encuentros por ruta desde PokéAPI.
 */
export async function fetchPokemonWikiData(pokemonId) {
  const lang = getLang();
  const cacheKey = `${lang}:${pokemonId}`;
  if (wikiCache.has(cacheKey)) {
    return wikiCache.get(cacheKey);
  }

  const [detailRes, encRes] = await Promise.all([
    fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonId}`),
    fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonId}/encounters`),
  ]);

  if (!detailRes.ok) {
    throw new Error(`HTTP ${detailRes.status}`);
  }

  const detail = await detailRes.json();
  const rawEncounters = encRes.ok ? await encRes.json() : [];

  const abilities = await Promise.all(
    detail.abilities.map(async (a) => ({
      name: await fetchAbilityLocalizedName(a.ability.url, a.ability.name),
      hidden: a.is_hidden,
    }))
  );

  const encountersByVersion = {};

  rawEncounters.forEach((loc) => {
    const areaName = lang === 'en' ? formatSlug(loc.location_area.name) : translateLocationName(loc.location_area.name);

    loc.version_details.forEach((vd) => {
      const versionKey = vd.version.name;
      if (!VERSION_LABELS[versionKey]) return; // Filtramos versiones japonesas (red-japan, green-japan...) y spin-offs
      if (!encountersByVersion[versionKey]) {
        encountersByVersion[versionKey] = [];
      }

      const byMethod = new Map();
      vd.encounter_details.forEach((ed) => {
        const mKey = ed.method.name;
        const prev = byMethod.get(mKey);
        const methodText = lang === 'en' ? formatSlug(mKey) : (METHOD_LABELS[mKey] || formatSlug(mKey));
        if (!prev) {
          byMethod.set(mKey, {
            method: methodText,
            minLevel: ed.min_level,
            maxLevel: ed.max_level,
            chance: ed.chance,
          });
        } else {
          prev.minLevel = Math.min(prev.minLevel, ed.min_level);
          prev.maxLevel = Math.max(prev.maxLevel, ed.max_level);
          prev.chance = Math.min(100, prev.chance + ed.chance);
        }
      });

      const lvPrefix = t('wiki_lvl_short');
      byMethod.forEach((info) => {
        encountersByVersion[versionKey].push({
          area: areaName,
          method: info.method,
          levels: info.minLevel === info.maxLevel ? `${lvPrefix} ${info.minLevel}` : `${lvPrefix} ${info.minLevel}–${info.maxLevel}`,
          chance: info.chance,
        });
      });
    });
  });

  Object.values(encountersByVersion).forEach((list) => {
    list.sort((a, b) => b.chance - a.chance);
  });

  // Agrupamos movimientos por grupo de versión -> { levelUp: [], machine: [] }
  const movesByGroup = {};
  (detail.moves || []).forEach((mEntry) => {
    const slug = mEntry.move.name;
    const url = mEntry.move.url;
    const hazard = SHINY_HAZARD_MOVES.has(slug);

    mEntry.version_group_details.forEach((vgd) => {
      const vg = vgd.version_group.name;
      if (!VERSION_GROUP_LABELS[vg]) return; // Filtramos solo juegos de la saga principal (sin Red/Green JP ni Colosseum/XD)
      const learnMethod = vgd.move_learn_method.name;
      if (learnMethod !== 'level-up' && learnMethod !== 'machine') return;

      if (!movesByGroup[vg]) {
        movesByGroup[vg] = { levelUp: [], machine: [] };
      }

      if (learnMethod === 'level-up') {
        movesByGroup[vg].levelUp.push({
          slug,
          url,
          level: vgd.level_learned_at,
          hazard,
        });
      } else {
        movesByGroup[vg].machine.push({
          slug,
          url,
          hazard,
        });
      }
    });
  });

  Object.values(movesByGroup).forEach((group) => {
    group.levelUp.sort((a, b) => a.level - b.level || a.slug.localeCompare(b.slug));
    const seenTm = new Set();
    group.machine = group.machine
      .filter((m) => {
        if (seenTm.has(m.slug)) return false;
        seenTm.add(m.slug);
        return true;
      })
      .sort((a, b) => a.slug.localeCompare(b.slug));
  });

  const data = {
    id: detail.id,
    types: detail.types.map((tObj) => tObj.type.name),
    stats: detail.stats.map((s) => ({
      key: s.stat.name,
      label: STAT_LABELS[s.stat.name]?.[lang] || s.stat.name,
      value: s.base_stat,
    })),
    abilities,
    height: (detail.height / 10).toFixed(1),
    weight: (detail.weight / 10).toFixed(1),
    normalSprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemonId}.png`,
    shinySprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${pokemonId}.png`,
    encountersByVersion,
    movesByGroup,
  };

  wikiCache.set(cacheKey, data);
  return data;
}

/**
 * Renderiza la Mini-Wiki completa en el idioma activo (ES / EN) dentro del contenedor indicado.
 */
export async function renderPokemonWiki(container, pokemon) {
  const lang = getLang();
  container.innerHTML = `<p class="wiki-loading">${t('wiki_loading')}</p>`;

  try {
    const data = await fetchPokemonWikiData(pokemon.id);
    const totalBst = data.stats.reduce((sum, s) => sum + s.value, 0);
    const versionKeys = Object.keys(data.encountersByVersion);
    const moveGroupKeys = VERSION_GROUP_ORDER.filter((k) => data.movesByGroup[k]);

    const typesHtml = data.types
      .map((tp) => {
        const info = TYPE_INFO[tp] || { es: tp, en: tp, color: '#64748b' };
        return `<span class="type-pill" style="background:${info.color}">${info[lang] || tp}</span>`;
      })
      .join('');

    const abilitiesHtml = data.abilities
      .map((a) => `<span class="ability-pill">${a.name}${a.hidden ? ` <em>${t('wiki_hidden')}</em>` : ''}</span>`)
      .join('');

    const statsHtml = data.stats
      .map((s) => {
        const pct = Math.min(100, Math.round((s.value / 180) * 100));
        const color = getStatColor(s.value);
        return `
          <div class="stat-row">
            <span class="stat-name">${s.label}</span>
            <span class="stat-val">${s.value}</span>
            <div class="stat-track">
              <div class="stat-fill" style="width:${pct}%;background:${color}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    const wikidexName = encodeURIComponent(pokemon.name);

    container.innerHTML = `
      <div class="wiki-top">
        <div class="wiki-sprites">
          <div class="sprite-compare">
            <img src="${data.normalSprite}" alt="${pokemon.name} Normal">
            <span>${t('wiki_normal')}</span>
          </div>
          <div class="sprite-compare is-shiny">
            <img src="${data.shinySprite}" alt="${pokemon.name} Shiny">
            <span>${t('wiki_shiny')}</span>
          </div>
        </div>
        <div class="wiki-meta">
          <div class="wiki-types">${typesHtml}</div>
          <div class="wiki-phys">${t('wiki_height')} <strong>${data.height} m</strong> · ${t('wiki_weight')} <strong>${data.weight} kg</strong></div>
          <div class="wiki-abilities">${abilitiesHtml}</div>
        </div>
      </div>

      <div class="wiki-section">
        <div class="wiki-section-head">
          <h4>${t('wiki_stats_title')}</h4>
          <span class="bst-badge">${t('wiki_total')} ${totalBst}</span>
        </div>
        <div class="stats-chart">${statsHtml}</div>
      </div>

      <div class="wiki-section">
        <div class="wiki-section-head">
          <h4>${t('wiki_routes_title')}</h4>
          ${
            versionKeys.length > 0
              ? `<select id="wiki-version-select" class="wiki-select">
                  ${versionKeys
                    .map((k) => `<option value="${k}">${lang === 'en' ? formatSlug(k) : (VERSION_LABELS[k] || formatSlug(k))}</option>`)
                    .join('')}
                 </select>`
              : ''
          }
        </div>
        <div id="wiki-encounters-list" class="encounters-list"></div>
        <div class="wiki-ext-links">
          <span>${t('wiki_ext_prompt')}</span>
          <a href="https://www.wikidex.net/wiki/${wikidexName}" target="_blank" rel="noopener">WikiDex (ES) ↗</a>
          <a href="https://www.serebii.net/pokedex-sv/${pokemon.name.toLowerCase()}/" target="_blank" rel="noopener">Serebii SV ↗</a>
          <a href="https://www.serebii.net/pokedex-swsh/${pokemon.name.toLowerCase()}/" target="_blank" rel="noopener">Serebii SwSh ↗</a>
        </div>
      </div>

      <div class="wiki-section">
        <div class="wiki-section-head">
          <h4>${t('wiki_moves_title')}</h4>
          ${
            moveGroupKeys.length > 0
              ? `<select id="wiki-move-group-select" class="wiki-select">
                  ${moveGroupKeys
                    .map((k) => `<option value="${k}">${VERSION_GROUP_LABELS[k]?.[lang] || formatSlug(k)}</option>`)
                    .join('')}
                 </select>`
              : ''
          }
        </div>
        <div class="move-tabs">
          <button type="button" class="move-tab-btn active" data-move-tab="levelUp">${t('wiki_moves_level')}</button>
          <button type="button" class="move-tab-btn" data-move-tab="machine">${t('wiki_moves_tm')}</button>
        </div>
        <div id="wiki-moves-list" class="moves-list"></div>
      </div>
    `;

    const listEl = container.querySelector('#wiki-encounters-list');

    if (versionKeys.length === 0) {
      listEl.innerHTML = `<p class="muted-small">${t('wiki_no_routes')}</p>`;
    } else {
      const renderVersion = (vKey) => {
        const rows = data.encountersByVersion[vKey] || [];
        listEl.innerHTML = rows
          .map(
            (r) => `
              <div class="encounter-row">
                <div class="enc-main">
                  <strong>${r.area}</strong>
                  <span class="enc-method">${r.method} · ${r.levels}</span>
                </div>
                <span class="enc-chance">${r.chance}%</span>
              </div>
            `
          )
          .join('');
      };

      const selectEl = container.querySelector('#wiki-version-select');
      selectEl.value = versionKeys[versionKeys.length - 1];
      renderVersion(selectEl.value);
      selectEl.addEventListener('change', () => renderVersion(selectEl.value));
    }

    const movesListEl = container.querySelector('#wiki-moves-list');
    const moveGroupSelect = container.querySelector('#wiki-move-group-select');
    const moveTabBtns = container.querySelectorAll('.move-tab-btn');

    if (moveGroupKeys.length === 0) {
      movesListEl.innerHTML = `<p class="muted-small">${t('wiki_moves_none')}</p>`;
      return;
    }

    let activeMoveTab = 'levelUp';
    moveGroupSelect.value = moveGroupKeys[0]; // Más reciente primero (Z-A / Escarlata-Púrpura / Espada-Escudo...)

    const renderMoves = async () => {
      const group = data.movesByGroup[moveGroupSelect.value];
      const list = group ? group[activeMoveTab] : [];

      if (list.length === 0) {
        movesListEl.innerHTML = `<p class="muted-small">${t(activeMoveTab === 'levelUp' ? 'wiki_moves_empty_level' : 'wiki_moves_empty_tm')}</p>`;
        return;
      }

      movesListEl.innerHTML = `<p class="muted-small">${t('wiki_moves_loading')}</p>`;

      const enriched = await Promise.all(
        list.map(async (m) => {
          const info = await fetchMoveLocalizedInfo(m.url, m.slug);
          return { ...m, ...info };
        })
      );

      if (activeMoveTab === 'machine') {
        enriched.sort((a, b) => a.name.localeCompare(b.name, lang));
      }

      movesListEl.innerHTML = enriched
        .map((m) => {
          const typeInfo = TYPE_INFO[m.type] || { es: m.type, en: m.type, color: '#64748b' };
          const badge = activeMoveTab === 'levelUp'
            ? `<span class="move-lvl">${m.level === 0 ? 'Evo' : `${t('wiki_lvl_short')} ${m.level}`}</span>`
            : `<span class="move-lvl is-tm">${t('wiki_tm_short')}</span>`;
          const meta = m.power ? `${m.damageClass} · ${t('wiki_pow_short')} ${m.power}` : m.damageClass;
          const hazardTag = m.hazard ? `<span class="hazard-tag" title="${t('wiki_hazard_tip')}">${t('wiki_hazard')}</span>` : '';
          return `
            <div class="move-row">
              ${badge}
              <div class="move-main">
                <strong>${m.name} ${hazardTag}</strong>
                <span class="move-meta">${meta}</span>
              </div>
              <span class="type-pill type-pill-sm" style="background:${typeInfo.color}">${typeInfo[lang] || m.type}</span>
            </div>
          `;
        })
        .join('');
    };

    moveTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMoveTab = btn.dataset.moveTab;
        moveTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderMoves();
      });
    });

    moveGroupSelect.addEventListener('change', renderMoves);
    renderMoves();
  } catch (err) {
    container.innerHTML = `<p class="muted-small">${t('wiki_err', { msg: err.message })}</p>`;
  }
}
