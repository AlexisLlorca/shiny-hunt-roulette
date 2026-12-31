// Módulo Mini-Wiki en español de España: carga bajo demanda desde PokéAPI
// estadísticas base, tipos, habilidades oficiales en español y rutas con % de aparición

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

const VERSION_GROUP_LABELS = {
  'red-blue': 'Rojo / Azul',
  yellow: 'Amarillo',
  'gold-silver': 'Oro / Plata',
  crystal: 'Cristal',
  'ruby-sapphire': 'Rubí / Zafiro',
  emerald: 'Esmeralda',
  'firered-leafgreen': 'Rojo Fuego / Verde Hoja',
  'diamond-pearl': 'Diamante / Perla',
  platinum: 'Platino',
  'heartgold-soulsilver': 'HeartGold / SoulSilver',
  'black-white': 'Negro / Blanco',
  'black-2-white-2': 'Negro 2 / Blanco 2',
  'x-y': 'Pokémon X / Y',
  'omega-ruby-alpha-sapphire': 'Rubí Omega / Zafiro Alfa',
  'sun-moon': 'Sol / Luna',
  'ultra-sun-ultra-moon': 'Ultrasol / Ultraluna',
  'lets-go-pikachu-lets-go-eevee': "Let's Go, Pikachu! / Eevee!",
  'sword-shield': 'Espada / Escudo',
  'brilliant-diamond-and-shining-pearl': 'Diamante Brillante / Perla Reluciente',
  'legends-arceus': 'Leyendas: Arceus',
  'scarlet-violet': 'Escarlata / Púrpura',
  'the-teal-mask': 'La Máscara Turquesa',
  'the-indigo-disk': 'El Disco Índigo',
};

const DAMAGE_CLASS_LABELS = {
  physical: 'Físico',
  special: 'Especial',
  status: 'Estado',
};

const TYPE_INFO = {
  normal: { label: 'Normal', color: '#9ca3af' },
  fire: { label: 'Fuego', color: '#f97316' },
  water: { label: 'Agua', color: '#3b82f6' },
  electric: { label: 'Eléctrico', color: '#eab308' },
  grass: { label: 'Planta', color: '#22c55e' },
  ice: { label: 'Hielo', color: '#38bdf8' },
  fighting: { label: 'Lucha', color: '#dc2626' },
  poison: { label: 'Veneno', color: '#a855f7' },
  ground: { label: 'Tierra', color: '#d97706' },
  flying: { label: 'Volador', color: '#818cf8' },
  psychic: { label: 'Psíquico', color: '#ec4899' },
  bug: { label: 'Bicho', color: '#84cc16' },
  rock: { label: 'Roca', color: '#b45309' },
  ghost: { label: 'Fantasma', color: '#7c3aed' },
  dragon: { label: 'Dragón', color: '#4f46e5' },
  dark: { label: 'Siniestro', color: '#475569' },
  steel: { label: 'Acero', color: '#64748b' },
  fairy: { label: 'Hada', color: '#f472b6' },
};

const STAT_LABELS = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'At. Esp.',
  'special-defense': 'Def. Esp.',
  speed: 'Velocidad',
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

// Traducción rápida de términos comunes en rutas y zonas de PokéAPI al español de España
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
};

const WORD_TRANSLATIONS = {
  route: 'Ruta',
  forest: 'Bosque',
  woods: 'Bosque',
  cave: 'Cueva',
  cavern: 'Caverna',
  tunnel: 'Túnel',
  mountain: 'Monte',
  mt: 'Monte',
  lake: 'Lago',
  sea: 'Mar',
  ocean: 'Océano',
  river: 'Río',
  island: 'Isla',
  islands: 'Islas',
  city: 'Ciudad',
  town: 'Pueblo',
  village: 'Aldea',
  tower: 'Torre',
  ruins: 'Ruinas',
  ruin: 'Ruina',
  meadow: 'Pradera',
  desert: 'Desierto',
  jungle: 'Selva',
  bay: 'Bahía',
  beach: 'Playa',
  coast: 'Costa',
  hill: 'Colina',
  park: 'Parque',
  garden: 'Jardín',
  bridge: 'Puente',
  path: 'Senda',
  road: 'Camino',
  north: 'Norte',
  south: 'Sur',
  east: 'Este',
  west: 'Oeste',
  ultra: 'Ultra',
  space: 'Espacio',
  wild: 'Silvestre',
  zone: 'Zona',
  lair: 'Nido',
  crown: 'Corona',
  tundra: 'Tundra',
  isle: 'Isla',
  armor: 'Armadura',
  paldea: 'Paldea',
  galar: 'Galar',
  alola: 'Alola',
  kalos: 'Kalos',
  unova: 'Teselia',
  sinnoh: 'Sinnoh',
  hoenn: 'Hoenn',
  johto: 'Johto',
  kanto: 'Kanto',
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

  // Si empieza por una región + route + número (ej. kanto-route-1 -> Ruta 1 (Kanto))
  const routeMatch = clean.match(/^(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|paldea)-route-(\d+)(.*)$/);
  if (routeMatch) {
    const region = WORD_TRANSLATIONS[routeMatch[1]] || routeMatch[1];
    const num = routeMatch[2];
    const extra = routeMatch[3] ? ` (${formatSlug(routeMatch[3].replace(/^-/, ''))})` : '';
    return `Ruta ${num} — ${region}${extra}`;
  }

  // Traducción palabra a palabra para el resto de zonas
  return clean
    .split('-')
    .filter((w) => w !== 'b1f' && w !== '1f' ? true : true)
    .map((w) => WORD_TRANSLATIONS[w] || (w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function getStatColor(val) {
  if (val >= 120) return '#38bdf8';
  if (val >= 95) return '#22c55e';
  if (val >= 70) return '#facc15';
  if (val >= 50) return '#fb923c';
  return '#ef4444';
}

/**
 * Obtiene el nombre oficial en español de España de una habilidad desde PokéAPI (con caché).
 */
async function fetchAbilitySpanishName(abilityUrl, fallbackSlug) {
  if (abilityNameCache.has(fallbackSlug)) {
    return abilityNameCache.get(fallbackSlug);
  }
  try {
    const res = await fetch(abilityUrl);
    if (!res.ok) throw new Error('HTTP error');
    const json = await res.json();
    const esEntry = json.names?.find((n) => n.language?.name === 'es');
    const translated = esEntry ? esEntry.name : formatSlug(fallbackSlug);
    abilityNameCache.set(fallbackSlug, translated);
    return translated;
  } catch {
    return formatSlug(fallbackSlug);
  }
}

/**
 * Obtiene nombre oficial en español, tipo, categoría y potencia de un movimiento desde PokéAPI (con caché).
 */
async function fetchMoveSpanishInfo(moveUrl, fallbackSlug) {
  if (moveInfoCache.has(fallbackSlug)) {
    return moveInfoCache.get(fallbackSlug);
  }
  try {
    const res = await fetch(moveUrl);
    if (!res.ok) throw new Error('HTTP error');
    const json = await res.json();
    const esEntry = json.names?.find((n) => n.language?.name === 'es');
    const info = {
      name: esEntry ? esEntry.name : formatSlug(fallbackSlug),
      type: json.type?.name || 'normal',
      power: json.power,
      damageClass: DAMAGE_CLASS_LABELS[json.damage_class?.name] || '',
    };
    moveInfoCache.set(fallbackSlug, info);
    return info;
  } catch {
    return { name: formatSlug(fallbackSlug), type: 'normal', power: null, damageClass: '' };
  }
}

/**
 * Descarga (o recupera de caché) los datos completos y encuentros por ruta desde PokéAPI.
 */
export async function fetchPokemonWikiData(pokemonId) {
  if (wikiCache.has(pokemonId)) {
    return wikiCache.get(pokemonId);
  }

  const [detailRes, encRes] = await Promise.all([
    fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonId}`),
    fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonId}/encounters`),
  ]);

  if (!detailRes.ok) {
    throw new Error(`No se pudo cargar la ficha del Pokémon #${pokemonId}`);
  }

  const detail = await detailRes.json();
  const rawEncounters = encRes.ok ? await encRes.json() : [];

  // Traducimos las habilidades en paralelo a español de España
  const abilities = await Promise.all(
    detail.abilities.map(async (a) => ({
      name: await fetchAbilitySpanishName(a.ability.url, a.ability.name),
      hidden: a.is_hidden,
    }))
  );

  // Agrupamos encuentros por versión de juego -> lista de rutas con % y método
  const encountersByVersion = {};

  rawEncounters.forEach((loc) => {
    const areaName = translateLocationName(loc.location_area.name);

    loc.version_details.forEach((vd) => {
      const versionKey = vd.version.name;
      if (!encountersByVersion[versionKey]) {
        encountersByVersion[versionKey] = [];
      }

      const byMethod = new Map();
      vd.encounter_details.forEach((ed) => {
        const mKey = ed.method.name;
        const prev = byMethod.get(mKey);
        if (!prev) {
          byMethod.set(mKey, {
            method: METHOD_LABELS[mKey] || formatSlug(mKey),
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

      byMethod.forEach((info) => {
        encountersByVersion[versionKey].push({
          area: areaName,
          method: info.method,
          levels: info.minLevel === info.maxLevel ? `Nv. ${info.minLevel}` : `Nv. ${info.minLevel}–${info.maxLevel}`,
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
    types: detail.types.map((t) => t.type.name),
    stats: detail.stats.map((s) => ({
      key: s.stat.name,
      label: STAT_LABELS[s.stat.name] || s.stat.name,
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

  wikiCache.set(pokemonId, data);
  return data;
}

/**
 * Renderiza la Mini-Wiki completa en español de España dentro del contenedor indicado.
 */
export async function renderPokemonWiki(container, pokemon) {
  container.innerHTML = '<p class="wiki-loading">Cargando estadísticas, habilidades y rutas en español...</p>';

  try {
    const data = await fetchPokemonWikiData(pokemon.id);
    const totalBst = data.stats.reduce((sum, s) => sum + s.value, 0);
    const versionKeys = Object.keys(data.encountersByVersion);
    const moveGroupKeys = Object.keys(data.movesByGroup);

    const typesHtml = data.types
      .map((t) => {
        const info = TYPE_INFO[t] || { label: t, color: '#64748b' };
        return `<span class="type-pill" style="background:${info.color}">${info.label}</span>`;
      })
      .join('');

    const abilitiesHtml = data.abilities
      .map((a) => `<span class="ability-pill">${a.name}${a.hidden ? ' <em>(Oculta)</em>' : ''}</span>`)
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
            <span>Normal</span>
          </div>
          <div class="sprite-compare is-shiny">
            <img src="${data.shinySprite}" alt="${pokemon.name} Shiny">
            <span>Variocolor ✨</span>
          </div>
        </div>
        <div class="wiki-meta">
          <div class="wiki-types">${typesHtml}</div>
          <div class="wiki-phys">Altura: <strong>${data.height} m</strong> · Peso: <strong>${data.weight} kg</strong></div>
          <div class="wiki-abilities">${abilitiesHtml}</div>
        </div>
      </div>

      <div class="wiki-section">
        <div class="wiki-section-head">
          <h4>Estadísticas Base</h4>
          <span class="bst-badge">Total: ${totalBst}</span>
        </div>
        <div class="stats-chart">${statsHtml}</div>
      </div>

      <div class="wiki-section">
        <div class="wiki-section-head">
          <h4>Rutas y % de aparición por juego</h4>
          ${
            versionKeys.length > 0
              ? `<select id="wiki-version-select" class="wiki-select">
                  ${versionKeys
                    .map((k) => `<option value="${k}">${VERSION_LABELS[k] || formatSlug(k)}</option>`)
                    .join('')}
                 </select>`
              : ''
          }
        </div>
        <div id="wiki-encounters-list" class="encounters-list"></div>
        <div class="wiki-ext-links">
          <span>¿Buscas rutas de Switch (Gen 8–9) o más detalles?</span>
          <a href="https://www.wikidex.net/wiki/${wikidexName}" target="_blank" rel="noopener">WikiDex (ES) ↗</a>
          <a href="https://www.serebii.net/pokedex-sv/${pokemon.name.toLowerCase()}/" target="_blank" rel="noopener">Serebii SV ↗</a>
          <a href="https://www.serebii.net/pokedex-swsh/${pokemon.name.toLowerCase()}/" target="_blank" rel="noopener">Serebii SwSh ↗</a>
        </div>
      </div>

      <div class="wiki-section">
        <div class="wiki-section-head">
          <h4>Movimientos (Nivel y MT)</h4>
          ${
            moveGroupKeys.length > 0
              ? `<select id="wiki-move-group-select" class="wiki-select">
                  ${moveGroupKeys
                    .map((k) => `<option value="${k}">${VERSION_GROUP_LABELS[k] || formatSlug(k)}</option>`)
                    .join('')}
                 </select>`
              : ''
          }
        </div>
        <div class="move-tabs">
          <button type="button" class="move-tab-btn active" data-move-tab="levelUp">Por Nivel</button>
          <button type="button" class="move-tab-btn" data-move-tab="machine">Por MT</button>
        </div>
        <div id="wiki-moves-list" class="moves-list"></div>
      </div>
    `;

    const listEl = container.querySelector('#wiki-encounters-list');

    if (versionKeys.length === 0) {
      listEl.innerHTML = `<p class="muted-small">PokéAPI no tiene rutas salvajes registradas para esta especie (puede ser evolución, inicial, legendario o exclusivo de Switch Gen 8–9). Usa WikiDex o Serebii justo abajo.</p>`;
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

    // Sección de movimientos por Nivel y por MT
    const movesListEl = container.querySelector('#wiki-moves-list');
    const moveGroupSelect = container.querySelector('#wiki-move-group-select');
    const moveTabBtns = container.querySelectorAll('.move-tab-btn');

    if (moveGroupKeys.length === 0) {
      movesListEl.innerHTML = '<p class="muted-small">Sin datos de movimientos disponibles.</p>';
      return;
    }

    let activeMoveTab = 'levelUp';
    moveGroupSelect.value = moveGroupKeys[moveGroupKeys.length - 1];

    const renderMoves = async () => {
      const group = data.movesByGroup[moveGroupSelect.value];
      const list = group ? group[activeMoveTab] : [];

      if (list.length === 0) {
        movesListEl.innerHTML = `<p class="muted-small">No aprende movimientos ${activeMoveTab === 'levelUp' ? 'por nivel' : 'por MT'} en esta versión.</p>`;
        return;
      }

      movesListEl.innerHTML = '<p class="muted-small">Cargando nombres de movimientos en español...</p>';

      const enriched = await Promise.all(
        list.map(async (m) => {
          const info = await fetchMoveSpanishInfo(m.url, m.slug);
          return { ...m, ...info };
        })
      );

      if (activeMoveTab === 'machine') {
        enriched.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      }

      movesListEl.innerHTML = enriched
        .map((m) => {
          const typeInfo = TYPE_INFO[m.type] || { label: m.type, color: '#64748b' };
          const badge = activeMoveTab === 'levelUp'
            ? `<span class="move-lvl">${m.level === 0 ? 'Evo' : `Nv. ${m.level}`}</span>`
            : '<span class="move-lvl is-tm">MT</span>';
          const meta = m.power ? `${m.damageClass} · Pot. ${m.power}` : m.damageClass;
          const hazardTag = m.hazard ? '<span class="hazard-tag" title="Cuidado al cazarlo shiny: puede debilitarse o huir">⚠️ Riesgo</span>' : '';
          return `
            <div class="move-row">
              ${badge}
              <div class="move-main">
                <strong>${m.name} ${hazardTag}</strong>
                <span class="move-meta">${meta}</span>
              </div>
              <span class="type-pill type-pill-sm" style="background:${typeInfo.color}">${typeInfo.label}</span>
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
    container.innerHTML = `<p class="muted-small">No se pudo cargar la ficha ahora mismo (${err.message}).</p>`;
  }
}
