// "Sites" the user asked to always see in one script. A site is the name a
// site is registered under, without "www" and other subdomains: remembering
// on sport.primer.rs or www.primer.rs remembers "primer.rs", and that covers
// every address that ends in primer.rs.

const IP_ADDRESS = /^\d{1,3}(?:\.\d{1,3}){3}$|^\[.*\]$/;

// Names under which sites are registered in country domains
// ("primer.co.rs", "primer.org.uk"), so the site is one label longer.
const SECOND_LEVEL = new Set([
  'ac', 'co', 'com', 'edu', 'gov', 'in', 'info', 'ltd', 'mil', 'net', 'nom', 'or', 'org', 'plc', 'sch',
]);

const toAscii = (host) => new URL(`http://${host}`).hostname;

// The same for the Serbian Cyrillic domain, and services where every
// subdomain is somebody else's site.
const OTHER_REGISTRIES = new Set([
  ...['пр.срб', 'орг.срб', 'обр.срб', 'од.срб', 'упр.срб', 'ак.срб'].map(toAscii),
  'appspot.com', 'azurewebsites.net', 'blogspot.com', 'firebaseapp.com', 'github.io',
  'gitlab.io', 'herokuapp.com', 'neocities.org', 'netlify.app', 'pages.dev', 'substack.com',
  'tumblr.com', 'vercel.app', 'web.app', 'weebly.com', 'wixsite.com', 'wordpress.com',
]);

/** The host name of a page address, or null for pages that have none (file:, chrome:). */
export function hostOf(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  return parsed.hostname.toLowerCase();
}

/**
 * The name the site of a host is registered under: "primer.rs" for
 * "sport.primer.rs". There is no complete list of registries in here, only
 * the common cases; an unknown one gives a longer or shorter name, which
 * still works, just for more or fewer addresses than ideal.
 */
export function registeredName(host) {
  if (IP_ADDRESS.test(host)) return host;
  const labels = host.split('.');
  let keep = 2;
  if (labels.length > 2) {
    const [second, top] = labels.slice(-2);
    const lastTwo = `${second}.${top}`;
    if (OTHER_REGISTRIES.has(lastTwo) || (top.length === 2 && SECOND_LEVEL.has(second))) keep = 3;
  }
  return labels.slice(-keep).join('.');
}

/** The site of a page address, or null for pages that have none. */
export function siteOf(url) {
  const host = hostOf(url);
  return host === null ? null : registeredName(host);
}

/** The match pattern (as used in permissions) that covers a site. */
export function patternFor(site) {
  const single = IP_ADDRESS.test(site) || !site.includes('.');
  return single ? `*://${site}/*` : `*://*.${site}/*`;
}

/** True when a remembered site covers a host name. */
const covers = (site, host) => host === site || host.endsWith(`.${site}`);

/** All remembered sites that cover a host name. */
export function sitesCovering(hostname, sites) {
  const host = hostname.toLowerCase();
  return Object.keys(sites).filter((site) => covers(site, host));
}

/** The remembered site that covers a host name most closely, or null. */
export function findSite(hostname, sites) {
  let best = null;
  for (const site of sitesCovering(hostname, sites)) {
    if (best === null || site.length > best.length) best = site;
  }
  return best;
}
