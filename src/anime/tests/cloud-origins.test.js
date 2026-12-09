// The Cloudflare socket / CORS origin allow-list (deploy/cloudflare/origins.js). Pure logic, so it runs here in the
// Node suite even though the Worker itself needs workerd. Guards the hosted-online build on Apps Script (a
// *.googleusercontent.com sandbox page) while keeping the default (EXTRA_ORIGINS unset) same-origin-only.

import { originAllowed, matchOrigin, extraOrigins } from '../../../deploy/cloudflare/origins.js';

const SELF = 'https://anime-hoops.gigosmud1.workers.dev';
const GUC = 'https://n-cykousrjjnv4gavwg46yh35b4vzwyhv3zzx6psq-0lu-script.googleusercontent.com';
const APPS = { EXTRA_ORIGINS: 'https://*.googleusercontent.com, https://script.google.com' };

export const tests = {
  // default: EXTRA_ORIGINS unset => only the site's own page and no-Origin tools, exactly as before
  defaultSameOrigin() {
    const out = [];
    out.push(originAllowed('', SELF, {}) === true);                 // a tool / native client (no Origin)
    out.push(originAllowed(SELF, SELF, {}) === true);               // the site's own page
    out.push(originAllowed(GUC, SELF, {}) === false);               // Apps Script blocked when the var is unset
    out.push(originAllowed('https://evil.example', SELF, {}) === false);
    out.push(originAllowed('', SELF, APPS) === true);               // no-Origin still allowed with the var set
    out.push(originAllowed(SELF, SELF, APPS) === true);
    return { ok: out.every(Boolean), out };
  },

  // EXTRA_ORIGINS set: the Apps Script sandbox origin and script.google.com are allowed; look-alikes are not
  extraOriginsAllowed() {
    const out = [];
    out.push(originAllowed(GUC, SELF, APPS) === true);              // the dynamic *.googleusercontent.com sandbox
    out.push(originAllowed('https://script.google.com', SELF, APPS) === true);  // exact entry
    out.push(originAllowed('https://foo.googleusercontent.com', SELF, APPS) === true);
    out.push(originAllowed('https://googleusercontent.com', SELF, APPS) === true); // the bare apex too
    out.push(originAllowed('https://evil.example', SELF, APPS) === false);        // unrelated site still blocked
    return { ok: out.every(Boolean), out };
  },

  // the leading dot on the suffix stops a look-alike domain; scheme must match too
  wildcardIsTight() {
    const out = [];
    out.push(matchOrigin('https://*.googleusercontent.com', 'https://evil-googleusercontent.com') === false); // not a subdomain
    out.push(matchOrigin('https://*.googleusercontent.com', 'https://a.googleusercontent.com.evil.com') === false);
    out.push(matchOrigin('https://*.googleusercontent.com', 'http://a.googleusercontent.com') === false);     // http, not https
    out.push(matchOrigin('https://*.googleusercontent.com', 'https://a.googleusercontent.com') === true);
    out.push(matchOrigin('https://script.google.com', 'https://script.google.com') === true);
    out.push(matchOrigin('https://script.google.com', 'https://script.google.com.evil.com') === false);
    return { ok: out.every(Boolean), out };
  },

  // the var parses forgivingly: commas, surrounding spaces, empties dropped, case-folded
  parsing() {
    const out = [];
    const list = extraOrigins({ EXTRA_ORIGINS: '  https://A.com , ,https://B.com ,' });
    out.push(list.length === 2 && list[0] === 'https://a.com' && list[1] === 'https://b.com');
    out.push(extraOrigins({}).length === 0);
    out.push(extraOrigins({ EXTRA_ORIGINS: '' }).length === 0);
    return { ok: out.every(Boolean), out, list };
  },
};
