// LANTERNFALL card catalogue: six houses, 48 cards each, 288 unique cards.
// Every card is defined here by its house tables: a name built from the
// house's own nouns and titles, a cost, attack/health or a spell effect,
// a rarity, working keywords and a line of flavour. Generation is seeded
// and deterministic, so the collection is identical on every load.

export const KEYWORDS = {
  guard:    { name: 'Guard',    text: 'Enemies must attack this first.' },
  swift:    { name: 'Swift',    text: 'Can attack the turn it is played.' },
  venom:    { name: 'Venom',    text: 'Destroys any minion it damages.' },
  aegis:    { name: 'Aegis',    text: 'Ignores the first damage it takes.' },
  lifedrain:{ name: 'Lifedrain',text: 'Damage it deals heals your hero.' },
  fury:     { name: 'Fury',     text: 'Can attack twice each turn.' },
  veiled:   { name: 'Veiled',   text: 'Cannot be attacked or targeted until it attacks.' },
  thorns:   { name: 'Thorns',   text: 'Attackers take 2 damage.' },
  frenzy:   { name: 'Frenzy',   text: '+3 Attack while damaged.' },
  echo:     { name: 'Echo',     text: 'On death, summon a 2/2 Lantern Wisp with Swift.' },
  bloom:    { name: 'Bloom',    text: 'On play, heal your hero for 4.' },
  storm:    { name: 'Storm',    text: 'On play, deal 2 damage to a random enemy minion (or the hero if none).' },
  chill:    { name: 'Chill',    text: 'On play, freeze a random enemy minion.' },
  rally:    { name: 'Rally',    text: 'On play, your other minions get +1/+1.' },
  siphon:   { name: 'Siphon',   text: 'On play, drain 2 life from the enemy hero.' },
  ward:     { name: 'Ward',     text: 'Cannot be targeted by enemy spells.' },
  banner:   { name: 'Banner',   text: 'Your other minions have +1 Attack.' },
  rebirth:  { name: 'Rebirth',  text: 'The first time it dies, it returns with 1 Health, ready to fight.' },
};
export const KEYWORD_IDS = Object.keys(KEYWORDS);

export const RARITIES = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_GEM = { common: '#b8c4ce', rare: '#4da3ff', epic: '#c86bff', legendary: '#ffb52e' };

// House icon paths, drawn in a 100x100 box, one unmistakable shape each.
export const HOUSES = [
  {
    id: 'ember', name: 'Ember', epithet: 'Keepers of the First Flame',
    color: '#e2492f', deep: '#5c1408', glow: '#ff9a3c', ink: '#ffe9d6',
    motto: 'We do not fear the dark. We invoice it.',
    icon: 'M50 6 C60 26 78 34 78 56 A28 28 0 1 1 22 56 C22 38 34 30 40 16 C44 26 48 30 52 32 C50 22 49 14 50 6 Z',
    pattern: 'rays',
    power: { name: 'Kindle', text: 'Deal 1 damage to any target.', kind: 'ping', amount: 1 },
    favoured: ['swift', 'storm', 'frenzy', 'fury', 'siphon', 'venom'],
    nouns: ['Cinder Fox', 'Ash Hound', 'Coal Sprite', 'Ember Knight', 'Kiln Golem', 'Spark Duelist',
      'Flame Herald', 'Pyre Dancer', 'Soot Raven', 'Magma Brute', 'Torchbearer', 'Furnace Imp',
      'Brand Archer', 'Wildfire Mare', 'Charcoal Sage', 'Lantern Warden'],
    titles: ['of the Low Hearth', 'the Ash Runner', 'Keeper of Coals'],
    spells: ['Cinder Verdict', 'Kindled Wrath', 'Ashen Rain', 'Hearthfire Blessing', 'Coalstorm',
      'Brand of Ruin', 'Ember Tithe', 'Furnace Breath', 'Spark of Courage', 'Pyre Litany',
      'Wildfire Edict', 'The Long Burning'],
    flavour: ['She lit her sword from the hearth and never put it out.',
      'The Ember tithe is paid in warmth, or in full.',
      'Every coal remembers being a tree that argued.',
      'Do not blow on it. It takes that personally.',
      'The first lantern was a warning, not a welcome.',
      'Ash is just fire that has finished its sentence.',
      'He carries the flame uphill, against the wind, on principle.',
      'Warmth is a debt the night always collects.'],
  },
  {
    id: 'tide', name: 'Tide', epithet: 'Listeners at the Drowned Bell',
    color: '#1f7fc1', deep: '#07304d', glow: '#4fd8e8', ink: '#dcf4ff',
    motto: 'The sea keeps every promise, eventually, wet.',
    icon: 'M8 62 C22 44 36 44 50 62 C64 80 78 80 92 62 L92 78 C78 94 64 94 50 78 C36 62 22 62 8 78 Z M50 10 C58 24 66 32 66 42 A16 16 0 1 1 34 42 C34 32 42 24 50 10 Z',
    pattern: 'waves',
    power: { name: 'Undertow', text: 'Freeze a random enemy minion.', kind: 'freezeRandom', amount: 1 },
    favoured: ['chill', 'ward', 'echo', 'veiled', 'bloom', 'aegis'],
    nouns: ['Tide Caller', 'Brine Witch', 'Harbour Seal', 'Drowned Bellringer', 'Foam Runner',
      'Kelp Knight', 'Moonpool Oracle', 'Gull Captain', 'Reef Golem', 'Pearl Diver',
      'Salt Revenant', 'Current Dancer', 'Lantern Fisher', 'Storm Petrel', 'Deep Cartographer',
      'Brackish Herald'],
    titles: ['of the Low Water', 'the Bell Listener', 'Keeper of Currents'],
    spells: ['Undertow', 'Moonpool Insight', 'Brine Blessing', 'The Drowned Bell', 'Salt Ward',
      'Foam and Fury', 'Tidal Tithe', 'Pearl of Foresight', 'Kelp Snare', 'Harbour Lights',
      'Deepwater Edict', 'What the Sea Returns'],
    flavour: ['The bell under the harbour rings for ships that have not sunk yet.',
      'She reads the tide the way others read apologies.',
      'Salt preserves everything except grudges. Those it pickles.',
      'Every lantern on the pier is a debt to a drowned keeper.',
      'The sea does not forgive. It files.',
      'He maps currents that only exist on Tuesdays.',
      'Foam is the sea applauding itself.',
      'Hold your breath. The deep is listening back.'],
  },
  {
    id: 'thorn', name: 'Thorn', epithet: 'Wardens of the Briar Court',
    color: '#3f9e4d', deep: '#123d1a', glow: '#a8e063', ink: '#e6ffd9',
    motto: 'Grow slow. Prick fast.',
    icon: 'M50 4 C54 30 54 56 50 96 C46 56 46 30 50 4 Z M50 34 C34 26 22 14 18 2 C34 4 46 14 50 34 Z M50 52 C66 44 78 32 82 20 C66 22 54 32 50 52 Z',
    pattern: 'vines',
    power: { name: 'Photosynthesise', text: 'Heal your hero for 2.', kind: 'heal', amount: 2 },
    favoured: ['thorns', 'bloom', 'guard', 'rally', 'banner', 'rebirth'],
    nouns: ['Briar Knight', 'Moss Golem', 'Thorn Archer', 'Hedge Witch', 'Sapling Giant',
      'Bee Keeper', 'Root Singer', 'Fern Duelist', 'Acorn Squire', 'Bramble Bear',
      'Pollen Sprite', 'Oak Herald', 'Vine Dancer', 'Mushroom Sage', 'Hollow Stag',
      'Lantern Gardener'],
    titles: ['of the Briar Court', 'the Slow Green', 'Keeper of Roots'],
    spells: ['Briar Verdict', 'Bloom Tithe', 'Root Snare', 'Pollen Blessing', 'The Hedge Wakes',
      'Sap and Stone', 'Thorn Litany', 'Acorn Promise', 'Fern Ward', 'Mosslight',
      'Verdant Edict', 'What Roots Remember'],
    flavour: ['The Briar Court holds session whenever it rains.',
      'He planted his sword. It is doing very well.',
      'Every thorn is a fence that learned ambition.',
      'The hedge does not keep things out. It keeps them in.',
      'She counts rings on trees and debts on people.',
      'Bees are just flowers with opinions and weapons.',
      'Grow toward the light. Prick toward the rest.',
      'The oldest oak remembers the first lantern. It was rude.'],
  },
  {
    id: 'gloom', name: 'Gloom', epithet: 'Auditors of the Unlit Ledger',
    color: '#7b3fc9', deep: '#2a0f4d', glow: '#c86bff', ink: '#f0e2ff',
    motto: 'Every shadow is an account. We collect.',
    icon: 'M64 8 A40 40 0 1 0 64 92 A32 32 0 1 1 64 8 Z M74 22 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z',
    pattern: 'stars',
    power: { name: 'Audit', text: 'Drain 1 life from the enemy hero.', kind: 'drain', amount: 1 },
    favoured: ['veiled', 'siphon', 'venom', 'echo', 'lifedrain', 'ward'],
    nouns: ['Ledger Wraith', 'Candle Thief', 'Umbral Duelist', 'Night Auditor', 'Gloam Bat',
      'Velvet Assassin', 'Dusk Herald', 'Mirror Shade', 'Crypt Lantern', 'Whisper Broker',
      'Omen Raven', 'Sable Knight', 'Dream Taxman', 'Hollow Confessor', 'Ink Revenant',
      'Lantern Extinguisher'],
    titles: ['of the Unlit Ledger', 'the Quiet Account', 'Keeper of Shadows'],
    spells: ['Umbral Verdict', 'Candle Tithe', 'Whisper Campaign', 'The Ledger Opens', 'Sable Ward',
      'Dream Tax', 'Gloam Litany', 'Mirror Snare', 'Omen of Debts', 'Velvet Blessing',
      'Nocturne Edict', 'What the Dark Is Owed'],
    flavour: ['The ledger balances. The candles do not.',
      'She audits dreams and finds most of them underdeclared.',
      'A shadow is just light that owes somebody money.',
      'He extinguishes lanterns professionally and apologises beautifully.',
      'The Gloom do not steal. They repossess.',
      'Every whisper in the Vale is taxed at source.',
      'Darkness is not empty. It is itemised.',
      'Sign here. The ink is already yours.'],
  },
  {
    id: 'dawn', name: 'Dawn', epithet: 'Heralds of the Returning Sun',
    color: '#d99a16', deep: '#5c3d05', glow: '#ffd94d', ink: '#fff6da',
    motto: 'Night is a rumour. We bring receipts.',
    icon: 'M50 14 A22 22 0 1 1 50 58 A22 22 0 1 1 50 14 Z M50 2 l5 12 h-10 Z M50 98 l-5 -12 h10 Z M2 50 l12 -5 v10 Z M98 50 l-12 5 v-10 Z M16 16 l11 6 -7 7 Z M84 84 l-11 -6 7 -7 Z M84 16 l-6 11 -7 -7 Z M16 84 l6 -11 7 7 Z',
    pattern: 'rays',
    power: { name: 'First Light', text: 'Give a friendly minion +1/+1.', kind: 'buffRandom', amount: 1 },
    favoured: ['aegis', 'guard', 'rally', 'banner', 'lifedrain', 'rebirth'],
    nouns: ['Dawn Herald', 'Sunrise Knight', 'Gilded Squire', 'Rooster Captain', 'Morning Oracle',
      'Halo Smith', 'Daybreak Archer', 'Golden Stag', 'Bell of Morning', 'Radiant Warden',
      'Firstlight Duelist', 'Amber Golem', 'Choir of Sparrows', 'Sunpool Sage', 'Banner of Noon',
      'Lantern Saint'],
    titles: ['of the Returning Sun', 'the First Bell', 'Keeper of Mornings'],
    spells: ['Daybreak Verdict', 'Firstlight Blessing', 'Golden Tithe', 'The Sun Returns', 'Halo Ward',
      'Choir of Sparrows', 'Noon Litany', 'Amber Promise', 'Radiant Snare', 'Morning Edict',
      'Banner of Noon', 'What Dawn Forgives'],
    flavour: ['The Dawn heralds arrive before the sun, to warm up the crowd.',
      'He polished his armour until the night gave up.',
      'Every sunrise is a rematch the dark keeps losing.',
      'She rings the first bell whether or not anyone slept.',
      'Gold is just sunlight that agreed to stay.',
      'The rooster captain accepts no surrenders before breakfast.',
      'Hope, in the Vale, is a municipal service.',
      'Stand where the light can find you.'],
  },
  {
    id: 'rime', name: 'Rime', epithet: 'Scribes of the Frozen Archive',
    color: '#2fa8b8', deep: '#0b3d47', glow: '#aef2ff', ink: '#e2fbff',
    motto: 'We write it in ice. It keeps.',
    icon: 'M50 4 L56 34 L84 16 L62 42 L94 44 L64 54 L86 78 L58 62 L54 96 L46 62 L18 78 L40 54 L10 44 L42 42 L20 16 L48 34 Z',
    pattern: 'shards',
    power: { name: 'Frostbite', text: 'Deal 1 damage to a random enemy minion.', kind: 'pingRandomMinion', amount: 1 },
    favoured: ['chill', 'aegis', 'ward', 'guard', 'echo', 'thorns'],
    nouns: ['Rime Scribe', 'Frost Knight', 'Glacier Golem', 'Snow Archivist', 'Icicle Duelist',
      'Winter Herald', 'Frozen Oracle', 'Hail Archer', 'Permafrost Bear', 'Crystal Warden',
      'Blizzard Dancer', 'Aurora Keeper', 'Sleet Revenant', 'Ice Lantern', 'Thaw Prophet',
      'Lantern of Hoarfrost'],
    titles: ['of the Frozen Archive', 'the Long Winter', 'Keeper of Records'],
    spells: ['Rime Verdict', 'Frozen Tithe', 'Archive of Snow', 'The Long Winter', 'Crystal Ward',
      'Hail Litany', 'Aurora Blessing', 'Permafrost Snare', 'Sleet Edict', 'Thaw Promise',
      'Hoarfrost Ward', 'What Ice Remembers'],
    flavour: ['The archive keeps every duel ever fought, at minus ten.',
      'She writes in ice because ink argues back.',
      'A glacier is a library that moves at the speed of law.',
      'He thawed once, in 1140. He does not discuss it.',
      'Snow records every footprint and forgives none of them.',
      'The Rime lanterns burn blue and judge silently.',
      'Winter is not coming. Winter is filing.',
      'Cold is just heat that has read the rules.'],
  },
];

export function houseById(id) { return HOUSES.find((h) => h.id === id); }

// Small deterministic PRNG so the catalogue never changes between loads.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPELL_KINDS = [
  { kind: 'damage', label: (n) => `Deal ${n} damage to any target.` },
  { kind: 'damageAll', label: (n) => `Deal ${Math.max(1, n - 2)} damage to all enemy minions.` },
  { kind: 'healDraw', label: (n) => `Heal your hero for ${n}. Draw a card.` },
  { kind: 'buff', label: (n) => `Give a friendly minion +${Math.ceil(n / 2)}/+${Math.ceil(n / 2)}.` },
  { kind: 'freezeAll', label: () => 'Freeze all enemy minions.' },
  { kind: 'summon', label: (n) => `Summon two ${Math.ceil(n / 2)}/${Math.ceil(n / 2)} Lantern Wisps.` },
  { kind: 'drain', label: (n) => `Drain ${Math.max(2, n - 1)} life from the enemy hero.` },
  { kind: 'draw', label: (n) => `Draw ${n >= 6 ? 3 : 2} cards.` },
  { kind: 'destroy', label: () => 'Destroy a minion.' },
  { kind: 'shieldAll', label: () => 'Give your minions Aegis and +0/+2.' },
  { kind: 'damage', label: (n) => `Deal ${n} damage to any target.` },
  { kind: 'rallyAll', label: () => 'Give your minions +2/+2.' },
];

function rarityForIndex(i) {
  if (i < 24) return 'common';
  if (i < 36) return 'rare';
  if (i < 44) return 'epic';
  return 'legendary';
}

function costFor(rarity, i, rnd) {
  const band = { common: [1, 4], rare: [3, 6], epic: [5, 8], legendary: [7, 9] }[rarity];
  return band[0] + Math.floor(rnd() * (band[1] - band[0] + 1)) + (i % 7 === 0 ? 0 : 0);
}

function pickKeywords(house, rarity, i, rnd) {
  const wanted = rarity === 'common' ? (rnd() < 0.55 ? 1 : 0)
    : rarity === 'rare' ? 1
    : rarity === 'epic' ? (rnd() < 0.6 ? 2 : 1) : 2;
  const out = [];
  let guard = 0;
  while (out.length < wanted && guard < 40) {
    guard += 1;
    // Mostly house-favoured keywords, sometimes any of the eighteen, so
    // every keyword in the game shows up across the catalogue.
    const pool = rnd() < 0.72 ? house.favoured : KEYWORD_IDS;
    const kw = pool[Math.floor(rnd() * pool.length)];
    if (!out.includes(kw)) out.push(kw);
  }
  if (rarity === 'legendary' && i % 2 === 0 && !out.includes('rebirth') && house.id !== 'ember') {
    out[1] = 'rebirth';
  }
  return out;
}

function buildHouseCards(house, houseIndex) {
  const cards = [];
  let minionCount = 0;
  let spellCount = 0;
  for (let i = 0; i < 48; i += 1) {
    const rnd = mulberry32(houseIndex * 100003 + i * 9176 + 41);
    const rarity = rarityForIndex(i);
    const cost = Math.min(9, costFor(rarity, i, rnd));
    const isSpell = i % 4 === 3;
    const id = `${house.id}-${String(i + 1).padStart(2, '0')}`;
    const flavour = house.flavour[i % house.flavour.length];
    if (isSpell) {
      const spec = SPELL_KINDS[spellCount % SPELL_KINDS.length];
      const amount = cost + (rarity === 'legendary' ? 3 : rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0);
      cards.push({
        id, house: house.id, type: 'spell', rarity, cost,
        name: house.spells[spellCount],
        attack: 0, health: 0, keywords: [],
        effect: { kind: spec.kind, amount },
        text: spec.label(amount),
        flavour, seed: houseIndex * 1000 + i,
      });
      spellCount += 1;
    } else {
      const noun = house.nouns[minionCount % 16];
      const title = house.titles[Math.floor(minionCount / 16) % 3];
      const keywords = pickKeywords(house, rarity, i, rnd);
      const budget = cost * 2 + (rarity === 'legendary' ? 4 : rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0)
        - keywords.length;
      let attack = Math.max(1, Math.round(budget * (0.38 + rnd() * 0.3)));
      let health = Math.max(1, budget - attack);
      if (keywords.includes('guard')) { attack = Math.max(1, attack - 1); health += 2; }
      if (keywords.includes('swift') || keywords.includes('fury')) health = Math.max(1, health - 1);
      if (keywords.includes('venom')) attack = Math.min(attack, 3);
      const text = keywords.map((k) => KEYWORDS[k].name).join(' · ') || 'A steadfast lantern-bearer.';
      cards.push({
        id, house: house.id, type: 'minion', rarity, cost,
        name: `${noun}, ${title}`,
        attack, health, keywords,
        effect: null, text, flavour,
        seed: houseIndex * 1000 + i,
      });
      minionCount += 1;
    }
  }
  return cards;
}

export const ALL_CARDS = HOUSES.flatMap((house, idx) => buildHouseCards(house, idx));
export const CARD_BY_ID = new Map(ALL_CARDS.map((c) => [c.id, c]));

export function cardsOfHouse(houseId) {
  return ALL_CARDS.filter((c) => c.house === houseId);
}

// A ready-to-play 20-card deck for a house: a spread of costs, the house's
// best commons and rares, one epic, and its signature legendary.
export function starterDeck(houseId) {
  const pool = cardsOfHouse(houseId).slice()
    .sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id));
  const deck = [];
  const take = (pred, n) => {
    for (const card of pool) {
      if (deck.length >= 20 || n <= 0) break;
      if (pred(card) && !deck.includes(card.id)) { deck.push(card.id); n -= 1; }
    }
  };
  take((c) => c.cost <= 2, 6);
  take((c) => c.cost === 3 || c.cost === 4, 7);
  take((c) => c.cost === 5 || c.cost === 6, 4);
  take((c) => c.rarity === 'epic', 2);
  take((c) => c.rarity === 'legendary', 1);
  take(() => true, 20);
  return deck.slice(0, 20);
}
