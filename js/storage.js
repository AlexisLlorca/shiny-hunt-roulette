// Claves que usaremos en localStorage
const KEYS = {
  OWNED_GAMES: 'shr_owned_games',
  SHINYDEX: 'shr_shinydex',
  ACTIVE_HUNT: 'shr_active_hunt',
  SHINY_CHARM: 'shr_shiny_charm',
};

// Juegos marcados por defecto la primera vez que abres la app
const DEFAULT_GAMES = ['scarlet', 'pla', 'sword', 'us', 'go'];

// Leer los juegos que el usuario tiene marcados
export function loadOwnedGames() {
  const raw = localStorage.getItem(KEYS.OWNED_GAMES);
  if (!raw) return [...DEFAULT_GAMES];
  return JSON.parse(raw);
}

// Guardar la lista de juegos marcados
export function saveOwnedGames(gameIds) {
  localStorage.setItem(KEYS.OWNED_GAMES, JSON.stringify(gameIds));
}

// Leer las capturas de tu ShinyDex
export function loadShinyDex() {
  const raw = localStorage.getItem(KEYS.SHINYDEX);
  if (!raw) return [];
  return JSON.parse(raw);
}

// Guardar las capturas de tu ShinyDex
export function saveShinyDex(captures) {
  localStorage.setItem(KEYS.SHINYDEX, JSON.stringify(captures));
}

// Guardar/leer la cacería activa (Pokémon, juego, método y contador de encuentros)
export function loadActiveHunt() {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_HUNT);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveActiveHunt(hunt) {
  localStorage.setItem(KEYS.ACTIVE_HUNT, JSON.stringify(hunt));
}

export function clearActiveHunt() {
  localStorage.removeItem(KEYS.ACTIVE_HUNT);
}

// Estado del toggle Amuleto Iris (Shiny Charm)
export function loadShinyCharm() {
  return localStorage.getItem(KEYS.SHINY_CHARM) === 'true';
}

export function saveShinyCharm(enabled) {
  localStorage.setItem(KEYS.SHINY_CHARM, enabled ? 'true' : 'false');
}

// Exportar e importar copia de seguridad completa en JSON
export function exportBackupJson() {
  return JSON.stringify(
    {
      app: 'shiny-hunt-roulette',
      version: 1,
      exportedAt: new Date().toISOString(),
      ownedGames: loadOwnedGames(),
      shinydex: loadShinyDex(),
    },
    null,
    2
  );
}

export function importBackupJson(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || !Array.isArray(data.shinydex)) {
    throw new Error('El archivo no es una copia de seguridad válida de ShinyDex.');
  }
  if (Array.isArray(data.ownedGames)) {
    saveOwnedGames(data.ownedGames);
  }
  saveShinyDex(data.shinydex);
  return data.shinydex;
}
