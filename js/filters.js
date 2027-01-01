// 1. Filtra qué Pokémon entran en la ruleta según tus juegos y categorías
export function getEligiblePokemon(allPokemon, ownedGames, filters, capturedIds = new Set()) {
  const ownedSet = new Set(ownedGames);
  if (ownedSet.size === 0) return [];

  return allPokemon.filter((p) => {
    if (!p.shinyAvailable) return false;
    if (filters.excludeCaptured && capturedIds.has(p.id)) return false;

    if (p.category === 'normal' && !filters.includeNormal) return false;
    if (p.category === 'legendary' && !filters.includeLegendary) return false;
    if (p.category === 'ultrabeast' && !filters.includeUltrabeast) return false;
    if (p.category === 'mythical' && !filters.includeMythical) return false;

    return p.games.some((gameId) => ownedSet.has(gameId));
  });
}

// 2. Juegos que TÚ tienes donde se puede cazar el Pokémon elegido
export function getEligibleGamesForPokemon(pokemon, allGames, ownedGames) {
  const ownedSet = new Set(ownedGames);
  const pokeGames = new Set(pokemon.games);
  return allGames.filter((g) => ownedSet.has(g.id) && pokeGames.has(g.id));
}

// 3. Métodos válidos para ese Pokémon en ese juego (sin Masuda para legendarios)
export function getEligibleMethodsForPokemonInGame(pokemon, game, methodsMap) {
  const isSpecial = pokemon.category !== 'normal';

  const valid = game.methods
    .map((id) => ({ id, ...methodsMap[id] }))
    .filter((method) => {
      if (!method.name) return false;
      // Si el método aplica solo a especies concretas o excluye especies concretas
      if (method.onlyPokemon && !method.onlyPokemon.includes(pokemon.id)) return false;
      if (method.excludePokemon && method.excludePokemon.includes(pokemon.id)) return false;

      const applies = method.appliesTo || [];
      // Phione (#489) es el único Singular que se obtiene exclusivamente por crianza (Método Masuda)
      if (pokemon.id === 489) {
        return applies.includes('breedable');
      }
      if (isSpecial) {
        return applies.includes('static') || applies.includes('dynamax') || applies.includes('raid');
      }
      return applies.includes('wild') || applies.includes('breedable') || applies.includes('dynamax');
    });

  // Respaldo por si un juego no tiene método 'static' específico
  return valid.length > 0
    ? valid
    : game.methods.map((id) => ({ id, ...methodsMap[id] })).filter((m) => m.name);
}

// 4. URL del sprite shiny oficial en PokéAPI (soporta especie base, formas regionales/Gigamax y hembras)
export function getShinySpriteUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;
}

export function getVariantSpriteUrl(pokemonId, { spriteId = null, female = false } = {}) {
  if (female) {
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/female/${pokemonId}.png`;
  }
  const targetId = spriteId || pokemonId;
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${targetId}.png`;
}

// Juegos donde no existe el Amuleto Iris (Gen 2-4, Negro/Blanco 1, RF/VH Switch y Pokémon GO)
const NO_CHARM_GAMES = new Set([
  'gold', 'silver', 'crystal',
  'ruby', 'sapphire', 'emerald', 'fr', 'lg', 'fr_switch', 'lg_switch',
  'diamond', 'pearl', 'platinum', 'hg', 'ss',
  'black', 'white', 'go',
]);

// 5. Probabilidad real del método teniendo en cuenta si el jugador tiene el Amuleto Iris
export function getEffectiveOdds(method, gameId, hasShinyCharm = false) {
  const baseOdds = method?.odds ?? 4096;
  if (!hasShinyCharm || !method?.charmOdds) return baseOdds;
  if (gameId && NO_CHARM_GAMES.has(gameId)) return baseOdds;
  // En Diamante Brillante / Perla Reluciente el Amuleto Iris solo afecta a la crianza (Método Masuda)
  if ((gameId === 'bd' || gameId === 'sp') && method.id !== 'masuda') return baseOdds;
  return method.charmOdds;
}