/**
 * Electron main process for MY DASH.
 *
 * Architecture: the desktop shell loads the locally built React frontend
 * (served from the packaged `dist/` through the privileged `app://` scheme)
 * and talks to the already-deployed HTTPS Express API. The backend is NOT
 * bundled here and no backend secrets live in this process.
 */
import {
  app,
  BrowserWindow,
  Menu,
  protocol,
  session,
  shell,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';

/** Injected at build time by scripts/build-electron.mjs (origin only). */
declare const __API_ORIGIN__: string;

const APP_TITLE = 'MY DASH';
const APP_SCHEME = 'app';
const APP_HOST = 'my-dash';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const API_ORIGIN = __API_ORIGIN__;
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;
const IS_DEV = Boolean(DEV_SERVER_URL);

let mainWindow: BrowserWindow | null = null;

const MIME_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function mimeFor(filePath: string): string {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
}

/** Content-Security-Policy for the packaged renderer (no remote code). */
function contentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    // Iconify icons are fetched on demand by @iconify/react.
    `connect-src 'self' ${API_ORIGIN} https://fonts.googleapis.com https://fonts.gstatic.com https://api.iconify.design https://api.simplesvg.com https://api.unisvg.com`,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** Only the local app content (or the dev server in development) is trusted. */
function isTrustedUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === `${APP_SCHEME}:` && url.host === APP_HOST) return true;
    if (IS_DEV && DEV_SERVER_URL && url.origin === new URL(DEV_SERVER_URL).origin) {
      return true;
    }
  } catch {
    /* malformed URL */
  }
  return false;
}

/** Only plain web links may be handed to the system browser. */
function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const { protocol: scheme } = new URL(rawUrl);
    return scheme === 'https:' || scheme === 'http:';
  } catch {
    return false;
  }
}

/**
 * Serve the packaged React build from `app://my-dash/...`.
 * Registered as a standard+secure scheme so the History API, cookies and
 * fetch behave like a normal web origin.
 */
function registerAppProtocol(): void {
  protocol.handle(APP_SCHEME, async (request) => {
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    if (url.host !== APP_HOST) {
      return new Response('Not found', { status: 404 });
    }

    const distRoot = path.resolve(app.getAppPath(), 'dist');
    let relative: string;
    try {
      relative = decodeURIComponent(url.pathname);
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    relative = relative === '/' ? 'index.html' : relative.replace(/^\/+/, '');

    const candidate = path.resolve(distRoot, relative);
    if (candidate !== distRoot && !candidate.startsWith(`${distRoot}${path.sep}`)) {
      return new Response('Forbidden', { status: 403 });
    }

    let filePath = candidate;
    try {
      if (!fs.statSync(filePath).isFile()) throw new Error('not a file');
    } catch {
      // SPA fallback (mirrors the web deployment's rewrite), but never for
      // missing assets such as /assets/index-abc.js.
      if (path.extname(relative)) {
        return new Response('Not found', { status: 404 });
      }
      filePath = path.join(distRoot, 'index.html');
    }

    try {
      const data = await fs.promises.readFile(filePath);
      return new Response(new Uint8Array(data), {
        headers: {
          'content-type': mimeFor(filePath),
          'content-security-policy': contentSecurityPolicy(),
          'x-content-type-options': 'nosniff',
        },
      });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

function hardenSession(): void {
  const ses = session.defaultSession;

  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const url = details?.requestingUrl || webContents?.getURL() || '';
    // Native notifications are the only permission this app needs.
    callback(permission === 'notifications' && isTrustedUrl(url));
  });

  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    return permission === 'notifications' && isTrustedUrl(requestingOrigin);
  });

  // Deny device access (USB, serial, HID, Bluetooth...) by default.
  ses.setDevicePermissionHandler(() => false);
}

function hardenWebContents(): void {
  app.on('web-contents-created', (_event, contents) => {
    // No new Electron windows: validated web links go to the system browser.
    contents.setWindowOpenHandler(({ url }) => {
      if (isSafeExternalUrl(url)) {
        void shell.openExternal(url);
      }
      return { action: 'deny' };
    });

    const blockUntrustedNavigation = (event: Electron.Event, url: string): void => {
      if (isTrustedUrl(url)) return;
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        void shell.openExternal(url);
      }
    };

    contents.on('will-navigate', blockUntrustedNavigation);
    contents.on('will-redirect', blockUntrustedNavigation);
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}

function createWindow(): void {
  const iconPath = IS_DEV
    ? path.join(app.getAppPath(), 'public', 'logo.png')
    : path.join(app.getAppPath(), 'dist', 'logo.png');

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    resizable: true,
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      devTools: IS_DEV,
      // Focus/Pomodoro/Water timers must stay accurate while minimized.
      backgroundThrottling: false,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Keep the native window title stable instead of the document title.
  mainWindow.on('page-title-updated', (event) => event.preventDefault());

  if (IS_DEV && DEV_SERVER_URL) {
    void mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    void mainWindow.loadURL(`${APP_ORIGIN}/`);
  }
}

app.setName(APP_TITLE);

// Must run before `app.ready`.
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    registerAppProtocol();
    hardenSession();
    hardenWebContents();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
