// The wardrobe catalog: every piece of clothing and gear a person in the game can have. Data only.
// A person is about 20 px tall, so an item exists here only if it shows as a shape or a colour at that
// size: belts, socks-as-items, watches, keychains, earbuds and chargers were left out on purpose (see
// docs/WARDROBE.md). Pieces that look the same at this size were merged into one item with colourways.
//
// Fields:
//   slot   top | outer | bottom | shoes | head | eyes | ears | neck | arms | legs | bag | held
//   base   how the piece maps onto the classic look fields, so the plain puppet still draws something
//          sensible: top type (tee/tank/shirt/hoodie/none/bikini/jersey), bottom type (shorts/pants/
//          skirt), legacy hat / glasses / item
//   sleeves (tops, outers)  none | short | elbow | long | rolled
//   len    (bottoms) where the leg ends, in leg units: 0..1 hip->knee, 1..2 knee->ankle
//   w      (bottoms) leg width in px [thigh, shin] (the plain puppet: 4, 3)
//   c      colour sources, one per colour index: 'M' the outfit's main colour, 'M2' a second main, 'N' a
//          neutral, 'A' the accent, 'T' / 'T2' team colour and trim, 'same' the top's colour (matching
//          sets), a list name from colors.js (denim, khaki ...), 'print:<name>' a whole print
//   sex    weight multipliers { m, f } (0 = never)
//   hood   the garment has a hood (the 'hood' headwear needs one)
//   set    (bottoms) can match the top as a set (sweatsuit, tracksuit, scrubs, kit)
//   label  what it's called (docs, lookbook, inspector)

const T = (label, base, sleeves, c, x = {}) => ({ slot: 'top', label, base: { top: base }, sleeves, c, ...x });
const O = (label, sleeves, c, x = {}) => ({ slot: 'outer', label, sleeves, c, ...x });
const B = (label, base, len, w, c, x = {}) => ({ slot: 'bottom', label, base: { bottom: base }, len, w, c, ...x });
const S = (label, c, x = {}) => ({ slot: 'shoes', label, c, ...x });
const H = (label, c, x = {}) => ({ slot: 'head', label, c, ...x });
const X = (slot, label, c, x = {}) => ({ slot, label, c, ...x });

export const ITEMS = {
  // ---------------------------------------------------------------- tops
  tee: T('tee', 'tee', 'short', ['M']),
  boxyTee: T('boxy heavyweight tee', 'tee', 'elbow', ['M'], { grow: 1 }),
  cropTop: T('cropped tee / crewneck', 'tee', 'short', ['M'], { sex: { m: 0.05, f: 1 }, crop: true }),
  graphicTee: T('graphic tee (vintage print)', 'tee', 'short', ['print:graphic']),
  airbrushTee: T('airbrushed tee', 'tee', 'short', ['N', 'print:airbrush'], { grow: 1 }),
  longSleeve: T('long-sleeve / thermal', 'hoodie', 'long', ['M']),
  tank: T('tank top', 'tank', 'none', ['M', 'N']),
  jersey: T('mesh basketball jersey', 'jersey', 'none', ['T', 'T2'], { number: 0.7 }),
  soccerKit: T('soccer kit', 'tee', 'short', ['T', 'T2'], { number: 0.6 }),
  sleevelessHoodie: T('sleeveless hoodie', 'tank', 'none', ['M', 'N'], { hood: true }),
  hoodie: T('oversized hoodie', 'hoodie', 'long', ['M'], { hood: true, grow: 1 }),
  zipHoodie: T('zip hoodie', 'hoodie', 'long', ['M', 'N'], { hood: true }),
  crewneck: T('crewneck sweatshirt', 'hoodie', 'long', ['M']),
  campShirt: T('camp-collar shirt', 'shirt', 'short', ['print:tropical'], { solid: 0.45 }),
  guayabera: T('guayabera', 'shirt', 'short', ['cream'], { sex: { m: 1, f: 0.2 } }),
  buttonUp: T('button-up, sleeves rolled', 'shirt', 'rolled', ['M', 'N']),
  polo: T('polo', 'tee', 'short', ['M', 'N']),
  scrubsTop: T('scrubs top', 'tee', 'short', ['scrubs']),
  sportsBra: T('sports bra', 'bikini', 'none', ['M', 'N'], { sex: { m: 0, f: 1 } }),
  bikiniTop: T('bikini top', 'bikini', 'none', ['M'], { sex: { m: 0, f: 1 } }),
  shirtless: T('no shirt', 'none', 'none', ['skinTone'], { sex: { m: 1, f: 0 } }),

  // ---------------------------------------------------------------- outer layers (over the top)
  overshirt: O('open overshirt (flannel / linen)', 'long', ['print:plaid'], { solid: 0.35 }),
  waistShirt: O('flannel tied around the waist', null, ['print:plaid'], { waist: true }),
  windbreaker: O('colour-block windbreaker', 'long', ['M', 'A', 'N'], { hood: true }),
  trackJacket: O('track jacket', 'long', ['M', 'N']),
  varsityJacket: O('varsity jacket', 'long', ['T', 'cream', 'T2']),
  jacket: O('jacket (denim / coach / nylon)', 'long', ['denim'], { alt: ['black', 'navy', 'olive', 'khaki'] }),
  pufferVest: O('puffer vest', null, ['M', 'N'], { grow: 1 }),
  fleece: O('zip fleece', 'long', ['earth', 'N']),
  hiVis: O('hi-vis vest', null, ['hivis', 'silver']),

  // ---------------------------------------------------------------- bottoms
  meshShorts: B('mesh basketball shorts', 'shorts', 0.95, [6, 0], ['M', 'A'], { set: true, stripe: true }),
  runShorts: B('running split shorts', 'shorts', 0.5, [5, 0], ['M', 'N']),
  chinoShorts: B('chino shorts', 'shorts', 0.9, [6, 0], ['khaki']),
  cargoShorts: B('cargo shorts', 'shorts', 1.15, [6, 4], ['khaki'], { alt: ['olive', 'heather', 'black'], pocket: true }),
  jorts: B('jorts', 'shorts', 1.3, [6, 5], ['denim']),
  cutoffs: B('denim cutoffs', 'shorts', 0.45, [5, 0], ['denim'], { fray: true }),
  swimTrunks: B('swim trunks', 'shorts', 0.75, [6, 0], ['miami', 'print:tropical']),
  bikeShorts: B('bike shorts', 'shorts', 0.75, [4, 0], ['black'], { sex: { m: 0.08, f: 1 } }),
  skirt: B('skirt', 'skirt', 0.5, [7, 0], ['M'], { sex: { m: 0, f: 1 } }),
  tennisSkirt: B('tennis skirt', 'skirt', 0.4, [7, 0], ['white'], { sex: { m: 0, f: 1 }, pleats: true }),
  jeans: B('jeans', 'pants', 2, [4, 3], ['denim'], { alt: ['denimBlack'] }),
  baggyJeans: B('baggy jeans', 'pants', 2, [5, 5], ['denim'], { stack: true, alt: ['denimBlack'] }),
  cargoPants: B('cargo pants', 'pants', 2, [5, 5], ['olive'], { alt: ['khaki', 'black', 'heather', 'print:camo'], pocket: true, stack: true }),
  parachutePants: B('parachute pants', 'pants', 2, [6, 5], ['M'], { cinch: true, sheen: true }),
  workPants: B('double-knee work pants (carpenter)', 'pants', 2, [5, 4], ['khaki'], { alt: ['brown', 'black', 'denim'], knee: true }),
  sweatpants: B('stacked sweatpants', 'pants', 2, [5, 4], ['heather'], { set: true, stack: true }),
  joggers: B('joggers', 'pants', 2, [5, 3], ['heather'], { set: true, cuff: true }),
  trackPants: B('track / tearaway pants', 'pants', 2, [5, 4], ['M', 'white'], { set: true, stripe: true }),
  linenPants: B('linen trousers', 'pants', 1.85, [5, 4], ['cream'], { alt: ['khaki', 'white'] }),
  leggings: B('leggings', 'pants', 2, [4, 3], ['black'], { sex: { m: 0.05, f: 1 }, alt: ['M'] }),
  slacks: B('slacks / chinos', 'pants', 2, [4, 3], ['navy'], { alt: ['khaki', 'black', 'heather'] }),
  scrubsPants: B('scrubs pants', 'pants', 2, [4, 4], ['same'], { set: true }),
  bikiniBottom: B('bikini bottom', 'shorts', 0.3, [5, 0], ['same'], { sex: { m: 0, f: 1 } }),

  // ---------------------------------------------------------------- shoes  [body, accent]
  sneakers: S('low sneakers (runners, skate shoes, slip-ons)', ['white', 'A']),
  chunkySneakers: S('chunky sneakers', ['white', 'A'], { chunky: true }),
  hiTops: S('high-top basketball sneakers', ['M', 'white'], { high: true }),
  slides: S('slides', ['black', 'white'], { open: 'slide' }),
  sandals: S('sandals (fisherman / flip-flops)', ['brown'], { open: 'strap' }),
  clogs: S('foam clogs', ['miami'], { clog: true }),
  boots: S('work / hiking boots', ['khaki', 'brown'], { high: true, boot: true, alt: ['brown'] }),
  loafers: S('loafers', ['brown', 'black'], { flat: true }),
  barefoot: S('barefoot', [], { bare: true }),

  // ---------------------------------------------------------------- head
  cap: H('cap (snapback / fitted)', ['M', 'N']),
  capBack: H('cap, worn backwards', ['M', 'N'], { dir: 'back' }),
  capSide: H('cap, brim to the side', ['A', 'N'], { dir: 'side' }),
  trucker: H('mesh trucker hat', ['white', 'M']),
  bucket: H('bucket hat', ['cream'], { alt: ['khaki', 'M', 'black'] }),
  beanie: H('beanie', ['M'], { hideHair: true }),
  fisherBeanie: H('fisherman beanie', ['A']),
  visor: H('visor', ['white', 'M']),
  durag: H('durag', ['M'], { hideHair: true, sheen: true }),
  bandana: H('bandana', ['A', 'white'], { hideHair: true }),
  headband: H('headband', ['white'], { alt: ['A', 'M', 'black'] }),
  sunHat: H('straw sun hat', ['straw', 'M']),
  panama: H('panama / fedora', ['cream', 'black']),
  helmet: H('helmet', ['M', 'black'], { hideHair: true }),
  hood: H('hood up', ['same'], { hideHair: true, needsHood: true }),
  shadesUp: H('shades pushed up on the head', ['lens', 'black']),

  // ---------------------------------------------------------------- eyes / ears / neck
  shades: X('eyes', 'shades (tinted)', ['lens']),
  sportShades: X('eyes', 'wraparound sport shades', ['lensLoud', 'black']),
  glasses: X('eyes', 'clear glasses', ['black']),
  headphones: X('ears', 'over-ear headphones', ['black', 'A']),
  headphonesNeck: X('ears', 'headphones around the neck', ['black', 'A'], { neck: true }),
  retroPhones: X('ears', 'retro wired headphones', ['silver', 'A']),
  chain: X('neck', 'gold chain', ['gold']),
  lanyard: X('neck', 'lanyard with a badge', ['A', 'white']),

  // ---------------------------------------------------------------- arm and leg gear
  wristbands: X('arms', 'wristbands / sweatbands', ['white'], { alt: ['A', 'black', 'M'] }),
  armSleeve: X('arms', 'compression arm sleeve', ['black'], { alt: ['white', 'A'] }),
  compression: X('arms', 'compression undershirt (sleeves)', ['black'], { alt: ['white', 'heather'] }),
  kneeBrace: X('legs', 'knee brace', ['black'], { alt: ['heather'] }),
  kneePads: X('legs', 'knee pads', ['black'], { alt: ['white'] }),
  legSleeve: X('legs', 'leg sleeve (one leg)', ['black'], { alt: ['white', 'A'] }),
  tights: X('legs', 'compression tights under shorts', ['black'], { alt: ['white'] }),

  // ---------------------------------------------------------------- bags
  backpack: X('bag', 'backpack', ['M', 'N']),
  miniBackpack: X('bag', 'mini backpack', ['A', 'N'], { size: 'mini' }),
  oneStrap: X('bag', 'backpack on one shoulder', ['M', 'N'], { oneStrap: true }),
  hikingPack: X('bag', 'hiking pack', ['earth', 'A'], { size: 'big' }),
  gymSack: X('bag', 'drawstring gym sack', ['M', 'white']),
  sling: X('bag', 'crossbody sling bag', ['black', 'A']),
  chestSling: X('bag', 'sling worn on the chest', ['black', 'A'], { chest: true }),
  messenger: X('bag', 'messenger bag', ['khaki', 'brown']),
  tote: X('bag', 'canvas tote', ['cream', 'A']),
  fannyPack: X('bag', 'fanny pack / waist pack', ['A', 'black']),
  duffel: X('bag', 'duffel bag', ['black', 'A'], { alt: ['T', 'M'] }),

  // ---------------------------------------------------------------- carried (one hand)
  phone: X('held', 'phone', [], { item: 'phone' }),
  cup: X('held', 'cup (smoothie / cafecito)', [], { item: 'cup' }),
  camera: X('held', 'camera', [], { item: 'camera' }),
  towel: X('held', 'towel over the shoulder', [], { item: 'towel' }),
  surfboard: X('held', 'surf / boogie board', [], { item: 'board' }),
  bottle: X('held', 'insulated water bottle', ['miami', 'white'], { item: 'bottle' }),
  speaker: X('held', 'bluetooth speaker', ['black', 'A'], { item: 'speaker' }),
  umbrella: X('held', 'umbrella', ['M', 'white'], { item: 'umbrella' }),
  cooler: X('held', 'cooler', ['miami', 'white'], { item: 'cooler' }),
  chair: X('held', 'folding chair', ['A', 'silver'], { item: 'chair' }),
  gimbal: X('held', 'phone on a gimbal', ['black'], { item: 'gimbal' }),
  clipboard: X('held', 'clipboard', ['brown', 'white'], { item: 'clipboard' }),
  takeout: X('held', 'takeout bag', ['white', 'A'], { item: 'takeout' }),
  skateboard: X('held', 'skateboard under the arm', ['A', 'black'], { item: 'skateboard' }),
};
for (const [id, it] of Object.entries(ITEMS)) it.id = id;

export const SLOTS = ['top', 'outer', 'bottom', 'shoes', 'head', 'eyes', 'ears', 'neck', 'arms', 'legs', 'bag', 'held'];
export const LEGACY_ITEMS = ['phone', 'cup', 'camera', 'towel', 'board', 'bag'];     // drawn by draw-player.js itemPart

// left out on purpose (docs/WARDROBE.md): reads as nothing (or as something else) on a 20 px person
export const DROPPED = {
  'crew socks / leg warmers (as items)': 'the lower shin already shows the sock colour: socks stay a colour (white crew socks with slides still read)',
  'belts (braided, web, studded)': 'the torso covers the waist',
  'carabiners, belt-loop keychains': 'invisible',
  'digital watches, wrist cuffs': '1 px',
  earbuds: 'invisible',
  'portable chargers': 'invisible',
  'disposable cameras': 'reads as a phone',
};
// merged: one item, the difference lives in its colourways (docs/WARDROBE.md)
export const MERGED = {
  'fitted hat': 'cap', 'tearaway pants': 'trackPants', 'carpenter jeans': 'workPants', 'pleated chino shorts': 'chinoShorts',
  'ribbed tank': 'tank', 'thermal long-sleeve': 'longSleeve', 'coach jacket': 'jacket', 'denim jacket': 'jacket',
  'cropped puffer vest': 'pufferVest', 'waist pack': 'fannyPack', 'tactical chest rig': 'chestSling',
  'skate shoes / mesh runners / canvas slip-ons': 'sneakers', 'suede loafers': 'loafers', 'fisherman sandals': 'sandals',
  'tinted rectangular shades': 'shades', 'rain shell': 'windbreaker (+ hood)', 'Hawaiian shirt': 'campShirt',
};
