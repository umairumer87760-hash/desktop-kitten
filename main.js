const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// Prevents GPU transparency glitches on some Windows 11 drivers
app.disableHardwareAcceleration();

let mainWindow = null;
let tray = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  // workArea excludes the Windows taskbar, so workArea.y + workArea.height is the exact top edge of the taskbar
  const { x, y, width, height } = primaryDisplay.workArea;

  mainWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // Keep above regular windows and taskbar popups
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // Start with click-through enabled; renderer toggles this dynamically based on pixel alpha
  mainWindow.setIgnoreMouseEvents(true, { forward: true });

  mainWindow.loadFile('index.html');

  // Re-align automatically if Windows resolution, DPI scaling, or taskbar height changes
  screen.on('display-metrics-changed', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const updatedArea = screen.getPrimaryDisplay().workArea;
    mainWindow.setBounds(updatedArea);
    mainWindow.webContents.send('workarea-updated', updatedArea);
  });
}

function createTray() {
  const customTrayPath = path.join(__dirname, 'sprites', 'tray.png');
  const fallbackSpritePath = path.join(__dirname, 'sprites', 'idle.png');
  const iconPath = fs.existsSync(customTrayPath) ? customTrayPath : fallbackSpritePath;

  const trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(trayIcon);
  tray.setToolTip('Desktop Kitten');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Play / Chase Cursor',
      click: () => mainWindow?.webContents.send('pet-command', 'play')
    },
    {
      label: 'Clean / Groom',
      click: () => mainWindow?.webContents.send('pet-command', 'groom')
    },
    {
      label: 'Take a Nap',
      click: () => mainWindow?.webContents.send('pet-command', 'sleep')
    },
    {
      label: 'Reset to Taskbar',
      click: () => mainWindow?.webContents.send('pet-command', 'reset')
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit()
    }
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    mainWindow?.webContents.send('pet-command', 'play');
  });
}

// Toggle click-through when mouse enters/leaves opaque kitten pixels
ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) {
    win.setIgnoreMouseEvents(ignore, options || {});
  }
});

// Provide global cursor position relative to workArea so kitten can chase mouse even during click-through
ipcMain.handle('get-cursor-pos', () => {
  const point = screen.getCursorScreenPoint();
  const workArea = screen.getPrimaryDisplay().workArea;
  return {
    x: point.x - workArea.x,
    y: point.y - workArea.y
  };
});

app.whenReady().then(() => {
  // Small delay improves transparent window reliability on Windows 11
  setTimeout(() => {
    createWindow();
    createTray();
  }, 150);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
