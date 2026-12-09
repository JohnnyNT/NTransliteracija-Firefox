// Starts a real Firefox and drives it for the tests: installs the built
// extension, opens pages, runs scripts in them and in the browser itself.
// Speaks Marionette, the remote protocol built into Firefox, so nothing
// besides Firefox has to be installed.
//
// Firefox is looked for in the FIREFOX environment variable, then as
// `firefox` on the PATH.

import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The id of the extension (manifest.json) and a fixed address for its pages in the tests. */
export const EXTENSION_ID = 'ntransliteracija@dzoni.net';
const EXTENSION_UUID = '0a4d1e6c-5b7f-4c1d-9e42-7c1f5a3b9d10';
export const extensionUrl = (file) => `moz-extension://${EXTENSION_UUID}/${file}`;

const QUIET = {
  'app.update.enabled': false,
  'browser.aboutwelcome.enabled': false,
  'browser.shell.checkDefaultBrowser': false,
  'browser.startup.homepage_override.mstone': 'ignore',
  'browser.tabs.warnOnClose': false,
  'datareporting.policy.dataSubmissionEnabled': false,
  'startup.homepage_welcome_url': 'about:blank',
  'toolkit.telemetry.reportingpolicy.firstRun': false,
};

/**
 * @param {object} [options]
 * @param {boolean} [options.headless]  without a window (no real clicks then)
 * @param {object} [options.prefs]  Firefox settings (about:config) for this run
 */
export async function launchFirefox({ headless = true, prefs = {} } = {}) {
  const profile = await mkdtemp(path.join(tmpdir(), 'ntransliteracija-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const all = {
    ...QUIET,
    'marionette.port': port,
    'extensions.webextensions.uuids': JSON.stringify({ [EXTENSION_ID]: EXTENSION_UUID }),
    ...prefs,
  };
  await writeFile(
    path.join(profile, 'user.js'),
    Object.entries(all).map(([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});\n`).join(''),
  );
  const args = ['--profile', profile, '--no-remote', '--marionette', '--width', '1200', '--height', '800'];
  if (headless) args.push('--headless');
  const child = spawn(process.env.FIREFOX || 'firefox', args, {
    // Lets the tests open the extension's own pages and look at the browser's windows.
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' },
    stdio: 'ignore',
  });
  const failedToStart = new Promise((_, reject) => {
    child.once('error', () => reject(new Error('Firefox was not found. Set FIREFOX to its path.')));
  });

  const connectOnce = () => new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => resolve(socket));
    socket.once('error', () => resolve(null));
  });
  const connected = (async () => {
    for (let i = 0; i < 300; i++) {
      const socket = await connectOnce();
      if (socket) return socket;
      await sleep(200);
    }
    throw new Error('Firefox did not start');
  })();
  const socket = await Promise.race([connected, failedToStart]);

  // Messages are "<length>:<json>", requests [0, id, name, params] and
  // answers [1, id, error, result].
  let buffer = Buffer.alloc(0);
  let nextId = 1;
  const waiting = new Map();
  let greeted;
  const greeting = new Promise((resolve) => { greeted = resolve; });
  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const colon = buffer.indexOf(':');
      if (colon < 0) return;
      const length = Number(buffer.subarray(0, colon).toString());
      if (buffer.length < colon + 1 + length) return;
      const message = JSON.parse(buffer.subarray(colon + 1, colon + 1 + length).toString());
      buffer = buffer.subarray(colon + 1 + length);
      if (!Array.isArray(message)) { greeted(); continue; }
      const [, id, error, result] = message;
      const entry = waiting.get(id);
      waiting.delete(id);
      if (error) entry.reject(new Error(`${error.error}: ${error.message}`));
      else entry.resolve(result);
    }
  });
  await greeting;
  const send = (name, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    const body = JSON.stringify([0, id, name, params]);
    socket.write(`${Buffer.byteLength(body)}:${body}`);
  });
  await send('WebDriver:NewSession', {});

  /** Runs a function with the browser's own privileges (not in a page). */
  const inBrowser = async (fn, ...args) => {
    await send('Marionette:SetContext', { value: 'chrome' });
    try {
      const script = `const done = arguments[arguments.length - 1];
        Promise.resolve((${fn}).apply(null, Array.prototype.slice.call(arguments, 0, -1)))
          .then((value) => done({ value }), (error) => done({ error: String(error) }));`;
      const { value } = await send('WebDriver:ExecuteAsyncScript', { script, args, scriptTimeout: 30000 });
      if (value?.error) throw new Error(value.error);
      return value?.value;
    } finally {
      await send('Marionette:SetContext', { value: 'content' });
    }
  };

  let current = null;
  const tab = (handle) => {
    const use = async () => {
      if (current !== handle) await send('WebDriver:SwitchToWindow', { handle, focus: false });
      current = handle;
    };
    const self = {
      handle,
      /** Runs a function in the page, as one of the page's own scripts, and gives back what it returns. */
      async evaluate(fn, ...args) {
        await use();
        const script = `const done = arguments[arguments.length - 1];
          Promise.resolve((${fn}).apply(null, Array.prototype.slice.call(arguments, 0, -1)))
            .then((value) => done({ value }), (error) => done({ error: String(error) }));`;
        const { value } = await send('WebDriver:ExecuteAsyncScript', { script, args, sandbox: null, scriptTimeout: 30000 });
        if (value?.error) throw new Error(value.error);
        return value?.value;
      },
      /** Opens a web address and waits until the page has loaded. */
      async goto(url) {
        await use();
        await send('WebDriver:Navigate', { url });
      },
      async reload() {
        await use();
        await send('WebDriver:Refresh');
      },
      /** Waits until the function gives something true in the page. */
      async waitFor(fn, ...args) {
        for (let i = 0; i < 100; i++) {
          // A page that is just being replaced by another cannot answer.
          const value = await self.evaluate(fn, ...args).catch(() => false);
          if (value) return value;
          await sleep(100);
        }
        throw new Error(`Waited in vain for: ${fn}`);
      },
      text: (selector) => self.evaluate((s) => document.querySelector(s).textContent, selector),
      value: (selector) => self.evaluate((s) => document.querySelector(s).value, selector),
      attribute: (selector, name) => self.evaluate((s, n) => document.querySelector(s).getAttribute(n), selector, name),
      title: () => self.evaluate(() => document.title),
      click: (selector) => self.evaluate((s) => document.querySelector(s).click(), selector),
      /** Makes this the tab the user sees. */
      async show() {
        await send('WebDriver:SwitchToWindow', { handle, focus: true });
        current = handle;
      },
    };
    return self;
  };

  /** Opens a new tab; `url` may also be one of the extension's own pages. */
  const newTab = async (url = 'about:blank', { background = false } = {}) => {
    const before = await send('WebDriver:GetWindowHandles');
    await inBrowser((address, inBackground) => {
      const window = Services.wm.getMostRecentWindow('navigator:browser');
      const added = window.gBrowser.addTab(address, {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
      if (!inBackground) window.gBrowser.selectedTab = added;
    }, url, background);
    let handle;
    for (let i = 0; i < 100 && !handle; i++) {
      handle = (await send('WebDriver:GetWindowHandles')).find((other) => !before.includes(other));
      if (!handle) await sleep(100);
    }
    const opened = tab(handle);
    if (url !== 'about:blank') {
      await opened.waitFor((address) => location.href.startsWith(address) && document.readyState === 'complete', url);
    }
    return opened;
  };

  return {
    newTab,
    inBrowser,
    /** The tab Firefox opened with. */
    firstTab: async () => tab((await send('WebDriver:GetWindowHandle')).value),
    /** Installs the extension from a folder, the way about:debugging does. */
    installExtension: async (folder) => (await send('Addon:Install', { path: folder, temporary: true })).value,
    /** Installs a packed add-on that Mozilla has signed (a language pack). */
    installSigned: async (file) => (await send('Addon:Install', { path: file, temporary: false })).value,
    async close() {
      try { await send('Marionette:Quit'); } catch { /* already gone */ }
      await new Promise((resolve) => {
        if (child.exitCode !== null) resolve();
        else { child.once('exit', resolve); setTimeout(() => { child.kill('SIGKILL'); }, 5000); }
      });
      await rm(profile, { recursive: true, force: true });
    },
  };
}
