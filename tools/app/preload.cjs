/* Єдине, що сторінка гри може попросити у вікна програми. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { quit: () => ipcRenderer.send('quit'), full: () => ipcRenderer.invoke('full'), isFull: () => ipcRenderer.invoke('isFull'), windows: process.platform === 'win32', shortcut: () => ipcRenderer.invoke('shortcut'), browse: () => ipcRenderer.send('browse'), link: (f) => ipcRenderer.on('tubelink', (e, t) => f(String(t))), tube: (f) => ipcRenderer.on('tubekey', (e, k) => f(String(k))) });
