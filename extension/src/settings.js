// What the extension keeps in chrome.storage.local:
//   settings  { keepForeign, rememberSites, language }
//   sites     { "primer.rs": "cyrillic" | "latin" }   remembered sites
//   declined  ["primer.rs"]   sites where the user refused the permission

export const DEFAULT_SETTINGS = {
  // Leave English and other foreign words, names and addresses in Latin script.
  keepForeign: true,
  // Remember the chosen script per site and apply it automatically.
  rememberSites: true,
  // The language of the extension's own texts: Serbian ('sr') unless the
  // user picks English ('en') on the settings page.
  language: 'sr',
};

const STORAGE_KEYS = ['settings', 'sites', 'declined'];

/** Fills in what is not stored yet. */
export const withDefaults = (stored) => ({
  settings: { ...DEFAULT_SETTINGS, ...stored.settings },
  sites: stored.sites ?? {},
  declined: stored.declined ?? [],
});

export async function loadAll() {
  return withDefaults(await chrome.storage.local.get(STORAGE_KEYS));
}

export const saveSettings = (settings) => chrome.storage.local.set({ settings });
export const saveSites = (sites) => chrome.storage.local.set({ sites });
export const saveDeclined = (declined) => chrome.storage.local.set({ declined });

/** The options the core understands, taken from the user's settings. */
export const coreOptions = (settings) => ({ keepForeign: settings.keepForeign });
