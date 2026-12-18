// LANTERNFALL rendering: procedural card art, rival portraits and the
// HTML for every screen element. Art is generated SVG — house patterns,
// seed-varied geometry and rarity frames — so all 288 cards look distinct
// with zero image files.
import { KEYWORDS, RARITY_GEM, houseById, mulberry32 } from './cards.js';
import { effectiveAttack } from './engine.js';

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function patternShapes(house, rnd) {
  const shapes = [];
  if (house.pattern === 'rays') {
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * Math.PI * 2 + rnd() * 0.3;
      const x = 50 + Math.cos(angle) * 46;
      const y = 50 + Math.sin(angle) * 46;
      shapes.push(`<line x1="50" y1="50" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${house.glow}" stroke-width="${2 + rnd() * 3}" opacity="0.35"/>`);
    }
  } else if (house.pattern === 'waves') {
    for (let row = 0; row < 4; row += 1) {
      const y = 22 + row * 18 + rnd() * 4;
      shapes.push(`<path d="M-4 ${y} Q 14 ${y - 12} 30 ${y} T 64 ${y} T 104 ${y}" fill="none" stroke="${house.glow}" stroke-width="3.5" opacity="0.4"/>`);
    }
  } else if (house.pattern === 'vines') {
    for (let i = 0; i < 5; i += 1) {
      const x = 12 + i * 19 + rnd() * 6;
      shapes.push(`<path d="M${x} 104 C ${x - 14} 70, ${x + 14} 44, ${x} 6" fill="none" stroke="${house.glow}" stroke-width="3" opacity="0.4"/>`);
      shapes.push(`<circle cx="${x + (rnd() * 10 - 5)}" cy="${26 + rnd() * 48}" r="${3 + rnd() * 3}" fill="${house.glow}" opacity="0.55"/>`);
    }
  } else if (house.pattern === 'stars') {
    for (let i = 0; i < 22; i += 1) {
      const x = rnd() * 100; const y = rnd() * 100; const r = 1 + rnd() * 2.4;
      shapes.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${house.glow}" opacity="${0.35 + rnd() * 0.55}"/>`);
    }
  } else {
    for (let i = 0; i < 8; i += 1) {
      const x = 8 + rnd() * 84; const y = 8 + rnd() * 84; const s = 7 + rnd() * 15;
      shapes.push(`<polygon points="${x},${y - s} ${x + s * 0.45},${y} ${x},${y + s} ${x - s * 0.45},${y}" fill="${house.glow}" opacity="0.32"/>`);
    }
  }
  return shapes.join('');
}

export function cardArtSVG(card, house) {
  const rnd = mulberry32(card.seed * 7919 + 13);
  const ring = card.rarity === 'legendary' ? 3.4 : card.rarity === 'epic' ? 2.6 : 1.8;
  return `<svg class="card-art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="g${card.seed}" cx="50%" cy="38%" r="80%">
      <stop offset="0%" stop-color="${house.glow}"/><stop offset="55%" stop-color="${house.color}"/>
      <stop offset="100%" stop-color="${house.deep}"/></radialGradient></defs>
    <rect width="100" height="100" fill="url(#g${card.seed})"/>
    ${patternShapes(house, rnd)}
    <circle cx="50" cy="50" r="${30 + rnd() * 6}" fill="none" stroke="${house.ink}" stroke-width="${ring}" opacity="0.75"/>
    <g transform="translate(26 26) scale(0.48)"><path d="${house.icon}" fill="${house.ink}" opacity="0.95"/></g>
  </svg>`;
}

export function keywordChips(keywords) {
  return keywords.map((kw) =>
    `<span class="kw-chip" title="${esc(KEYWORDS[kw].text)}">${esc(KEYWORDS[kw].name)}</span>`).join('');
}

// A full readable card: big cost, name, art, rules text, big attack/health.
export function cardHTML(card, opts = {}) {
  const house = houseById(card.house);
  const classes = ['card', `house-${card.house}`, `rarity-${card.rarity}`, opts.className || ''].join(' ');
  const stats = card.type === 'minion'
    ? `<div class="card-atk" title="Attack">${card.attack}</div>
       <div class="card-hp" title="Health">${card.health}</div>`
    : `<div class="card-spell-mark" title="Spell">✦</div>`;
  const data = opts.data ? ` ${opts.data}` : '';
  return `<div class="${classes}"${data} style="--house:${house.color};--deep:${house.deep};--glow:${house.glow};--ink:${house.ink}">
    <div class="card-cost" title="Mana cost">${card.cost}</div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-art-wrap">${cardArtSVG(card, house)}</div>
    <div class="card-type">${house.name} · ${card.rarity} ${card.type}</div>
    <div class="card-text">${esc(card.text)}</div>
    ${opts.flavour ? `<div class="card-flavour">${esc(card.flavour)}</div>` : ''}
    <div class="card-gem" style="background:${RARITY_GEM[card.rarity]}" title="${card.rarity}"></div>
    ${stats}
  </div>`;
}

export function cardBackHTML(houseId, className = '') {
  const house = houseById(houseId || 'gloom');
  return `<div class="card-back ${className}" style="--house:${house.color};--deep:${house.deep};--glow:${house.glow}">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill="${house.deep}"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="${house.glow}" stroke-width="2.5"/>
      <circle cx="50" cy="50" r="27" fill="none" stroke="${house.color}" stroke-width="1.5"/>
      <g transform="translate(29 29) scale(0.42)"><path d="${house.icon}" fill="${house.glow}"/></g>
    </svg></div>`;
}

// Procedural rival portrait: face, garb and house colours from a seed, so
// each of the twelve keepers (and the player) has a distinct face.
export function portraitSVG(portrait, house, sizeClass = '') {
  const seed = portrait ? portrait.seed : 5;
  const garb = portrait ? portrait.garb : 'hood';
  const rnd = mulberry32(seed * 31 + 7);
  const skins = ['#f2c79b', '#e0a878', '#c98a5a', '#a96f43', '#8a5636', '#f7d7b5'];
  const skin = skins[Math.floor(rnd() * skins.length)];
  const eyeY = 46 + rnd() * 3;
  let garbSVG = '';
  if (garb === 'hood' || garb === 'veil') {
    garbSVG = `<path d="M22 96 C16 44 30 12 50 10 C70 12 84 44 78 96 L64 96 C68 58 64 30 50 28 C36 30 32 58 36 96 Z" fill="${house.deep}"/>
      <path d="M22 96 C16 44 30 12 50 10 C70 12 84 44 78 96" fill="none" stroke="${house.glow}" stroke-width="2.5"/>`;
  } else if (garb === 'antlers') {
    garbSVG = `<path d="M34 30 C24 16 16 14 8 16 M30 22 C24 12 24 6 26 2 M66 30 C76 16 84 14 92 16 M70 22 C76 12 76 6 74 2"
      stroke="#d8c49a" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  } else if (garb === 'mask') {
    garbSVG = `<path d="M30 34 Q50 24 70 34 L66 62 Q50 72 34 62 Z" fill="${house.deep}" stroke="${house.glow}" stroke-width="2"/>
      <circle cx="41" cy="${eyeY}" r="3.4" fill="${house.glow}"/><circle cx="59" cy="${eyeY}" r="3.4" fill="${house.glow}"/>`;
  } else if (garb === 'halo') {
    garbSVG = `<ellipse cx="50" cy="14" rx="20" ry="6" fill="none" stroke="${house.glow}" stroke-width="4"/>`;
  } else if (garb === 'crown') {
    garbSVG = `<path d="M30 30 L34 12 L44 24 L50 8 L56 24 L66 12 L70 30 Z" fill="${house.glow}" stroke="${house.deep}" stroke-width="1.5"/>`;
  } else if (garb === 'crest') {
    garbSVG = `<path d="M36 32 C34 12 46 4 54 6 C48 12 50 16 58 14 C52 22 52 28 58 32 Z" fill="${house.color}"/>`;
  } else if (garb === 'hat') {
    garbSVG = `<path d="M24 34 Q50 22 76 34 L70 38 Q50 30 30 38 Z" fill="${house.deep}"/>
      <path d="M36 32 L40 14 Q50 10 60 14 L64 32 Q50 26 36 32 Z" fill="${house.color}"/>`;
  } else if (garb === 'twin') {
    garbSVG = `<circle cx="34" cy="20" r="9" fill="${house.color}"/><circle cx="66" cy="20" r="9" fill="${house.glow}"/>`;
  }
  const face = garb === 'mask' ? '' : `
    <circle cx="41" cy="${eyeY}" r="2.6" fill="#241a12"/><circle cx="59" cy="${eyeY}" r="2.6" fill="#241a12"/>
    <path d="M42 ${eyeY + 13} Q50 ${eyeY + 17} 58 ${eyeY + 13}" stroke="#7a4a2b" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  return `<svg class="portrait ${sizeClass}" viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="p${seed}" cx="50%" cy="34%" r="85%">
      <stop offset="0%" stop-color="${house.color}"/><stop offset="100%" stop-color="${house.deep}"/>
    </radialGradient></defs>
    <rect width="100" height="100" fill="url(#p${seed})"/>
    <path d="M14 100 C18 78 34 70 50 70 C66 70 82 78 86 100 Z" fill="${house.deep}"/>
    <path d="M38 74 L50 88 L62 74 L58 100 L42 100 Z" fill="${house.color}"/>
    <circle cx="50" cy="48" r="21" fill="${skin}"/>
    ${face}${garbSVG}
    <g transform="translate(76 74) scale(0.2)"><path d="${house.icon}" fill="${house.glow}"/></g>
  </svg>`;
}

export function manaHTML(side) {
  let pips = '';
  for (let i = 0; i < side.maxMana; i += 1) {
    pips += `<span class="mana-pip ${i < side.mana ? 'lit' : 'spent'}"></span>`;
  }
  return `<div class="mana" title="Lantern mana ${side.mana}/${side.maxMana}">
    <span class="mana-count">${side.mana}/${side.maxMana}</span>${pips}</div>`;
}

// A minion standing on the table: compact card, big numbers, state badges.
export function minionHTML(state, side, minion, opts = {}) {
  const house = houseById(minion.house);
  const atk = effectiveAttack(state, side, minion);
  const hurt = minion.health < minion.maxHealth;
  const badges = [
    minion.frozen ? '<span class="badge frozen" title="Frozen">❄</span>' : '',
    minion.aegisUp ? '<span class="badge aegis" title="Aegis">◈</span>' : '',
    minion.veiled ? '<span class="badge veiled" title="Veiled">◐</span>' : '',
    minion.keywords.includes('guard') ? '<span class="badge guard" title="Guard">⛨</span>' : '',
  ].join('');
  const classes = ['minion', opts.className || '',
    opts.ready ? 'ready' : '', opts.selected ? 'selected' : '',
    opts.targetable ? 'targetable' : '', minion.frozen ? 'is-frozen' : '',
    minion.veiled ? 'is-veiled' : ''].join(' ');
  const data = opts.data ? ` ${opts.data}` : '';
  return `<div class="${classes}"${data} title="${esc(minion.name)} — ${esc(minion.keywords.join(', ') || 'no keywords')}"
    style="--house:${house.color};--deep:${house.deep};--glow:${house.glow};--ink:${house.ink}">
    <div class="minion-art">${cardArtSVG({ seed: minion.seed, rarity: minion.rarity }, house)}</div>
    <div class="minion-name">${esc(minion.name.split(',')[0])}</div>
    <div class="minion-kws">${keywordChips(minion.keywords.slice(0, 2))}</div>
    <div class="badges">${badges}</div>
    <div class="card-atk ${atk > minion.attack ? 'boosted' : ''}">${atk}</div>
    <div class="card-hp ${hurt ? 'hurt' : ''}">${minion.health}</div>
  </div>`;
}

export function heroHTML(state, side, opts = {}) {
  const house = houseById(side.house);
  const portrait = side.portrait || { seed: side.key === 'player' ? 5 : 9, garb: 'hood' };
  const classes = ['hero', opts.className || '', opts.targetable ? 'targetable' : ''].join(' ');
  const data = opts.data ? ` ${opts.data}` : '';
  return `<div class="${classes}"${data} style="--house:${house.color};--glow:${house.glow}">
    <div class="hero-portrait">${portraitSVG(portrait, house)}</div>
    <div class="hero-info">
      <div class="hero-name">${esc(side.name)}</div>
      <div class="hero-title">${esc(side.title || house.epithet)}</div>
      <div class="hero-hp" title="Life total">♥ ${side.hp}<span class="hero-hp-max">/${side.maxHp}</span></div>
    </div>
  </div>`;
}
