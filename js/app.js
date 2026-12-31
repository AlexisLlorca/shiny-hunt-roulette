import {
  loadOwnedGames,
  saveOwnedGames,
  loadActiveHunt,
  saveActiveHunt,
  clearActiveHunt,
} from './storage.js';
import {
  getEligiblePokemon,
  getEligibleGamesForPokemon,
  getEligibleMethodsForPokemonInGame,
  getShinySpriteUrl,
} from './filters.js';
import { RouletteWheel, buildWheelSample } from './wheel.js';
import { ShinyDexManager } from './shinydex.js';

// Estado global de la aplicación
let allPokemon = [];
let gamesData = null;
let ownedGames = loadOwnedGames();
let filters = {
  includeNormal: true,
  includeLegendary: true,
  includeUltrabeast: true,
  includeMythical: true,
  excludeCaptured: false,
};

// Estado de la cacería actual (máquina de estados: pokemon -> game -> method -> done)
let wheel = null;
let shinyDex = null;
let stage = 'pokemon';
let selectedPokemon = null;
let selectedGame = null;
let selectedMethod = null;
let encounterCount = 0;

function getCapturedIds() {
  return shinyDex ? shinyDex.getCapturedPokemonIds() : new Set();
}

// 1. Conectar los botones de pestañas
function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach((b) => b.classList.remove('active'));
      panels.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${target}`).classList.add('active');
    });
  });
}

// 2. Conectar los checkboxes de filtros (Normales, Legendarios, Ultraentes, Singulares, Excluir capturados)
function setupFilters() {
  const map = [
    ['filter-normal', 'includeNormal'],
    ['filter-legendary', 'includeLegendary'],
    ['filter-ultrabeast', 'includeUltrabeast'],
    ['filter-mythical', 'includeMythical'],
    ['filter-exclude-captured', 'excludeCaptured'],
  ];

  map.forEach(([elementId, filterKey]) => {
    const checkbox = document.getElementById(elementId);
    if (!checkbox) return;
    // Sincronizamos al arrancar con el estado visual real del checkbox (por si el navegador lo recuerda tras F5)
    filters[filterKey] = checkbox.checked;
    checkbox.addEventListener('change', () => {
      filters[filterKey] = checkbox.checked;
      resetHunt();
    });
  });
}

// 3. Actualizar el contador y preparar la ruleta para la fase actual
function updatePoolCounter() {
  const eligible = getEligiblePokemon(allPokemon, ownedGames, filters, getCapturedIds());
  const counter = document.getElementById('pool-counter');
  counter.textContent = `${eligible.length} Pokémon disponibles en tu ruleta (${ownedGames.length} juegos marcados)`;

  if (stage === 'pokemon' && wheel) {
    const { slices } = buildWheelSample(eligible, 16, (p) => `#${p.id} ${p.name}`);
    wheel.setSlices(slices);
  }
}

// Actualiza el indicador visual de pasos (1. Pokémon -> 2. Juego -> 3. Método)
function updateStepper() {
  const order = ['pokemon', 'game', 'method'];
  const currentIdx = stage === 'done' ? 3 : order.indexOf(stage);

  order.forEach((key, idx) => {
    const el = document.getElementById(`step-${key}`);
    if (!el) return;
    el.classList.toggle('active', idx === currentIdx);
    el.classList.toggle('completed', idx < currentIdx);
  });
}

// Reinicia el flujo a la Tirada 1 (elegir Pokémon)
function resetHunt() {
  stage = 'pokemon';
  selectedPokemon = null;
  selectedGame = null;
  selectedMethod = null;
  encounterCount = 0;
  clearActiveHunt();

  const spinBtn = document.getElementById('spin-btn');
  spinBtn.textContent = '🎡 Girar Ruleta de Pokémon';
  spinBtn.disabled = false;

  const card = document.getElementById('result-card');
  card.classList.add('is-empty');
  card.classList.remove('hidden');
  card.innerHTML = `
    <div class="empty-hunt">
      <div class="empty-icon">✨</div>
      <h3>Tu objetivo de hoy</h3>
      <p>Gira la ruleta para descubrir qué Pokémon shiny vas a cazar, en qué juego y con qué método.</p>
    </div>
  `;

  updateStepper();
  updatePoolCounter();
}

function persistHunt() {
  if (!selectedPokemon || !selectedGame || !selectedMethod) return;
  saveActiveHunt({
    pokemonId: selectedPokemon.id,
    gameId: selectedGame.id,
    methodId: selectedMethod.id,
    encounters: encounterCount,
  });
}

function updateEncounterDisplay() {
  const numEl = document.getElementById('live-encounters-num');
  const probEl = document.getElementById('live-encounters-prob');
  if (!numEl || !probEl || !selectedMethod) return;

  numEl.textContent = encounterCount;
  const odds = selectedMethod.odds || 4096;
  const cumulative = (1 - Math.pow(1 - 1 / odds, encounterCount)) * 100;
  probEl.textContent = `${cumulative.toFixed(1)}% prob. acumulada (1/${odds})`;
}

// Muestra el progreso de la cacería (sprite shiny, juego, método, contador en vivo y botón de captura)
function renderResultCard() {
  const card = document.getElementById('result-card');
  if (!selectedPokemon) {
    return;
  }

  const categoryLabels = {
    normal: 'Estándar',
    legendary: 'Legendario',
    ultrabeast: 'Ultraente',
    mythical: 'Singular',
  };

  card.classList.remove('hidden', 'is-empty');
  card.innerHTML = `
    <div class="result-header">
      <img class="shiny-sprite" src="${getShinySpriteUrl(selectedPokemon.id)}" alt="${selectedPokemon.name} Shiny">
      <div class="result-info">
        <span class="badge">${categoryLabels[selectedPokemon.category] || 'Estándar'} · Gen ${selectedPokemon.gen}</span>
        <h3>#${selectedPokemon.id} ${selectedPokemon.name} ✨</h3>
        <p class="result-step"><strong>Juego:</strong> ${selectedGame ? selectedGame.name : 'Pendiente de tirar...'}</p>
        <p class="result-step"><strong>Método:</strong> ${selectedMethod ? (selectedMethod.name.includes('1/') ? selectedMethod.name : `${selectedMethod.name} (1/${selectedMethod.odds})`) : 'Pendiente de tirar...'}</p>
        ${selectedMethod ? `<p class="result-desc">${selectedMethod.description}</p>` : ''}
        ${
          selectedMethod
            ? `<div class="encounter-tracker">
                <div class="tracker-top">
                  <span class="tracker-label">Encuentros: <strong id="live-encounters-num">${encounterCount}</strong></span>
                  <span id="live-encounters-prob" class="tracker-prob"></span>
                </div>
                <div class="tracker-controls">
                  <button type="button" id="enc-minus" class="btn-enc" title="Restar 1">-1</button>
                  <button type="button" id="enc-plus" class="btn-enc btn-enc-plus">+1 Encuentro (Espacio)</button>
                  <button type="button" id="enc-reset" class="btn-enc" title="Reiniciar a 0">↺</button>
                </div>
              </div>`
            : ''
        }
        <div class="result-actions">
          <button id="open-wiki-btn" class="btn-wiki">📊 Ficha, Stats y Rutas</button>
          ${selectedMethod ? `<button id="register-capture-btn" class="btn-capture">⭐ ¡Capturado! Registrar</button>` : ''}
        </div>
      </div>
    </div>
  `;

  if (selectedMethod) {
    updateEncounterDisplay();

    document.getElementById('enc-plus').addEventListener('click', () => {
      encounterCount++;
      persistHunt();
      updateEncounterDisplay();
    });
    document.getElementById('enc-minus').addEventListener('click', () => {
      encounterCount = Math.max(0, encounterCount - 1);
      persistHunt();
      updateEncounterDisplay();
    });
    document.getElementById('enc-reset').addEventListener('click', () => {
      encounterCount = 0;
      persistHunt();
      updateEncounterDisplay();
    });
  }

  const wikiBtn = document.getElementById('open-wiki-btn');
  if (wikiBtn && shinyDex) {
    wikiBtn.addEventListener('click', () => {
      shinyDex.openCaptureModal(selectedPokemon, {
        gameId: selectedGame?.id,
        methodId: selectedMethod?.id,
        encounters: Math.max(1, encounterCount),
        initialTab: 'wiki',
      });
    });
  }

  const captureBtn = document.getElementById('register-capture-btn');
  if (captureBtn && shinyDex) {
    captureBtn.addEventListener('click', () => {
      shinyDex.openCaptureModal(selectedPokemon, {
        gameId: selectedGame?.id,
        methodId: selectedMethod?.id,
        encounters: Math.max(1, encounterCount),
        initialTab: 'capture',
      });
    });
  }
}

// 4. Lógica de las 3 tiradas encadenadas (Pokémon -> Juego -> Método)
async function handleSpin() {
  const spinBtn = document.getElementById('spin-btn');

  if (stage === 'done') {
    resetHunt();
    return;
  }

  if (stage === 'pokemon') {
    const eligible = getEligiblePokemon(allPokemon, ownedGames, filters, getCapturedIds());
    if (eligible.length === 0) {
      alert('No hay Pokémon disponibles con los filtros y juegos actuales.');
      return;
    }

    const { slices, winnerIndex } = buildWheelSample(eligible, 16, (p) => `#${p.id} ${p.name}`);
    wheel.setSlices(slices);
    spinBtn.disabled = true;

    selectedPokemon = await wheel.spinToIndex(winnerIndex);
    renderResultCard();

    // Preparamos automáticamente la ruleta para la Tirada 2 (Juegos donde sale este Pokémon)
    const eligibleGames = getEligibleGamesForPokemon(selectedPokemon, gamesData.games, ownedGames);
    const gameSlices = eligibleGames.map((g) => ({ label: g.name, data: g }));
    wheel.setSlices(gameSlices);

    stage = 'game';
    updateStepper();
    spinBtn.textContent = `🎮 Girar Ruleta de Juego (${eligibleGames.length} disponibles)`;
    spinBtn.disabled = false;
    return;
  }

  if (stage === 'game') {
    const eligibleGames = getEligibleGamesForPokemon(selectedPokemon, gamesData.games, ownedGames);
    const { slices, winnerIndex } = buildWheelSample(eligibleGames, 16, (g) => g.name);
    wheel.setSlices(slices);
    spinBtn.disabled = true;

    selectedGame = await wheel.spinToIndex(winnerIndex);
    renderResultCard();

    // Preparamos automáticamente la ruleta para la Tirada 3 (Métodos válidos en ese juego)
    const eligibleMethods = getEligibleMethodsForPokemonInGame(
      selectedPokemon,
      selectedGame,
      gamesData.methods
    );
    const methodSlices = eligibleMethods.map((m) => ({ label: m.name, data: m }));
    wheel.setSlices(methodSlices);

    stage = 'method';
    updateStepper();
    spinBtn.textContent = `🎯 Girar Ruleta de Método (${eligibleMethods.length} disponibles)`;
    spinBtn.disabled = false;
    return;
  }

  if (stage === 'method') {
    const eligibleMethods = getEligibleMethodsForPokemonInGame(
      selectedPokemon,
      selectedGame,
      gamesData.methods
    );
    const { slices, winnerIndex } = buildWheelSample(eligibleMethods, 16, (m) => m.name);
    wheel.setSlices(slices);
    spinBtn.disabled = true;

    selectedMethod = await wheel.spinToIndex(winnerIndex);
    encounterCount = 0;
    persistHunt();
    renderResultCard();

    stage = 'done';
    updateStepper();
    spinBtn.textContent = '🔄 Nueva Cacería';
    spinBtn.disabled = false;
  }
}

// 5. Pintar las consolas y los checkboxes de tus juegos
function renderCollection() {
  const container = document.getElementById('games-container');
  container.innerHTML = '';

  gamesData.consoles.forEach((consoleObj) => {
    const consoleGames = gamesData.games.filter((g) => g.console === consoleObj.id);
    if (consoleGames.length === 0) return;

    const group = document.createElement('div');
    group.className = 'console-group';
    group.innerHTML = `<h3>${consoleObj.name}</h3><div class="games-grid"></div>`;

    const grid = group.querySelector('.games-grid');

    consoleGames.forEach((game) => {
      const isOwned = ownedGames.includes(game.id);
      const label = document.createElement('label');
      label.className = `game-chip ${isOwned ? 'selected' : ''}`;
      label.innerHTML = `
        <input type="checkbox" value="${game.id}" ${isOwned ? 'checked' : ''}>
        <span>${game.name}</span>
      `;

      label.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) {
          ownedGames.push(game.id);
          label.classList.add('selected');
        } else {
          ownedGames = ownedGames.filter((id) => id !== game.id);
          label.classList.remove('selected');
        }
        saveOwnedGames(ownedGames);
        resetHunt();
      });

      grid.appendChild(label);
    });

    container.appendChild(group);
  });
}

// 6. Cargar los dos JSON e inicializar ShinyDex + Ruleta
async function loadData() {
  const [pokemonRes, gamesRes] = await Promise.all([
    fetch('data/pokemon.json'),
    fetch('data/games.json'),
  ]);

  allPokemon = await pokemonRes.json();
  gamesData = await gamesRes.json();

  // Limpiar posibles IDs de juegos antiguos guardados en localStorage
  const validGameIds = new Set(gamesData.games.map((g) => g.id));
  ownedGames = ownedGames.filter((id) => validGameIds.has(id));
  saveOwnedGames(ownedGames);

  shinyDex = new ShinyDexManager({
    allPokemon,
    gamesData,
    onChange: () => updatePoolCounter(),
  });

  renderCollection();

  // Si había una cacería activa guardada en localStorage, la restauramos con su contador
  const savedHunt = loadActiveHunt();
  const savedPoke = savedHunt ? allPokemon.find((p) => p.id === savedHunt.pokemonId) : null;
  const savedGame = savedHunt ? gamesData.games.find((g) => g.id === savedHunt.gameId) : null;
  const savedMethodObj = savedHunt && gamesData.methods[savedHunt.methodId]
    ? { id: savedHunt.methodId, ...gamesData.methods[savedHunt.methodId] }
    : null;

  if (savedPoke && savedGame && savedMethodObj) {
    selectedPokemon = savedPoke;
    selectedGame = savedGame;
    selectedMethod = savedMethodObj;
    encounterCount = savedHunt.encounters || 0;
    stage = 'done';
    updateStepper();
    updatePoolCounter();
    renderResultCard();
    document.getElementById('spin-btn').textContent = '🔄 Nueva Cacería';
  } else {
    resetHunt();
  }
}

// 7. Arranque de la app
async function init() {
  setupTabs();
  setupFilters();

  const canvas = document.getElementById('wheel-canvas');
  wheel = new RouletteWheel(canvas);

  document.getElementById('spin-btn').addEventListener('click', handleSpin);

  // Atajo de teclado: tecla Espacio suma +1 encuentro cuando estás en una cacería activa
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    if (stage !== 'done' || !selectedMethod) return;
    const tag = document.activeElement?.tagName;
    const modalOpen = document.getElementById('capture-modal')?.open;
    const rouletteVisible = document.getElementById('tab-roulette')?.classList.contains('active');
    if (modalOpen || !rouletteVisible || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
      return;
    }
    e.preventDefault();
    encounterCount++;
    persistHunt();
    updateEncounterDisplay();
  });

  await loadData();
}

init();
