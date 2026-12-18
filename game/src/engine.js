// LANTERNFALL duel engine: turn structure, mana, combat, all eighteen
// keyword effects, spell resolution, hero powers and the rival AI.
// The engine is pure state plus an event list; rendering lives elsewhere,
// so the same rules drive campaign, draft, puzzle and endless duels.
import { CARD_BY_ID, cardsOfHouse, houseById, mulberry32 } from './cards.js';

let uidCounter = 1;
export function nextUid() { uidCounter += 1; return uidCounter; }

export function shuffle(list, rnd) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function makeHandCard(cardId, override = null) {
  return { uid: nextUid(), cardId, override };
}

export function cardOf(handCard) {
  const base = CARD_BY_ID.get(handCard.cardId);
  if (!handCard.override) return base;
  return { ...base, ...handCard.override, type: 'minion', effect: null,
    text: (handCard.override.keywords || base.keywords).join(' · ') };
}

export function makeMinion(card, spec = {}) {
  const keywords = (spec.keywords || card.keywords || []).slice();
  return {
    uid: nextUid(),
    cardId: card.id || 'token',
    name: spec.name || card.name,
    house: spec.house || card.house || 'ember',
    rarity: card.rarity || 'common',
    attack: spec.attack !== undefined ? spec.attack : card.attack,
    health: spec.health !== undefined ? spec.health : card.health,
    maxHealth: spec.health !== undefined ? spec.health : card.health,
    keywords,
    canAttack: keywords.includes('swift'),
    attacksLeft: keywords.includes('fury') ? 2 : 1,
    frozen: false,
    veiled: keywords.includes('veiled'),
    aegisUp: keywords.includes('aegis'),
    rebirthUsed: false,
    justPlayed: true,
    seed: card.seed || spec.seed || 7,
  };
}

function makeSide(opts) {
  return {
    key: opts.key, name: opts.name, house: opts.house, isAI: !!opts.isAI,
    hp: opts.hp, maxHp: opts.hp, mana: 0, maxMana: 0, fatigue: 0,
    deck: opts.deck.slice(), hand: [], board: [], powerUsed: false,
    power: opts.power || houseById(opts.house).power,
    portrait: opts.portrait || null, title: opts.title || '',
  };
}

export function createDuel(opts) {
  const rnd = mulberry32(opts.seed || 12345);
  const state = {
    turn: 1, active: 'player', winner: null, over: false,
    events: [], log: [], rnd,
    player: makeSide({ key: 'player', ...opts.player }),
    enemy: makeSide({ key: 'enemy', isAI: true, ...opts.enemy }),
    mode: opts.mode || 'campaign',
    stats: { cardsPlayed: 0, spellsCast: 0, heroDamage: 0, legendariesPlayed: 0 },
  };
  state.player.deck = shuffle(state.player.deck, rnd);
  state.enemy.deck = shuffle(state.enemy.deck, rnd);
  for (let i = 0; i < 3; i += 1) drawCard(state, state.player, true);
  for (let i = 0; i < 4; i += 1) drawCard(state, state.enemy, true);
  startTurn(state, state.player, true);
  pushLog(state, `${state.enemy.name} lights their lantern. Your move, duelist.`);
  return state;
}

export function otherSide(state, side) {
  return side.key === 'player' ? state.enemy : state.player;
}

function emit(state, event) { state.events.push(event); }
export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCard(state, side, silent = false) {
  if (side.deck.length === 0) {
    side.fatigue += 1;
    damageHero(state, side, side.fatigue, null);
    pushLog(state, `${side.name} has no cards left and takes ${side.fatigue} fatigue.`);
    return null;
  }
  const cardId = side.deck.pop();
  if (side.hand.length >= 8) {
    pushLog(state, `${side.name}'s hand is full; a card burns away.`);
    return null;
  }
  const handCard = makeHandCard(cardId);
  side.hand.push(handCard);
  if (!silent) emit(state, { type: 'draw', side: side.key, uid: handCard.uid });
  return handCard;
}

export function startTurn(state, side, first = false) {
  state.active = side.key;
  side.maxMana = Math.min(10, side.maxMana + 1);
  side.mana = side.maxMana;
  side.powerUsed = false;
  for (const m of side.board) {
    m.justPlayed = false;
    m.attacksLeft = m.keywords.includes('fury') ? 2 : 1;
    if (m.frozen) { m.frozen = false; m.canAttack = false; }
    else m.canAttack = true;
  }
  if (!first) drawCard(state, side);
  emit(state, { type: 'turn', side: side.key });
}

export function effectiveAttack(state, side, minion) {
  let atk = minion.attack;
  for (const ally of side.board) {
    if (ally.uid !== minion.uid && ally.keywords.includes('banner')) atk += 1;
  }
  if (minion.keywords.includes('frenzy') && minion.health < minion.maxHealth) atk += 3;
  return atk;
}

export function guardsOf(side) {
  return side.board.filter((m) => m.keywords.includes('guard') && !m.veiled);
}

export function legalAttackTargets(state, attackerSide) {
  const foe = otherSide(state, attackerSide);
  const guards = guardsOf(foe);
  if (guards.length > 0) return guards.map((m) => ({ kind: 'minion', uid: m.uid }));
  const targets = foe.board.filter((m) => !m.veiled).map((m) => ({ kind: 'minion', uid: m.uid }));
  targets.push({ kind: 'hero', side: foe.key });
  return targets;
}

export function canAttackNow(state, side, minion) {
  return state.active === side.key && !state.over && minion.canAttack
    && minion.attacksLeft > 0 && effectiveAttack(state, side, minion) > 0;
}

function findMinion(state, uid) {
  for (const side of [state.player, state.enemy]) {
    const m = side.board.find((x) => x.uid === uid);
    if (m) return { side, minion: m };
  }
  return null;
}

export function damageHero(state, side, amount, source) {
  if (amount <= 0 || state.over) return;
  side.hp -= amount;
  emit(state, { type: 'heroDamage', side: side.key, amount });
  if (source && source.keywords && source.keywords.includes('lifedrain')) {
    const owner = state.player.board.includes(source) ? state.player : state.enemy;
    healHero(state, owner, amount);
  }
  if (side.key === 'enemy' && source && state.player.board.includes(source)) {
    state.stats.heroDamage += amount;
  }
  checkWinner(state);
}

export function healHero(state, side, amount) {
  const before = side.hp;
  side.hp = Math.min(side.maxHp, side.hp + amount);
  if (side.hp > before) emit(state, { type: 'heroHeal', side: side.key, amount: side.hp - before });
}

// Damage to a minion: Aegis swallows the first hit, Venom always kills,
// Thorns bite back, Lifedrain feeds the owner's hero.
export function damageMinion(state, side, minion, amount, source = null) {
  if (amount <= 0 || minion.health <= 0) return;
  if (minion.aegisUp) {
    minion.aegisUp = false;
    emit(state, { type: 'aegis', uid: minion.uid });
    pushLog(state, `${minion.name}'s Aegis shatters, unharmed.`);
    return;
  }
  minion.health -= amount;
  emit(state, { type: 'minionDamage', uid: minion.uid, amount });
  if (source && source.keywords.includes('venom')) minion.health = Math.min(minion.health, 0);
  if (source && source.keywords.includes('lifedrain')) {
    const owner = state.player.board.includes(source) ? state.player : state.enemy;
    healHero(state, owner, amount);
  }
  if (minion.keywords.includes('thorns') && source && source.health > 0) {
    const sourceSide = state.player.board.includes(source) ? state.player : state.enemy;
    source.health -= 2;
    emit(state, { type: 'minionDamage', uid: source.uid, amount: 2 });
    pushLog(state, `${minion.name}'s Thorns bite back for 2.`);
    if (source.health <= 0) killMinion(state, sourceSide, source);
  }
  if (minion.health <= 0) killMinion(state, side, minion);
}

export function killMinion(state, side, minion) {
  const index = side.board.findIndex((m) => m.uid === minion.uid);
  if (index === -1) return;
  side.board.splice(index, 1);
  emit(state, { type: 'death', uid: minion.uid, name: minion.name, side: side.key });
  pushLog(state, `${minion.name} is extinguished.`);
  if (minion.keywords.includes('rebirth') && !minion.rebirthUsed) {
    const back = { ...minion, health: 1, maxHealth: Math.max(1, minion.maxHealth),
      rebirthUsed: true, aegisUp: false, veiled: false, frozen: false,
      canAttack: state.active === side.key, attacksLeft: 1, justPlayed: false };
    side.board.splice(Math.min(index, side.board.length), 0, back);
    emit(state, { type: 'rebirth', uid: back.uid });
    pushLog(state, `${minion.name} returns from the ash with 1 Health!`);
    return;
  }
  if (minion.keywords.includes('echo') && side.board.length < 6) {
    const wisp = makeMinion({ id: 'wisp', name: 'Lantern Wisp', house: minion.house,
      attack: 2, health: 2, keywords: ['swift'], rarity: 'common', seed: minion.seed + 5 });
    side.board.splice(Math.min(index, side.board.length), 0, wisp);
    emit(state, { type: 'summon', uid: wisp.uid, side: side.key });
    pushLog(state, `An Echo leaves a Lantern Wisp behind.`);
  }
}

function checkWinner(state) {
  if (state.over) return;
  if (state.enemy.hp <= 0 && state.player.hp <= 0) {
    state.winner = 'draw'; state.over = true;
  } else if (state.enemy.hp <= 0) {
    state.winner = 'player'; state.over = true;
  } else if (state.player.hp <= 0) {
    state.winner = 'enemy'; state.over = true;
  }
  if (state.over) emit(state, { type: 'gameOver', winner: state.winner });
}

function battlecry(state, side, minion) {
  const foe = otherSide(state, side);
  for (const kw of minion.keywords) {
    if (kw === 'bloom') { healHero(state, side, 4); pushLog(state, `${minion.name} blooms: +4 life.`); }
    if (kw === 'siphon') {
      foe.hp -= 2; healHero(state, side, 2);
      emit(state, { type: 'heroDamage', side: foe.key, amount: 2 });
      if (side.key === 'player') state.stats.heroDamage += 2;
      pushLog(state, `${minion.name} siphons 2 life.`);
      checkWinner(state);
    }
    if (kw === 'storm') {
      const pool = foe.board.filter((m) => !m.veiled);
      if (pool.length > 0) {
        const target = pool[Math.floor(state.rnd() * pool.length)];
        pushLog(state, `Storm strikes ${target.name} for 2.`);
        damageMinion(state, foe, target, 2, minion);
      } else {
        pushLog(state, `Storm strikes ${foe.name} for 2.`);
        damageHero(state, foe, 2, minion);
      }
    }
    if (kw === 'chill') {
      const pool = foe.board.filter((m) => !m.frozen);
      if (pool.length > 0) {
        const target = pool[Math.floor(state.rnd() * pool.length)];
        target.frozen = true;
        emit(state, { type: 'freeze', uid: target.uid });
        pushLog(state, `${target.name} is frozen solid.`);
      }
    }
    if (kw === 'rally') {
      for (const ally of side.board) {
        if (ally.uid !== minion.uid) { ally.attack += 1; ally.health += 1; ally.maxHealth += 1; }
      }
      emit(state, { type: 'rally', side: side.key });
      pushLog(state, `${minion.name} rallies the line: +1/+1 to allies.`);
    }
  }
}

// Which targets a spell (or targeted power) may legally choose.
export function spellTargets(state, side, effectKind) {
  const foe = otherSide(state, side);
  const enemyMinions = foe.board.filter((m) => !m.veiled && !m.keywords.includes('ward'))
    .map((m) => ({ kind: 'minion', uid: m.uid }));
  const friendlyMinions = side.board.map((m) => ({ kind: 'minion', uid: m.uid }));
  switch (effectKind) {
    case 'damage': return [...enemyMinions, ...friendlyMinions,
      { kind: 'hero', side: foe.key }, { kind: 'hero', side: side.key }];
    case 'destroy': return [...enemyMinions, ...friendlyMinions];
    case 'buff': return friendlyMinions;
    case 'ping': return [...enemyMinions, { kind: 'hero', side: foe.key }];
    default: return [];
  }
}

export function needsTarget(effectKind) {
  return ['damage', 'destroy', 'buff', 'ping'].includes(effectKind);
}

function resolveSpell(state, side, card, target) {
  const foe = otherSide(state, side);
  const { kind, amount } = card.effect;
  const hitTarget = (amountOfDamage) => {
    if (!target) return;
    if (target.kind === 'hero') {
      const heroSide = target.side === 'player' ? state.player : state.enemy;
      damageHero(state, heroSide, amountOfDamage, null);
      if (side.key === 'player' && heroSide.key === 'enemy') state.stats.heroDamage += amountOfDamage;
    } else {
      const found = findMinion(state, target.uid);
      if (found) damageMinion(state, found.side, found.minion, amountOfDamage, null);
    }
  };
  switch (kind) {
    case 'damage': hitTarget(amount); break;
    case 'damageAll':
      for (const m of foe.board.slice()) damageMinion(state, foe, m, Math.max(1, amount - 2), null);
      break;
    case 'healDraw': healHero(state, side, amount); drawCard(state, side); break;
    case 'buff': {
      const found = target && findMinion(state, target.uid);
      if (found) {
        const bonus = Math.ceil(amount / 2);
        found.minion.attack += bonus; found.minion.health += bonus; found.minion.maxHealth += bonus;
        emit(state, { type: 'buff', uid: found.minion.uid, amount: bonus });
      }
      break;
    }
    case 'freezeAll':
      for (const m of foe.board) { m.frozen = true; emit(state, { type: 'freeze', uid: m.uid }); }
      break;
    case 'summon': {
      const size = Math.ceil(amount / 2);
      for (let i = 0; i < 2 && side.board.length < 6; i += 1) {
        const wisp = makeMinion({ id: 'wisp', name: 'Lantern Wisp', house: card.house,
          attack: size, health: size, keywords: ['swift'], rarity: 'common', seed: card.seed + i });
        side.board.push(wisp);
        emit(state, { type: 'summon', uid: wisp.uid, side: side.key });
      }
      break;
    }
    case 'drain': {
      const drained = Math.max(2, amount - 1);
      foe.hp -= drained; healHero(state, side, drained);
      emit(state, { type: 'heroDamage', side: foe.key, amount: drained });
      if (side.key === 'player') state.stats.heroDamage += drained;
      checkWinner(state);
      break;
    }
    case 'draw': for (let i = 0; i < (amount >= 6 ? 3 : 2); i += 1) drawCard(state, side); break;
    case 'destroy': {
      const found = target && findMinion(state, target.uid);
      if (found) { found.minion.health = 0; killMinion(state, found.side, found.minion); }
      break;
    }
    case 'shieldAll':
      for (const m of side.board) { m.aegisUp = true; m.health += 2; m.maxHealth += 2; }
      emit(state, { type: 'rally', side: side.key });
      break;
    case 'rallyAll':
      for (const m of side.board) { m.attack += 2; m.health += 2; m.maxHealth += 2; }
      emit(state, { type: 'rally', side: side.key });
      break;
    default: break;
  }
}

export function playCard(state, side, handUid, target = null) {
  if (state.over || state.active !== side.key) return { ok: false, why: 'not your turn' };
  const index = side.hand.findIndex((h) => h.uid === handUid);
  if (index === -1) return { ok: false, why: 'card not in hand' };
  const handCard = side.hand[index];
  const card = cardOf(handCard);
  if (card.cost > side.mana) return { ok: false, why: 'not enough mana' };
  if (card.type === 'minion' && side.board.length >= 6) return { ok: false, why: 'board is full' };
  if (card.type === 'spell' && needsTarget(card.effect.kind) && !target) {
    return { ok: false, why: 'needs a target' };
  }
  side.hand.splice(index, 1);
  side.mana -= card.cost;
  if (side.key === 'player') {
    state.stats.cardsPlayed += 1;
    if (card.type === 'spell') state.stats.spellsCast += 1;
    if (card.rarity === 'legendary') state.stats.legendariesPlayed += 1;
  }
  emit(state, { type: 'play', side: side.key, cardId: card.id, name: card.name });
  if (card.type === 'minion') {
    const minion = makeMinion(card);
    side.board.push(minion);
    pushLog(state, `${side.name} plays ${card.name} (${card.attack}/${card.health}).`);
    battlecry(state, side, minion);
    emit(state, { type: 'summon', uid: minion.uid, side: side.key });
  } else {
    pushLog(state, `${side.name} casts ${card.name}.`);
    resolveSpell(state, side, card, target);
  }
  checkWinner(state);
  return { ok: true };
}

export function attack(state, side, attackerUid, target) {
  if (state.over || state.active !== side.key) return { ok: false, why: 'not your turn' };
  const attacker = side.board.find((m) => m.uid === attackerUid);
  if (!attacker || !canAttackNow(state, side, attacker)) return { ok: false, why: 'cannot attack' };
  const legal = legalAttackTargets(state, side);
  const isLegal = legal.some((t) => t.kind === target.kind
    && (t.kind === 'hero' ? t.side === target.side : t.uid === target.uid));
  if (!isLegal) return { ok: false, why: 'illegal target' };
  const foe = otherSide(state, side);
  const atk = effectiveAttack(state, side, attacker);
  attacker.attacksLeft -= 1;
  if (attacker.attacksLeft <= 0) attacker.canAttack = false;
  attacker.veiled = false;
  emit(state, { type: 'attack', uid: attacker.uid, target });
  if (target.kind === 'hero') {
    pushLog(state, `${attacker.name} strikes ${foe.name} for ${atk}.`);
    damageHero(state, foe, atk, attacker);
  } else {
    const defender = foe.board.find((m) => m.uid === target.uid);
    if (!defender) return { ok: false, why: 'target gone' };
    pushLog(state, `${attacker.name} attacks ${defender.name}.`);
    const defenderAtk = effectiveAttack(state, foe, defender);
    damageMinion(state, foe, defender, atk, attacker);
    if (attacker.health > 0 && side.board.includes(attacker)) {
      damageMinion(state, side, attacker, defenderAtk, defender);
    }
  }
  checkWinner(state);
  return { ok: true };
}

export function usePower(state, side, target = null) {
  if (state.over || state.active !== side.key || side.powerUsed || side.mana < 2) {
    return { ok: false, why: 'power unavailable' };
  }
  const foe = otherSide(state, side);
  const power = side.power;
  if (power.kind === 'ping' && !target) return { ok: false, why: 'needs a target' };
  side.mana -= 2;
  side.powerUsed = true;
  emit(state, { type: 'power', side: side.key, name: power.name });
  pushLog(state, `${side.name} uses ${power.name}.`);
  switch (power.kind) {
    case 'ping':
      if (target.kind === 'hero') damageHero(state, foe, power.amount, null);
      else {
        const found = findMinion(state, target.uid);
        if (found) damageMinion(state, found.side, found.minion, power.amount, null);
      }
      break;
    case 'freezeRandom': {
      const pool = foe.board.filter((m) => !m.frozen);
      if (pool.length > 0) {
        const t = pool[Math.floor(state.rnd() * pool.length)];
        t.frozen = true; emit(state, { type: 'freeze', uid: t.uid });
      }
      break;
    }
    case 'heal': healHero(state, side, power.amount); break;
    case 'drain':
      foe.hp -= power.amount; healHero(state, side, power.amount);
      emit(state, { type: 'heroDamage', side: foe.key, amount: power.amount });
      checkWinner(state);
      break;
    case 'buffRandom':
      if (side.board.length > 0) {
        const t = side.board[Math.floor(state.rnd() * side.board.length)];
        t.attack += power.amount; t.health += power.amount; t.maxHealth += power.amount;
        emit(state, { type: 'buff', uid: t.uid, amount: power.amount });
      }
      break;
    case 'pingRandomMinion': {
      const pool = foe.board.filter((m) => !m.veiled);
      if (pool.length > 0) {
        const t = pool[Math.floor(state.rnd() * pool.length)];
        damageMinion(state, foe, t, power.amount, null);
      } else damageHero(state, foe, power.amount, null);
      break;
    }
    default: break;
  }
  checkWinner(state);
  return { ok: true };
}

export function endTurn(state) {
  if (state.over) return;
  const next = state.active === 'player' ? state.enemy : state.player;
  if (next.key === 'player') state.turn += 1;
  startTurn(state, next);
}

// A boss deck: its house's cards weighted by tier, with a splash of a
// second house for the late keepers, and every house for The Long Night.
export function bossDeck(boss, seed) {
  const rnd = mulberry32(seed || 999);
  const houses = boss.tier >= 7 ? ['ember', 'tide', 'thorn', 'gloom', 'dawn', 'rime']
    : boss.tier >= 4 ? [boss.house, boss.house, 'gloom'] : [boss.house];
  const pool = [];
  for (const houseId of houses) {
    for (const card of cardsOfHouse(houseId)) {
      const weight = card.rarity === 'common' ? 5
        : card.rarity === 'rare' ? 2 + boss.tier
        : card.rarity === 'epic' ? boss.tier : Math.max(0, boss.tier - 2);
      for (let i = 0; i < weight; i += 1) pool.push(card.id);
    }
  }
  const deck = [];
  const shuffled = shuffle(pool, rnd);
  for (const id of shuffled) {
    if (deck.length >= 24) break;
    if (deck.filter((d) => d === id).length < 2) deck.push(id);
  }
  return deck;
}

// ---------------------------------------------------------------- AI ----
// The rival reads the board: it removes Guards, plays on curve, takes
// favourable trades, holds burn for lethal and protects its own face.
// aiStep performs ONE action so the table can animate each decision.

function minionValue(state, side, m) {
  return effectiveAttack(state, side, m) * 1.2 + m.health
    + m.keywords.length * 1.5 + (m.keywords.includes('guard') ? 2 : 0);
}

function aiBestPlay(state, side) {
  const foe = otherSide(state, side);
  let best = null;
  for (const handCard of side.hand) {
    const card = cardOf(handCard);
    if (card.cost > side.mana) continue;
    if (card.type === 'minion') {
      if (side.board.length >= 6) continue;
      let score = card.attack + card.health + card.keywords.length * 2 + card.cost * 0.4;
      if (card.keywords.includes('guard') && side.hp <= 12) score += 4;
      if (card.keywords.includes('swift') && guardsOf(foe).length === 0) score += 2;
      if (!best || score > best.score) best = { score, handUid: handCard.uid, target: null };
    } else {
      const { kind, amount } = card.effect;
      let score = -1; let target = null;
      const enemyMinions = foe.board.filter((m) => !m.veiled && !m.keywords.includes('ward'));
      const biggest = enemyMinions.slice().sort((a, b) => minionValue(state, foe, b) - minionValue(state, foe, a))[0];
      if (kind === 'damage') {
        if (amount >= foe.hp) { score = 100; target = { kind: 'hero', side: foe.key }; }
        else if (biggest && amount >= biggest.health && minionValue(state, foe, biggest) >= 6) {
          score = 14; target = { kind: 'minion', uid: biggest.uid };
        } else if (guardsOf(foe).length > 0 && amount >= guardsOf(foe)[0].health) {
          score = 12; target = { kind: 'minion', uid: guardsOf(foe)[0].uid };
        }
      } else if (kind === 'destroy') {
        if (biggest && minionValue(state, foe, biggest) >= 9) {
          score = 16; target = { kind: 'minion', uid: biggest.uid };
        }
      } else if (kind === 'damageAll') {
        const kills = foe.board.filter((m) => m.health <= Math.max(1, amount - 2)).length;
        if (foe.board.length >= 2) score = 6 + kills * 5;
      } else if (kind === 'freezeAll') {
        if (foe.board.length >= 2) score = 9;
      } else if (kind === 'buff') {
        const ready = side.board.filter((m) => canAttackNow(state, side, m));
        if (ready.length > 0) { score = 8; target = { kind: 'minion', uid: ready[0].uid }; }
        else if (side.board.length > 0) { score = 5; target = { kind: 'minion', uid: side.board[0].uid }; }
      } else if (kind === 'summon') { if (side.board.length <= 4) score = 10; }
      else if (kind === 'rallyAll' || kind === 'shieldAll') {
        if (side.board.length >= 2) score = 7 + side.board.length * 2;
      } else if (kind === 'drain') { score = amount >= foe.hp ? 100 : 6; }
      else if (kind === 'healDraw') { if (side.hp <= side.maxHp - 6 || side.hand.length <= 3) score = 7; }
      else if (kind === 'draw') { if (side.hand.length <= 4) score = 7; }
      if (score >= 0 && (!best || score > best.score)) {
        best = { score, handUid: handCard.uid, target };
      }
    }
  }
  return best;
}

function aiBestAttack(state, side) {
  const foe = otherSide(state, side);
  const attackers = side.board.filter((m) => canAttackNow(state, side, m));
  if (attackers.length === 0) return null;
  const guards = guardsOf(foe);
  const faceDamage = attackers.reduce(
    (sum, m) => sum + effectiveAttack(state, side, m) * m.attacksLeft, 0);
  // Lethal: everything goes face (through Guards first if they exist).
  if (guards.length === 0 && faceDamage >= foe.hp) {
    const m = attackers[0];
    return { attackerUid: m.uid, target: { kind: 'hero', side: foe.key } };
  }
  if (guards.length > 0) {
    const guard = guards.slice().sort((a, b) => a.health - b.health)[0];
    // Smallest sufficient attacker, Venom first, never waste the big one.
    const sorted = attackers.slice().sort((a, b) =>
      effectiveAttack(state, side, a) - effectiveAttack(state, side, b));
    const venom = sorted.find((m) => m.keywords.includes('venom'));
    if (venom && !guard.aegisUp) return { attackerUid: venom.uid, target: { kind: 'minion', uid: guard.uid } };
    const sufficient = sorted.find((m) => effectiveAttack(state, side, m) >= guard.health && !guard.aegisUp);
    const chosen = sufficient || sorted[sorted.length - 1];
    return { attackerUid: chosen.uid, target: { kind: 'minion', uid: guard.uid } };
  }
  // Favourable trade: kill a bigger minion and live, or trade up evenly.
  for (const m of attackers) {
    const atk = effectiveAttack(state, side, m);
    const targets = foe.board.filter((t) => !t.veiled && !t.aegisUp
      && (atk >= t.health || m.keywords.includes('venom'))
      && minionValue(state, foe, t) > minionValue(state, side, m) * 0.8
      && effectiveAttack(state, foe, t) < m.health + 2);
    if (targets.length > 0) {
      targets.sort((a, b) => minionValue(state, foe, b) - minionValue(state, foe, a));
      return { attackerUid: m.uid, target: { kind: 'minion', uid: targets[0].uid } };
    }
  }
  // Otherwise race: smallest attacker first so buffs stay flexible.
  const m = attackers.slice().sort((a, b) =>
    effectiveAttack(state, side, a) - effectiveAttack(state, side, b))[0];
  return { attackerUid: m.uid, target: { kind: 'hero', side: foe.key } };
}

export function aiStep(state) {
  const side = state.enemy;
  if (state.over || state.active !== 'enemy') return 'done';
  const play = aiBestPlay(state, side);
  // Removal and lethal spells jump the queue; minions play before attacks
  // so Rally and Banner count, but a ready board attacks before a weak play.
  const readyAttackers = side.board.some((m) => canAttackNow(state, side, m));
  if (play && (play.score >= 12 || !readyAttackers)) {
    playCard(state, side, play.handUid, play.target);
    return 'acted';
  }
  const atk = aiBestAttack(state, side);
  if (atk) { attack(state, side, atk.attackerUid, atk.target); return 'acted'; }
  if (play) { playCard(state, side, play.handUid, play.target); return 'acted'; }
  if (!side.powerUsed && side.mana >= 2) {
    const foe = state.player;
    let target = null;
    if (side.power.kind === 'ping') {
      const killable = foe.board.filter((m) => !m.veiled && m.health <= side.power.amount && !m.aegisUp);
      if (killable.length > 0) target = { kind: 'minion', uid: killable[0].uid };
      else if (foe.hp <= side.power.amount) target = { kind: 'hero', side: foe.key };
      else if (side.mana >= 4) target = { kind: 'hero', side: foe.key };
      else return 'done';
    }
    if (side.power.kind === 'buffRandom' && side.board.length === 0) return 'done';
    if (side.power.kind === 'heal' && side.hp >= side.maxHp) return 'done';
    if (side.power.kind === 'freezeRandom' && foe.board.length === 0) return 'done';
    usePower(state, side, target);
    return 'acted';
  }
  return 'done';
}
