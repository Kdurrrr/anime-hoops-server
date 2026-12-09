// Names, nicknames and handles. A Miami mix; nicknames that fit the person (Old Man Ray, Lil Dre, Big
// Tony, Flaco, Splash); notables get a fictional handle; nobody ever lands on a famous name.
import { FIRST, LAST, FAMOUS_SURNAMES, DENY_FULL, HOODS, FROM_AWAY, SOLO, MIAMI_NICK } from './config/names.js';
import { HANDLE_BITS } from './config/notables.js';

const LAST_OK = LAST.filter((l) => !FAMOUS_SURNAMES.includes(l));

export function identityOf(r, { sex, age, local, heightIn, build, focus, pathway, notable }) {
  let first, last;
  for (let i = 0; i < 12; i++) {
    first = r.pick(sex === 'f' ? FIRST.female : FIRST.male); last = r.pick(LAST_OK);
    if (!DENY_FULL.includes(`${first} ${last}`)) break;
  }
  const hood = local ? r.pick(HOODS) : null, from = local ? null : r.pick(FROM_AWAY);
  const nickBy = () => {
    if (age >= 50) return `Old Man ${first}`;
    if (age <= 15) return r.R() < 0.5 ? `Lil ${first}` : `Young ${first}`;
    if (heightIn >= 77 || build === 'big') return `Big ${first}`;
    if (build === 'heavy' && local && r.R() < 0.5) return r.R() < 0.5 ? 'Gordo' : `Big ${first}`;
    if (build === 'lean' && local && r.R() < 0.4) return 'Flaco';
    if (focus !== 'allround' && SOLO[focus] && r.R() < 0.5) return r.pick(SOLO[focus]);
    return local ? r.pick(MIAMI_NICK) : first;
  };
  const roll = r.R();
  let nickname = null, display;
  if (roll < 0.42) { nickname = nickBy(); display = nickname; }
  else if (roll < 0.7) display = `${first} from ${hood || from}`;
  else display = first;
  if (sex === 'f' && nickname?.startsWith('Old Man')) { nickname = `Miss ${first}`; display = nickname; }
  // pros and the famous go by their real (fictional) names
  if (pathway === 'nba' || pathway === 'gLeague' || pathway === 'overseasPro' || pathway === 'formerPro') display = `${first} ${last}`;
  let handle = null;
  if (notable) {
    const base = (nickname && !nickname.includes(' ') ? nickname : first).toLowerCase().replace(/[^a-z]/g, '');
    handle = '@' + r.pick(HANDLE_BITS.pre) + base + r.pick(HANDLE_BITS.post) + (r.R() < 0.35 ? r.int(1, 99) : '');
    display = r.R() < 0.5 ? handle : display;
  }
  return { first, last, nickname, display, hood, from, handle };
}
