/**
 * Sandboxed preload: exposes a tiny, frozen, read-only bridge.
 *
 * Deliberately no ipcRenderer / Node APIs are exposed to the React app.
 * The renderer talks to the backend directly over HTTPS with the same
 * httpOnly cookie session as the web application.
 */
import { contextBridge } from 'electron';

const desktopBridge = Object.freeze({
  isDesktop: true as const,
  platform: process.platform,
  versions: Object.freeze({
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  }),
});

contextBridge.exposeInMainWorld('myDashDesktop', desktopBridge);
