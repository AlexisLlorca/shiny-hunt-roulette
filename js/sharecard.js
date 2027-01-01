import { getShinySpriteUrl, getVariantSpriteUrl } from './filters.js?v=22';
import { t, getGameName, getMethodName, getTierLabel } from './i18n.js?v=22';

function loadImageCors(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${url}`));
    img.src = url;
  });
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSparkle(ctx, cx, cy, outerR, color, alpha = 0.85) {
  const innerR = outerR * 0.28;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function resolveCaptureSpriteUrl(pokemon, capture) {
  const form = capture.form || 'Normal';
  if (form !== 'Normal' && Array.isArray(pokemon.variants)) {
    const found = pokemon.variants.find((v) => v.label === form);
    if (found && found.spriteId) {
      return getVariantSpriteUrl(pokemon.id, { spriteId: found.spriteId });
    }
  }
  if (capture.gender === 'female' && pokemon.hasGenderDiff) {
    return getVariantSpriteUrl(pokemon.id, { female: true });
  }
  return getShinySpriteUrl(pokemon.id);
}

/**
 * Genera y descarga una tarjeta compartible en formato PNG (1200x630)
 * con el estilo Cosmic Shiny para cualquier captura registrada.
 */
export async function downloadShinyShareCard({ pokemon, capture, gamesData }) {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const tierColor = capture.tier?.color || '#fbbf24';
  const tierName = getTierLabel(capture.tier?.id || 'common', capture.tier?.label || 'Común');
  const points = capture.points || 10;

  // 1. Fondo cósmico degradado
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#070b18');
  bgGrad.addColorStop(0.55, '#121836');
  bgGrad.addColorStop(1, '#090d1f');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Halo radial principal detrás del Pokémon (teñido con el color de rareza)
  const haloLeft = ctx.createRadialGradient(265, 305, 25, 265, 305, 270);
  haloLeft.addColorStop(0, `${tierColor}44`);
  haloLeft.addColorStop(0.55, '#6366f122');
  haloLeft.addColorStop(1, 'transparent');
  ctx.fillStyle = haloLeft;
  ctx.fillRect(0, 0, W, H);

  // Brillo secundario sutil arriba a la derecha
  const haloRight = ctx.createRadialGradient(1040, 90, 10, 1040, 90, 260);
  haloRight.addColorStop(0, '#fbbf2426');
  haloRight.addColorStop(1, 'transparent');
  ctx.fillStyle = haloRight;
  ctx.fillRect(0, 0, W, H);

  // Cuadrícula sutil de fondo
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 40; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 40; y < H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Marco interior con borde brillante
  drawRoundRect(ctx, 26, 26, W - 52, H - 52, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  const borderGrad = ctx.createLinearGradient(26, 26, W - 26, H - 26);
  borderGrad.addColorStop(0, tierColor);
  borderGrad.addColorStop(0.5, '#fbbf24');
  borderGrad.addColorStop(1, '#818cf8');
  ctx.strokeStyle = borderGrad;
  ctx.stroke();

  // Destellos shiny decorativos
  drawSparkle(ctx, 115, 130, 16, '#fbbf24', 0.9);
  drawSparkle(ctx, 430, 150, 12, '#38bdf8', 0.8);
  drawSparkle(ctx, 100, 455, 10, '#f472b6', 0.75);
  drawSparkle(ctx, 445, 440, 15, '#fbbf24', 0.85);
  drawSparkle(ctx, 1110, 110, 14, '#fbbf24', 0.7);
  drawSparkle(ctx, 1070, 145, 8, '#38bdf8', 0.65);

  // 2. Pedestal circular y sprite shiny (izquierda)
  ctx.save();
  ctx.beginPath();
  ctx.arc(265, 305, 182, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = `${tierColor}77`;
  ctx.stroke();
  ctx.restore();

  // Número de Pokédex Nacional
  const numText = `#${String(pokemon.id).padStart(4, '0')}`;
  drawRoundRect(ctx, 62, 62, 112, 38, 12);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numText, 118, 82);

  // Cargar sprite shiny con fallback automático
  const primaryUrl = resolveCaptureSpriteUrl(pokemon, capture);
  let spriteImg = null;
  try {
    spriteImg = await loadImageCors(primaryUrl);
  } catch {
    try {
      spriteImg = await loadImageCors(getShinySpriteUrl(pokemon.id));
    } catch {
      spriteImg = null;
    }
  }

  if (spriteImg) {
    const maxSize = 325;
    const scale = Math.min(maxSize / spriteImg.width, maxSize / spriteImg.height);
    const drawW = spriteImg.width * scale;
    const drawH = spriteImg.height * scale;
    ctx.save();
    ctx.shadowColor = `${tierColor}66`;
    ctx.shadowBlur = 28;
    ctx.drawImage(spriteImg, 265 - drawW / 2, 305 - drawH / 2, drawW, drawH);
    ctx.restore();
  }

  // 3. Bloque de información (derecha)
  const rightX = 505;
  const rightW = W - rightX - 62;

  // Etiqueta superior + medalla de rareza
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const eyebrow = `✨ ${t('share_card_eyebrow')}`;
  ctx.font = '700 18px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(eyebrow, rightX, 92);

  const badgeText = `${tierName.toUpperCase()} · ${points} PTS`;
  ctx.font = '700 17px "Space Grotesk", sans-serif';
  const badgeW = Math.min(270, ctx.measureText(badgeText).width + 34);
  drawRoundRect(ctx, rightX + rightW - badgeW, 73, badgeW, 38, 19);
  ctx.fillStyle = `${tierColor}26`;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = tierColor;
  ctx.stroke();
  ctx.fillStyle = tierColor;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, rightX + rightW - badgeW / 2, 93);

  // Nombre del Pokémon
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 58px "Space Grotesk", sans-serif';
  ctx.fillText(truncateText(ctx, pokemon.name, rightW), rightX, 165);

  // Subtítulo de variante (Hembra, Regional o Gigamax)
  const formVal = capture.form || 'Normal';
  let variantLabel = '';
  let variantColor = '#38bdf8';
  if (capture.gender === 'female') {
    variantLabel = `♀ ${t('variant_female')}`;
    variantColor = '#f472b6';
  } else if (formVal !== 'Normal') {
    variantLabel = formVal === 'Gigamax' ? `✦ ${t('variant_gmax')}` : `✦ ${formVal}`;
    variantColor = formVal === 'Gigamax' ? '#fb7185' : '#38bdf8';
  }

  if (variantLabel) {
    ctx.font = '700 24px "Space Grotesk", sans-serif';
    ctx.fillStyle = variantColor;
    ctx.fillText(variantLabel, rightX, 214);
  }

  // Datos de la captura en cuadrícula 2x2
  const gameObj = gamesData.games.find((g) => g.id === capture.gameId);
  const gameName = capture.gameId === 'quick'
    ? t('quick_log_label')
    : (gameObj ? getGameName(gameObj) : (capture.gameId || '—'));

  const methodObj = gamesData.methods[capture.methodId];
  const methodName = capture.methodId === 'quick'
    ? t('quick_log_label')
    : (methodObj ? getMethodName({ id: capture.methodId, ...methodObj }) : (capture.methodId || '—'));

  const encountersText = capture.gameId === 'quick' ? '—' : String(capture.encounters || 1);
  const dateText = capture.date || new Date().toLocaleDateString('es-ES');

  const cards = [
    { label: t('modal_game'), value: gameName },
    { label: t('modal_method'), value: methodName },
    { label: t('share_card_encounters'), value: encountersText },
    { label: t('share_card_date'), value: dateText },
  ];

  const gridY = variantLabel ? 250 : 228;
  const colGap = 18;
  const rowGap = 18;
  const boxW = (rightW - colGap) / 2;
  const boxH = 104;

  cards.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = rightX + col * (boxW + colGap);
    const by = gridY + row * (boxH + rowGap);

    drawRoundRect(ctx, bx, by, boxW, boxH, 16);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 15px "Space Grotesk", sans-serif';
    ctx.fillText(item.label.toUpperCase(), bx + 20, by + 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.fillText(truncateText(ctx, item.value, boxW - 40), bx + 20, by + 68);
  });

  // 4. Pie de tarjeta con marca discreta de la web
  const footerY = H - 68;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(62, footerY - 26);
  ctx.lineTo(W - 62, footerY - 26);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 20px "Space Grotesk", sans-serif';
  ctx.fillText('✨ Shiny Hunt Roulette', 62, footerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('alexisllorca.github.io/shiny-hunt-roulette', W - 62, footerY);

  // 5. Descargar como PNG
  const slug = pokemon.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const filename = `shiny-${String(pokemon.id).padStart(4, '0')}-${slug}.png`;

  await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('No se pudo generar la imagen PNG'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}
