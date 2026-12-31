import { loadShinyDex, saveShinyDex, exportBackupJson, importBackupJson } from './storage.js';
import { getShinySpriteUrl } from './filters.js';
import { calculateShinyValue } from './rarity.js';
import { renderPokemonWiki } from './pokewiki.js?v=14';
import { t, getGameName, getMethodName, getTierLabel } from './i18n.js?v=14';

export class ShinyDexManager {
  constructor({ allPokemon, gamesData, onChange }) {
    this.allPokemon = allPokemon;
    this.gamesData = gamesData;
    this.onChange = onChange;
    this.captures = loadShinyDex();
    this.activePokemon = null;

    this.setupControls();
    this.setupModal();
    this.render();
  }

  getCapturedPokemonIds() {
    return new Set(this.captures.map((c) => c.pokemonId));
  }

  setupControls() {
    ['dex-search', 'dex-filter-status', 'dex-filter-gen'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => this.render());
    });

    // Exportar copia de seguridad en JSON
    const exportBtn = document.getElementById('dex-export-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const blob = new Blob([exportBackupJson()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `shinydex-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // Importar copia de seguridad en JSON
    const importInput = document.getElementById('dex-import-input');
    if (importInput) {
      importInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          this.captures = importBackupJson(text);
          this.render();
          if (this.onChange) this.onChange();
          alert(t('import_ok', { count: this.captures.length }));
        } catch (err) {
          alert(t('import_err', { msg: err.message }));
        } finally {
          importInput.value = '';
        }
      });
    }
  }

  setupModal() {
    const dialog = document.getElementById('capture-modal');
    const form = document.getElementById('capture-form');

    document.getElementById('modal-cancel').addEventListener('click', () => dialog.close());
    document.getElementById('modal-close-x').addEventListener('click', () => dialog.close());

    // Botón de registro rápido en 1 clic dentro del modal
    const quickBtn = document.getElementById('modal-quick-btn');
    if (quickBtn) {
      quickBtn.addEventListener('click', () => {
        if (!this.activePokemon) return;
        this.addQuickCapture(this.activePokemon);
        this.renderExistingInModal();
      });
    }

    // Pestañas dentro del modal: Registrar Shiny vs Ficha & Rutas
    document.querySelectorAll('.modal-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.switchModalTab(btn.dataset.modalTab));
    });

    // Recalcular puntos y rango en vivo al cambiar forma, género o método
    ['modal-form', 'modal-gender', 'modal-method'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => this.updateRarityPreview());
    });

    // Al cambiar de juego, actualizar los métodos disponibles de ese juego
    document.getElementById('modal-game').addEventListener('change', () => {
      this.populateMethodsForSelectedGame();
      this.updateRarityPreview();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!this.activePokemon) return;

      const formVal = document.getElementById('modal-form').value;
      const gender = document.getElementById('modal-gender').value;
      const gameId = document.getElementById('modal-game').value;
      const methodId = document.getElementById('modal-method').value;
      const encounters = Math.max(1, Number(document.getElementById('modal-encounters').value) || 1);

      const method = this.gamesData.methods[methodId];
      const valuation = calculateShinyValue({
        pokemon: this.activePokemon,
        method,
        gender,
        form: formVal,
      });

      this.captures.unshift({
        uid: crypto.randomUUID(),
        pokemonId: this.activePokemon.id,
        form: formVal,
        gender,
        gameId,
        methodId,
        encounters,
        points: valuation.points,
        tier: valuation.tier,
        date: new Date().toLocaleDateString('es-ES'),
      });

      saveShinyDex(this.captures);
      this.render();
      this.renderExistingInModal();
      if (this.onChange) this.onChange();
    });
  }

  populateMethodsForSelectedGame(preselectedMethodId = null) {
    const gameId = document.getElementById('modal-game').value;
    const game = this.gamesData.games.find((g) => g.id === gameId);
    const methodSelect = document.getElementById('modal-method');
    methodSelect.innerHTML = '';

    const methodIds = game ? game.methods : Object.keys(this.gamesData.methods);
    methodIds.forEach((mId) => {
      const m = this.gamesData.methods[mId];
      if (!m) return;
      const mName = getMethodName({ id: mId, ...m });
      const opt = document.createElement('option');
      opt.value = mId;
      opt.textContent = mName.includes('1/') ? mName : `${mName} (1/${m.odds})`;
      if (mId === preselectedMethodId) opt.selected = true;
      methodSelect.appendChild(opt);
    });
  }

  updateRarityPreview() {
    if (!this.activePokemon) return;
    const form = document.getElementById('modal-form').value;
    const gender = document.getElementById('modal-gender').value;
    const methodId = document.getElementById('modal-method').value;
    const method = this.gamesData.methods[methodId];

    const val = calculateShinyValue({ pokemon: this.activePokemon, method, gender, form });
    const preview = document.getElementById('modal-rarity-preview');
    const tierName = getTierLabel(val.tier.id, val.tier.label);
    preview.innerHTML = `${t('modal_value_est')} <strong style="color:${val.tier.color}">${tierName} (${val.points} pts)</strong>`;
  }

  switchModalTab(tabName) {
    document.querySelectorAll('.modal-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.modalTab === tabName);
    });
    document.getElementById('modal-pane-capture').classList.toggle('active', tabName === 'capture');
    document.getElementById('modal-pane-wiki').classList.toggle('active', tabName === 'wiki');

    if (tabName === 'wiki' && this.activePokemon) {
      const container = document.getElementById('modal-wiki-content');
      renderPokemonWiki(container, this.activePokemon);
    }
  }

  addQuickCapture(pokemon) {
    const valuation = calculateShinyValue({
      pokemon,
      method: { odds: 512 },
      gender: 'unknown',
      form: 'Normal',
    });

    this.captures.unshift({
      uid: crypto.randomUUID(),
      pokemonId: pokemon.id,
      quick: true,
      form: 'Normal',
      gender: 'unknown',
      gameId: 'quick',
      methodId: 'quick',
      encounters: 1,
      points: valuation.points,
      tier: valuation.tier,
      date: new Date().toLocaleDateString('es-ES'),
    });

    saveShinyDex(this.captures);
    this.render();
    if (this.onChange) this.onChange();
  }

  toggleQuickCapture(pokemon) {
    const existing = this.captures.filter((c) => c.pokemonId === pokemon.id);
    if (existing.length === 0) {
      this.addQuickCapture(pokemon);
      return;
    }

    // Si solo tiene un registro rápido, lo quitamos al instante en 1 clic
    const quickOnly = existing.length === 1 && existing[0].quick;
    if (quickOnly) {
      this.captures = this.captures.filter((c) => c.uid !== existing[0].uid);
      saveShinyDex(this.captures);
      this.render();
      if (this.onChange) this.onChange();
    } else {
      // Si tiene capturas detalladas, abrimos el modal para no borrarlas por accidente
      this.openCaptureModal(pokemon, { initialTab: 'capture' });
    }
  }

  openCaptureModal(pokemon, { gameId = null, methodId = null, encounters = 1, initialTab = 'capture' } = {}) {
    this.activePokemon = pokemon;
    const dialog = document.getElementById('capture-modal');

    document.getElementById('modal-sprite').src = getShinySpriteUrl(pokemon.id);
    document.getElementById('modal-title').textContent = `#${pokemon.id} ${pokemon.name} ✨`;

    // Formas disponibles (si no tiene formas especiales, solo "Normal")
    const formSelect = document.getElementById('modal-form');
    formSelect.innerHTML = '';
    const forms = pokemon.forms && pokemon.forms.length > 0 ? pokemon.forms : ['Normal'];
    forms.forEach((f) => {
      const opt = document.createElement('option');
      opt.value = f;
      opt.textContent = f;
      formSelect.appendChild(opt);
    });

    // Juegos disponibles
    const gameSelect = document.getElementById('modal-game');
    gameSelect.innerHTML = '';
    this.gamesData.games.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = getGameName(g);
      if (g.id === gameId) opt.selected = true;
      gameSelect.appendChild(opt);
    });

    document.getElementById('modal-gender').value = 'unknown';
    document.getElementById('modal-encounters').value = Math.max(1, Number(encounters) || 1);

    // Si viene desde la Ruleta (con juego/método preseleccionados), desplegamos el acordeón automáticamente;
    // si viene desde la ShinyDex, lo dejamos plegado para una vista limpia y rápida
    const accordion = document.getElementById('modal-details-accordion');
    if (accordion) {
      accordion.open = Boolean(gameId || methodId);
    }

    this.populateMethodsForSelectedGame(methodId);
    this.updateRarityPreview();
    this.renderExistingInModal();
    this.switchModalTab(initialTab);

    dialog.showModal();
  }

  renderExistingInModal() {
    const box = document.getElementById('modal-existing');
    const mine = this.captures.filter((c) => c.pokemonId === this.activePokemon.id);
    if (mine.length === 0) {
      box.innerHTML = `<p class="muted-small">${t('modal_no_captures')}</p>`;
      return;
    }

    const genderIcons = { male: '♂', female: '♀', unknown: '—' };
    box.innerHTML = `<h4>${t('modal_existing_title')}</h4>`;

    mine.forEach((c) => {
      const gameObj = this.gamesData.games.find((g) => g.id === c.gameId);
      const gameName = c.gameId === 'quick' ? t('quick_log_label') : (gameObj ? getGameName(gameObj) : c.gameId);
      const tierName = getTierLabel(c.tier.id, c.tier.label);
      const detailsText = c.gameId === 'quick'
        ? t('quick_log_label')
        : `${c.form} (${genderIcons[c.gender] || '—'}) · ${gameName} · ${c.encounters} ${t('modal_enc_short')}`;
      const row = document.createElement('div');
      row.className = 'capture-row';
      row.innerHTML = `
        <span>
          <strong style="color:${c.tier.color}">[${tierName} · ${c.points} pts]</strong>
          ${detailsText}
        </span>
        <button type="button" class="btn-delete" title="Eliminar">✕</button>
      `;
      row.querySelector('.btn-delete').addEventListener('click', () => {
        this.captures = this.captures.filter((item) => item.uid !== c.uid);
        saveShinyDex(this.captures);
        this.render();
        this.renderExistingInModal();
        if (this.onChange) this.onChange();
      });
      box.appendChild(row);
    });
  }

  render() {
    const capturedIds = this.getCapturedPokemonIds();
    const totalAvailable = this.allPokemon.filter((p) => p.shinyAvailable).length;
    const totalPoints = this.captures.reduce((sum, c) => sum + (c.points || 0), 0);

    // 1. Estadísticas superiores
    document.getElementById('shinydex-stats').innerHTML = `
      <div class="stat-box"><span>${t('dex_stat_unique')}</span><strong>${capturedIds.size} / ${totalAvailable}</strong></div>
      <div class="stat-box"><span>${t('dex_stat_total')}</span><strong>${this.captures.length}</strong></div>
      <div class="stat-box"><span>${t('dex_stat_points')}</span><strong style="color:var(--accent)">${totalPoints} pts</strong></div>
    `;

    // 2. Filtros de búsqueda
    const query = document.getElementById('dex-search').value.trim().toLowerCase();
    const status = document.getElementById('dex-filter-status').value;
    const gen = document.getElementById('dex-filter-gen').value;

    const filtered = this.allPokemon.filter((p) => {
      if (query && !p.name.toLowerCase().includes(query) && !String(p.id).includes(query)) return false;
      if (gen !== 'all' && p.gen !== Number(gen)) return false;
      if (status === 'captured' && !capturedIds.has(p.id)) return false;
      if (status === 'missing' && (!p.shinyAvailable || capturedIds.has(p.id))) return false;
      if (status === 'locked' && p.shinyAvailable) return false;
      return true;
    });

    // 3. Pintar todas las tarjetas filtradas usando DocumentFragment (1 solo reflow, súper fluido)
    const grid = document.getElementById('shinydex-grid');
    grid.innerHTML = '';

    if (filtered.length === 0) {
      grid.innerHTML = `<p class="muted-small">${t('dex_empty')}</p>`;
      return;
    }

    const fragment = document.createDocumentFragment();

    filtered.forEach((p) => {
      const myCaptures = this.captures.filter((c) => c.pokemonId === p.id);
      const isCaptured = myCaptures.length > 0;
      const bestCapture = myCaptures.sort((a, b) => b.points - a.points)[0];

      const card = document.createElement('div');
      card.className = `dex-card ${isCaptured ? 'captured' : ''} ${!p.shinyAvailable ? 'locked' : ''}`;
      card.innerHTML = `
        <span class="dex-num">#${p.id}</span>
        ${
          p.shinyAvailable
            ? `<button type="button" class="dex-quick-check ${isCaptured ? 'is-checked' : ''}" title="${isCaptured ? t('quick_check_remove') : t('quick_check_add')}" aria-label="${t('quick_check_add')}">✓</button>`
            : ''
        }
        <img loading="lazy" decoding="async" src="${getShinySpriteUrl(p.id)}" alt="${p.name}">
        <h4>${p.name}</h4>
        <div class="dex-tags">
          ${!p.shinyAvailable ? '<span class="tag locked-tag">🔒 Lock</span>' : ''}
          ${p.hasGenderDiff ? '<span class="tag">♂/♀</span>' : ''}
          ${p.forms?.length > 0 ? `<span class="tag">${t('dex_forms_tag', { count: p.forms.length })}</span>` : ''}
          ${bestCapture ? `<span class="tag" style="background:${bestCapture.tier.color};color:#0f172a">${getTierLabel(bestCapture.tier.id, bestCapture.tier.label)} · ${bestCapture.points}</span>` : ''}
        </div>
      `;

      const quickCheckBtn = card.querySelector('.dex-quick-check');
      if (quickCheckBtn) {
        quickCheckBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleQuickCapture(p);
        });
      }

      // Permitimos abrir incluso los Shiny Lock para consultar su Ficha / Stats / Rutas
      card.addEventListener('click', () =>
        this.openCaptureModal(p, { initialTab: p.shinyAvailable ? 'capture' : 'wiki' })
      );
      fragment.appendChild(card);
    });

    grid.appendChild(fragment);
  }
}