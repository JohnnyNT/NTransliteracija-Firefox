// The texts of the extension. The settings page, the button and the menus
// are in Serbian unless the user picks English on the settings page. (The
// name and the description on the browser's own pages follow the language of
// the browser; an extension cannot change that.)

/** 'sr' or 'en' for the stored setting: everything except 'en' is Serbian. */
export const languageFor = (setting) => (setting === 'en' ? 'en' : 'sr');

const loaded = {};

/**
 * Gives a function that returns a text by its name, in the chosen language.
 *
 * @param {string} setting  the stored language setting
 */
export async function translator(setting) {
  const language = languageFor(setting);
  if (loaded[language] === undefined) {
    const response = await fetch(chrome.runtime.getURL(`_locales/${language}/messages.json`));
    loaded[language] = await response.json();
  }
  return (name) => loaded[language][name]?.message ?? chrome.i18n.getMessage(name);
}
