const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
let serverProcess = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Curator Studio',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Set the data directory for the Next.js process
  const userDataPath = app.getPath('userData');
  console.log('ELECTRON_USER_DATA_PATH:', userDataPath);
  process.env.CURATOR_DATA_DIR = userDataPath;

  if (isDev) {
    // Start Next.js dev server
    const nextPath = path.join(__dirname, '../node_modules/.bin/next');
    serverProcess = spawn(nextPath, ['dev'], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, PORT: '3333' },
      shell: true
    });

    serverProcess.stdout.on('data', (data) => {
      console.log(`NextDev: ${data}`);
      if (data.toString().includes('ready on') || data.toString().includes('http://localhost:3333')) {
        win.loadURL('http://localhost:3333');
      }
    });

    // If it takes too long, just try to load
    setTimeout(() => {
      if (win.getURL() === '') {
        win.loadURL('http://localhost:3333');
      }
    }, 10000);

    // win.webContents.openDevTools();
  } else {
    // In production, we start the Next.js server
    // For a real app, you might want to find a free port
    const nextPath = path.join(__dirname, '../node_modules/.bin/next');
    serverProcess = spawn(nextPath, ['start'], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, NODE_ENV: 'production', PORT: '3333' },
      shell: true
    });

    serverProcess.stdout.on('data', (data) => {
      console.log(`Next.js: ${data}`);
      if (data.toString().includes('started server on')) {
        win.loadURL('http://localhost:3333');
      }
    });

    serverProcess.stderr.on('data', (data) => {
      console.error(`Next.js Error: ${data}`);
    });
  }

  win.on('closed', () => {
    if (serverProcess) {
      serverProcess.kill();
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('quit', () => {
  if (serverProcess) {
    serverProcess.kill();
  }
});
