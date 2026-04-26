const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // Window controls
    window: {
        minimize: () => ipcRenderer.invoke('window:minimize'),
        maximize: () => ipcRenderer.invoke('window:maximize'),
        close: () => ipcRenderer.invoke('window:close'),
        isMaximized: () => ipcRenderer.invoke('window:isMaximized')
    },

    // Updates
    updates: {
        check: () => ipcRenderer.invoke('update:check'),
        download: () => ipcRenderer.invoke('update:download'),
        install: () => ipcRenderer.invoke('update:install'),
        onStatus: (callback) => ipcRenderer.on('update:status', (_, status, info) => callback(status, info)),
        onProgress: (callback) => ipcRenderer.on('update:progress', (_, percent) => callback(percent))
    },

    // Notes
    notes: {
        list: () => ipcRenderer.invoke('notes:list'),
        get: (id) => ipcRenderer.invoke('notes:get', id),
        save: (note) => ipcRenderer.invoke('notes:save', note),
        delete: (id) => ipcRenderer.invoke('notes:delete', id),
        exportMarkdown: (note) => ipcRenderer.invoke('notes:exportMarkdown', note)
    },

    // Files
    files: {
        saveImage: (noteId, fileName, dataUrl) => ipcRenderer.invoke('files:saveImage', noteId, fileName, dataUrl),
        getImage: (filePath) => ipcRenderer.invoke('files:getImage', filePath),
        deleteImage: (filePath) => ipcRenderer.invoke('files:deleteImage', filePath),
        saveFile: (noteId, fileName, dataUrl) => ipcRenderer.invoke('files:saveFile', noteId, fileName, dataUrl),
        readFile: (filePath) => ipcRenderer.invoke('files:readFile', filePath),
        deleteFile: (filePath) => ipcRenderer.invoke('files:deleteFile', filePath),
        pickFiles: () => ipcRenderer.invoke('files:pickFiles'),
        pickImages: () => ipcRenderer.invoke('files:pickImages')
    },

    // Settings
    settings: {
        load: () => ipcRenderer.invoke('settings:load'),
        save: (settings) => ipcRenderer.invoke('settings:save', settings)
    },

    // Shell
    shell: {
        openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url)
    },

    // Links
    links: {
        fetchMeta: (url) => ipcRenderer.invoke('links:fetchMeta', url)
    },

    // Backup
    backup: {
        export: () => ipcRenderer.invoke('backup:export'),
        import: () => ipcRenderer.invoke('backup:import')
    },

    // AI Chat
    ai: {
        stream: (messages, preferredModel, imageData) => ipcRenderer.send('ai:stream', { messages, preferredModel, imageData }),
        stopStream: () => ipcRenderer.send('ai:stop'),
        onChunk: (callback) => {
            ipcRenderer.removeAllListeners('ai:chunk');
            ipcRenderer.on('ai:chunk', (_, chunk) => callback(chunk));
        },
        onDone: (callback) => {
            ipcRenderer.removeAllListeners('ai:done');
            ipcRenderer.on('ai:done', () => callback());
        },
        onError: (callback) => {
            ipcRenderer.removeAllListeners('ai:error');
            ipcRenderer.on('ai:error', (_, error) => callback(error));
        },
        onProviderInfo: (callback) => {
            ipcRenderer.removeAllListeners('ai:provider-info');
            ipcRenderer.on('ai:provider-info', (_, info) => callback(info));
        }
    },
    
    // Storage
    storage: {
        getPath: () => ipcRenderer.invoke('storage:getPath'),
        openFolder: () => ipcRenderer.invoke('storage:openFolder'),
        pickFolder: () => ipcRenderer.invoke('storage:pickFolder'),
        setPath: (path) => ipcRenderer.invoke('storage:setPath', path)
    }
});
