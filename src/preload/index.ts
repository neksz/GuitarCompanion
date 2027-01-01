import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import {
  AuthStatus,
  ILoginCredentials,
  ITabAttributes,
  ISettings,
  IStoredDoc
} from '../shared/types'

// Custom APIs for renderer
const api = {
  login: (creds: ILoginCredentials): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('auth:login', creds),
  logout: (): Promise<boolean> => ipcRenderer.invoke('auth:logout'),
  checkAuth: (): Promise<AuthStatus> => ipcRenderer.invoke('auth:check'),
  getFiles: (): Promise<unknown> => ipcRenderer.invoke('mega:files'),
  uploadFile: (
    _file: File,
    path: string,
    name: string,
    attributes?: ITabAttributes
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:upload', { path, name, attributes }),
  uploadData: (
    name: string,
    data: Uint8Array,
    attributes: ITabAttributes
  ): Promise<{ success: boolean; id?: string; error?: string }> =>
    ipcRenderer.invoke('mega:uploadData', { name, data, attributes }),
  readFile: (nodeId: string): Promise<{ success: boolean; data?: Uint8Array; error?: string }> =>
    ipcRenderer.invoke('mega:read', { nodeId }),
  openExternally: (nodeId: string, name: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:openExternally', { nodeId, name }),
  downloadFile: (
    nodeId: string,
    name: string
  ): Promise<{ success: boolean; canceled?: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:download', { nodeId, name }),
  deleteFile: (nodeId: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:delete', { nodeId }),
  renameFile: (nodeId: string, newName: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:rename', { nodeId, newName }),
  updateAttributes: (
    nodeId: string,
    attributes: ITabAttributes
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:updateAttributes', { nodeId, attributes }),
  getFilePath: (file: File): string => webUtils.getPathForFile(file),
  analyzePdf: (filePath: string): Promise<unknown> =>
    ipcRenderer.invoke('pdf:analyze', { filePath }),
  getSettings: (): Promise<ISettings> => ipcRenderer.invoke('mega:getSettings'),
  saveSettings: (settings: ISettings): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('mega:saveSettings', { settings }),
  savePdfFromHtml: (
    html: string,
    defaultName: string
  ): Promise<{ success: boolean; canceled?: boolean; error?: string; filePath?: string }> =>
    ipcRenderer.invoke('pdf:savePdfFromHtml', { html, defaultName }),
  readDoc: (name: string): Promise<{ success: boolean; docs?: IStoredDoc[]; error?: string }> =>
    ipcRenderer.invoke('mega:readDoc', { name }),
  writeDoc: (
    name: string,
    data: unknown,
    replaces: string[]
  ): Promise<{ success: boolean; id?: string; error?: string }> =>
    ipcRenderer.invoke('mega:writeDoc', { name, data, replaces })
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
