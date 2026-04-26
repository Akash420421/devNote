const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

// Load environment variables from .env file
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const [key, ...vals] = line.split('=');
      if (key && vals.length) process.env[key.trim()] = vals.join('=').trim();
    });
  }
} catch (e) { console.error('Failed to load .env:', e); }

// Configure autoUpdater
autoUpdater.autoDownload = false; // We'll ask the user first
autoUpdater.allowPrerelease = false;

// App data directory
let DATA_DIR = path.join(app.getPath('userData'), 'devNotes');
let NOTES_DIR = path.join(DATA_DIR, 'notes');
let FILES_DIR = path.join(DATA_DIR, 'files');
let IMAGES_DIR = path.join(DATA_DIR, 'images');
const SETTINGS_FILE = path.join(app.getPath('userData'), 'settings.json'); // Keep settings in appData

// Ensure directories exist
function ensureDirectories(customPath = null) {
  if (customPath) {
    DATA_DIR = customPath;
    NOTES_DIR = path.join(DATA_DIR, 'notes');
    FILES_DIR = path.join(DATA_DIR, 'files');
    IMAGES_DIR = path.join(DATA_DIR, 'images');
  }

  [DATA_DIR, NOTES_DIR, FILES_DIR, IMAGES_DIR].forEach(dir => {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    } catch (e) { console.error(`Failed to create directory ${dir}:`, e); }
  });
}

// Settings management
function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      if (settings.storagePath) {
        ensureDirectories(settings.storagePath);
      }
      return settings;
    }
  } catch (e) { console.error('Failed to load settings:', e); }
  return { 
    theme: 'dark', 
    accentColor: '210, 100%, 60%',
    fontSize: 14,
    autoSave: true,
    appLockPin: null,
    windowBounds: { width: 1200, height: 800 }
  };
}

function saveSettings(settings) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
}

let mainWindow;

function createWindow() {
  const settings = loadSettings();
  const bounds = settings.windowBounds || { width: 1200, height: 800 };

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    icon: path.join(__dirname, 'src', 'assets', 'icon.png'),
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Save window bounds on resize/move
  mainWindow.on('resize', () => saveBounds());
  mainWindow.on('move', () => saveBounds());

  function saveBounds() {
    const settings = loadSettings();
    settings.windowBounds = mainWindow.getBounds();
    saveSettings(settings);
  }
}

app.whenReady().then(() => {
  ensureDirectories();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── IPC Handlers ──────────────────────────────────────────────

// Window controls
ipcMain.handle('window:minimize', () => mainWindow.minimize());
ipcMain.handle('window:maximize', () => {
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});
ipcMain.handle('window:close', () => mainWindow.close());
ipcMain.handle('window:isMaximized', () => mainWindow.isMaximized());

// ── Auto Updates ──────────────────────────────────────────────
autoUpdater.on('checking-for-update', () => {
  mainWindow.webContents.send('update:status', 'checking');
});

autoUpdater.on('update-available', (info) => {
  mainWindow.webContents.send('update:status', 'available', info);
});

autoUpdater.on('update-not-available', () => {
  mainWindow.webContents.send('update:status', 'not-available');
});

autoUpdater.on('error', (err) => {
  mainWindow.webContents.send('update:status', 'error', err.message);
});

autoUpdater.on('download-progress', (progressObj) => {
  mainWindow.webContents.send('update:progress', progressObj.percent);
});

autoUpdater.on('update-downloaded', () => {
  mainWindow.webContents.send('update:status', 'downloaded');
});

ipcMain.handle('update:check', () => {
  autoUpdater.checkForUpdatesAndNotify().catch(err => {
    console.error('Check for updates failed:', err);
  });
});

ipcMain.handle('update:download', () => {
  autoUpdater.downloadUpdate();
});

ipcMain.handle('update:install', () => {
  autoUpdater.quitAndInstall();
});

// Notes CRUD
ipcMain.handle('notes:list', () => {
  try {
    ensureDirectories(); // Force check before every list
    if (!fs.existsSync(NOTES_DIR)) fs.mkdirSync(NOTES_DIR, { recursive: true });
    const files = fs.readdirSync(NOTES_DIR).filter(f => f.endsWith('.json'));
    const notes = [];
    files.forEach(f => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(NOTES_DIR, f), 'utf-8'));
        if (data && data.id) notes.push(data);
      } catch (e) { console.error(`Corrupt note file: ${f}`, e); }
    });
    return notes.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  } catch (e) { 
    console.error('Failed to list notes:', e);
    return []; 
  }
});

ipcMain.handle('notes:get', (_, id) => {
  try {
    const filePath = path.join(NOTES_DIR, `${id}.json`);
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (e) { return null; }
});

ipcMain.handle('notes:save', (_, note) => {
  try {
    ensureDirectories(); // Force check before every save
    if (!fs.existsSync(NOTES_DIR)) fs.mkdirSync(NOTES_DIR, { recursive: true });
    const filePath = path.join(NOTES_DIR, `${note.id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(note, null, 2));
    return true;
  } catch (e) {
    console.error('Failed to save note:', e);
    return false;
  }
});

ipcMain.handle('notes:delete', (_, id) => {
  try {
    const filePath = path.join(NOTES_DIR, `${id}.json`);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    // Clean up associated files
    const noteImgDir = path.join(IMAGES_DIR, id);
    const noteFileDir = path.join(FILES_DIR, id);
    if (fs.existsSync(noteImgDir)) fs.rmSync(noteImgDir, { recursive: true });
    if (fs.existsSync(noteFileDir)) fs.rmSync(noteFileDir, { recursive: true });
    return true;
  } catch (e) { return false; }
});

// File operations
ipcMain.handle('files:saveImage', async (_, noteId, fileName, dataUrl) => {
  try {
    const dir = path.join(IMAGES_DIR, noteId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '');
    const filePath = path.join(dir, fileName);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    return filePath;
  } catch (e) { return null; }
});

ipcMain.handle('files:getImage', async (_, filePath) => {
  try {
    const data = fs.readFileSync(filePath);
    const ext = path.extname(filePath).slice(1);
    return `data:image/${ext};base64,${data.toString('base64')}`;
  } catch (e) { return null; }
});

ipcMain.handle('files:deleteImage', async (_, filePath) => {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return true;
  } catch (e) { return false; }
});

ipcMain.handle('files:saveFile', async (_, noteId, fileName, dataUrl) => {
  try {
    const dir = path.join(FILES_DIR, noteId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, '');
    const filePath = path.join(dir, fileName);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    return filePath;
  } catch (e) { return null; }
});

ipcMain.handle('files:readFile', async (_, filePath) => {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (e) { return null; }
});

ipcMain.handle('files:deleteFile', async (_, filePath) => {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return true;
  } catch (e) { return false; }
});

ipcMain.handle('files:pickFiles', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Supported Files', extensions: ['txt', 'json', 'pdf', 'md', 'docx'] }
    ]
  });
  if (result.canceled) return [];
  return result.filePaths.map(fp => ({
    name: path.basename(fp),
    path: fp,
    size: fs.statSync(fp).size
  }));
});

ipcMain.handle('files:pickImages', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }
    ]
  });
  if (result.canceled) return [];
  return result.filePaths;
});

// Storage
ipcMain.handle('storage:getPath', () => DATA_DIR);
ipcMain.handle('storage:openFolder', () => shell.openPath(DATA_DIR));
ipcMain.handle('storage:pickFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Select Storage Folder'
  });
  return result.canceled ? null : result.filePaths[0];
});
ipcMain.handle('storage:setPath', (_, customPath) => {
  try {
    if (!customPath || !fs.existsSync(customPath)) return false;
    const settings = loadSettings();
    settings.storagePath = customPath;
    saveSettings(settings);
    ensureDirectories(customPath);
    return true;
  } catch (e) { return false; }
});

// Settings
ipcMain.handle('settings:load', () => loadSettings());
ipcMain.handle('settings:save', (_, settings) => {
  saveSettings(settings);
  return true;
});

// Shell
ipcMain.handle('shell:openExternal', (_, url) => shell.openExternal(url));

// Link fetch
ipcMain.handle('links:fetchMeta', async (_, url) => {
  try {
    const { net } = require('electron');
    return new Promise((resolve) => {
      const request = net.request(url);
      let body = '';
      request.on('response', (response) => {
        response.on('data', (chunk) => { body += chunk.toString(); });
        response.on('end', () => {
          const titleMatch = body.match(/<title[^>]*>([^<]+)<\/title>/i);
          const iconMatch = body.match(/<link[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i);
          resolve({
            title: titleMatch ? titleMatch[1].trim() : '',
            favicon: iconMatch ? iconMatch[1] : ''
          });
        });
      });
      request.on('error', () => resolve({ title: '', favicon: '' }));
      request.end();
    });
  } catch (e) { return { title: '', favicon: '' }; }
});

// Backup/Restore
ipcMain.handle('backup:export', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `devNotes-backup-${Date.now()}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (result.canceled) return false;
  try {
    const notes = fs.readdirSync(NOTES_DIR).filter(f => f.endsWith('.json')).map(f =>
      JSON.parse(fs.readFileSync(path.join(NOTES_DIR, f), 'utf-8'))
    );
    const settings = loadSettings();
    fs.writeFileSync(result.filePath, JSON.stringify({ notes, settings }, null, 2));
    return true;
  } catch (e) { return false; }
});

ipcMain.handle('backup:import', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (result.canceled) return false;
  try {
    const data = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf-8'));
    if (data.notes) {
      data.notes.forEach(note => {
        fs.writeFileSync(path.join(NOTES_DIR, `${note.id}.json`), JSON.stringify(note, null, 2));
      });
    }
    if (data.settings) saveSettings(data.settings);
    return true;
  } catch (e) { return false; }
});

// Export as Markdown
ipcMain.handle('notes:exportMarkdown', async (_, note) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `${note.title || 'note'}.md`,
    filters: [{ name: 'Markdown', extensions: ['md'] }]
  });
  if (result.canceled) return false;
  try {
    let md = `# ${note.title}\n\n`;
    note.blocks.forEach(block => {
      md += `## ${block.title}\n\n`;
      if (block.type === 'notes') md += `${block.content.text || ''}\n\n`;
      else if (block.type === 'apikeys') {
        (block.content.keys || []).forEach(k => md += `- **${k.label}**: \`${k.key}\`\n`);
        md += '\n';
      }
      else if (block.type === 'prompts') {
        (block.content.prompts || []).forEach(p => md += `### ${p.category || 'General'}\n${p.text}\n\n`);
      }
      else if (block.type === 'links') {
        (block.content.links || []).forEach(l => md += `- [${l.title || l.url}](${l.url}) — ${l.description || ''}\n`);
        md += '\n';
      }
    });
    fs.writeFileSync(result.filePath, md);
    return true;
  } catch (e) { return false; }
});

// ── AI Chat Streaming ─────────────────────────────────────────
const https = require('https');

const AI_PROVIDERS = [
  {
    name: 'Groq',
    hostname: 'api.groq.com',
    path: '/openai/v1/chat/completions',
    key: process.env.GROQ_API_KEY || '',
    buildBody: (messages) => ({
      model: 'llama-3.3-70b-versatile',
      messages,
      max_tokens: 8192,
      temperature: 0.7,
      stream: true
    }),
    format: 'openai',
    supportsVision: false
  },
  {
    name: 'Kimi K2.5',
    hostname: 'integrate.api.nvidia.com',
    path: '/v1/chat/completions',
    key: process.env.NVIDIA_API_KEY || '',
    buildBody: (messages) => ({
      model: 'moonshotai/kimi-k2.5',
      messages,
      max_tokens: 16384,
      temperature: 1.0,
      top_p: 1.0,
      stream: true,
      chat_template_kwargs: { thinking: true }
    }),
    format: 'openai',
    supportsVision: false
  },
  {
    name: 'Gemini',
    hostname: 'generativelanguage.googleapis.com',
    path: '/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse',
    key: process.env.GEMINI_API_KEY || '',
    buildBody: (messages, imageData) => {
      const contents = messages.map(m => {
        const parts = [{ text: m.content }];
        // If this message has image data, add it
        if (m.imageData) {
          parts.unshift({
            inline_data: {
              mime_type: m.imageMime || 'image/png',
              data: m.imageData
            }
          });
        }
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts
        };
      });
      // If standalone imageData passed, attach to last user message
      if (imageData && contents.length > 0) {
        const lastUser = [...contents].reverse().find(c => c.role === 'user');
        if (lastUser) {
          lastUser.parts.unshift({
            inline_data: {
              mime_type: imageData.mime || 'image/png',
              data: imageData.base64
            }
          });
        }
      }
      return {
        contents,
        generationConfig: { temperature: 0.8, maxOutputTokens: 8192 }
      };
    },
    format: 'gemini',
    supportsVision: true
  }
];

let activeRequest = null;

ipcMain.on('ai:stream', async (event, { messages, preferredModel, imageData }) => {
  let providers = [...AI_PROVIDERS];

  // If image data is present, force Gemini (vision-capable)
  if (imageData) {
    const gemini = providers.find(p => p.supportsVision);
    if (gemini) {
      providers = [gemini];
    }
  } else if (preferredModel) {
    const idx = providers.findIndex(p => p.name.includes(preferredModel) || p.format === preferredModel);
    if (idx !== -1) {
      const preferred = providers.splice(idx, 1)[0];
      providers.unshift(preferred);
    }
  }

  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    try {
      event.sender.send('ai:provider-info', provider.name);
      await streamWithProvider(event, provider, messages, imageData);
      return; // Success
    } catch (err) {
      console.error(`[AI] ${provider.name} failed:`, err.message);
      if (i < providers.length - 1) {
        console.log(`[AI] Falling back to next provider...`);
      }
    }
  }
  event.sender.send('ai:error', 'All AI providers failed. Please try again.');
});

ipcMain.on('ai:stop', () => {
  if (activeRequest) {
    activeRequest.destroy();
    activeRequest = null;
  }
});

function streamWithProvider(event, provider, messages, imageData) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(provider.buildBody(messages, imageData));
    const isGemini = provider.format === 'gemini';

    const options = {
      hostname: provider.hostname,
      path: isGemini ? `${provider.path}&key=${provider.key}` : provider.path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
        ...(isGemini ? {} : { 'Authorization': `Bearer ${provider.key}` })
      }
    };

    const req = https.request(options, (res) => {
      if (res.statusCode !== 200) {
        let errBody = '';
        res.on('data', c => errBody += c.toString());
        res.on('end', () => reject(new Error(`HTTP ${res.statusCode}: ${errBody.slice(0, 200)}`)));
        return;
      }

      let buffer = '';
      let hasContent = false;

      res.on('data', (chunk) => {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();

          if (data === '[DONE]') {
            event.sender.send('ai:done');
            resolve();
            return;
          }

          try {
            const json = JSON.parse(data);
            let content = '';

            if (isGemini) {
              // Gemini format
              content = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            } else {
              // OpenAI format (Kimi, Groq)
              const delta = json?.choices?.[0]?.delta;
              content = delta?.content || '';
              // Skip thinking tokens for cleaner output
              if (delta?.role === 'assistant' && !delta?.content) continue;
            }

            if (content) {
              hasContent = true;
              event.sender.send('ai:chunk', content);
            }
          } catch (e) {
            // Skip unparseable lines
          }
        }
      });

      res.on('end', () => {
        if (hasContent) {
          event.sender.send('ai:done');
          resolve();
        } else {
          reject(new Error('No content received'));
        }
      });

      res.on('error', (err) => reject(err));
    });

    req.on('error', (err) => reject(err));
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    activeRequest = req;
    req.write(body);
    req.end();
  });
}
