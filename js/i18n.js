// Módulo de internacionalización (i18n) ES / EN con detección automática y persistencia en localStorage

const LANG_KEY = 'shr_lang';

let currentLang = detectInitialLang();

function detectInitialLang() {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'es' || saved === 'en') return saved;
  const nav = (navigator.language || 'es').toLowerCase();
  return nav.startsWith('es') ? 'es' : 'en';
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (lang !== 'es' && lang !== 'en') return;
  currentLang = lang;
  localStorage.setItem(LANG_KEY, lang);
  document.documentElement.lang = lang;
}

const UI = {
  es: {
    tab_roulette: '🎡 Ruleta',
    tab_collection: '🎮 Mis Juegos',
    tab_shinydex: 'ShinyDex',
    step_pokemon: 'Pokémon',
    step_game: 'Juego',
    step_method: 'Método',
    filter_normal: 'Normales',
    filter_legendary: 'Legendarios',
    filter_ultrabeast: 'Ultraentes',
    filter_mythical: 'Singulares',
    filter_exclude_captured: 'Ocultar ya capturados',
    pool_counter: '{count} Pokémon disponibles en tu ruleta ({games} juegos marcados)',
    spin_pokemon: '🎡 Girar Ruleta de Pokémon',
    spin_game: '🎮 Girar Ruleta de Juego ({count} disponibles)',
    spin_method: '🎯 Girar Ruleta de Método ({count} disponibles)',
    spin_new: '🔄 Nueva Cacería',
    no_eligible: 'No hay Pokémon disponibles con los filtros y juegos actuales.',
    empty_title: 'Tu objetivo de hoy',
    empty_desc: 'Gira la ruleta para descubrir qué Pokémon shiny vas a cazar, en qué juego y con qué método.',
    cat_normal: 'Estándar',
    cat_legendary: 'Legendario',
    cat_ultrabeast: 'Ultraente',
    cat_mythical: 'Singular',
    gen_short: 'Gen',
    label_game: 'Juego:',
    label_method: 'Método:',
    pending_spin: 'Pendiente de tirar...',
    encounters_label: 'Encuentros:',
    prob_cumulative: '{pct}% prob. acumulada (1/{odds})',
    enc_plus_btn: '+1 Encuentro (Espacio)',
    btn_wiki: '📊 Ficha, Stats y Rutas',
    btn_capture: '⭐ ¡Capturado! Registrar',
    collection_title: 'Mis Consolas y Juegos',
    collection_desc: 'Marca los juegos que tienes para filtrar la ruleta.',
    dex_title: 'Mi ShinyDex',
    dex_export: '⬇ Exportar copia',
    dex_import: '⬆ Importar copia',
    dex_search_placeholder: 'Buscar por nombre o #número...',
    dex_status_all: 'Todos',
    dex_status_captured: 'Solo capturados ✨',
    dex_status_missing: 'Faltantes (disponibles)',
    dex_status_locked: 'Shiny Lock 🔒',
    dex_gen_all: 'Todas las Gens',
    dex_stat_unique: 'Especies únicas',
    dex_stat_total: 'Total shinies',
    dex_stat_points: 'Puntos ShinyDex',
    dex_empty: 'No se encontraron Pokémon con ese filtro.',
    dex_forms_tag: '{count} formas',
    modal_tab_capture: '✨ Registrar Shiny',
    modal_tab_wiki: '📊 Ficha, Stats y Rutas',
    modal_form: 'Forma',
    modal_gender: 'Género',
    modal_gender_unknown: 'Sin especificar / Sin género',
    modal_gender_male: '♂ Macho',
    modal_gender_female: '♀ Hembra',
    modal_game: 'Juego',
    modal_method: 'Método',
    modal_encounters: 'Encuentros / Intentos',
    modal_close: 'Cerrar',
    modal_save: '✨ Guardar en ShinyDex',
    modal_value_est: 'Valor estimado:',
    modal_no_captures: 'Aún no tienes capturas registradas de esta especie.',
    modal_existing_title: 'Tus capturas registradas:',
    modal_enc_short: 'enc.',
    import_ok: '¡Copia importada con éxito! ({count} shinies restaurados).',
    import_err: 'Error al importar copia: {msg}',
    footer_legal: 'Proyecto fan gratuito y de código abierto sin afiliación con Nintendo, Game Freak ni The Pokémon Company. Datos y sprites vía',
    footer_feedback: '🐛 ¿Fallo o sugerencia?',
    footer_kofi: '☕ ¿Te trajo suerte? Apoya el proyecto',
    tier_grail: 'Grial',
    tier_legendary: 'Legendario',
    tier_epic: 'Épico',
    tier_rare: 'Raro',
    tier_uncommon: 'Poco común',
    tier_common: 'Común',
    wiki_loading: 'Cargando estadísticas, habilidades y rutas...',
    wiki_normal: 'Normal',
    wiki_shiny: 'Variocolor ✨',
    wiki_height: 'Altura:',
    wiki_weight: 'Peso:',
    wiki_hidden: '(Oculta)',
    wiki_stats_title: 'Estadísticas Base',
    wiki_total: 'Total:',
    wiki_routes_title: 'Rutas y % de aparición por juego',
    wiki_no_routes: 'PokéAPI no tiene rutas salvajes registradas para esta especie (puede ser evolución, inicial, legendario o exclusivo de Switch Gen 8–9). Usa WikiDex o Serebii justo abajo.',
    wiki_ext_prompt: '¿Buscas rutas de Switch (Gen 8–9) o más detalles?',
    wiki_moves_title: 'Movimientos (Nivel y MT)',
    wiki_moves_level: 'Por Nivel',
    wiki_moves_tm: 'Por MT',
    wiki_moves_loading: 'Cargando movimientos...',
    wiki_moves_empty_level: 'No aprende movimientos por nivel en esta versión.',
    wiki_moves_empty_tm: 'No aprende movimientos por MT en esta versión.',
    wiki_moves_none: 'Sin datos de movimientos disponibles.',
    wiki_lvl_short: 'Nv.',
    wiki_tm_short: 'MT',
    wiki_pow_short: 'Pot.',
    wiki_hazard: '⚠️ Riesgo',
    wiki_hazard_tip: 'Cuidado al cazarlo shiny: puede debilitarse o huir',
    wiki_err: 'No se pudo cargar la ficha ahora mismo ({msg}).',
  },
  en: {
    tab_roulette: '🎡 Roulette',
    tab_collection: '🎮 My Games',
    tab_shinydex: 'ShinyDex',
    step_pokemon: 'Pokémon',
    step_game: 'Game',
    step_method: 'Method',
    filter_normal: 'Standard',
    filter_legendary: 'Legendaries',
    filter_ultrabeast: 'Ultra Beasts',
    filter_mythical: 'Mythicals',
    filter_exclude_captured: 'Hide already caught',
    pool_counter: '{count} Pokémon available in your roulette ({games} games selected)',
    spin_pokemon: '🎡 Spin Pokémon Roulette',
    spin_game: '🎮 Spin Game Roulette ({count} available)',
    spin_method: '🎯 Spin Method Roulette ({count} available)',
    spin_new: '🔄 New Hunt',
    no_eligible: 'No Pokémon available with your current filters and selected games.',
    empty_title: 'Your target today',
    empty_desc: 'Spin the wheel to pick a shiny Pokémon, which game to hunt it in, and the hunting method.',
    cat_normal: 'Standard',
    cat_legendary: 'Legendary',
    cat_ultrabeast: 'Ultra Beast',
    cat_mythical: 'Mythical',
    gen_short: 'Gen',
    label_game: 'Game:',
    label_method: 'Method:',
    pending_spin: 'Waiting for spin...',
    encounters_label: 'Encounters:',
    prob_cumulative: '{pct}% cumulative odds (1/{odds})',
    enc_plus_btn: '+1 Encounter (Space)',
    btn_wiki: '📊 Info, Stats & Routes',
    btn_capture: '⭐ Caught! Log in ShinyDex',
    collection_title: 'My Consoles & Games',
    collection_desc: 'Check the games you own to strictly filter the roulette.',
    dex_title: 'My ShinyDex',
    dex_export: '⬇ Export backup',
    dex_import: '⬆ Import backup',
    dex_search_placeholder: 'Search by name or #number...',
    dex_status_all: 'All',
    dex_status_captured: 'Caught only ✨',
    dex_status_missing: 'Missing (huntable)',
    dex_status_locked: 'Shiny Locked 🔒',
    dex_gen_all: 'All Gens',
    dex_stat_unique: 'Unique species',
    dex_stat_total: 'Total shinies',
    dex_stat_points: 'ShinyDex Score',
    dex_empty: 'No Pokémon match that filter.',
    dex_forms_tag: '{count} forms',
    modal_tab_capture: '✨ Log Shiny',
    modal_tab_wiki: '📊 Info, Stats & Routes',
    modal_form: 'Form',
    modal_gender: 'Gender',
    modal_gender_unknown: 'Unspecified / Genderless',
    modal_gender_male: '♂ Male',
    modal_gender_female: '♀ Female',
    modal_game: 'Game',
    modal_method: 'Method',
    modal_encounters: 'Encounters / Attempts',
    modal_close: 'Close',
    modal_save: '✨ Save to ShinyDex',
    modal_value_est: 'Estimated value:',
    modal_no_captures: 'No shiny captures logged for this species yet.',
    modal_existing_title: 'Your logged captures:',
    modal_enc_short: 'enc.',
    import_ok: 'Backup imported successfully! ({count} shinies restored).',
    import_err: 'Failed to import backup: {msg}',
    footer_legal: 'Free, open-source fan project not affiliated with Nintendo, Game Freak, or The Pokémon Company. Data & sprites via',
    footer_feedback: '🐛 Bug or Suggestion?',
    footer_kofi: '☕ Feeling lucky? Support the project',
    tier_grail: 'Grail',
    tier_legendary: 'Legendary',
    tier_epic: 'Epic',
    tier_rare: 'Rare',
    tier_uncommon: 'Uncommon',
    tier_common: 'Common',
    wiki_loading: 'Loading stats, abilities & routes...',
    wiki_normal: 'Normal',
    wiki_shiny: 'Shiny ✨',
    wiki_height: 'Height:',
    wiki_weight: 'Weight:',
    wiki_hidden: '(Hidden)',
    wiki_stats_title: 'Base Stats',
    wiki_total: 'Total:',
    wiki_routes_title: 'Routes & Encounter % by Game',
    wiki_no_routes: 'PokéAPI has no wild route tables for this species (evolution, starter, legendary, or Switch Gen 8–9). Use Serebii or WikiDex below.',
    wiki_ext_prompt: 'Looking for Switch (Gen 8–9) spawns or extra details?',
    wiki_moves_title: 'Moves (Level-Up & TM)',
    wiki_moves_level: 'By Level',
    wiki_moves_tm: 'By TM',
    wiki_moves_loading: 'Loading moves...',
    wiki_moves_empty_level: 'Learns no level-up moves in this version.',
    wiki_moves_empty_tm: 'Learns no TM moves in this version.',
    wiki_moves_none: 'No move data available.',
    wiki_lvl_short: 'Lv.',
    wiki_tm_short: 'TM',
    wiki_pow_short: 'Pow.',
    wiki_hazard: '⚠️ Risk',
    wiki_hazard_tip: 'Careful while shiny hunting: can faint itself or flee',
    wiki_err: 'Could not load Pokémon info right now ({msg}).',
  },
};

const CONSOLE_EN = {
  gbc: 'Game Boy Color',
  gba: 'Game Boy Advance',
  ds: 'Nintendo DS',
  '3ds': 'Nintendo 3DS',
  switch: 'Nintendo Switch',
  mobile: 'Mobile (iOS / Android)',
};

const GAME_EN = {
  gold: 'Pokémon Gold',
  silver: 'Pokémon Silver',
  crystal: 'Pokémon Crystal',
  ruby: 'Pokémon Ruby',
  sapphire: 'Pokémon Sapphire',
  emerald: 'Pokémon Emerald',
  fr: 'Pokémon FireRed',
  lg: 'Pokémon LeafGreen',
  diamond: 'Pokémon Diamond',
  pearl: 'Pokémon Pearl',
  platinum: 'Pokémon Platinum',
  hg: 'Pokémon HeartGold',
  ss: 'Pokémon SoulSilver',
  black: 'Pokémon Black',
  white: 'Pokémon White',
  black2: 'Pokémon Black 2',
  white2: 'Pokémon White 2',
  x: 'Pokémon X',
  y: 'Pokémon Y',
  or: 'Pokémon Omega Ruby',
  as: 'Pokémon Alpha Sapphire',
  sun: 'Pokémon Sun',
  moon: 'Pokémon Moon',
  us: 'Pokémon Ultra Sun',
  um: 'Pokémon Ultra Moon',
  lgp: "Let's Go, Pikachu!",
  lge: "Let's Go, Eevee!",
  fr_switch: 'FireRed (Switch)',
  lg_switch: 'LeafGreen (Switch)',
  sword: 'Pokémon Sword',
  shield: 'Pokémon Shield',
  bd: 'Brilliant Diamond',
  sp: 'Shining Pearl',
  pla: 'Pokémon Legends: Arceus',
  scarlet: 'Pokémon Scarlet',
  violet: 'Pokémon Violet',
  plza: 'Pokémon Legends: Z-A (+ Mega Dimension)',
  go: 'Pokémon GO',
};

const METHOD_EN = {
  random_8192: { name: 'Random Encounters (1/8192)', description: 'Classic Gen 2–5 Full Odds wild encounters.' },
  soft_reset_8192: { name: 'Soft Reset / Run Away (1/8192)', description: 'Save in front of a static, starter, or legendary Pokémon and reset.' },
  odd_egg_breed: { name: 'Gen 2 Shiny Parent Breeding (1/64)', description: 'Breeding in Gen 2 with a Shiny Ditto or shiny parent (up to 1/64).' },
  odd_egg_crystal: { name: 'Odd Egg (Crystal)', description: 'The Day-Care Odd Egg in Pokémon Crystal (~14% shiny chance).' },
  headbutt_trees: { name: 'Headbutt Trees (1/8192)', description: 'Use Headbutt on Johto/Kanto trees for tree-exclusive encounters.' },
  safari_zone_8192: { name: 'Safari Zone / Great Marsh (1/8192)', description: 'High-stakes classic Safari Zone hunt (targets can flee).' },
  fossil_gift_8192: { name: 'Fossils / Gifts / Game Corner (1/8192)', description: 'Soft Reset while reviving fossils or claiming gift/Game Corner Pokémon.' },
  pokeradar_dppt: { name: 'Gen 4 Poké Radar (Chain 40)', description: 'Reach a chain of 40 in tall grass using the Poké Radar (1/200).' },
  masuda_gen4: { name: 'Masuda Method Gen 4 (1/1638)', description: 'Breeding two Pokémon from different languages in Gen 4.' },
  honey_trees: { name: 'Honey Trees (1/8192)', description: 'Slather Honey on Sinnoh trees and Soft Reset after 6 hours.' },
  double_grass: { name: 'Dark Grass — Double Encounters (1/8192)', description: 'Encounter two Pokémon at once in Unova dark grass.' },
  phenomena_gen5: { name: 'Phenomena (Rustling Grass / Dust)', description: 'Hunt in shaking grass, dust clouds, ripples, or shadows in Unova.' },
  masuda_gen5: { name: 'Masuda Method Gen 5 (1/1365)', description: 'Cross-language breeding in Gen 5 (1/1024 with Shiny Charm in B2/W2).' },
  shiny_charm_gen5: { name: 'Shiny Charm Encounters (1/2731)', description: 'Wild or Soft Reset hunting with the Shiny Charm in Black 2 / White 2.' },
  random_4096: { name: 'Random Encounters (1/4096)', description: 'Standard Full Odds since Gen 6 (1/1365 with Shiny Charm).' },
  soft_reset_4096: { name: 'Soft Reset (1/4096)', description: 'Save and reset in front of a static, Ultra Beast, or legendary encounter.' },
  fossil_gift_4096: { name: 'Fossils / Gifts (1/4096)', description: 'Reviving fossils or receiving gift Pokémon.' },
  masuda: { name: 'Masuda Method (1/683)', description: 'Breeding parents from different languages (1/512 with Shiny Charm).' },
  horde: { name: 'Horde Encounters (5x)', description: '5 Pokémon per encounter using Sweet Scent (~1/273 with Charm).' },
  chain_fishing: { name: 'Chain Fishing (1/100)', description: 'Reel in 20+ consecutive fishing encounters without moving or missing.' },
  friend_safari: { name: 'Friend Safari (1/512)', description: 'Encounters inside X/Y Friend Safari with flat 1/512 shiny odds.' },
  pokeradar_xy: { name: 'X/Y Poké Radar (Chain 40)', description: 'Chain 40 grass encounters with the Poké Radar in Kalos (1/200).' },
  dexnav: { name: 'DexNav (OR/AS)', description: 'Targeted DexNav hunting in Hoenn (scales with Search Level up to ~1/173).' },
  sos_chain: { name: 'S.O.S. Chaining (1/315)', description: 'Chain 31+ ally calls with Adrenaline Orb (1/273 with Shiny Charm).' },
  island_scan: { name: 'Island Scan (1/4096)', description: 'Hunt daily QR Island Scan Pokémon in Alola (1/1365 with Charm).' },
  ultra_wormhole: { name: 'Ultra Wormhole (up to 36%)', description: 'Travel far in the US/UM Ultra Wormhole minigame (non-legendaries).' },
  poke_pelago: { name: 'Poké Pelago (1/4096)', description: 'Daily wild visitors on Isle Abeens in Alola.' },
  catch_combo: { name: 'Catch Combo 31+ (1/341)', description: 'Catch 31+ of the same species in a row (1/273 with Charm & Lure).' },
  lure_overworld: { name: 'Overworld Lure (1/2048)', description: 'Visible overworld spawns using a Lure without a chain.' },
  ko_method_swsh: { name: 'KO Method / Brilliant Aura (500+)', description: 'Defeating 500+ of a species boosts Brilliant Aura shiny odds (1/512 with Charm).' },
  dynamax_adventures: { name: 'Dynamax Adventures (1/300)', description: 'Crown Tundra Max Lair runs (1/100 with Shiny Charm, great for legendaries).' },
  soft_reset_swsh: { name: 'Soft Reset — Ruins / Statues (1/4096)', description: 'Soft Reset / Run Away for the Regis and Swords of Justice in Crown Tundra.' },
  curry_camp: { name: 'Pokémon Camp / Curry (1/4096)', description: 'Cook curry at Camp to attract wild Pokémon with the Curry Mark.' },
  pokeradar_bdsp: { name: 'BDSP Poké Radar (Chain 40 — 1/99)', description: 'Chain 40 encounters with the Poké Radar in Brilliant Diamond / Shining Pearl.' },
  grand_underground: { name: 'Grand Underground + 40/40 Diglett', description: 'Hunt inside Underground hideaways during the 40 Diglett boost (1/2048).' },
  pla_research: { name: 'Pokédex Lv. 10 / Perfected (Hisui)', description: 'Complete or perfect the Pokédex entry in Hisui (up to 1/585 with Charm).' },
  pla_outbreak: { name: 'Mass Outbreak (Hisui — 1/158)', description: 'Standard Mass Outbreaks in Legends: Arceus (up to 1/128 perfected + Charm).' },
  pla_mmo: { name: 'Massive Mass Outbreak / MMO (Hisui)', description: 'MMO storms with multiple hordes and Alphas (up to 1/216).' },
  pla_distortion: { name: 'Space-Time Distortion (Hisui)', description: 'Hunt distortion-exclusive Pokémon in Hisui.' },
  outbreak_sv: { name: 'Mass Outbreak 60+ (No Sandwich)', description: 'Defeat 60 Pokémon in a Paldea outbreak (1/819 with Shiny Charm).' },
  sandwich: { name: 'Sparkling Power Lv. 3 Sandwich', description: 'Isolated overworld encounters with Herba Mystica sandwich (1/683 with Charm).' },
  outbreak_sandwich: { name: 'Mass Outbreak 60+ & Lv. 3 Sandwich', description: 'Defeat 60 in an outbreak + Sparkling Power Lv. 3 (1/512 with Charm).' },
  tera_raids_sv: { name: 'Tera Raid Battles (1/4103)', description: 'Paldea Tera Raids (fixed 1/4103 odds, unaffected by Shiny Charm).' },
  za_overworld: { name: 'Wild Zones / Fast Travel (Lumiose — 1/4096)', description: 'Fast-reset overworld spawns in Lumiose City (1/1024 with Shiny Charm).' },
  za_hyperspace_donut: { name: 'Hyperspace Portals + Sparkling Donut', description: 'Mega Dimension portals using Ansha’s Sparkling Power Donuts & S.A.D. method.' },
  za_legendary_scan: { name: '5★ Special Scan — Hyperspace', description: '5-Star Legendary portals after Mission 188 (Latias, Latios & Swords of Justice).' },
  go_wild: { name: 'Wild Spawns (Pokémon GO — 1/512)', description: 'Standard wild map spawns in Pokémon GO.' },
  go_permaboost: { name: 'Permaboost / Eggs / Research (1/64)', description: 'Permaboosted species, egg hatches, or field research tasks.' },
  go_comm_day: { name: 'Community Day / Event (1/25)', description: 'Special Pokémon GO events with boosted 1/25 shiny rate.' },
  go_raid: { name: 'Legendary Raid (Pokémon GO — 1/20)', description: '5-Star Raids with boosted 1/20 shiny odds.' },
};

export function t(key, vars = {}) {
  const dict = UI[currentLang] || UI.es;
  let text = dict[key] ?? UI.es[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export function getConsoleName(consoleObj) {
  if (currentLang === 'en' && CONSOLE_EN[consoleObj.id]) return CONSOLE_EN[consoleObj.id];
  return consoleObj.name;
}

export function getGameName(gameObj) {
  if (!gameObj) return '';
  if (currentLang === 'en' && GAME_EN[gameObj.id]) return GAME_EN[gameObj.id];
  return gameObj.name;
}

export function getMethodName(methodObj) {
  if (!methodObj) return '';
  if (currentLang === 'en' && METHOD_EN[methodObj.id]?.name) return METHOD_EN[methodObj.id].name;
  return methodObj.name;
}

export function getMethodDescription(methodObj) {
  if (!methodObj) return '';
  if (currentLang === 'en' && METHOD_EN[methodObj.id]?.description) return METHOD_EN[methodObj.id].description;
  return methodObj.description;
}

export function getTierLabel(tierId, fallback) {
  return t(`tier_${tierId}`) || fallback;
}
