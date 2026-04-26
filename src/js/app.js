/* ── App Controller ────────────────────────────────────────── */
const App = {
    currentView: 'all',
    currentNoteId: null,
    settings: null,
    notes: [],

    async init() {
        // Initialize window controls immediately so they work even during loading
        this.initWindowControls();

        // Load settings
        this.settings = await window.api.settings.load();
        Theme.apply(this.settings.theme || 'dark');
        Theme.setAccentColor(this.settings.accentColor || '210, 100%, 60%');
        Theme.setFontSize(this.settings.fontSize || 14);

        // Check app lock
        if (this.settings.appLockPin) {
            AppLock.show();
        }

        // Initialize modules
        Sidebar.init();
        NoteManager.init();
        Search.init();
        Settings.init();
        AppLock.init();
        AiChat.init();
        UpdateManager.init();

        // Keyboard shortcuts
        this.initShortcuts();

        // Load notes
        await this.loadNotes();
    },

    initWindowControls() {
        document.getElementById('minimizeBtn').addEventListener('click', () => window.api.window.minimize());
        document.getElementById('maximizeBtn').addEventListener('click', () => window.api.window.maximize());
        document.getElementById('closeBtn').addEventListener('click', () => window.api.window.close());
    },

    initShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl+K = Search
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                Search.toggle();
            }
            // Ctrl+N = New Note
            if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
                e.preventDefault();
                NoteManager.createNote();
            }
            // Escape = Close modals
            if (e.key === 'Escape') {
                Search.close();
                this.closeAllModals();
            }
        });
    },

    async loadNotes() {
        this.notes = await window.api.notes.list() || [];
        Sidebar.renderNotesList();
        this.updateCounts();

        if (this.notes.length === 0) {
            this.showEmptyState();
        }
    },

    showEmptyState() {
        document.getElementById('emptyState').classList.remove('hidden');
        document.getElementById('noteEditor').classList.add('hidden');
        document.getElementById('settingsPanel').classList.add('hidden');
        document.getElementById('aiChatPanel').classList.add('hidden');
    },

    showNoteEditor() {
        document.getElementById('emptyState').classList.add('hidden');
        document.getElementById('noteEditor').classList.remove('hidden');
        document.getElementById('settingsPanel').classList.add('hidden');
        document.getElementById('aiChatPanel').classList.add('hidden');
    },

    showSettings() {
        document.getElementById('emptyState').classList.add('hidden');
        document.getElementById('noteEditor').classList.add('hidden');
        document.getElementById('settingsPanel').classList.remove('hidden');
        document.getElementById('aiChatPanel').classList.add('hidden');
        Settings.refresh();
    },


    showAiChat() {
        document.getElementById('emptyState').classList.add('hidden');
        document.getElementById('noteEditor').classList.add('hidden');
        document.getElementById('settingsPanel').classList.add('hidden');
        document.getElementById('aiChatPanel').classList.remove('hidden');
    },

    setView(view) {
        this.currentView = view;
        // Update sidebar active state
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.view === view);
        });
        if (view === 'settings') {
            this.showSettings();
        } else if (view === 'home') {
            this.showAiChat();
        } else {
            Sidebar.renderNotesList();
            if (!this.currentNoteId) this.showEmptyState();
        }
    },

    updateCounts() {
        const all = this.notes.filter(n => !n.archived);
        const pinned = this.notes.filter(n => n.pinned && !n.archived);
        const favorites = this.notes.filter(n => n.favorite && !n.archived);
        const archived = this.notes.filter(n => n.archived);

        document.getElementById('allNotesCount').textContent = all.length;
        document.getElementById('pinnedCount').textContent = pinned.length;
        document.getElementById('favoritesCount').textContent = favorites.length;
        document.getElementById('archivedCount').textContent = archived.length;
        document.getElementById('notesListCount').textContent = this.notes.length;
    },

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        document.getElementById('lightbox').classList.add('hidden');
    },

    getFilteredNotes() {
        let notes = [...this.notes];
        switch (this.currentView) {
            case 'pinned': notes = notes.filter(n => n.pinned && !n.archived); break;
            case 'favorites': notes = notes.filter(n => n.favorite && !n.archived); break;
            case 'archived': notes = notes.filter(n => n.archived); break;
            case 'recent': notes = notes.filter(n => !n.archived).slice(0, 10); break;
            case 'prompts': notes = notes.filter(n => !n.archived && n.blocks?.some(b => b.type === 'prompts')); break;
            case 'apikeys': notes = notes.filter(n => !n.archived && n.blocks?.some(b => b.type === 'apikeys')); break;
            case 'media': notes = notes.filter(n => !n.archived && n.blocks?.some(b => b.type === 'images')); break;
            case 'files': notes = notes.filter(n => !n.archived && n.blocks?.some(b => b.type === 'files')); break;
            case 'links': notes = notes.filter(n => !n.archived && n.blocks?.some(b => b.type === 'links')); break;
            case 'tags': notes = notes.filter(n => !n.archived && n.tags?.length > 0); break;
            default: notes = notes.filter(n => !n.archived);
        }
        // Sort: pinned first, then by date
        return notes.sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return new Date(b.updatedAt) - new Date(a.updatedAt);
        });
    }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
