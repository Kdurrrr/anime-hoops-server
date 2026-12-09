// The Miami layer: Spanglish and the city's slang, mixed into anybody's voice in proportion to their
// `spanglish` trait (talk/director.js line()). Whole lines for some moments, a word thrown in for the
// rest. Swears get bleeped like any other (coño, carajo, comemierda... talk/bleep.js).
const L = (s) => s.split('|').map((x) => x.trim()).filter(Boolean);
export const MIAMI = {
  greet: { any: L(`qué bolá, let's play|oye, you ready?|dale, check it|acere, first to 11|mira, i'm not playing around today|ya tú sabe, let's go`) },
  greetBack: { any: L(`dale|dale, vamos|ok ok, qué bolá|de pinga, let's go`) },
  checkOff: { any: L(`dale, check|ahí va|mira esto|toma`), up: L(`otra vez, papo|ya tú sabe`), down: L(`ahora sí|ya, serious now`) },
  checkDef: { any: L(`dale|ven, ven|tú no pasas`) },
  idleBall: { any: L(`oye, chequea la bola|dale, que no tengo todo el día|acere, qué pasa`) },
  giveBackHard: { any: L(`toma|ahí está, coño`) },
  tired: { any: L(`ay, estoy muerto|qué calor, mano|dame un segundo, chico`) },
  rain: { any: L(`está lloviendo, ¿y qué?|típico Miami`) },
  iScored: { any: L(`dale!|eso!|qué fue?|tremendo|toma!|ya tú sabe`), up: L(`otra más, papi|muy fácil, mano`), down: L(`ahora sí!|eso es!`) },
  theyScored: { any: L(`coño|ay|qué suerte|ok, ok, tranquilo`), down: L(`no puede ser|me cago en... ok|pa'l carajo`) },
  iSplashed: { any: L(`agua!|mojao!|de lejos, mano!`) },
  theySplashed: { any: L(`coño, qué tiro|ay dios mío`) },
  iDunked: { any: L(`EN TU CARA|tremendo mate!`) },
  iPostered: { any: L(`EN TU CARA, acere|siéntate|qué pena contigo`) },
  gotPostered: { any: L(`coño!|me cogiste|qué abuso`) },
  iCrossed: { any: L(`mira eso!|al piso, al piso|levántate, chico|¿dónde vas?`) },
  gotCrossed: { any: L(`coño!|qué fue eso|me resbalé, te lo juro`) },
  iBlocked: { any: L(`fuera de aquí!|aquí no, mano|NO NO NO`) },
  gotBlocked: { any: L(`falta!|me diste en el brazo`) },
  iStole: { any: L(`gracias!|mío, mío`) },
  gotStolen: { any: L(`falta, coño|me la robó`) },
  iAirballed: { any: L(`ay, qué pena|fue el viento, mano`) },
  theyAirballed: { any: L(`aire! aire!|qué pena, acere|ni tocó el aro`) },
  iMissed: { any: L(`coño|casi|ay no`) },
  theyMissed: { any: L(`eso!|gracias`) },
  theyMissedDunk: { any: L(`el aro dijo que no!|qué pena contigo`) },
  imHot: { any: L(`estoy prendío|no fallo, mano`) },
  imCold: { any: L(`no le doy a nada|estoy frío, coño`) },
  gotFouledHard: { any: L(`oye, tranquilo!|¿qué te pasa?|cuidado, acere`) },
  myRun: { any: L(`dale, dale, dale|no paro`) },
  gamePoint: { any: L(`una más|ya casi`) },
  won: { any: L(`ganamos! dale|buen juego, acere|ya tú sabe, papi|pa' la casa`) },
  lost: { any: L(`buen juego, mano|otra! otra!|coño... otra vez|me cago en la mar`) },
  tauntedBy: { any: L(`¿qué tú dices?|cállate y juega|oye, relájate|ay, por favor`) },
  respectedBy: { any: L(`gracias, mano|igualmente, acere|respeto`) },
};
// a word thrown into anybody's line: before it ("oye, ...") or after it ("..., acere")
export const INTERJ = [
  { pre: 'oye,', post: 'oye' }, { pre: 'dale,', post: 'dale' }, { pre: 'mano,', post: 'mano' }, { pre: 'acere,', post: 'acere' },
  { pre: 'coño,', post: 'coño' }, { pre: 'mira,', post: 'brother' }, { pre: 'ay,', post: 'chico' }, { pre: 'bro,', post: 'bro' },
  { pre: 'papo,', post: 'papi' }, { pre: 'eso!', post: 'eso!' }, { pre: 'qué bolá,', post: 'asere' }, { pre: 'ya tú sabe,', post: 'ya tú sabe' },
];
