import { loadShinyDex, saveShinyDex, exportBackupJson, importBackupJson, loadShinyCharm } from './storage.js?v=22';
import { getShinySpriteUrl, getVariantSpriteUrl, getEffectiveOdds } from './filters.js?v=22';
import { calculateShinyValue } from './rarity.js';
import { renderPokemonWiki } from './pokewiki.js?v=22';
import { downloadShinyShareCard } from './sharecard.js?v=22';
import { t, getGameName, getMethodName, getTierLabel } from './i18n.js?v=22';

const DEX_OPTIONS_KEY = 'shr_dex_variant_options';

function loadVariantOptions() {
  try {
    const raw = localStorage.getItem(DEX_OPTIONS_KEY);
    if (!raw) return { showFemale: true, showRegional: true, showGmax: true };
    return { showFemale: true, showRegional: true, showGmax: true, ...JSON.parse(raw) };
  } catch {
    return { showFemale: true, showRegional: true, showGmax: true };
  }
}

export class ShinyDexManager {
  constructor({ allPokemon, gamesData, onChange }) {
    this.allPokemon = allPokemon;
    this.gamesData = gamesData;
    this.onChange = onChange;
    this.captures = loadShinyDex();
    this.variantOptions = loadVariantOptions();
    this.activePokemon = null;
    this.activeForm = 'Normal';
    this.activeGender = 'unknown';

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

    // Toggles de Living Form ShinyDex (Hembras, Regionales y Gigamax)
    const toggleMap = [
      ['dex-show-female', 'showFemale'],
      ['dex-show-regional', 'showRegional'],
      ['dex-show-gmax', 'showGmax'],
    ];
    toggleMap.forEach(([elId, key]) => {
      const cb = document.getElementById(elId);
      if (!cb) return;
      cb.checked = this.variantOptions[key];
      cb.addEventListener('change', () => {
        this.variantOptions[key] = cb.checked;
        localStorage.setItem(DEX_OPTIONS_KEY, JSON.stringify(this.variantOptions));
        this.render();
      });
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

    document.querySelectorAll('.modal-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.switchModalTab(btn.dataset.modalTab));
    });

    document.getElementById('modal-method').addEventListener('change', () => this.updateRarityPreview());

    document.getElementById('modal-game').addEventListener('change', () => {
      this.populateMethodsForSelectedGame();
      this.updateRarityPreview();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!this.activePokemon) return;

      const formVal = this.activeForm || 'Normal';
      const gender = this.activeGender || 'unknown';
      const gameId = document.getElementById('modal-game').value;
      const methodId = document.getElementById('modal-method').value;
      const encounters = Math.max(1, Number(document.getElementById('modal-encounters').value) || 1);

      const methodRaw = this.gamesData.methods[methodId];
      const effectiveOdds = getEffectiveOdds(
        methodRaw ? { id: methodId, ...methodRaw } : null,
        gameId,
        loadShinyCharm()
      );
      const valuation = calculateShinyValue({
        pokemon: this.activePokemon,
        method: methodRaw ? { ...methodRaw, odds: effectiveOdds } : { odds: effectiveOdds },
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

    const hasCharm = loadShinyCharm();
    const methodIds = game ? game.methods : Object.keys(this.gamesData.methods);
    methodIds.forEach((mId) => {
      const m = this.gamesData.methods[mId];
      if (!m) return;
      const mObj = { id: mId, ...m };
      const mName = getMethodName(mObj);
      const effOdds = getEffectiveOdds(mObj, gameId, hasCharm);
      const cleanName = mName.replace(/\s*\(1\/\d+\)/, '');
      const opt = document.createElement('option');
      opt.value = mId;
      opt.textContent = `${cleanName} (1/${effOdds})`;
      if (mId === preselectedMethodId) opt.selected = true;
      methodSelect.appendChild(opt);
    });
  }

  updateRarityPreview() {
    if (!this.activePokemon) return;
    const form = this.activeForm || 'Normal';
    const gender = this.activeGender || 'unknown';
    const gameId = document.getElementById('modal-game').value;
    const methodId = document.getElementById('modal-method').value;
    const methodRaw = this.gamesData.methods[methodId];
    const effectiveOdds = getEffectiveOdds(
      methodRaw ? { id: methodId, ...methodRaw } : null,
      gameId,
      loadShinyCharm()
    );

    const val = calculateShinyValue({
      pokemon: this.activePokemon,
      method: methodRaw ? { ...methodRaw, odds: effectiveOdds } : { odds: effectiveOdds },
      gender,
      form,
    });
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

  addQuickCapture(pokemon, { form = 'Normal', gender = 'unknown' } = {}) {
    const valuation = calculateShinyValue({
      pokemon,
      method: { odds: 512 },
      gender,
      form,
    });

    this.captures.unshift({
      uid: crypto.randomUUID(),
      pokemonId: pokemon.id,
      quick: true,
      form,
      gender,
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

  getCapturesForEntry(entry) {
    return this.captures.filter((c) => {
      if (c.pokemonId !== entry.pokemon.id) return false;
      const cForm = c.form || 'Normal';
      if (entry.kind === 'female') {
        return cForm === 'Normal' && c.gender === 'female';
      }
      if (entry.kind === 'regional' || entry.kind === 'gmax') {
        return cForm === entry.form;
      }
      // Tarjeta base: si el usuario muestra tarjetas de hembra separadas, la base no cuenta capturas exclusivamente hembra
      if (this.variantOptions.showFemale && entry.pokemon.hasGenderDiff) {
        return cForm === 'Normal' && c.gender !== 'female';
      }
      return cForm === 'Normal';
    });
  }

  toggleQuickEntry(entry) {
    const existing = this.getCapturesForEntry(entry);
    if (existing.length === 0) {
      this.addQuickCapture(entry.pokemon, { form: entry.form, gender: entry.gender });
      return;
    }

    const quickOnly = existing.length === 1 && existing[0].quick;
    if (quickOnly) {
      this.captures = this.captures.filter((c) => c.uid !== existing[0].uid);
      saveShinyDex(this.captures);
      this.render();
      if (this.onChange) this.onChange();
    } else {
      this.openCaptureModal(entry.pokemon, {
        form: entry.form,
        gender: entry.gender,
        spriteUrl: entry.spriteUrl,
        initialTab: 'capture',
      });
    }
  }

  openCaptureModal(
    pokemon,
    { gameId = null, methodId = null, encounters = 1, form = null, gender = 'unknown', spriteUrl = null, initialTab = 'capture' } = {}
  ) {
    this.activePokemon = pokemon;
    this.activeForm = form || 'Normal';
    this.activeGender = gender || 'unknown';
    const dialog = document.getElementById('capture-modal');

    const modalSprite = document.getElementById('modal-sprite');
    modalSprite.src = spriteUrl || getShinySpriteUrl(pokemon.id);
    modalSprite.onerror = () => {
      modalSprite.onerror = null;
      modalSprite.src = getShinySpriteUrl(pokemon.id);
    };

    const variantTag = this.activeGender === 'female'
      ? ` (${t('variant_female')})`
      : (this.activeForm !== 'Normal' ? ` (${this.activeForm === 'Gigamax' ? t('variant_gmax') : this.activeForm})` : '');
    document.getElementById('modal-title').textContent = `#${pokemon.id} ${pokemon.name}${variantTag} ✨`;

    const gameSelect = document.getElementById('modal-game');
    gameSelect.innerHTML = '';
    this.gamesData.games.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = getGameName(g);
      if (g.id === gameId) opt.selected = true;
      gameSelect.appendChild(opt);
    });

    document.getElementById('modal-encounters').value = Math.max(1, Number(encounters) || 1);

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
        ? `${c.form} (${genderIcons[c.gender] || '—'}) · ${t('quick_log_label')}`
        : `${c.form} (${genderIcons[c.gender] || '—'}) · ${gameName} · ${c.encounters} ${t('modal_enc_short')}`;
      const row = document.createElement('div');
      row.className = 'capture-row';
      row.innerHTML = `
        <span>
          <strong style="color:${c.tier.color}">[${tierName} · ${c.points} pts]</strong>
          ${detailsText}
        </span>
        <div class="capture-row-actions">
          <button type="button" class="btn-share-card" title="${t('share_card_title')}">${t('share_card_btn')}</button>
          <button type="button" class="btn-delete" title="Eliminar">✕</button>
        </div>
      `;
      const shareBtn = row.querySelector('.btn-share-card');
      shareBtn.addEventListener('click', async () => {
        const originalText = shareBtn.textContent;
        shareBtn.disabled = true;
        shareBtn.textContent = t('share_card_generating');
        try {
          await downloadShinyShareCard({
            pokemon: this.activePokemon,
            capture: c,
            gamesData: this.gamesData,
          });
        } catch (err) {
          console.error('Error generando tarjeta PNG:', err);
        } finally {
          shareBtn.disabled = false;
          shareBtn.textContent = originalText;
        }
      });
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

  buildDexEntries(filteredPokemon) {
    const entries = [];
    filteredPokemon.forEach((p) => {
      // 1. Tarjeta base
      entries.push({
        pokemon: p,
        kind: 'base',
        form: 'Normal',
        gender: 'unknown',
        subtitle: '',
        spriteUrl: getShinySpriteUrl(p.id),
      });

      // 2. Tarjeta Hembra (si tiene diferencia visual y está activado el toggle)
      if (this.variantOptions.showFemale && p.hasGenderDiff) {
        entries.push({
          pokemon: p,
          kind: 'female',
          form: 'Normal',
          gender: 'female',
          subtitle: t('variant_female'),
          spriteUrl: getVariantSpriteUrl(p.id, { female: true }),
        });
      }

      // 3. Formas regionales (Alola, Galar, Hisui, Paldea) y Gigamax
      (p.variants || []).forEach((v) => {
        if (v.kind === 'regional' && !this.variantOptions.showRegional) return;
        if (v.kind === 'gmax' && !this.variantOptions.showGmax) return;
        entries.push({
          pokemon: p,
          kind: v.kind,
          form: v.label,
          gender: 'unknown',
          subtitle: v.kind === 'gmax' ? t('variant_gmax') : v.label,
          spriteUrl: getVariantSpriteUrl(p.id, { spriteId: v.spriteId }),
        });
      });
    });
    return entries;
  }

  render() {
    const capturedIds = this.getCapturedPokemonIds();
    const totalAvailable = this.allPokemon.filter((p) => p.shinyAvailable).length;
    const totalPoints = this.captures.reduce((sum, c) => sum + (c.points || 0), 0);

    document.getElementById('shinydex-stats').innerHTML = `
      <div class="stat-box"><span>${t('dex_stat_unique')}</span><strong>${capturedIds.size} / ${totalAvailable}</strong></div>
      <div class="stat-box"><span>${t('dex_stat_total')}</span><strong>${this.captures.length}</strong></div>
      <div class="stat-box"><span>${t('dex_stat_points')}</span><strong style="color:var(--accent)">${totalPoints} pts</strong></div>
    `;

    const query = document.getElementById('dex-search').value.trim().toLowerCase();
    const status = document.getElementById('dex-filter-status').value;
    const gen = document.getElementById('dex-filter-gen').value;

    const filteredSpecies = this.allPokemon.filter((p) => {
      if (query && !p.name.toLowerCase().includes(query) && !String(p.id).includes(query)) return false;
      if (gen !== 'all' && p.gen !== Number(gen)) return false;
      if (status === 'locked' && p.shinyAvailable) return false;
      return true;
    });

    const entries = this.buildDexEntries(filteredSpecies).filter((entry) => {
      const hasCap = this.getCapturesForEntry(entry).length > 0;
      if (status === 'captured' && !hasCap) return false;
      if (status === 'missing' && (!entry.pokemon.shinyAvailable || hasCap)) return false;
      return true;
    });

    const grid = document.getElementById('shinydex-grid');
    grid.innerHTML = '';

    if (entries.length === 0) {
      grid.innerHTML = `<p class="muted-small">${t('dex_empty')}</p>`;
      return;
    }

    const fragment = document.createDocumentFragment();

    entries.forEach((entry) => {
      const p = entry.pokemon;
      const myCaptures = this.getCapturesForEntry(entry);
      const isCaptured = myCaptures.length > 0;
      const bestCapture = myCaptures.sort((a, b) => b.points - a.points)[0];
      const padNum = `#${String(p.id).padStart(4, '0')}`;

      const card = document.createElement('div');
      card.className = `dex-card ${isCaptured ? 'captured' : ''} ${!p.shinyAvailable ? 'locked' : ''}`;
      card.innerHTML = `
        <div class="dex-card-top">
          <div class="dex-top-left">
            <span class="dex-num">${padNum}</span>
            <button type="button" class="btn-dex-info">${t('dex_btn_info')}</button>
          </div>
          ${
            p.shinyAvailable
              ? `<button type="button" class="dex-quick-check ${isCaptured ? 'is-checked' : ''}" title="${isCaptured ? t('quick_check_remove') : t('quick_check_add')}" aria-label="${t('quick_check_add')}">✓</button>`
              : ''
          }
        </div>
        <img loading="lazy" decoding="async" src="${entry.spriteUrl}" alt="${p.name} ${entry.subtitle}">
        <h4>${p.name}</h4>
        ${entry.subtitle ? `<span class="dex-variant-sub variant-${entry.kind}">${entry.subtitle}</span>` : ''}
        <div class="dex-tags">
          ${!p.shinyAvailable ? '<span class="tag locked-tag">🔒 Lock</span>' : ''}
          ${bestCapture ? `<span class="tag" style="background:${bestCapture.tier.color};color:#0f172a">${getTierLabel(bestCapture.tier.id, bestCapture.tier.label)} · ${bestCapture.points}</span>` : ''}
        </div>
      `;

      // Fallback de imagen si alguna variante no tiene artwork shiny
      const img = card.querySelector('img');
      img.addEventListener('error', () => {
        if (img.dataset.fallback) return;
        img.dataset.fallback = '1';
        img.src = getShinySpriteUrl(p.id);
      });

      card.querySelector('.btn-dex-info').addEventListener('click', (e) => {
        e.stopPropagation();
        this.openCaptureModal(p, {
          form: entry.form,
          gender: entry.gender,
          spriteUrl: entry.spriteUrl,
          initialTab: 'wiki',
        });
      });

      const quickCheckBtn = card.querySelector('.dex-quick-check');
      if (quickCheckBtn) {
        quickCheckBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleQuickEntry(entry);
        });
      }

      card.addEventListener('click', () =>
        this.openCaptureModal(p, {
          form: entry.form,
          gender: entry.gender,
          spriteUrl: entry.spriteUrl,
          initialTab: p.shinyAvailable ? 'capture' : 'wiki',
        })
      );

      fragment.appendChild(card);
    });

    grid.appendChild(fragment);
  }
}
