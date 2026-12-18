// LANTERNFALL app controller: screens (title, campaign map, collection,
// deck builder, draft, puzzles, achievements), the duel table interaction,
// rival AI turn pacing, persistent progress, keyboard play, deterministic
// screenshot states and a scripted self-test (?test=1).
import { ALL_CARDS, CARD_BY_ID, HOUSES, KEYWORDS, cardsOfHouse, houseById, mulberry32, starterDeck } from './cards.js';
import { ACHIEVEMENTS, BOSSES, PUZZLES } from './opponents.js';
import {
  aiStep, attack, bossDeck, canAttackNow, cardOf, createDuel, endTurn, legalAttackTargets,
  makeHandCard, makeMinion, needsTarget, playCard, spellTargets, usePower,
} from './engine.js';
import { cardBackHTML, cardHTML, esc, heroHTML, manaHTML, minionHTML, portraitSVG } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const app = document.getElementById('app');
const SAVE_KEY = 'lanternfall-v1';

function defaultProgress() {
  return {
    house: 'ember', campaignBest: 0, puzzlesSolved: [], achievements: [],
    deck: null, muted: false, endlessBest: 0, draftBestStreak: 0,
    stats: { wins: 0, losses: 0, draftWins: 0, puzzlesSolved: 0, campaignBest: 0,
      endlessBest: 0, cardsPlayed: 0, spellsCast: 0, legendariesPlayed: 0,
      heroDamage: 0, flawlessWins: 0, comebackWins: 0, decksSaved: 0, galleryVisits: 0 },
  };
}
let progress = defaultProgress();
try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (saved) progress = { ...defaultProgress(), ...saved, stats: { ...defaultProgress().stats, ...saved.stats } };
} catch (err) { /* fresh start */ }
setMuted(!!progress.muted);

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (err) { /* private mode */ }
}

const ui = {
  screen: 'title', duel: null, duelMeta: null, busy: false, paused: false,
  help: false, selection: null, targeting: null, result: null, taunt: null,
  draft: null, filters: { house: 'all', rarity: 'all', cost: 'all', query: '' },
  deckEdit: null, preview: null, knownMinions: new Set(), toastTimer: null,
};

function toast(html) {
  const old = app.querySelector('.toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = html;
  app.appendChild(el);
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => el.remove(), 3600);
}

function checkAchievements() {
  for (const ach of ACHIEVEMENTS) {
    if (progress.achievements.includes(ach.id)) continue;
    if ((progress.stats[ach.stat] || 0) >= ach.goal) {
      progress.achievements.push(ach.id);
      save();
      sfx.achievement();
      toast(`🏮 Achievement unlocked: <b>${esc(ach.name)}</b> — ${esc(ach.desc)}`);
    }
  }
}

function playerDeckIds() {
  if (progress.deck && progress.deck.cards.length === 20) return progress.deck.cards.slice();
  return starterDeck(progress.house);
}

// ------------------------------------------------------------- screens ----
function lanternRow() {
  return `<div class="lantern-row">${HOUSES.map((h) =>
    `<div class="lantern" style="--house:${h.color};--deep:${h.deep};--glow:${h.glow}" title="House ${h.name}">
       <div class="flame"></div><div class="cap"></div></div>`).join('')}</div>`;
}

function housePicker() {
  return `<div class="house-picker" role="group" aria-label="Choose your house">${HOUSES.map((h) =>
    `<button class="house-chip ${progress.house === h.id ? 'picked' : ''}" data-action="pick-house" data-house="${h.id}"
       style="--deep:${h.deep}" title="${esc(h.epithet)} — ${esc(h.motto)}">
       <svg viewBox="0 0 100 100"><path d="${h.icon}" fill="${h.glow}"/></svg>${h.name}</button>`).join('')}</div>`;
}

function titleScreen() {
  const s = progress.stats;
  return `<div class="screen title-screen">
    ${lanternRow()}
    <h1 class="game-title">LANTERNFALL</h1>
    <div class="game-subtitle">Card Duel of the Six Houses</div>
    <p class="title-lore">Every winter the six lantern houses of the Vale duel for the right to light
      the Long Night. You are the seventh, unhoused duelist. Choose a house, build your deck from its
      48 cards, and climb past twelve rival keepers — 288 cards, 18 keywords, one long night.</p>
    ${housePicker()}
    <div class="menu-grid">
      <button class="btn primary menu-btn" data-action="goto" data-screen="campaign">⚔ Campaign<small>12 keepers on the ladder</small></button>
      <button class="btn menu-btn" data-action="start-draft">🎴 Draft<small>Pick 1 of 3, fifteen times</small></button>
      <button class="btn menu-btn" data-action="goto" data-screen="puzzles">🧩 Puzzle Duels<small>Win this turn, twelve ways</small></button>
      <button class="btn menu-btn" data-action="start-endless">🌊 Endless<small>Survival waves, rising score</small></button>
      <button class="btn menu-btn" data-action="goto" data-screen="collection">🗂 Collection<small>All 288 cards of the Vale</small></button>
      <button class="btn menu-btn" data-action="goto" data-screen="deckbuilder">🛠 Deck Builder<small>Forge your 20-card deck</small></button>
      <button class="btn menu-btn" data-action="goto" data-screen="achievements">🏮 Achievements<small>${progress.achievements.length} of 24 earned</small></button>
      <button class="btn menu-btn" data-action="help">📜 How to Play<small>Rules and the 18 keywords</small></button>
      <button class="btn menu-btn" data-action="mute">${isMuted() ? '🔇 Sound Off' : '🔊 Sound On'}<small>Synthesized lantern chimes</small></button>
    </div>
    <div class="title-stats">House <b>${houseById(progress.house).name}</b> ·
      Campaign <b>${progress.campaignBest}/12</b> · Puzzles <b>${progress.puzzlesSolved.length}/12</b> ·
      Wins <b>${s.wins}</b> · Endless best <b>wave ${progress.endlessBest}</b></div>
  </div>`;
}

function topbar(title, extra = '') {
  return `<div class="topbar"><button class="btn small" data-action="goto" data-screen="title">← Title</button>
    <h2>${esc(title)}</h2><div class="spacer"></div>${extra}
    <button class="btn small" data-action="help">📜 Help</button>
    <button class="btn small" data-action="mute">${isMuted() ? '🔇' : '🔊'}</button></div>`;
}

function campaignScreen() {
  const nodes = BOSSES.map((boss, i) => {
    const house = houseById(boss.house);
    const state = i < progress.campaignBest ? 'beaten' : i === progress.campaignBest ? 'next' : 'locked';
    const label = state === 'beaten' ? '✓ Defeated — rematch' : state === 'next' ? '⚔ Duel now' : '🔒 Locked';
    return `<button class="map-node ${state}" data-action="campaign-duel" data-index="${i}" ${state === 'locked' ? 'disabled' : ''}
      style="--house:${house.color}">
      <div class="hero-portrait">${portraitSVG(boss.portrait, house)}</div>
      <div><b>${i + 1}. ${esc(boss.name)}</b><small>${esc(boss.title)} · House ${house.name} · ♥ ${boss.hp}</small>
      <small>${esc(boss.intro)}</small></div>
      <div class="node-state">${label}</div></button>`;
  }).join('');
  return `<div class="screen">${topbar('Campaign — The Ladder of Keepers')}
    <div class="scroll"><div class="campaign-map"><div class="map-path">${nodes}</div></div></div></div>`;
}

function filteredCards() {
  const f = ui.filters;
  // Interleave the houses so the gallery opens as a rainbow of all six,
  // not forty-eight red cards in a row.
  const houseOrder = Object.fromEntries(HOUSES.map((h, i) => [h.id, i]));
  return ALL_CARDS.filter((c) =>
    (f.house === 'all' || c.house === f.house)
    && (f.rarity === 'all' || c.rarity === f.rarity)
    && (f.cost === 'all' || c.cost === Number(f.cost))
    && (!f.query || `${c.name} ${c.text} ${c.keywords.join(' ')}`.toLowerCase().includes(f.query.toLowerCase())))
    .sort((a, b) => (a.seed % 1000) - (b.seed % 1000) || houseOrder[a.house] - houseOrder[b.house]);
}

function filterBar() {
  const f = ui.filters;
  const opts = (values, current) => values.map(([v, label]) =>
    `<option value="${v}" ${String(current) === String(v) ? 'selected' : ''}>${label}</option>`).join('');
  return `<div class="filters">
    <select data-filter="house">${opts([['all', 'All houses'], ...HOUSES.map((h) => [h.id, h.name])], f.house)}</select>
    <select data-filter="rarity">${opts([['all', 'All rarities'], ['common', 'Common'], ['rare', 'Rare'], ['epic', 'Epic'], ['legendary', 'Legendary']], f.rarity)}</select>
    <select data-filter="cost">${opts([['all', 'Any cost'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, `Cost ${n}`])], f.cost)}</select>
    <input data-filter="query" type="search" placeholder="Search name or keyword…" value="${esc(f.query)}">
    <span style="color:var(--muted)">${filteredCards().length} cards</span></div>`;
}

function collectionScreen() {
  const cards = filteredCards().map((c) =>
    cardHTML(c, { data: `data-action="preview" data-card="${c.id}"` })).join('');
  return `<div class="screen">${topbar('Collection — 288 Cards of the Six Houses')}
    ${filterBar()}<div class="scroll"><div class="card-grid">${cards}</div></div></div>`;
}

function deckbuilderScreen() {
  if (!ui.deckEdit) {
    ui.deckEdit = progress.deck
      ? { house: progress.deck.house, cards: progress.deck.cards.slice() }
      : { house: progress.house, cards: starterDeck(progress.house) };
  }
  const edit = ui.deckEdit;
  const counts = {};
  for (const id of edit.cards) counts[id] = (counts[id] || 0) + 1;
  const pool = cardsOfHouse(edit.house).filter((c) => {
    const f = ui.filters;
    return (f.rarity === 'all' || c.rarity === f.rarity)
      && (f.cost === 'all' || c.cost === Number(f.cost))
      && (!f.query || `${c.name} ${c.text}`.toLowerCase().includes(f.query.toLowerCase()));
  });
  const grid = pool.map((c) => cardHTML(c, {
    className: counts[c.id] ? 'in-deck' : '',
    data: `data-action="deck-toggle" data-card="${c.id}" title="Click to add or remove"`,
  })).join('');
  const list = edit.cards.slice().sort((a, b) => CARD_BY_ID.get(a).cost - CARD_BY_ID.get(b).cost)
    .map((id) => { const c = CARD_BY_ID.get(id);
      return `<li data-action="deck-remove" data-card="${id}"><span>◆${c.cost} ${esc(c.name.split(',')[0])}</span><span>${c.type === 'minion' ? `${c.attack}/${c.health}` : '✦'}</span></li>`; }).join('');
  const curve = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) =>
    edit.cards.filter((id) => CARD_BY_ID.get(id).cost === n).length);
  return `<div class="screen">${topbar(`Deck Builder — House ${houseById(edit.house).name}`)}
    <div class="filters">${HOUSES.map((h) =>
      `<button class="house-chip ${edit.house === h.id ? 'picked' : ''}" data-action="deck-house" data-house="${h.id}" style="--deep:${h.deep}">
        <svg viewBox="0 0 100 100"><path d="${h.icon}" fill="${h.glow}"/></svg>${h.name}</button>`).join('')}
    </div>
    <div class="split"><div class="scroll"><div class="card-grid">${grid}</div></div>
    <div class="deck-panel">
      <h3 style="color:var(--gold)">Your deck — ${edit.cards.length}/20</h3>
      <p style="color:var(--muted);font-size:14px;margin:6px 0">Click cards to add (max 2 copies) or remove.
        Curve: ${curve.map((n, i) => `${i + 1}:${n}`).join(' · ')}</p>
      <ul class="deck-list">${list || '<li>Empty — add some lanterns.</li>'}</ul>
      <button class="btn primary" data-action="deck-save" ${edit.cards.length !== 20 ? 'disabled' : ''}>Save deck</button>
      <button class="btn small" data-action="deck-starter">Reset to starter</button>
      <button class="btn small" data-action="deck-clear">Clear</button>
    </div></div></div>`;
}

function draftScreen() {
  const d = ui.draft;
  if (!d) return titleScreen();
  if (d.phase === 'pick') {
    const offer = d.offer.map((id) => cardHTML(CARD_BY_ID.get(id),
      { flavour: true, data: `data-action="draft-pick" data-card="${id}"` })).join('');
    return `<div class="screen">${topbar(`Draft — pick ${d.picks.length + 1} of 15`)}
      <div class="scroll" style="text-align:center">
        <p style="color:var(--muted);font-size:17px">Choose one card for your deck. Drafted so far: <b style="color:var(--gold)">${d.picks.length}</b>
          ${d.picks.length ? '· ' + d.picks.map((id) => esc(CARD_BY_ID.get(id).name.split(',')[0])).join(', ') : ''}</p>
        <div class="draft-row">${offer}</div>
        <p style="color:var(--muted)">Any house may join a draft deck. Fifteen picks, then you duel.</p>
      </div></div>`;
  }
  return titleScreen();
}

function puzzlesScreen() {
  const cards = PUZZLES.map((p, i) => {
    const solved = progress.puzzlesSolved.includes(p.id);
    return `<button class="puzzle-card ${solved ? 'solved' : ''}" data-action="puzzle-duel" data-index="${i}">
      <b>${i + 1}. ${esc(p.title)} ${solved ? '✓' : ''}</b>
      <small>Enemy ♥ ${p.enemyHp} · Your mana ◆ ${p.mana} · Win this turn.</small>
      <small>Hint: ${esc(p.hint)}</small></button>`;
  }).join('');
  return `<div class="screen">${topbar('Puzzle Duels — Win This Turn')}
    <div class="scroll"><div class="puzzle-grid">${cards}</div></div></div>`;
}

function achievementsScreen() {
  const cards = ACHIEVEMENTS.map((a) => {
    const value = Math.min(progress.stats[a.stat] || 0, a.goal);
    const earned = progress.achievements.includes(a.id);
    return `<div class="ach-card ${earned ? 'earned' : ''}"><b>${earned ? '🏮' : '🕯'} ${esc(a.name)}</b>
      <small>${esc(a.desc)}</small>
      <div class="ach-progress"><div class="ach-fill" style="width:${Math.round((value / a.goal) * 100)}%"></div></div>
      <small>${value} / ${a.goal}</small></div>`;
  }).join('');
  return `<div class="screen">${topbar(`Achievements — ${progress.achievements.length} of 24`)}
    <div class="scroll"><div class="ach-grid">${cards}</div></div></div>`;
}

function helpOverlay() {
  const glossary = Object.values(KEYWORDS).map((k) =>
    `<li><b style="color:var(--gold)">${k.name}</b> — ${esc(k.text)}</li>`).join('');
  return `<div class="overlay" data-action="close-help"><div class="help-panel" data-stop="1">
    <h2 style="color:var(--gold)">How to duel</h2>
    <p>Reduce the rival keeper's life (♥) to zero. Each turn you gain a lantern-mana crystal
      (up to 10), refill your mana and draw a card. Click a glowing card in your hand to play it;
      spells that need a target will ask you to click one. Click a green-glowing minion, then click
      what it should attack. Your hero power costs ◆2, once per turn.</p>
    <h3>Keys</h3>
    <p><b>1–8</b> play a hand card · <b>Space / Enter</b> end turn · <b>Esc</b> cancel or pause ·
      <b>M</b> mute · <b>H</b> this help. Minions cannot attack the turn they are played unless Swift.
      Guard minions must be attacked first; Veiled minions cannot be attacked until they strike.</p>
    <h3>The 18 keywords</h3><ul>${glossary}</ul>
    <h3>Modes</h3>
    <p><b>Campaign</b> climbs twelve keepers. <b>Draft</b> builds a deck pick by pick, then duels for a streak.
      <b>Puzzles</b> must be won in a single turn. <b>Endless</b> sends wave after wave until your lantern goes out.
      Progress, decks and achievements are saved on this device.</p>
    <p style="margin-top:14px"><button class="btn primary" data-action="close-help">Back to the duel</button></p>
  </div></div>`;
}

// --------------------------------------------------------------- duel -----
function targetingTargets() {
  const state = ui.duel;
  if (!state) return [];
  if (ui.targeting) {
    return spellTargets(state, state.player, ui.targeting.kind);
  }
  if (ui.selection && ui.selection.type === 'attacker') {
    return legalAttackTargets(state, state.player);
  }
  return [];
}

function isTargetable(kind, key) {
  return targetingTargets().some((t) => t.kind === kind
    && (kind === 'hero' ? t.side === key : t.uid === key));
}

function duelScreen() {
  const state = ui.duel;
  const p = state.player; const e = state.enemy;
  const myTurn = state.active === 'player' && !state.over && !ui.busy;
  const enemyBoard = e.board.length ? e.board.map((m) => minionHTML(state, e, m, {
    targetable: isTargetable('minion', m.uid),
    data: `data-action="target" data-kind="minion" data-uid="${m.uid}" data-minion-uid="${m.uid}"`,
  })).join('') : '<div class="board-empty">The rival\'s side of the table is empty.</div>';
  const playerBoard = p.board.length ? p.board.map((m) => minionHTML(state, p, m, {
    ready: myTurn && canAttackNow(state, p, m),
    selected: ui.selection && ui.selection.type === 'attacker' && ui.selection.uid === m.uid,
    targetable: isTargetable('minion', m.uid),
    data: `data-action="own-minion" data-uid="${m.uid}" data-minion-uid="${m.uid}"`,
  })).join('') : '<div class="board-empty">Play a card from your hand to light your side.</div>';
  const hand = p.hand.map((handCard, i) => {
    const card = cardOf(handCard);
    const playable = myTurn && card.cost <= p.mana && (card.type === 'spell' || p.board.length < 6);
    return cardHTML(card, {
      className: `${playable ? 'playable' : 'unplayable'} ${ui.targeting && ui.targeting.handUid === handCard.uid ? 'selected' : ''}`,
      data: `data-action="hand-card" data-uid="${handCard.uid}" title="Key ${i + 1}"`,
    });
  }).join('');
  const power = p.power;
  const powerDisabled = !myTurn || p.powerUsed || p.mana < 2;
  const hint = ui.targeting
    ? `<div class="targeting-hint">Choose a target for ${esc(ui.targeting.name)} — Esc to cancel</div>`
    : ui.selection && ui.selection.type === 'attacker'
      ? '<div class="targeting-hint">Choose what to attack — Esc to cancel</div>' : '';
  return `<div class="duel">
    ${hint}${ui.taunt ? `<div class="taunt-bubble">“${esc(ui.taunt)}”</div>` : ''}
    <div class="duel-row">
      ${heroHTML(state, e, { targetable: isTargetable('hero', 'enemy'), data: 'data-action="target" data-kind="hero" data-side="enemy" data-hero="enemy"' })}
      <div class="enemy-hand" title="Rival's hand">${e.hand.map(() => cardBackHTML(e.house)).join('')}</div>
      <div style="flex:1"></div>
      <div class="deck-count">${cardBackHTML(e.house)}${e.deck.length} in deck</div>
      <button class="btn small" data-action="pause">⏸ Pause</button>
      <button class="btn small" data-action="mute">${isMuted() ? '🔇' : '🔊'}</button>
      <button class="btn small" data-action="help">📜</button>
    </div>
    <div class="board-row">${enemyBoard}</div>
    <div class="center-bar">
      <div class="turn-banner">${state.over ? 'Duel over' : state.active === 'player' ? `◆ Your turn ${state.turn}` : `◆ ${esc(e.name)} is thinking…`}</div>
      <div class="duel-log">${esc(state.log[state.log.length - 1] || '')}</div>
      <button class="btn small danger" data-action="concede" ${state.over ? 'disabled' : ''}>Concede</button>
      <button class="btn primary end-turn" data-action="end-turn" ${myTurn ? '' : 'disabled'}>End Turn ⏎</button>
    </div>
    <div class="board-row">${playerBoard}</div>
    <div class="hand-row">
      ${heroHTML(state, p, { targetable: isTargetable('hero', 'player'), data: 'data-action="target" data-kind="hero" data-side="player" data-hero="player"' })}
      <button class="power-btn" data-action="power" ${powerDisabled ? 'disabled' : ''}>
        <span class="power-cost">◆2</span><b>${esc(power.name)}</b><small>${esc(power.text)}</small></button>
      <div class="hand">${hand || '<div class="board-empty">Your hand is empty.</div>'}</div>
      <div>${manaHTML(p)}<div class="deck-count" style="margin-top:5px">${p.deck.length} in your deck</div></div>
    </div>
  </div>`;
}

function resultOverlay() {
  const r = ui.result;
  if (!r) return '';
  const won = r.won;
  return `<div class="overlay"><div class="result-panel ${won ? '' : 'lost'}">
    <div style="font-size:52px">${won ? '🏮✨🏮' : '🕯💨'}</div>
    <div class="result-word">${won ? 'VICTORY' : 'DEFEAT'}</div>
    <p class="result-sub">${esc(r.sub)}</p>
    <div class="result-stats">
      <div><b>${r.turns}</b>turns</div><div><b>${r.hpLeft}</b>life left</div>
      <div><b>${r.cardsPlayed}</b>cards played</div><div><b>${r.heroDamage}</b>hero damage</div>
    </div>
    <div class="result-btns">${r.buttons.map((b) =>
      `<button class="btn ${b.primary ? 'primary' : ''}" data-action="${b.action}" ${b.data || ''}>${esc(b.label)}</button>`).join('')}
    </div></div></div>`;
}

function pauseOverlay() {
  if (!ui.paused) return '';
  return `<div class="overlay"><div class="result-panel">
    <div class="result-word" style="font-size:44px">PAUSED</div>
    <p class="result-sub">The lanterns wait. So does the rival, probably plotting.</p>
    <div class="result-btns">
      <button class="btn primary" data-action="resume">Resume duel</button>
      <button class="btn" data-action="help">How to play</button>
      <button class="btn" data-action="mute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
      <button class="btn danger" data-action="quit-duel">Abandon duel</button>
    </div></div></div>`;
}

function previewOverlay() {
  if (!ui.preview) return '';
  const card = CARD_BY_ID.get(ui.preview);
  const house = houseById(card.house);
  return `<div class="overlay" data-action="close-preview"><div class="help-panel" data-stop="1">
    <div class="preview-wrap">${cardHTML(card, { flavour: true })}
      <div><h2 style="color:var(--gold)">${esc(card.name)}</h2>
      <p style="margin:8px 0">House ${house.name} — ${esc(house.epithet)}<br>
      ${card.rarity} ${card.type} · cost ◆${card.cost}${card.type === 'minion' ? ` · ${card.attack} attack / ${card.health} health` : ''}</p>
      <p>${esc(card.text)}</p>
      ${card.keywords.map((kw) => `<p><b style="color:var(--gold)">${KEYWORDS[kw].name}</b> — ${esc(KEYWORDS[kw].text)}</p>`).join('')}
      <p style="font-style:italic;color:var(--muted);margin-top:10px">“${esc(card.flavour)}”</p>
      <p style="margin-top:14px"><button class="btn primary" data-action="close-preview">Close</button></p></div>
    </div></div></div>`;
}

function render() {
  let html = '';
  if (ui.screen === 'title') html = titleScreen();
  else if (ui.screen === 'campaign') html = campaignScreen();
  else if (ui.screen === 'collection') html = collectionScreen();
  else if (ui.screen === 'deckbuilder') html = deckbuilderScreen();
  else if (ui.screen === 'draft') html = draftScreen();
  else if (ui.screen === 'puzzles') html = puzzlesScreen();
  else if (ui.screen === 'achievements') html = achievementsScreen();
  else if (ui.screen === 'duel') html = duelScreen();
  app.innerHTML = html + resultOverlay() + pauseOverlay() + previewOverlay() + (ui.help ? helpOverlay() : '');
  markSummoned();
}

function markSummoned() {
  if (!ui.duel) return;
  for (const side of [ui.duel.player, ui.duel.enemy]) {
    for (const m of side.board) {
      if (!ui.knownMinions.has(m.uid)) {
        ui.knownMinions.add(m.uid);
        const el = app.querySelector(`[data-minion-uid="${m.uid}"]`);
        if (el && !ui.shotMode) el.classList.add('summoned');
      }
    }
  }
}

// Floaters and sounds for whatever the engine just did.
function drainEvents() {
  const state = ui.duel;
  if (!state) return;
  const events = state.events.splice(0, state.events.length);
  for (const ev of events) {
    if (ev.type === 'play') sfx.play();
    else if (ev.type === 'draw' && ev.side === 'player') sfx.draw();
    else if (ev.type === 'attack') {
      sfx.attack();
      const el = app.querySelector(`[data-minion-uid="${ev.uid}"]`);
      if (el) el.classList.add(state.active === 'player' ? 'lunge-up' : 'lunge-down');
    } else if (ev.type === 'death') sfx.death();
    else if (ev.type === 'freeze') sfx.freeze();
    else if (ev.type === 'power') sfx.power();
    else if (ev.type === 'heroHeal') { sfx.heal(); floater(`[data-hero="${ev.side}"]`, `+${ev.amount}`, 'heal'); }
    else if (ev.type === 'heroDamage') { sfx.hurt(); floater(`[data-hero="${ev.side}"]`, `-${ev.amount}`, ''); }
    else if (ev.type === 'minionDamage') floater(`[data-minion-uid="${ev.uid}"]`, `-${ev.amount}`, '');
    else if (ev.type === 'buff') floater(`[data-minion-uid="${ev.uid}"]`, `+${ev.amount}/+${ev.amount}`, 'buff');
    else if (ev.type === 'aegis') floater(`[data-minion-uid="${ev.uid}"]`, 'AEGIS', 'buff');
  }
}

function floater(selector, text, className) {
  const target = app.querySelector(selector);
  if (!target) return;
  const appRect = app.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${className}`;
  el.textContent = text;
  el.style.left = `${rect.left - appRect.left + rect.width / 2 - 16}px`;
  el.style.top = `${rect.top - appRect.top + 6}px`;
  app.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

// ---------------------------------------------------------- duel flow -----
function beginDuel(state, meta) {
  ui.duel = state;
  ui.duelMeta = meta;
  ui.screen = 'duel';
  ui.result = null;
  ui.selection = null;
  ui.targeting = null;
  ui.busy = false;
  ui.paused = false;
  ui.knownMinions = new Set();
  ui.taunt = meta.taunt || null;
  render();
  drainEvents();
  if (ui.taunt) setTimeout(() => { ui.taunt = null; if (ui.screen === 'duel' && !ui.shotMode) render(); }, 4200);
}

function startCampaignDuel(index) {
  const boss = BOSSES[index];
  const house = progress.deck ? progress.deck.house : progress.house;
  const state = createDuel({
    seed: 1000 + index * 77 + Math.floor(Math.random() * 100000),
    mode: 'campaign',
    player: { name: 'You, the Seventh Duelist', house, hp: 30, deck: playerDeckIds(),
      title: `House ${houseById(house).name} · ${houseById(house).epithet}`, portrait: { seed: 5, garb: 'hood' } },
    enemy: { name: boss.name, house: boss.house, hp: boss.hp, deck: bossDeck(boss, 500 + index),
      title: boss.title, portrait: boss.portrait },
  });
  beginDuel(state, { mode: 'campaign', bossIndex: index, taunt: boss.taunt });
}

function startEndlessWave(wave, carryHp) {
  const rnd = mulberry32(wave * 31337 + 17);
  const boss = BOSSES[Math.floor(rnd() * BOSSES.length)];
  const tier = Math.min(7, 1 + Math.floor(wave / 1.5));
  const scaled = { ...boss, tier, hp: 20 + wave * 3 };
  const house = progress.deck ? progress.deck.house : progress.house;
  const state = createDuel({
    seed: Math.floor(Math.random() * 1000000),
    mode: 'endless',
    player: { name: 'You, the Seventh Duelist', house, hp: carryHp || 30, deck: playerDeckIds(),
      title: `Endless wave ${wave}`, portrait: { seed: 5, garb: 'hood' } },
    enemy: { name: `${boss.name} · Wave ${wave}`, house: boss.house, hp: scaled.hp,
      deck: bossDeck(scaled, wave * 101), title: boss.title, portrait: boss.portrait },
  });
  if (carryHp) state.player.maxHp = 30;
  beginDuel(state, { mode: 'endless', wave, taunt: boss.taunt });
}

function startDraftDuel() {
  const d = ui.draft;
  const boss = BOSSES[Math.min(BOSSES.length - 1, 3 + d.streak * 2)];
  const state = createDuel({
    seed: Math.floor(Math.random() * 1000000),
    mode: 'draft',
    player: { name: 'You, the Seventh Duelist', house: progress.house, hp: 30, deck: d.picks.slice(),
      title: `Draft deck · streak ${d.streak}`, portrait: { seed: 5, garb: 'hood' } },
    enemy: { name: boss.name, house: boss.house, hp: 24 + d.streak * 3,
      deck: bossDeck({ ...boss, tier: Math.min(7, boss.tier + d.streak) }, 700 + d.streak),
      title: boss.title, portrait: boss.portrait },
  });
  beginDuel(state, { mode: 'draft', taunt: boss.taunt });
}

function startPuzzle(index) {
  const puzzle = PUZZLES[index];
  const filler = starterDeck('ember');
  const state = createDuel({
    seed: 4242 + index, mode: 'puzzle',
    player: { name: 'You, the Seventh Duelist', house: progress.house, hp: puzzle.playerHp,
      deck: filler, title: `Puzzle: ${puzzle.title}`, portrait: { seed: 5, garb: 'hood' } },
    enemy: { name: 'The Puzzle Keeper', house: 'gloom', hp: puzzle.enemyHp,
      deck: filler, title: 'Win this turn', portrait: { seed: 41, garb: 'mask' } },
  });
  const p = state.player; const e = state.enemy;
  p.hand = puzzle.hand.map((id, i) => makeHandCard(id,
    puzzle.setup && puzzle.setup.handOverride ? puzzle.setup.handOverride[i] : null));
  e.hand = [];
  p.deck = []; e.deck = [];
  p.mana = puzzle.mana; p.maxMana = puzzle.mana; p.powerUsed = true;
  p.board = puzzle.playerBoard.map((spec) => {
    const m = makeMinion({ id: 'puzzle', name: spec.name, house: spec.house, attack: spec.attack,
      health: spec.health, keywords: spec.keywords, rarity: 'rare', seed: 60 + index }, spec);
    m.canAttack = true; m.justPlayed = false; m.veiled = false;
    return m;
  });
  e.board = puzzle.enemyBoard.map((spec) => {
    const m = makeMinion({ id: 'puzzle', name: spec.name, house: spec.house, attack: spec.attack,
      health: spec.health, keywords: spec.keywords, rarity: 'rare', seed: 80 + index }, spec);
    m.canAttack = false; m.justPlayed = false;
    return m;
  });
  state.log = [`Puzzle: ${puzzle.title}. ${puzzle.hint}`];
  state.events = [];
  beginDuel(state, { mode: 'puzzle', puzzleIndex: index });
}

function finishDuel() {
  const state = ui.duel;
  const meta = ui.duelMeta;
  const won = state.winner === 'player';
  const s = progress.stats;
  s.cardsPlayed += state.stats.cardsPlayed;
  s.spellsCast += state.stats.spellsCast;
  s.legendariesPlayed += state.stats.legendariesPlayed;
  s.heroDamage += state.stats.heroDamage;
  let sub = '';
  const buttons = [];
  if (meta.mode === 'campaign') {
    const boss = BOSSES[meta.bossIndex];
    if (won) {
      s.wins += 1;
      if (state.player.hp >= state.player.maxHp) s.flawlessWins += 1;
      if (state.player.hp <= 3) s.comebackWins += 1;
      progress.campaignBest = Math.max(progress.campaignBest, meta.bossIndex + 1);
      s.campaignBest = progress.campaignBest;
      sub = meta.bossIndex === BOSSES.length - 1
        ? 'The Long Night bows. Six houses lit, and a seventh beside them — yours.'
        : `${boss.name} lowers their lantern. The next keeper is already waiting.`;
      if (meta.bossIndex + 1 < BOSSES.length) {
        buttons.push({ label: `Next: ${BOSSES[meta.bossIndex + 1].name}`, action: 'campaign-duel',
          data: `data-index="${meta.bossIndex + 1}"`, primary: true });
      }
      buttons.push({ label: 'Campaign map', action: 'goto', data: 'data-screen="campaign"' });
    } else {
      s.losses += 1;
      sub = `${boss.name} keeps their lantern lit. Study their house, adjust your deck, and return.`;
      buttons.push({ label: 'Rematch', action: 'campaign-duel', data: `data-index="${meta.bossIndex}"`, primary: true });
      buttons.push({ label: 'Deck builder', action: 'goto', data: 'data-screen="deckbuilder"' });
      buttons.push({ label: 'Campaign map', action: 'goto', data: 'data-screen="campaign"' });
    }
  } else if (meta.mode === 'endless') {
    if (won) {
      s.wins += 1;
      progress.endlessBest = Math.max(progress.endlessBest, meta.wave);
      s.endlessBest = progress.endlessBest;
      sub = `Wave ${meta.wave} extinguished. You recover 6 life; wave ${meta.wave + 1} is already gathering.`;
      buttons.push({ label: `Wave ${meta.wave + 1}`, action: 'endless-next', primary: true });
      buttons.push({ label: 'Retire to title', action: 'goto', data: 'data-screen="title"' });
    } else {
      s.losses += 1;
      progress.endlessBest = Math.max(progress.endlessBest, meta.wave - 1);
      s.endlessBest = progress.endlessBest;
      sub = `Your lantern goes out on wave ${meta.wave}. Best: wave ${progress.endlessBest}.`;
      buttons.push({ label: 'New endless run', action: 'start-endless', primary: true });
      buttons.push({ label: 'Title', action: 'goto', data: 'data-screen="title"' });
    }
  } else if (meta.mode === 'draft') {
    if (won) {
      s.wins += 1; s.draftWins += 1;
      ui.draft.streak += 1;
      progress.draftBestStreak = Math.max(progress.draftBestStreak, ui.draft.streak);
      sub = `Your drafted deck holds. Streak: ${ui.draft.streak}. The next keeper is stronger.`;
      buttons.push({ label: 'Next draft duel', action: 'draft-next', primary: true });
      buttons.push({ label: 'End run', action: 'goto', data: 'data-screen="title"' });
    } else {
      s.losses += 1;
      sub = `The draft run ends at a streak of ${ui.draft.streak} (best ${progress.draftBestStreak}).`;
      buttons.push({ label: 'New draft', action: 'start-draft', primary: true });
      buttons.push({ label: 'Title', action: 'goto', data: 'data-screen="title"' });
    }
  } else if (meta.mode === 'puzzle') {
    const puzzle = PUZZLES[meta.puzzleIndex];
    if (won) {
      if (!progress.puzzlesSolved.includes(puzzle.id)) progress.puzzlesSolved.push(puzzle.id);
      s.puzzlesSolved = progress.puzzlesSolved.length;
      sub = `“${puzzle.title}” solved in a single turn. The Puzzle Keeper nods, once.`;
      if (meta.puzzleIndex + 1 < PUZZLES.length) {
        buttons.push({ label: 'Next puzzle', action: 'puzzle-duel', data: `data-index="${meta.puzzleIndex + 1}"`, primary: true });
      }
      buttons.push({ label: 'All puzzles', action: 'goto', data: 'data-screen="puzzles"' });
    } else {
      sub = `The turn ends and “${puzzle.title}” slips away. Hint: ${puzzle.hint}`;
      buttons.push({ label: 'Try again', action: 'puzzle-duel', data: `data-index="${meta.puzzleIndex}"`, primary: true });
      buttons.push({ label: 'All puzzles', action: 'goto', data: 'data-screen="puzzles"' });
    }
  }
  save();
  ui.result = { won, sub, buttons, turns: state.turn,
    hpLeft: Math.max(0, state.player.hp), cardsPlayed: state.stats.cardsPlayed,
    heroDamage: state.stats.heroDamage };
  if (won) sfx.win(); else sfx.lose();
  render();
  checkAchievements();
}

function afterPlayerAction() {
  render();
  drainEvents();
  if (ui.duel.over) setTimeout(finishDuel, 650);
}

function runAiTurn() {
  const state = ui.duel;
  if (!state || state.over) { ui.busy = false; return; }
  if (ui.paused) { setTimeout(runAiTurn, 350); return; }
  const step = aiStep(state);
  render();
  drainEvents();
  if (state.over) { ui.busy = false; setTimeout(finishDuel, 650); return; }
  if (step === 'acted') {
    setTimeout(runAiTurn, 780);
  } else {
    endTurn(state);
    ui.busy = false;
    sfx.turn();
    render();
    drainEvents();
    if (state.over) setTimeout(finishDuel, 650);
  }
}

function playerEndTurn() {
  const state = ui.duel;
  if (!state || state.over || state.active !== 'player' || ui.busy) return;
  ui.selection = null;
  ui.targeting = null;
  if (ui.duelMeta.mode === 'puzzle') {
    state.winner = 'enemy'; state.over = true;
    render();
    setTimeout(finishDuel, 400);
    return;
  }
  endTurn(state);
  ui.busy = true;
  render();
  drainEvents();
  setTimeout(runAiTurn, 620);
}

function clickHandCard(handUid) {
  const state = ui.duel;
  if (!state || ui.busy || state.active !== 'player' || state.over) return;
  const handCard = state.player.hand.find((h) => h.uid === handUid);
  if (!handCard) return;
  const card = cardOf(handCard);
  if (card.cost > state.player.mana) { toast(`Not enough mana — ${esc(card.name.split(',')[0])} costs ◆${card.cost}.`); return; }
  if (card.type === 'minion' && state.player.board.length >= 6) { toast('Your side of the table is full (6 minions).'); return; }
  if (card.type === 'spell' && needsTarget(card.effect.kind)) {
    if (spellTargets(state, state.player, card.effect.kind).length === 0) {
      toast('No legal target for that spell right now.'); return;
    }
    ui.targeting = { type: 'spell', handUid, kind: card.effect.kind, name: card.name };
    ui.selection = null;
    sfx.click();
    render();
    return;
  }
  const result = playCard(state, state.player, handUid, null);
  if (result.ok) afterPlayerAction();
}

function clickTarget(kind, key) {
  const state = ui.duel;
  if (!state || ui.busy || state.over) return;
  const target = kind === 'hero' ? { kind: 'hero', side: key } : { kind: 'minion', uid: key };
  if (ui.targeting) {
    if (!isTargetable(kind, key)) return;
    if (ui.targeting.type === 'spell') {
      const result = playCard(state, state.player, ui.targeting.handUid, target);
      ui.targeting = null;
      if (result.ok) afterPlayerAction(); else render();
    } else if (ui.targeting.type === 'power') {
      const result = usePower(state, state.player, target);
      ui.targeting = null;
      if (result.ok) afterPlayerAction(); else render();
    }
    return;
  }
  if (ui.selection && ui.selection.type === 'attacker') {
    if (!isTargetable(kind, key)) {
      const guards = state.enemy.board.filter((m) => m.keywords.includes('guard') && !m.veiled);
      if (guards.length) toast('A Guard minion must be attacked first.');
      return;
    }
    const result = attack(state, state.player, ui.selection.uid, target);
    ui.selection = null;
    if (result.ok) afterPlayerAction(); else render();
  }
}

// ---------------------------------------------------------------- draft ---
function draftOffer() {
  const rnd = Math.random;
  const offer = [];
  while (offer.length < 3) {
    const roll = rnd();
    const rarity = roll < 0.52 ? 'common' : roll < 0.8 ? 'rare' : roll < 0.95 ? 'epic' : 'legendary';
    const pool = ALL_CARDS.filter((c) => c.rarity === rarity);
    const card = pool[Math.floor(rnd() * pool.length)];
    if (!offer.includes(card.id)) offer.push(card.id);
  }
  return offer;
}

function startDraft() {
  ui.draft = { phase: 'pick', picks: [], offer: draftOffer(), streak: 0 };
  ui.screen = 'draft';
  ui.result = null;
  render();
}

// -------------------------------------------------------------- actions ---
const ACTIONS = {
  'goto': (el) => {
    ui.screen = el.dataset.screen;
    ui.result = null; ui.paused = false; ui.preview = null;
    if (ui.screen === 'collection') {
      progress.stats.galleryVisits += 1; save(); checkAchievements();
    }
    if (ui.screen === 'deckbuilder') ui.deckEdit = null;
    sfx.click(); render();
  },
  'pick-house': (el) => { progress.house = el.dataset.house; save(); sfx.click(); render(); },
  'mute': () => { setMuted(!isMuted()); progress.muted = isMuted(); save(); render(); },
  'help': () => { ui.help = true; render(); },
  'close-help': () => { ui.help = false; render(); },
  'campaign-duel': (el) => { ui.result = null; startCampaignDuel(Number(el.dataset.index)); },
  'puzzle-duel': (el) => { ui.result = null; startPuzzle(Number(el.dataset.index)); },
  'start-endless': () => { ui.result = null; startEndlessWave(1, 30); },
  'endless-next': () => {
    const wave = ui.duelMeta.wave + 1;
    const hp = Math.min(30, ui.duel.player.hp + 6);
    ui.result = null; startEndlessWave(wave, hp);
  },
  'start-draft': () => startDraft(),
  'draft-pick': (el) => {
    ui.draft.picks.push(el.dataset.card);
    sfx.play();
    if (ui.draft.picks.length >= 15) { ui.draft.phase = 'duel'; startDraftDuel(); }
    else { ui.draft.offer = draftOffer(); render(); }
  },
  'draft-next': () => { ui.result = null; startDraftDuel(); },
  'preview': (el) => { ui.preview = el.dataset.card; render(); },
  'close-preview': () => { ui.preview = null; render(); },
  'deck-house': (el) => { ui.deckEdit = { house: el.dataset.house, cards: starterDeck(el.dataset.house) }; render(); },
  'deck-toggle': (el) => {
    const edit = ui.deckEdit; const id = el.dataset.card;
    const copies = edit.cards.filter((c) => c === id).length;
    if (copies >= 2 || edit.cards.length >= 20) {
      edit.cards = edit.cards.filter((c) => c !== id);
    } else edit.cards.push(id);
    sfx.click(); render();
  },
  'deck-remove': (el) => {
    const edit = ui.deckEdit;
    const idx = edit.cards.indexOf(el.dataset.card);
    if (idx >= 0) edit.cards.splice(idx, 1);
    render();
  },
  'deck-starter': () => { ui.deckEdit.cards = starterDeck(ui.deckEdit.house); render(); },
  'deck-clear': () => { ui.deckEdit.cards = []; render(); },
  'deck-save': () => {
    progress.deck = { house: ui.deckEdit.house, cards: ui.deckEdit.cards.slice() };
    progress.house = ui.deckEdit.house;
    progress.stats.decksSaved += 1;
    save(); checkAchievements();
    toast('🏮 Deck saved. It will be used in Campaign and Endless.');
    render();
  },
  'hand-card': (el) => clickHandCard(Number(el.dataset.uid)),
  'own-minion': (el) => {
    const uid = Number(el.dataset.uid);
    if (ui.targeting) { clickTarget('minion', uid); return; }
    const state = ui.duel;
    if (!state || ui.busy || state.active !== 'player') return;
    const minion = state.player.board.find((m) => m.uid === uid);
    if (!minion) return;
    if (ui.selection && ui.selection.uid === uid) { ui.selection = null; render(); return; }
    if (canAttackNow(state, state.player, minion)) {
      ui.selection = { type: 'attacker', uid };
      sfx.click(); render();
    } else if (minion.frozen) toast(`${esc(minion.name.split(',')[0])} is frozen and cannot attack.`);
    else toast(`${esc(minion.name.split(',')[0])} cannot attack yet${minion.justPlayed ? ' — it was just played (Swift minions can)' : ''}.`);
  },
  'target': (el) => clickTarget(el.dataset.kind, el.dataset.kind === 'hero' ? el.dataset.side : Number(el.dataset.uid)),
  'power': () => {
    const state = ui.duel;
    if (!state || ui.busy || state.active !== 'player') return;
    if (state.player.power.kind === 'ping') {
      ui.targeting = { type: 'power', kind: 'ping', name: state.player.power.name };
      ui.selection = null; render();
    } else {
      const result = usePower(state, state.player, null);
      if (result.ok) afterPlayerAction();
    }
  },
  'end-turn': () => playerEndTurn(),
  'concede': () => {
    if (!ui.duel || ui.duel.over) return;
    ui.duel.winner = 'enemy'; ui.duel.over = true; ui.busy = false;
    render(); setTimeout(finishDuel, 350);
  },
  'pause': () => { ui.paused = true; render(); },
  'resume': () => { ui.paused = false; render(); },
  'quit-duel': () => {
    ui.paused = false; ui.busy = false; ui.duel = null; ui.screen = 'title'; ui.result = null; render();
  },
};

app.addEventListener('click', (event) => {
  const stop = event.target.closest('[data-stop]');
  const el = event.target.closest('[data-action]');
  if (!el) return;
  if (stop && el === stop.parentElement) return;
  const action = ACTIONS[el.dataset.action];
  if (action) action(el, event);
});
app.addEventListener('change', (event) => {
  const el = event.target.closest('[data-filter]');
  if (!el) return;
  ui.filters[el.dataset.filter] = el.value;
  render();
});
app.addEventListener('input', (event) => {
  const el = event.target.closest('[data-filter="query"]');
  if (!el) return;
  ui.filters.query = el.value;
  const pos = el.selectionStart;
  render();
  const fresh = app.querySelector('[data-filter="query"]');
  if (fresh) { fresh.focus(); fresh.setSelectionRange(pos, pos); }
});

document.addEventListener('keydown', (event) => {
  if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
  const key = event.key.toLowerCase();
  if (key === 'm') { ACTIONS.mute(); return; }
  if (key === 'h') { ui.help = !ui.help; render(); return; }
  if (key === 'escape') {
    if (ui.help) { ui.help = false; render(); }
    else if (ui.preview) { ui.preview = null; render(); }
    else if (ui.targeting || ui.selection) { ui.targeting = null; ui.selection = null; render(); }
    else if (ui.screen === 'duel' && !ui.result) { ui.paused = !ui.paused; render(); }
    return;
  }
  if (ui.screen !== 'duel' || ui.paused || ui.result) return;
  if (key === ' ' || key === 'enter') { event.preventDefault(); playerEndTurn(); return; }
  const num = Number(key);
  if (num >= 1 && num <= 8 && ui.duel && ui.duel.player.hand[num - 1]) {
    clickHandCard(ui.duel.player.hand[num - 1].uid);
  }
});

// ------------------------------------------------- screenshot states ----
// Deterministic, rich states for the dossier screenshots: a mid-duel table
// with full boards and hands, the title, the campaign map, the collection,
// and the win/loss flourishes. No clicks needed: ?shot=duel and friends.
function shotDuelState() {
  const boss = BOSSES[6];
  const state = createDuel({
    seed: 20261218, mode: 'campaign',
    player: { name: 'You, the Seventh Duelist', house: 'ember', hp: 30, deck: starterDeck('ember'),
      title: 'House Ember · Keepers of the First Flame', portrait: { seed: 5, garb: 'hood' } },
    enemy: { name: boss.name, house: boss.house, hp: boss.hp, deck: bossDeck(boss, 500),
      title: boss.title, portrait: boss.portrait },
  });
  const p = state.player; const e = state.enemy;
  p.hp = 19; e.hp = 14; state.turn = 7;
  p.mana = 6; p.maxMana = 8; e.mana = 0; e.maxMana = 7;
  const place = (side, cardId, ready) => {
    const m = makeMinion(CARD_BY_ID.get(cardId));
    m.justPlayed = false; m.canAttack = ready; m.veiled = false;
    side.board.push(m);
    return m;
  };
  place(p, 'ember-38', true); place(p, 'dawn-30', true);
  const guard = place(p, 'thorn-26', true); guard.health = Math.max(2, guard.health - 2);
  place(p, 'ember-45', true);
  place(e, 'ember-34', false); place(e, 'gloom-33', false);
  const eGuard = place(e, 'rime-29', false); eGuard.aegisUp = eGuard.keywords.includes('aegis');
  place(e, 'ember-41', false);
  p.hand = ['ember-47', 'tide-20', 'ember-16', 'dawn-40', 'gloom-12'].map((id) => makeHandCard(id));
  e.hand = [1, 2, 3, 4].map(() => makeHandCard('ember-01'));
  state.log = ['The Cinder Twins grin in unison. Your legendary is ready to strike.'];
  state.events = [];
  return state;
}

function applyShotMode(shot) {
  ui.shotMode = shot;
  if (shot === 'title') { ui.screen = 'title'; render(); return; }
  if (shot === 'campaign') {
    progress.campaignBest = Math.max(progress.campaignBest, 4);
    ui.screen = 'campaign'; render(); return;
  }
  if (shot === 'collection') { ui.screen = 'collection'; render(); return; }
  if (shot === 'duel' || shot === 'win' || shot === 'loss') {
    const state = shotDuelState();
    ui.duel = state;
    ui.duelMeta = { mode: 'campaign', bossIndex: 6 };
    ui.screen = 'duel';
    ui.knownMinions = new Set([...state.player.board, ...state.enemy.board].map((m) => m.uid));
    if (shot === 'win' || shot === 'loss') {
      const won = shot === 'win';
      if (won) state.enemy.hp = 0; else state.player.hp = 0;
      state.over = true; state.winner = won ? 'player' : 'enemy';
      ui.result = { won, turns: 9, hpLeft: won ? 19 : 0, cardsPlayed: 14, heroDamage: 28,
        sub: won ? 'The Cinder Twins lower their shared lantern. The next keeper is already waiting.'
          : 'The Cinder Twins keep their flame lit. Study their house, adjust your deck, and return.',
        buttons: [{ label: won ? 'Next keeper' : 'Rematch', action: 'campaign-duel', data: 'data-index="7"', primary: true },
          { label: 'Campaign map', action: 'goto', data: 'data-screen="campaign"' }] };
    }
    render();
  }
}

// -------------------------------------------------------- self test -----
async function selfTest() {
  const results = [];
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));
  const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    check('288 cards', ALL_CARDS.length === 288);
    check('288 unique names', new Set(ALL_CARDS.map((c) => c.name)).size === 288);
    check('18 keywords defined', Object.keys(KEYWORDS).length === 18);
    check('12 bosses', BOSSES.length === 12);
    check('12 puzzles', PUZZLES.length === 12);
    check('24 achievements', ACHIEVEMENTS.length === 24);
    // Campaign duel: play a card, attack, end turn, AI responds.
    startCampaignDuel(0);
    const state = ui.duel;
    state.player.mana = 10; state.player.maxMana = 10;
    const minionCard = state.player.hand.find((h) => cardOf(h).type === 'minion');
    clickHandCard(minionCard.uid);
    check('play minion from hand', state.player.board.length === 1);
    state.player.board[0].canAttack = true;
    ui.selection = { type: 'attacker', uid: state.player.board[0].uid };
    const hpBefore = state.enemy.hp;
    clickTarget('hero', 'enemy');
    check('attack enemy hero', state.enemy.hp < hpBefore);
    playerEndTurn();
    await wait(4200);
    check('AI took its turn and returned control', state.active === 'player' || state.over);
    // Puzzle 1 solution: two Swift minions to the face.
    startPuzzle(0);
    const pz = ui.duel;
    for (const handCard of pz.player.hand.slice()) clickHandCard(handCard.uid);
    check('puzzle minions played', pz.player.board.length === 2);
    for (const m of pz.player.board.slice()) {
      ui.selection = { type: 'attacker', uid: m.uid };
      clickTarget('hero', 'enemy');
    }
    check('puzzle 1 solved', pz.enemy.hp <= 0 && pz.over);
    await wait(900);
    check('result overlay shown', !!ui.result && ui.result.won);
    // Draft pick flow.
    startDraft();
    const offerId = ui.draft.offer[0];
    ACTIONS['draft-pick']({ dataset: { card: offerId } });
    check('draft pick recorded', ui.draft.picks.length === 1);
    // Collection renders every card.
    ui.screen = 'collection'; render();
    check('collection shows 288 cards', app.querySelectorAll('.card-grid .card').length === 288);
    ui.screen = 'campaign'; render();
    check('campaign shows 12 keepers', app.querySelectorAll('.map-node').length === 12);
    ui.screen = 'title'; render();
    check('title renders', !!app.querySelector('.game-title'));
  } catch (err) {
    results.push(`FAIL exception: ${err && err.message}`);
  }
  check('zero console errors', errors.length === 0);
  const passed = results.filter((r) => r.startsWith('PASS')).length;
  document.title = `TEST ${passed}/${results.length}`;
  const el = document.createElement('pre');
  el.id = 'test-results';
  el.textContent = results.join('\n') + (errors.length ? `\nERRORS: ${errors.join(' | ')}` : '');
  document.body.appendChild(el);
}

const params = new URLSearchParams(location.search);
if (params.get('shot')) applyShotMode(params.get('shot'));
else if (params.get('test')) { render(); selfTest(); }
else render();
