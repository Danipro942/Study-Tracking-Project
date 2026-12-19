import { setupUpdates } from './updates'
import { app, shell, BrowserWindow, ipcMain, Notification } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
// @ts-ignore: Missing type definitions for this package
import installExtension, { REACT_DEVELOPER_TOOLS } from 'electron-devtools-installer'
// Python
import { spawn, ChildProcess } from 'child_process'

// Kill procesds when the app closes
let pythonProcess: ChildProcess | null = null

// In development, main.py runs through the project's venv. In a packaged
// app there's no guarantee the end user's machine has Python (or the exact
// packages main.py needs) installed — and the venv itself isn't portable at
// all, since its interpreter is a symlink to a path specific to this
// machine. So the packaged build instead ships a standalone executable
// (built with PyInstaller — see package.json's "build:backend" script)
// that bundles Python + all dependencies together, placed under
// extraResources in electron-builder.yml.
function getPythonBackendCommand(): { command: string; args: string[] } {
  if (app.isPackaged) {
    const executableName = process.platform === 'win32'
      ? 'study-tracker-backend.exe'
      : 'study-tracker-backend'
    const command = join(process.resourcesPath, 'backend', 'study-tracker-backend', executableName)
    return { command, args: [] }
  }

  // '-u' is CRITICAL: it forces Python to send logs to Electron immediately
  const pythonPath = join(__dirname, '../../venv/bin/python') // Adjust this path to your Python executable
  const scriptPath = join(__dirname, '../../src/main/backend/main.py')
  return { command: pythonPath, args: ['-u', scriptPath] }
}

function createWindow(): void {

  // Create the browser window.
  // The `icon` option sets the window/taskbar icon on Windows and Linux.
  // On macOS it's a no-op for BrowserWindow — the Dock icon there is set
  // separately below via app.dock.setIcon(), which is the actual thing
  // visible in dev mode (a packaged .app instead gets its icon from
  // build/icon.icns, baked in at build time).
  const mainWindow = new BrowserWindow({
    backgroundColor: '#050506',
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    minWidth: 760,
    minHeight: 560,
    width: 1920,
    height: 1080,
    show: false,
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      webSecurity: false, // This is important to allow loading the AI feed from Python
    }
  })

  // --- Python Launch Logic ---
  const { command, args } = getPythonBackendCommand()

  console.log('Electron __dirname:', __dirname)
  console.log('app.isPackaged:', app.isPackaged)
  console.log('Launching Python backend:', command, args)

  pythonProcess = spawn(command, args)

  // Listen to the 'print' statements from Python
  pythonProcess.stdout?.on('data', (data) => {
    const rawData = data.toString();
    try {
      const parsed = JSON.parse(rawData);
      // We send this to the Dashboard (Rederer) via IPC
      mainWindow.webContents.send('ai-status', parsed)
    } catch {
      console.log('Python log:', rawData)
    }
  })


  pythonProcess.stderr?.on('data', (data) => {
    console.error(`Python Error: ${data}`)
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })






  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })



  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}



// 4. IMPORTANT: Kill the AI process when the app closes
app.on('window-all-closed', () => {
  if (pythonProcess) {
    pythonProcess.kill()
  }
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // macOS ignores BrowserWindow's `icon` option — the Dock icon has its own
  // API. Only relevant in dev: a packaged .app instead gets its Dock icon
  // from build/icon.icns automatically, baked in at build time.
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(icon)
  }

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  ipcMain.handle('open-camera-settings', async () => {

    console.log('\n================================================')
    console.log('🚨 IPC MESSAGE RECEIVED: Opening Camera Settings!')
    console.log('================================================\n')

    const platform = process.platform
    console.error('Received request to open camera settings on platform:', platform)
    try {

      if (platform === 'darwin') {
        // Opens System Settings -> Privacy -> Camera on Mac
        await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera')
      } else if (platform === 'win32') {
        // Opens Camera Privacy Settings on Windows
        await shell.openExternal('ms-settings:privacy-webcam')
      }
      return "Success! Settings opened."
    } catch (error) {
      console.error('Failed to open camera settings:', error)
      return "Failed to open settings."

    }
  })

  ipcMain.handle('notify-module-complete', (_e, moduleTitle: string) => {
    const notification = new Notification({
      title: 'Module Complete! 🎉',
      body: `You've Done  ${moduleTitle}! Want to move to the next module?:`,
      actions: [
        { type: 'button', text: 'Yes, Next Module' },
        { type: 'button', text: 'No, I want to review this module' },
      ]
    })
    return new Promise((resolve) => {
      notification.on('action', (_event, index) => {
        resolve(index === 0 ? 'advance' : 'stay')
      })
      notification.on('click', () => resolve('stay')) // If the user clicks the notification body, treat it as "stay"
      notification.show()
    })
  })



  createWindow()
  setupUpdates()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })


  console.log('App is ready, main window created, and IPC handlers set up.')
  electronApp.setAppUserModelId('com.electron')
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
