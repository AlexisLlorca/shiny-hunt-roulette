import {
  loadOwnedGames,
  saveOwnedGames,
  loadActiveHunt,
  saveActiveHunt,
  clearActiveHunt,
  loadShinyCharm,
  saveShinyCharm,
} from './storage.js?v=22';
import {
  getEligiblePokemon,
  getEligibleGamesForPokemon,
  getEligibleMethodsForPokemonInGame,
  getShinySpriteUrl,
  getEffectiveOdds,
} from './filters.js?v=22';
import { RouletteWheel, buildWheelSample } from './wheel.js';
import { ShinyDexManager } from './shinydex.js?v=22';
import {
  getLang,
  setLang,
  t,
  getConsoleName,
  getGameName,
  getMethodName,
  getMethodDescription,
} from './i18n.js?v=22';

// Estado global de la aplicación
const IS_OBS_MODE = new URLSearchParams(window.location.search).get('obs') === '1';
let allPokemon = [];
let gamesData = null;
let ownedGames = loadOwnedGames();
let hasShinyCharm = loadShinyCharm();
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

  // Toggle de Amuleto Iris (Shiny Charm): recalcula odds en vivo sin reiniciar la cacería
  const charmCb = document.getElementById('filter-shiny-charm');
  if (charmCb) {
    charmCb.checked = hasShinyCharm;
    charmCb.addEventListener('change', () => {
      hasShinyCharm = charmCb.checked;
      saveShinyCharm(hasShinyCharm);
      if (selectedPokemon) renderResultCard();
    });
  }
}

// Traduce todos los textos estáticos con data-i18n y actualiza las vistas dinámicas
function applyStaticTranslations() {
  const lang = getLang();
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  const langSelect = document.getElementById('lang-select');
  if (langSelect) langSelect.value = lang;
}

function setupLanguageSwitcher() {
  const langSelect = document.getElementById('lang-select');
  if (!langSelect) return;

  langSelect.addEventListener('change', () => {
    setLang(langSelect.value);
    applyStaticTranslations();
    if (gamesData) {
      renderCollection();
      updatePoolCounter();
      updateSpinButtonLabel();
      if (selectedPokemon) {
        renderResultCard();
      } else {
        renderEmptyCard();
      }
      if (shinyDex) shinyDex.render();
    }
  });
}

function updateSpinButtonLabel() {
  const spinBtn = document.getElementById('spin-btn');
  if (!spinBtn) return;
  if (stage === 'pokemon') {
    spinBtn.textContent = t('spin_pokemon');
  } else if (stage === 'game' && selectedPokemon) {
    const games = getEligibleGamesForPokemon(selectedPokemon, gamesData.games, ownedGames);
    spinBtn.textContent = t('spin_game', { count: games.length });
    wheel.setSlices(games.map((g) => ({ label: getGameName(g), data: g })));
  } else if (stage === 'method' && selectedPokemon && selectedGame) {
    const methods = getEligibleMethodsForPokemonInGame(selectedPokemon, selectedGame, gamesData.methods);
    spinBtn.textContent = t('spin_method', { count: methods.length });
    wheel.setSlices(methods.map((m) => ({ label: getMethodName(m), data: m })));
  } else if (stage === 'done') {
    spinBtn.textContent = t('spin_new');
  }
}

function renderEmptyCard() {
  const card = document.getElementById('result-card');
  card.classList.add('is-empty');
  card.classList.remove('hidden');
  card.innerHTML = `
    <div class="empty-hunt">
      <div class="empty-icon">✨</div>
      <h3>${t('empty_title')}</h3>
      <p>${t('empty_desc')}</p>
    </div>
  `;
}

// 3. Actualizar el contador y preparar la ruleta para la fase actual
function updatePoolCounter() {
  const eligible = getEligiblePokemon(allPokemon, ownedGames, filters, getCapturedIds());
  const counter = document.getElementById('pool-counter');
  counter.textContent = t('pool_counter', { count: eligible.length, games: ownedGames.length });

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
  spinBtn.textContent = t('spin_pokemon');
  spinBtn.disabled = false;

  renderEmptyCard();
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

function getCurrentEffectiveOdds() {
  if (!selectedMethod) return 4096;
  return getEffectiveOdds(selectedMethod, selectedGame?.id, hasShinyCharm);
}

function buildObsUrl() {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('obs', '1');
  if (selectedPokemon) url.searchParams.set('p', String(selectedPokemon.id));
  if (selectedGame) url.searchParams.set('g', selectedGame.id);
  if (selectedMethod) url.searchParams.set('m', selectedMethod.id);
  url.searchParams.set('e', String(encounterCount));
  if (hasShinyCharm) url.searchParams.set('charm', '1');
  return url.toString();
}

function renderObsOverlay() {
  const container = document.getElementById('obs-overlay');
  if (!container) return;
  container.classList.remove('hidden');

  if (!selectedPokemon || !selectedGame || !selectedMethod) {
    container.innerHTML = `
      <div class="obs-card obs-empty">
        <div class="obs-title">✨ ${t('obs_waiting')}</div>
        <div class="obs-sub">${t('obs_waiting_hint')}</div>
      </div>
    `;
    return;
  }

  const effOdds = getCurrentEffectiveOdds();
  const cumulative = (1 - Math.pow(1 - 1 / effOdds, encounterCount)) * 100;
  const cleanMethod = getMethodName(selectedMethod).replace(/\s*\(1\/\d+\)/, '');
  const charmBadge = hasShinyCharm && effOdds < (selectedMethod.odds || effOdds) ? ' ✨' : '';

  container.innerHTML = `
    <div class="obs-card">
      <div class="obs-sprite-wrap">
        <img class="obs-sprite" src="${getShinySpriteUrl(selectedPokemon.id)}" alt="${selectedPokemon.name} Shiny">
      </div>
      <div class="obs-body">
        <div class="obs-name">#${String(selectedPokemon.id).padStart(4, '0')} ${selectedPokemon.name} ✨</div>
        <div class="obs-meta">${getGameName(selectedGame)} · ${cleanMethod} (1/${effOdds}${charmBadge})</div>
        <div class="obs-counter-row">
          <span class="obs-count" id="obs-count-num">${encounterCount}</span>
          <span class="obs-prob" id="obs-count-prob">${cumulative.toFixed(1)}%</span>
        </div>
        <div class="obs-hover-controls">
          <button type="button" id="obs-minus" class="btn-enc">-1</button>
          <button type="button" id="obs-plus" class="btn-enc btn-enc-plus">+1</button>
          <button type="button" id="obs-reset" class="btn-enc">↺</button>
        </div>
      </div>
    </div>
  `;

  const syncObsCount = () => {
    persistHunt();
    const numEl = document.getElementById('obs-count-num');
    const probEl = document.getElementById('obs-count-prob');
    if (numEl) numEl.textContent = encounterCount;
    if (probEl) {
      const pct = (1 - Math.pow(1 - 1 / effOdds, encounterCount)) * 100;
      probEl.textContent = `${pct.toFixed(1)}%`;
    }
  };

  document.getElementById('obs-plus').addEventListener('click', () => { encounterCount++; syncObsCount(); });
  document.getElementById('obs-minus').addEventListener('click', () => { encounterCount = Math.max(0, encounterCount - 1); syncObsCount(); });
  document.getElementById('obs-reset').addEventListener('click', () => { encounterCount = 0; syncObsCount(); });
}

function updateEncounterDisplay() {
  if (IS_OBS_MODE) {
    renderObsOverlay();
    return;
  }
  const numEl = document.getElementById('live-encounters-num');
  const probEl = document.getElementById('live-encounters-prob');
  if (!numEl || !probEl || !selectedMethod) return;

  numEl.textContent = encounterCount;
  const odds = getCurrentEffectiveOdds();
  const cumulative = (1 - Math.pow(1 - 1 / odds, encounterCount)) * 100;
  probEl.textContent = t('prob_cumulative', { pct: cumulative.toFixed(1), odds });
}

// Muestra el progreso de la cacería (sprite shiny, juego, método, contador en vivo y botón de captura)
function renderResultCard() {
  if (IS_OBS_MODE) {
    renderObsOverlay();
    return;
  }
  const card = document.getElementById('result-card');
  if (!selectedPokemon) {
    return;
  }

  const catLabel = t(`cat_${selectedPokemon.category}`) || t('cat_normal');
  const effOdds = getCurrentEffectiveOdds();
  const charmTag = selectedMethod && hasShinyCharm && effOdds < (selectedMethod.odds || effOdds) ? ' ✨' : '';
  const methodDisplay = selectedMethod
    ? `${getMethodName(selectedMethod).replace(/\s*\(1\/\d+\)/, '')} (1/${effOdds}${charmTag})`
    : t('pending_spin');

  card.classList.remove('hidden', 'is-empty');
  card.innerHTML = `
    <div class="result-header">
      <img class="shiny-sprite" src="${getShinySpriteUrl(selectedPokemon.id)}" alt="${selectedPokemon.name} Shiny">
      <div class="result-info">
        <span class="badge">${catLabel} · ${t('gen_short')} ${selectedPokemon.gen}</span>
        <h3>#${selectedPokemon.id} ${selectedPokemon.name} ✨</h3>
        <p class="result-step"><strong>${t('label_game')}</strong> ${selectedGame ? getGameName(selectedGame) : t('pending_spin')}</p>
        <p class="result-step"><strong>${t('label_method')}</strong> ${methodDisplay}</p>
        ${selectedMethod ? `<p class="result-desc">${getMethodDescription(selectedMethod)}</p>` : ''}
        ${
          selectedMethod
            ? `<div class="encounter-tracker">
                <div class="tracker-top">
                  <span class="tracker-label">${t('encounters_label')} <strong id="live-encounters-num">${encounterCount}</strong></span>
                  <span id="live-encounters-prob" class="tracker-prob"></span>
                </div>
                <div class="tracker-controls">
                  <button type="button" id="enc-minus" class="btn-enc" title="-1">-1</button>
                  <button type="button" id="enc-plus" class="btn-enc btn-enc-plus">${t('enc_plus_btn')}</button>
                  <button type="button" id="enc-reset" class="btn-enc" title="0">↺</button>
                </div>
              </div>`
            : ''
        }
        <div class="result-actions">
          <button id="open-wiki-btn" class="btn-wiki">${t('btn_wiki')}</button>
          ${selectedMethod ? `<button id="open-obs-btn" class="btn-obs">${t('btn_obs_mode')}</button>` : ''}
          ${selectedMethod ? `<button id="register-capture-btn" class="btn-capture">${t('btn_capture')}</button>` : ''}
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

  const obsBtn = document.getElementById('open-obs-btn');
  if (obsBtn) {
    obsBtn.addEventListener('click', async () => {
      const obsUrl = buildObsUrl();
      try {
        await navigator.clipboard.writeText(obsUrl);
        const orig = obsBtn.textContent;
        obsBtn.textContent = t('obs_copied');
        setTimeout(() => { obsBtn.textContent = orig; }, 2200);
      } catch {
        // Si el navegador bloquea el portapapeles, abrimos directamente la vista OBS
      }
      window.open(obsUrl, '_blank', 'noopener');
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
      alert(t('no_eligible'));
      return;
    }

    const { slices, winnerIndex } = buildWheelSample(eligible, 16, (p) => `#${p.id} ${p.name}`);
    wheel.setSlices(slices);
    spinBtn.disabled = true;

    selectedPokemon = await wheel.spinToIndex(winnerIndex);
    renderResultCard();

    // Preparamos automáticamente la ruleta para la Tirada 2 (Juegos donde sale este Pokémon)
    const eligibleGames = getEligibleGamesForPokemon(selectedPokemon, gamesData.games, ownedGames);
    const gameSlices = eligibleGames.map((g) => ({ label: getGameName(g), data: g }));
    wheel.setSlices(gameSlices);

    stage = 'game';
    updateStepper();
    spinBtn.textContent = t('spin_game', { count: eligibleGames.length });
    spinBtn.disabled = false;
    return;
  }

  if (stage === 'game') {
    const eligibleGames = getEligibleGamesForPokemon(selectedPokemon, gamesData.games, ownedGames);
    const { slices, winnerIndex } = buildWheelSample(eligibleGames, 16, (g) => getGameName(g));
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
    const methodSlices = eligibleMethods.map((m) => ({ label: getMethodName(m), data: m }));
    wheel.setSlices(methodSlices);

    stage = 'method';
    updateStepper();
    spinBtn.textContent = t('spin_method', { count: eligibleMethods.length });
    spinBtn.disabled = false;
    return;
  }

  if (stage === 'method') {
    const eligibleMethods = getEligibleMethodsForPokemonInGame(
      selectedPokemon,
      selectedGame,
      gamesData.methods
    );
    const { slices, winnerIndex } = buildWheelSample(eligibleMethods, 16, (m) => getMethodName(m));
    wheel.setSlices(slices);
    spinBtn.disabled = true;

    selectedMethod = await wheel.spinToIndex(winnerIndex);
    encounterCount = 0;
    persistHunt();
    renderResultCard();

    stage = 'done';
    updateStepper();
    spinBtn.textContent = t('spin_new');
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
    group.innerHTML = `<h3>${getConsoleName(consoleObj)}</h3><div class="games-grid"></div>`;

    const grid = group.querySelector('.games-grid');

    consoleGames.forEach((game) => {
      const isOwned = ownedGames.includes(game.id);
      const label = document.createElement('label');
      label.className = `game-chip ${isOwned ? 'selected' : ''}`;
      label.innerHTML = `
        <input type="checkbox" value="${game.id}" ${isOwned ? 'checked' : ''}>
        <span>${getGameName(game)}</span>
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
    fetch('data/pokemon.json?v=18'),
    fetch('data/games.json?v=22'),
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

  // Si estamos en Modo OBS (?obs=1), leemos primero los parámetros de URL o localStorage y escuchamos cambios en vivo
  if (IS_OBS_MODE) {
    const params = new URLSearchParams(window.location.search);
    const paramPokeId = Number(params.get('p')) || null;
    const paramGameId = params.get('g') || null;
    const paramMethodId = params.get('m') || null;
    const paramEnc = params.has('e') ? Number(params.get('e')) : null;
    if (params.has('charm')) hasShinyCharm = params.get('charm') === '1';

    const restoreForObs = (preferUrl = false) => {
      const stored = loadActiveHunt();
      const pokeId = (preferUrl && paramPokeId) || stored?.pokemonId || paramPokeId;
      const gameId = (preferUrl && paramGameId) || stored?.gameId || paramGameId;
      const methodId = (preferUrl && paramMethodId) || stored?.methodId || paramMethodId;
      const enc = (preferUrl && paramEnc !== null && !Number.isNaN(paramEnc))
        ? paramEnc
        : (stored?.encounters ?? paramEnc ?? 0);

      selectedPokemon = pokeId ? allPokemon.find((p) => p.id === pokeId) : null;
      selectedGame = gameId ? gamesData.games.find((g) => g.id === gameId) : null;
      selectedMethod = methodId && gamesData.methods[methodId]
        ? { id: methodId, ...gamesData.methods[methodId] }
        : null;
      encounterCount = enc;
      stage = selectedPokemon && selectedGame && selectedMethod ? 'done' : 'pokemon';
      renderObsOverlay();
    };

    restoreForObs(true);

    // Sincronización en tiempo real si el usuario actualiza la cacería o el Amuleto desde otra pestaña
    window.addEventListener('storage', (ev) => {
      if (ev.key === 'shr_active_hunt' || ev.key === 'shr_shiny_charm') {
        hasShinyCharm = loadShinyCharm();
        restoreForObs(false);
      }
    });
    return;
  }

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
    document.getElementById('spin-btn').textContent = t('spin_new');
  } else {
    resetHunt();
  }
}

// 7. Arranque de la app
async function init() {
  if (IS_OBS_MODE) {
    document.documentElement.classList.add('obs-mode');
    document.body.classList.add('obs-mode');
  }
  applyStaticTranslations();
  setupLanguageSwitcher();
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
    const rouletteVisible = IS_OBS_MODE || document.getElementById('tab-roulette')?.classList.contains('active');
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
