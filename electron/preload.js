const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
    resizeWindow: (width, height) => ipcRenderer.send('resize-window', width, height),
    startResizing: () => ipcRenderer.send('start-resizing'),
    stopResizing: () => ipcRenderer.send('stop-resizing'),
    getSources: () => ipcRenderer.invoke('GET_SOURCES'),
    chatWithBot: (history, newMessage, apiKey, context, githubUrl, githubToken, model, provider) => ipcRenderer.invoke('CHAT_WITH_BOT', { history, newMessage, apiKey, context, githubUrl, githubToken, model, provider }),
    transcribeAudio: (buffer, apiKey, provider, model) => ipcRenderer.invoke('TRANSCRIPTION', { buffer, apiKey, provider, model }),
    // Screenshot APIs
    captureScreenshot: (sourceId, saveToFile) => ipcRenderer.invoke('CAPTURE_SCREENSHOT', { sourceId, saveToFile }),
    getScreenshotSources: () => ipcRenderer.invoke('GET_SCREENSHOT_SOURCES'),
    extractTextFromImage: (imageBase64) => ipcRenderer.invoke('EXTRACT_TEXT_FROM_IMAGE', { imageBase64 }),
    captureWindowArea: () => ipcRenderer.invoke('CAPTURE_WINDOW_AREA'),
    setFocusable: (focusable) => ipcRenderer.invoke('SET_FOCUSABLE', focusable),
    setFocusMode: (enabled) => ipcRenderer.invoke('SET_FOCUS_MODE', enabled),
    setIgnoreMouseEvents: (ignore, options) => ipcRenderer.invoke('SET_IGNORE_MOUSE_EVENTS', ignore, options),
    onGlobalScreenshotTrigger: (callback) => {
        ipcRenderer.on('global-screenshot-trigger', callback);
        return () => ipcRenderer.removeListener('global-screenshot-trigger', callback);
    },
    quitApp: () => ipcRenderer.invoke('QUIT_APP'),
    // GitHub OAuth
    githubLogin: () => ipcRenderer.invoke('GITHUB_LOGIN'),
    githubGetRepos: () => ipcRenderer.invoke('GITHUB_GET_REPOS'),
    githubCheckAuth: () => ipcRenderer.invoke('GITHUB_CHECK_AUTH'),
    githubLogout: () => ipcRenderer.invoke('GITHUB_LOGOUT'),
    githubGetToken: () => ipcRenderer.invoke('GITHUB_GET_TOKEN'),
    onUpdateAvailable: (callback) => ipcRenderer.on('update-available', (event, info) => callback(info))
})

console.log("Electron preload loaded")
