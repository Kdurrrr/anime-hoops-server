// Which page origins may open a socket here, and read /__build cross-origin. Shared by worker.js (the CORS header on
// /__build) and game.js (the WebSocket Origin check) so the two allow-lists can never drift apart. Pure - no
// Cloudflare or Node dependencies - so it unit-tests in plain Node (src/anime/tests/cloud-origins.test.js).
//
// The site's own page is always allowed, and a tool or non-browser client that sends no Origin is allowed (the
// server's long-standing ALLOW_NO_ORIGIN behaviour). EXTRA_ORIGINS (a Worker var, comma-separated) widens the list
// for a client served from somewhere else - e.g. the hosted-online build running on Google Apps Script, whose page
// sits in a *.googleusercontent.com sandbox. Each entry is a full origin ("https://script.google.com") or a
// scheme + host-suffix wildcard ("https://*.googleusercontent.com"). Unset = the site only, so leaving EXTRA_ORIGINS
// out keeps the original behaviour exactly (the socket is same-origin-only, as it always was).

/** The parsed, lower-cased EXTRA_ORIGINS list (empty when the var is unset). */
export function extraOrigins(env) {
  return String((env && env.EXTRA_ORIGINS) || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
}

/** Does `pat` (a full origin or an "https://*.suffix" wildcard) match this lower-cased `origin`? */
export function matchOrigin(pat, origin) {
  if (pat === origin) return true;                    // exact origin, e.g. https://script.google.com
  const i = pat.indexOf('://*.');                     // scheme + host-suffix wildcard, e.g. https://*.googleusercontent.com
  if (i < 0) return false;
  const scheme = pat.slice(0, i + 3);                 // "https://"
  const suffix = pat.slice(i + 4);                    // ".googleusercontent.com" - the leading dot is kept on purpose,
  try {                                               // so "evil-googleusercontent.com" never matches ".googleusercontent.com"
    const u = new URL(origin);
    return u.protocol + '//' === scheme && ('.' + u.host).endsWith(suffix);
  } catch { return false; }
}

/** May a page from `origin` open a socket / read /__build here? `selfOrigin` is the Worker's own origin. */
export function originAllowed(origin, selfOrigin, env) {
  if (!origin) return true;                           // no Origin header: a tool or non-browser client
  if (origin === selfOrigin) return true;             // the site's own page
  for (const pat of extraOrigins(env)) if (matchOrigin(pat, origin)) return true;
  return false;
}
