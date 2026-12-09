// Fits: what each kind of person wears. A fit is a weighted list per slot (catalog ids, 'none' = nothing
// in that slot) plus colour rules. Data only; dress.js rolls them, seeded. Which fit a person gets comes
// from who they are (fitWeights below): their life, their pathway, their personality, why they came, the
// map. Slots a fit leaves out are empty.
//   tone   the outfit's colours: miami | loud | muted | earth | neutral (colors.js paletteFor)
//   loud   personality can push the tone loud / muted (0 = never: crews wear black whatever they're like)
//   match  chance the top and the bottom are a matching set (when both can be: sweatsuit, tracksuit ...)
//   colors fixed palettes for this fit (main / neutral / accent lists), over the tone's

export const FITS = {
  // ---------------------------------------------------------------- people who came to hoop
  hooper: {
    label: 'hooper', tone: 'miami', loud: 1, match: 0.12,
    top: { tank: 4, tee: 3, boxyTee: 2.5, jersey: 3, sleevelessHoodie: 1.5, graphicTee: 1, longSleeve: 0.4, hoodie: 0.5, sportsBra: 0.6, shirtless: 0.25 },
    bottom: { meshShorts: 12, runShorts: 0.6, sweatpants: 0.5, joggers: 0.5, trackPants: 0.3, bikeShorts: 0.6 },
    shoes: { hiTops: 6, sneakers: 4, chunkySneakers: 0.8 },
    socks: { white: 7, black: 2, none: 2 },
    head: { none: 10, headband: 2.5, capBack: 1.5, cap: 0.8, durag: 1.5 },
    ears: { none: 12, headphonesNeck: 1, headphones: 0.4 },
    neck: { none: 12, chain: 0.6 },
    arms: { none: 8, wristbands: 2, armSleeve: 1.5, compression: 0.5 },
    legs: { none: 10, tights: 1, legSleeve: 0.6, kneePads: 0.3 },
    bag: { none: 6, duffel: 1.5, gymSack: 1.5, backpack: 1.2, oneStrap: 0.6 },
    held: { none: 6, bottle: 2, phone: 0.4 },
  },
  streetballer: {
    label: 'streetballer', tone: 'loud', loud: 1, match: 0.3,
    top: { sleevelessHoodie: 3, tank: 3, jersey: 2.5, airbrushTee: 1.5, boxyTee: 1.5, hoodie: 0.6, shirtless: 0.6 },
    bottom: { meshShorts: 10, sweatpants: 1, joggers: 0.8 },
    shoes: { hiTops: 6, chunkySneakers: 1.5, sneakers: 1.5 },
    socks: { white: 5, black: 3, none: 1 },
    head: { durag: 4, headband: 3, capBack: 2, none: 3, bandana: 0.8, capSide: 0.5 },
    eyes: { none: 10, sportShades: 0.6 },
    ears: { none: 8, headphonesNeck: 1.5, headphones: 0.6 },
    neck: { none: 3, chain: 2.5 },
    arms: { none: 3, armSleeve: 3, wristbands: 2.5, compression: 1 },
    legs: { none: 6, legSleeve: 2, tights: 1.5 },
    bag: { none: 5, duffel: 1.5, sling: 1.5 },
    held: { none: 5, speaker: 1, bottle: 1.5, phone: 0.6 },
  },
  tryhard: {
    label: 'tryhard / prospect', tone: 'neutral', loud: 0.4, match: 0.25,
    colors: { main: ['#1f2030', '#f5f3ee', '#9a9aa6', '#22305a', '#b8202e', '#2f5fd0'] },
    top: { jersey: 3, tank: 2, tee: 2, longSleeve: 1.5, sleevelessHoodie: 1 },
    bottom: { meshShorts: 12, runShorts: 0.5 },
    shoes: { hiTops: 8, sneakers: 2 },
    socks: { white: 6, black: 4 },
    head: { none: 6, headband: 4, capBack: 0.6 },
    arms: { compression: 3, armSleeve: 3, wristbands: 2, none: 1.5 },
    legs: { tights: 4, kneePads: 2, legSleeve: 1.5, kneeBrace: 0.5, none: 2 },
    bag: { duffel: 3, backpack: 2, gymSack: 1, none: 1 },
    held: { bottle: 4, none: 2 },
  },
  highSchool: {
    label: 'high schooler', tone: 'miami', loud: 1, match: 0.2,
    top: { tee: 3, jersey: 2, boxyTee: 2, hoodie: 1.5, graphicTee: 1.5, tank: 1.5, crewneck: 0.6, cropTop: 0.6 },
    outer: { none: 10, varsityJacket: 0.8, windbreaker: 0.3 },
    bottom: { meshShorts: 10, sweatpants: 1, joggers: 0.8, baggyJeans: 0.6, bikeShorts: 0.5 },
    shoes: { hiTops: 4, sneakers: 3, slides: 2.5, chunkySneakers: 1 },
    socks: { white: 8, black: 2, none: 1 },
    head: { none: 8, capBack: 1.5, cap: 1, durag: 1, headband: 1, beanie: 0.3 },
    ears: { none: 6, headphones: 1.2, headphonesNeck: 1 },
    arms: { none: 8, armSleeve: 1, wristbands: 1 },
    legs: { none: 10, tights: 0.6, legSleeve: 0.4 },
    bag: { backpack: 4, oneStrap: 2.5, gymSack: 1.5, miniBackpack: 0.6, none: 2 },
    held: { none: 4, phone: 2, bottle: 1, cup: 0.4 },
  },
  college: {
    label: 'college student', tone: 'miami', loud: 1, match: 0.2,
    top: { tee: 3, boxyTee: 2, graphicTee: 2, crewneck: 1.2, hoodie: 1.2, tank: 1.5, campShirt: 0.6, cropTop: 0.6 },
    bottom: { meshShorts: 5, chinoShorts: 1.5, jorts: 1, sweatpants: 1, baggyJeans: 1, joggers: 0.8, bikeShorts: 0.5, tennisSkirt: 0.5 },
    shoes: { sneakers: 4, slides: 3, hiTops: 2, chunkySneakers: 1 },
    socks: { white: 7, none: 3, black: 1 },
    head: { none: 8, capBack: 1.5, cap: 1.2, trucker: 0.6, bucket: 0.5 },
    eyes: { none: 10, shades: 1.5 },
    ears: { none: 6, headphones: 1.5, headphonesNeck: 1 },
    bag: { backpack: 3, oneStrap: 1.5, tote: 1, sling: 1, none: 3 },
    held: { none: 4, phone: 2, cup: 1.2, bottle: 1 },
  },
  collegeAthlete: {
    label: 'college athlete', tone: 'neutral', loud: 0.3, match: 0.7,
    colors: { main: ['#9a9aa6', '#7e7f8c', '#1f2030', '#b4b4be'] },
    top: { tee: 5, tank: 2, crewneck: 1.5, hoodie: 1.5, longSleeve: 1 },
    bottom: { meshShorts: 8, sweatpants: 2, joggers: 1.5 },
    shoes: { slides: 5, hiTops: 3, sneakers: 2 },
    socks: { white: 6, black: 3 },
    head: { none: 8, capBack: 1, headband: 1, durag: 0.8 },
    ears: { headphonesNeck: 3, headphones: 2, none: 4 },
    arms: { none: 6, wristbands: 1, armSleeve: 1 },
    legs: { none: 8, kneePads: 0.6, tights: 1 },
    bag: { backpack: 4, duffel: 3, none: 1 },
    held: { bottle: 3, phone: 1, none: 2 },
  },
  pro: {
    label: 'pro in the off-season', tone: 'neutral', loud: 0.2, match: 0.8,
    colors: { main: ['#e8e4dc', '#9a9aa6', '#1f2030', '#6e6a62', '#c9b48a', '#3d4a5c', '#5c4a52'] },
    top: { hoodie: 3, tee: 3, crewneck: 2, boxyTee: 2, tank: 1 },
    outer: { none: 8, trackJacket: 1.5, jacket: 0.6 },
    bottom: { sweatpants: 4, joggers: 3, meshShorts: 3, trackPants: 1 },
    shoes: { sneakers: 3, slides: 3, hiTops: 3, chunkySneakers: 1 },
    socks: { white: 5, black: 4, none: 1 },
    head: { none: 6, cap: 1.5, beanie: 1, durag: 1 },
    eyes: { none: 4, shades: 3 },
    ears: { headphones: 4, none: 3, headphonesNeck: 1 },
    neck: { none: 6, chain: 2 },
    bag: { sling: 3, duffel: 2, backpack: 1.5, none: 2 },
    held: { phone: 2, bottle: 2, none: 3 },
  },
  oldHead: {
    label: 'old head', tone: 'neutral', loud: 0.5, match: 0.2,
    colors: { main: ['#9a9aa6', '#f5f3ee', '#1f2030', '#22305a', '#7a2a3a', '#2a7a4a', '#c9b48a', '#b8202e'] },
    top: { tank: 3, tee: 3, jersey: 2, polo: 1.2, longSleeve: 0.6, guayabera: 0.4 },
    bottom: { meshShorts: 5, cargoShorts: 2, trackPants: 1.5, chinoShorts: 1, sweatpants: 1 },
    shoes: { sneakers: 5, hiTops: 3 },
    socks: { white: 10, black: 1 },
    head: { visor: 2, cap: 2.5, headband: 2, none: 4, bucket: 0.5 },
    eyes: { none: 6, glasses: 1.2, shades: 1 },
    arms: { wristbands: 2, none: 5, armSleeve: 0.5 },
    legs: { kneeBrace: 3, none: 5, kneePads: 0.8 },
    bag: { gymSack: 1.5, duffel: 1.5, none: 4 },
    held: { bottle: 2, chair: 1, towel: 0.8, clipboard: 0.3, none: 3 },
  },
  // ---------------------------------------------------------------- life, not just hoops
  afterWork: {
    label: 'straight from work', tone: 'neutral', loud: 0.3,
    colors: { main: ['#f5f3ee', '#8ec9ff', '#22305a', '#efe6d2', '#9a9aa6', '#c6a8ff', '#1f2030'] },
    top: { buttonUp: 4, polo: 3, tee: 1.5 },
    outer: { none: 8, hiVis: 0 },
    bottom: { slacks: 5, chinoShorts: 1, jeans: 1.5, meshShorts: 1.5 },
    shoes: { loafers: 2.5, sneakers: 3, boots: 0.5 },
    socks: { black: 6, white: 2 },
    head: { none: 10, cap: 1 },
    eyes: { none: 6, glasses: 2 },
    neck: { none: 5, lanyard: 2.5 },
    bag: { messenger: 3, backpack: 3, none: 2 },
    held: { phone: 2, cup: 1, none: 3 },
  },
  trades: {
    label: 'straight from a job site', tone: 'earth', loud: 0.2,
    top: { tee: 4, longSleeve: 2, tank: 1 },
    outer: { hiVis: 3, none: 4, overshirt: 1 },
    bottom: { workPants: 6, jeans: 2, cargoPants: 1 },
    shoes: { boots: 7, sneakers: 1 },
    socks: { white: 3, black: 3 },
    head: { cap: 3, capBack: 1, none: 3 },
    eyes: { none: 5, sportShades: 1 },
    bag: { none: 4, backpack: 1 },
    held: { bottle: 2, cooler: 1, none: 3 },
  },
  afterShift: {
    label: 'after a shift', tone: 'neutral', loud: 0.3, match: 0.9,
    top: { scrubsTop: 4, tee: 3 },
    bottom: { scrubsPants: 4, joggers: 1.5, slacks: 1, meshShorts: 1 },
    shoes: { clogs: 2.5, sneakers: 4, slides: 1 },
    socks: { white: 4, black: 3 },
    head: { none: 8, cap: 1, capBack: 0.6 },
    neck: { none: 5, lanyard: 2 },
    bag: { backpack: 3, tote: 1.5, none: 2 },
    held: { cup: 2, bottle: 1.5, phone: 1, none: 2 },
  },
  remote: {
    label: 'works from home', tone: 'muted', loud: 0.6, match: 0.5,
    top: { hoodie: 4, tee: 3, crewneck: 2, zipHoodie: 1 },
    bottom: { sweatpants: 4, joggers: 3, meshShorts: 3 },
    shoes: { slides: 4, sneakers: 3, clogs: 0.5 },
    socks: { white: 4, black: 3, none: 1 },
    head: { none: 6, cap: 1.5, beanie: 1.2 },
    eyes: { none: 6, glasses: 2 },
    ears: { headphones: 3, headphonesNeck: 1, none: 3 },
    bag: { none: 4, backpack: 1.2, oneStrap: 0.6 },
    held: { cup: 2, phone: 1.5, bottle: 1, none: 2 },
  },
  courtRat: {
    label: 'always at the court', tone: 'miami', loud: 1, match: 0.15,
    top: { tank: 5, tee: 2, shirtless: 1, jersey: 1, sleevelessHoodie: 1, sportsBra: 0.4 },
    bottom: { meshShorts: 8, jorts: 1, cargoShorts: 0.8 },
    shoes: { slides: 4, hiTops: 3, sneakers: 2 },
    socks: { white: 7, none: 2 },
    head: { durag: 2, capBack: 2, none: 4, bandana: 0.6, headband: 1 },
    neck: { none: 5, chain: 1.5 },
    arms: { none: 6, wristbands: 1, armSleeve: 1 },
    bag: { none: 5, gymSack: 1 },
    held: { speaker: 2.5, cooler: 1, bottle: 1.5, none: 2 },
  },
  retired: {
    label: 'retired', tone: 'neutral', loud: 0.2,
    colors: { main: ['#efe6d2', '#f5f3ee', '#8ec9ff', '#9fe0a8', '#ffd36e', '#c9b48a', '#9a9aa6'] },
    top: { guayabera: 4, polo: 3, campShirt: 2, tee: 1.5 },
    bottom: { linenPants: 3, chinoShorts: 3, slacks: 1.5, cargoShorts: 1 },
    shoes: { sandals: 3, loafers: 2.5, sneakers: 3 },
    socks: { white: 4, black: 2, none: 3 },
    head: { panama: 3, visor: 2, cap: 2, none: 3, sunHat: 0.6 },
    eyes: { shades: 3, glasses: 2, none: 2 },
    held: { none: 3, cup: 1.5, chair: 1.2, phone: 0.4 },
  },
  parent: {
    label: 'parent', tone: 'miami', loud: 0.6,
    top: { tee: 5, polo: 1.2, longSleeve: 0.6, tank: 1, cropTop: 0.4 },
    bottom: { cargoShorts: 3, jeans: 2, chinoShorts: 2, meshShorts: 2, leggings: 1, bikeShorts: 0.6 },
    shoes: { sneakers: 5, slides: 2, sandals: 1, clogs: 0.5 },
    socks: { white: 5, none: 2, black: 1 },
    head: { cap: 3, none: 5, visor: 0.6 },
    eyes: { shades: 2, none: 4 },
    bag: { backpack: 3, tote: 1.5, fannyPack: 0.6, none: 2 },
    held: { bottle: 2, phone: 1.5, cup: 1, chair: 0.6, none: 2 },
  },
  tourist: {
    label: 'tourist', tone: 'miami', loud: 0.6,
    top: { campShirt: 5, tee: 2.5, tank: 1.5, graphicTee: 1, cropTop: 0.6, polo: 0.6 },
    bottom: { cargoShorts: 3, swimTrunks: 2, chinoShorts: 2, cutoffs: 1, linenPants: 0.6 },
    shoes: { sandals: 3, sneakers: 3, slides: 2, clogs: 0.6 },
    socks: { none: 4, white: 3 },
    head: { bucket: 3, sunHat: 2, cap: 2.5, visor: 0.6, none: 2 },
    eyes: { shades: 5, none: 2, sportShades: 0.4 },
    bag: { fannyPack: 2.5, tote: 2, backpack: 1.5, sling: 1, none: 1 },
    held: { phone: 3, camera: 1, cup: 1.5, none: 2 },
  },
  creator: {
    label: 'content creator', tone: 'loud', loud: 1, match: 0.4,
    top: { airbrushTee: 3, boxyTee: 2.5, hoodie: 2, sleevelessHoodie: 1.5, graphicTee: 1.5, jersey: 1 },
    outer: { none: 8, windbreaker: 1, trackJacket: 1 },
    bottom: { meshShorts: 5, sweatpants: 2, baggyJeans: 1.5, parachutePants: 1, cargoPants: 1 },
    shoes: { chunkySneakers: 3, hiTops: 3, sneakers: 2 },
    socks: { white: 5, black: 2 },
    head: { capBack: 2.5, durag: 2, bucket: 1, none: 2, beanie: 0.8, capSide: 0.6 },
    eyes: { none: 5, shades: 1.5, sportShades: 1 },
    ears: { none: 5, headphonesNeck: 1 },
    neck: { chain: 2, none: 4 },
    bag: { sling: 2, chestSling: 1.5, none: 3 },
    held: { gimbal: 2, phone: 2, none: 2 },
  },
  crew: {
    label: 'camera crew', tone: 'neutral', loud: 0, match: 0.5,
    colors: { main: ['#1f2030', '#26283a', '#45475a'], neutral: ['#1f2030', '#45475a'], accent: ['#9a9aa6', '#f5f3ee'] },
    top: { tee: 5, hoodie: 2, longSleeve: 1 },
    bottom: { cargoPants: 3, joggers: 2, jeans: 2, cargoShorts: 2 },
    shoes: { sneakers: 5, hiTops: 1, boots: 1 },
    socks: { black: 6, white: 1 },
    head: { capBack: 4, cap: 2, beanie: 1.5, none: 2 },
    bag: { backpack: 4, sling: 2, chestSling: 1 },
    held: { camera: 8, gimbal: 2 },
  },
  fan: {
    label: 'fan', tone: 'miami', loud: 1,
    top: { jersey: 3, tee: 3, graphicTee: 2, tank: 1, cropTop: 0.6 },
    bottom: { meshShorts: 2, jeans: 2, jorts: 1.5, cargoShorts: 1, baggyJeans: 1, bikeShorts: 0.5 },
    shoes: { sneakers: 4, slides: 2, hiTops: 2 },
    socks: { white: 5, none: 2 },
    head: { cap: 2, capBack: 1.5, none: 4 },
    eyes: { none: 5, shades: 1.5 },
    held: { phone: 5, cup: 1.5, none: 1 },
  },
  kid: {
    label: 'kid', tone: 'loud', loud: 1, match: 0.25,
    top: { boxyTee: 4, jersey: 3, tee: 2, tank: 1, graphicTee: 1.5 },
    bottom: { meshShorts: 8, bikeShorts: 0.8, joggers: 0.6 },
    shoes: { sneakers: 4, hiTops: 3, chunkySneakers: 1, slides: 0.6 },
    socks: { white: 6, black: 1 },
    head: { none: 6, cap: 1.5, capBack: 1.5 },
    bag: { miniBackpack: 2, none: 5 },
    held: { none: 4, cup: 1, bottle: 0.8 },
  },
  clueless: {
    label: 'dressed wrong for it', tone: 'miami', loud: 0.6,
    top: { polo: 2, buttonUp: 1.5, soccerKit: 2, campShirt: 1, crewneck: 1, tee: 1 },
    bottom: { jeans: 3, chinoShorts: 2, cargoShorts: 2, slacks: 1, swimTrunks: 1 },
    shoes: { loafers: 2, sandals: 1.5, clogs: 1.5, boots: 1, sneakers: 1 },
    socks: { black: 4, white: 3, none: 1 },
    head: { none: 5, sunHat: 0.6, panama: 0.6, visor: 0.6, trucker: 0.6 },
    eyes: { none: 4, glasses: 1.5, sportShades: 0.6 },
    bag: { none: 3, messenger: 1, fannyPack: 1, tote: 0.6 },
    held: { none: 3, cup: 1, phone: 1 },
  },
  // ---------------------------------------------------------------- the street and passers-by
  street: {
    label: 'Miami street', tone: 'miami', loud: 1, match: 0.1,
    top: { campShirt: 3, tee: 3, boxyTee: 2, graphicTee: 2, tank: 2, guayabera: 0.6, cropTop: 1, airbrushTee: 0.6, polo: 0.6 },
    outer: { none: 12, overshirt: 1, waistShirt: 0.6, jacket: 0.3 },
    bottom: { jorts: 3, baggyJeans: 2.5, chinoShorts: 2, cargoShorts: 1.5, linenPants: 1.5, cutoffs: 1, jeans: 1, cargoPants: 0.8, skirt: 0.8, parachutePants: 0.3 },
    shoes: { slides: 3, sneakers: 4, chunkySneakers: 1.5, sandals: 1, hiTops: 1, clogs: 0.4 },
    socks: { white: 5, none: 4, black: 1 },
    head: { none: 6, cap: 2, capBack: 1.2, bucket: 1, durag: 0.6, trucker: 0.6, shadesUp: 0.5, fisherBeanie: 0.3 },
    eyes: { none: 4, shades: 3 },
    ears: { none: 8, headphones: 1, headphonesNeck: 0.6, retroPhones: 0.3 },
    neck: { none: 6, chain: 1.2 },
    bag: { none: 5, sling: 2, backpack: 1.2, oneStrap: 0.8, tote: 1, fannyPack: 0.8, miniBackpack: 0.6 },
    held: { none: 4, phone: 2, cup: 1.5, takeout: 0.4, speaker: 0.2 },
  },
  jogger: {
    label: 'runner', tone: 'loud', loud: 1, match: 0.3,
    top: { tank: 4, tee: 2, sportsBra: 2, longSleeve: 0.8 },
    bottom: { runShorts: 6, bikeShorts: 2, leggings: 2, joggers: 0.6 },
    shoes: { sneakers: 8 },
    socks: { white: 5, none: 4 },
    head: { visor: 2, cap: 2, headband: 1.5, none: 4 },
    eyes: { sportShades: 2, none: 4 },
    ears: { headphones: 3, retroPhones: 0.5, none: 3 },
    arms: { none: 6, wristbands: 1 },
    bag: { none: 8, fannyPack: 0.8 },
    held: { none: 4, bottle: 2 },
  },
  cyclist: {
    label: 'cyclist', tone: 'loud', loud: 1,
    top: { tee: 3, tank: 2, longSleeve: 1, jersey: 1 },
    bottom: { bikeShorts: 3, runShorts: 2, chinoShorts: 1, joggers: 1 },
    shoes: { sneakers: 8 },
    socks: { white: 4, black: 2 },
    head: { helmet: 6, cap: 1, none: 2 },
    eyes: { sportShades: 3, none: 3 },
    bag: { sling: 2, backpack: 2, messenger: 1, none: 3 },
  },
  skater: {
    label: 'skater', tone: 'miami', loud: 1,
    top: { boxyTee: 4, graphicTee: 3, tee: 2, hoodie: 1.5, longSleeve: 0.8 },
    outer: { none: 8, overshirt: 1.5, waistShirt: 1 },
    bottom: { baggyJeans: 4, cargoPants: 3, jorts: 2, cargoShorts: 1.5, workPants: 1.5 },
    shoes: { sneakers: 5, chunkySneakers: 3 },
    socks: { white: 6, black: 1 },
    head: { beanie: 2, fisherBeanie: 2, capBack: 2, cap: 1, helmet: 0.4, none: 3 },
    ears: { none: 6, headphones: 1 },
    bag: { none: 4, backpack: 1.5, oneStrap: 1, sling: 1 },
    held: { skateboard: 3, none: 4 },
  },
  gym: {
    label: 'workout', tone: 'loud', loud: 1, match: 0.35,
    top: { tank: 4, sportsBra: 3, tee: 2, longSleeve: 0.5, shirtless: 0.6 },
    bottom: { leggings: 3, bikeShorts: 3, runShorts: 2, joggers: 1.5, meshShorts: 1.5, tennisSkirt: 1 },
    shoes: { sneakers: 6, slides: 1.5 },
    socks: { white: 4, none: 3, black: 1 },
    head: { none: 5, headband: 1.5, capBack: 1, cap: 1 },
    ears: { headphones: 3, none: 3 },
    arms: { none: 6, wristbands: 1 },
    bag: { gymSack: 1.5, duffel: 1, none: 4 },
    held: { bottle: 4, none: 2 },
  },
  beach: {
    label: 'beach day', tone: 'miami', loud: 1,
    top: { shirtless: 3, bikiniTop: 3, tank: 2, campShirt: 1.5, tee: 1 },
    bottom: { swimTrunks: 5, bikiniBottom: 3, cutoffs: 1.5, runShorts: 0.6 },
    shoes: { barefoot: 4, slides: 3, sandals: 2 },
    socks: { none: 1 },
    head: { none: 4, sunHat: 2, bucket: 2, capBack: 1, cap: 1 },
    eyes: { shades: 5, none: 2 },
    bag: { tote: 3, none: 4, backpack: 0.6 },
    held: { towel: 3, surfboard: 1.5, umbrella: 1.2, cooler: 1, bottle: 0.8, none: 1 },
  },
  photographer: {
    label: 'photographer', tone: 'muted', loud: 0.6,
    top: { tee: 3, buttonUp: 1.5, campShirt: 1.5, longSleeve: 1 },
    outer: { none: 6, overshirt: 1, jacket: 0.6 },
    bottom: { cargoPants: 2, chinoShorts: 2, jeans: 2, cargoShorts: 2 },
    shoes: { sneakers: 5, boots: 1, sandals: 0.6 },
    socks: { white: 3, black: 3 },
    head: { bucket: 2, cap: 2, none: 3 },
    eyes: { none: 4, glasses: 1.5, shades: 1 },
    bag: { sling: 3, backpack: 2, messenger: 1 },
    held: { camera: 10 },
  },
  hiker: {
    label: 'hiker', tone: 'earth', loud: 0.4,
    top: { tee: 3, longSleeve: 3, tank: 1, polo: 0.4 },
    outer: { fleece: 2, pufferVest: 2, overshirt: 1.5, windbreaker: 1.5, none: 3 },
    bottom: { cargoPants: 3, cargoShorts: 2, leggings: 1, joggers: 1, jeans: 0.6 },
    shoes: { boots: 6, sneakers: 2 },
    socks: { white: 3, black: 2, earth: 2 },
    head: { cap: 3, beanie: 1.5, bucket: 1.5, sunHat: 0.6, none: 2 },
    eyes: { none: 4, sportShades: 1.5, shades: 1 },
    bag: { hikingPack: 5, backpack: 3, none: 1 },
    held: { bottle: 2, none: 4, camera: 0.6 },
  },
};
for (const [k, F] of Object.entries(FITS)) F.key = k;

// Which fit a person from the population wears: weights over FITS keys from who they are and why they're
// here. person: src/population/person.js; role: player | kid | crew | fan; ctx: { map, intent, situation }
//   intent: their visit's intent (watch / hesitate = came to watch, not to play)
export function fitWeights(person, role = 'player', ctx = {}) {
  if (role === 'kid') return { kid: 1 };
  if (role === 'crew') return { crew: 1 };
  if (role === 'fan') return { fan: 4, street: 1.5, tourist: ctx.map === 'forest' ? 0 : 0.6 };
  const id = person.identity || {}, age = id.age ?? 25, life = person.life || {}, sit = life.situation, path = person.pathway;
  const group = person.class?.group, fam = person.personality?.family, notable = person.notable?.kind;
  const w = { hooper: 4 };
  const add = (k, v) => { w[k] = (w[k] || 0) + v; };
  if (path === 'nba' || path === 'gLeague' || path === 'overseasPro' || sit === 'proOffseason') { add('pro', 6); w.hooper = 1; }
  if (path === 'semiPro') add('pro', 1.5);
  if (sit === 'collegeAthlete') { add('collegeAthlete', 6); w.hooper = 1.5; }
  if (sit === 'collegeStudent') add('college', 3);
  if (sit === 'hsStudent') { add('highSchool', 6); w.hooper = 1.5; }
  if (person.prospect || fam === 'tryhard') add('tryhard', fam === 'tryhard' ? 3 : 2);
  if (path === 'streetballer') add('streetballer', 5);
  if (path === 'compLocal') add('streetballer', 1);
  if (notable === 'contentCreator' || notable === 'socialEntertainer') add('creator', 8);
  if (notable === 'streetballLegend') add('streetballer', 8);
  if (notable === 'localLegend') add('oldHead', 6);
  if (age >= 45) { add('oldHead', 5); w.hooper *= 0.5; }
  else if (group === 'former' && age >= 35) add('oldHead', 2);
  if (sit === 'working') { add('afterWork', 0.7); add('trades', 0.4); }
  if (sit === 'shiftWorker') add('afterShift', 0.8);
  if (sit === 'remote') add('remote', 1.2);
  if (sit === 'unemployed') add('courtRat', 3);
  if (sit === 'retired') { add('retired', 1); add('oldHead', 2); }
  if (sit === 'parent') add('parent', 1.2);
  if (sit === 'tourist') add('tourist', 3);
  if (fam === 'clueless') add('clueless', 2.5);
  if (ctx.map === 'forest') add('hiker', 2.5);
  else if (id.local) add('street', 0.4);
  // came to watch, not to play: they're in what they wear every day
  if (ctx.intent === 'watch' || ctx.intent === 'hesitate') {
    for (const k of ['hooper', 'streetballer', 'tryhard', 'collegeAthlete']) if (w[k]) w[k] *= 0.3;
    for (const k of ['afterWork', 'trades', 'afterShift', 'remote', 'retired', 'parent', 'tourist']) if (w[k]) w[k] *= 2;
    add(ctx.map === 'forest' ? 'hiker' : 'street', 2);
  }
  return w;
}

// passers-by (people.js kinds) -> fit weights; the forest turns walkers into hikers
export function passerWeights(kind, ctx = {}) {
  const forest = ctx.map === 'forest';
  switch (kind) {
    case 'walker': return forest ? { hiker: 6, jogger: 0.3 } : { street: 5, tourist: 1.5, afterWork: 0.6, retired: 0.6, remote: 0.6, parent: 0.4 };
    case 'jogger': return { jogger: 1 };
    case 'dogwalker': return forest ? { hiker: 4, remote: 1 } : { street: 3, remote: 1.5, retired: 0.8, gym: 0.6 };
    case 'cyclist': return { cyclist: 1 };
    case 'skater': return { skater: 1 };
    case 'friends': return forest ? { hiker: 4 } : { street: 4, tourist: 2, college: 1 };
    case 'sitter': return forest ? { hiker: 3 } : { street: 3, retired: 1.5, remote: 1, tourist: 1 };
    case 'photographer': return { photographer: 1 };
    case 'exerciser': return { gym: 1 };
    case 'beachgoer': return { beach: 1 };
    case 'foodie': return { street: 3, tourist: 2.5, afterWork: 0.6 };
    case 'hooper': return forest ? { hooper: 3, hiker: 1 } : { hooper: 4, streetballer: 0.6, courtRat: 0.6 };
    case 'kid': return { kid: 1 };
    case 'crew': return { crew: 1 };
    case 'fan': return { fan: 1 };
    default: return forest ? { hiker: 1 } : { street: 1 };
  }
}
