import { app, autoUpdater as nativeUpdater, dialog, ipcMain, Menu, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const releases = 'https://github.com/Danipro942/Study-Tracking-Project/releases'

export function setupUpdates(): void {
  ipcMain.handle('app-version', () => app.getVersion())
  if (process.platform !== 'darwin') return
  // Only the release build, which requires Developer ID, enables native installation.
  const signedBuild =
    app.isPackaged &&
    JSON.parse(readFileSync(join(app.getAppPath(), 'package.json'), 'utf8')).signedUpdates === true
  let checking = false
  let ready = false
  let manualCheck = false

  // Use dev-app-update.yml for manual checks from npm run dev.
  autoUpdater.forceDevUpdateConfig = !app.isPackaged
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowPrerelease = false
  autoUpdater.allowDowngrade = false

  const message = (title: string, detail: string): Promise<Electron.MessageBoxReturnValue> =>
    dialog.showMessageBox({ type: 'info', message: title, detail, buttons: ['OK'] })

  autoUpdater.on('error', (error) => {
    console.warn('Update failed:', error.message)
    ready = false
  })
  // The ZIP transfer can finish before macOS verifies and stages the update.
  async function downloadAndStage(): Promise<void> {
    let staged: () => void
    let failed: (error: Error) => void
    const staging = new Promise<void>((resolve, reject) => {
      staged = resolve
      failed = reject
      nativeUpdater.once('update-downloaded', staged)
      nativeUpdater.once('error', failed)
    })
    try {
      await Promise.all([staging, autoUpdater.downloadUpdate()])
    } finally {
      nativeUpdater.off('update-downloaded', staged!)
      nativeUpdater.off('error', failed!)
    }
  }

  async function check(manual: boolean): Promise<void> {
    if (ready) {
      await message('Update downloaded', 'Save your session and quit Study Tracker to install it.')
      return
    }
    if (checking) {
      if (manual) {
        manualCheck = true
        await message('Update in progress', 'Study Tracker is already checking or downloading.')
      }
      return
    }
    checking = true
    manualCheck = manual
    let downloading = false
    try {
      const result = await autoUpdater.checkForUpdates()
      if (!result) throw new Error('Update checks unavailable')
      if (!result.isUpdateAvailable) {
        if (manualCheck) await message('You’re up to date', 'Study Tracker ' + app.getVersion())
        return
      }
      const { response } = await dialog.showMessageBox({
        type: 'info',
        message: 'Study Tracker ' + result.updateInfo.version + ' is available',
        detail: signedBuild
          ? 'Download now and install when you quit. Your current session will stay open.'
          : 'Would you like to open GitHub to download the update? Install the new version manually.',
        buttons: [signedBuild ? 'Download update' : 'Open GitHub', 'Later'],
        cancelId: 1
      })
      if (response !== 0) return
      if (!signedBuild) {
        await shell.openExternal(releases + '/latest')
        return
      }
      downloading = true
      await downloadAndStage()
      ready = true
      await message(
        'Update downloaded',
        'Save your session and quit Study Tracker when you’re ready to install.'
      )
    } catch (err) {
      if (!manualCheck && !downloading) return
      const code = (err as NodeJS.ErrnoException).code
      // GitHub can return an empty feed before the first stable release.
      // Verify this separately so a network error never looks like success.
      if (
        code === 'ERR_UPDATER_NO_PUBLISHED_VERSIONS' ||
        (!downloading && (await noStableReleases()))
      ) {
        await message(
          'No updates available',
          'Study Tracker ' + app.getVersion() + ' · No stable release has been published yet.'
        )
        return
      }
      await message(
        downloading ? 'Update failed' : 'Couldn’t check for updates',
        'Check your connection and try again later.'
      )
    } finally {
      checking = false
    }
  }

  let startupCheck: NodeJS.Timeout | undefined
  function checkNow(): Promise<void> {
    clearTimeout(startupCheck)
    return check(true)
  }
  ipcMain.handle('check-for-updates', checkNow)

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: app.name,
        submenu: [
          { role: 'about' },
          { label: 'Check for Updates…', click: () => void checkNow() },
          { label: 'Release Notes', click: () => void shell.openExternal(releases) },
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          { role: 'quit' }
        ]
      },
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
      { role: 'help' }
    ])
  )
  if (app.isPackaged) startupCheck = setTimeout(() => void check(false), 10000).unref()
}

async function noStableReleases(): Promise<boolean> {
  try {
    const response = await fetch(
      'https://api.github.com/repos/Danipro942/Study-Tracking-Project/releases?per_page=100',
      {
        signal: AbortSignal.timeout(5000)
      }
    )
    if (!response.ok) return false
    const entries = await response.json()
    return (
      Array.isArray(entries) &&
      entries.length < 100 &&
      entries.every((entry) => entry.draft === true || entry.prerelease === true)
    )
  } catch {
    return false
  }
}
