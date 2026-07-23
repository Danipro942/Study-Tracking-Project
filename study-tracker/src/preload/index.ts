import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  openCameraSettings: () => ipcRenderer.invoke('open-camera-settings'),
  notifyModuleComplete: (moduleTitle: string) => ipcRenderer.invoke('notify-module-complete', moduleTitle)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('electron', electronAPI)
  contextBridge.exposeInMainWorld('api', api)
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}