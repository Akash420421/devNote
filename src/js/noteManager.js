/* ── Note Manager ──────────────────────────────────────────── */
const NoteManager = {
    autoSaveTimer: null,

    init() {
        // Title input change
        const titleInput = document.getElementById('noteTitle');
        titleInput.addEventListener('input', Utils.debounce(() => this.onTitleChange(), 500));

        // Note actions
        document.getElementById('pinNoteBtn').addEventListener('click', () => this.togglePin());
        document.getElementById('favNoteBtn').addEventListener('click', () => this.toggleFavorite());

        // More menu
        document.getElementById('noteMoreBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            document.getElementById('noteMoreMenu').classList.toggle('hidden');
        });

        document.addEventListener('click', () => {
            document.getElementById('noteMoreMenu').classList.add('hidden');
        });

        document.querySelectorAll('#noteMoreMenu .dropdown-item').forEach(item => {
            item.addEventListener('click', () => {
                const action = item.dataset.action;
                if (action === 'duplicate') this.duplicateNote();
                if (action === 'archive') this.archiveNote();
                if (action === 'export') this.exportNote();
                if (action === 'delete') this.deleteNote();
                document.getElementById('noteMoreMenu').classList.add('hidden');
            });
        });

        // Add block button
        document.getElementById('addBlockBtn').addEventListener('click', () => {
            document.getElementById('addBlockModal').classList.remove('hidden');
        });

        // Add block modal - type cards
        document.querySelectorAll('.block-type-card').forEach(card => {
            card.addEventListener('click', () => {
                BlockSystem.addBlock(card.dataset.type);
                document.getElementById('addBlockModal').classList.add('hidden');
            });
        });

        // Modal dismissals
        document.querySelectorAll('[data-dismiss="modal"]').forEach(btn => {
            btn.addEventListener('click', () => App.closeAllModals());
        });
        document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
            backdrop.addEventListener('click', () => App.closeAllModals());
        });

        // Tag button
        document.getElementById('addTagBtn').addEventListener('click', () => Tags.showAddModal());
    },

    async createNote() {
        const note = {
            id: Utils.uuid(),
            title: '',
            blocks: [
                { id: Utils.uuid(), type: 'notes', title: 'Notes', content: { text: '', checklist: [] }, order: 0 },
                { id: Utils.uuid(), type: 'apikeys', title: 'API Keys', content: { keys: [] }, order: 1 },
                { id: Utils.uuid(), type: 'images', title: 'Images', content: { images: [] }, order: 2 },
                { id: Utils.uuid(), type: 'files', title: 'Files', content: { files: [] }, order: 3 },
                { id: Utils.uuid(), type: 'prompts', title: 'Prompts', content: { prompts: [] }, order: 4 },
                { id: Utils.uuid(), type: 'links', title: 'Links', content: { links: [] }, order: 5 }
            ],
            tags: [],
            pinned: false,
            favorite: false,
            archived: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await window.api.notes.save(note);
        App.notes.unshift(note);
        App.updateCounts();
        this.openNote(note.id);
        Utils.toast('Note created', 'success');
    },

    async openNote(id) {
        const note = await window.api.notes.get(id);
        if (!note) return;

        App.currentNoteId = id;
        App.showNoteEditor();

        // Update title
        document.getElementById('noteTitle').value = note.title || '';
        document.getElementById('noteDateCreated').textContent = Utils.formatFullDate(note.createdAt);
        document.getElementById('noteBlockCount').textContent = `${note.blocks?.length || 0} blocks`;

        // Update action states
        this.updateActionStates(note);

        // Render tags
        Tags.renderNoteTags(note.tags || []);

        // Render blocks
        BlockSystem.renderBlocks(note);

        // Update sidebar active
        Sidebar.renderNotesList();
    },

    updateActionStates(note) {
        const pinBtn = document.getElementById('pinNoteBtn');
        const favBtn = document.getElementById('favNoteBtn');
        pinBtn.classList.toggle('active', note.pinned);
        favBtn.classList.toggle('active', note.favorite);
    },

    async saveCurrentNote() {
        if (!App.currentNoteId) return;
        const idx = App.notes.findIndex(n => n.id === App.currentNoteId);
        if (idx === -1) return;

        App.notes[idx].updatedAt = new Date().toISOString();
        await window.api.notes.save(App.notes[idx]);
        Sidebar.renderNotesList();
    },

    getCurrentNote() {
        return App.notes.find(n => n.id === App.currentNoteId);
    },

    scheduleAutoSave() {
        if (!App.settings?.autoSave) return;
        clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = setTimeout(() => this.saveCurrentNote(), 1000);
    },

    onTitleChange() {
        const note = this.getCurrentNote();
        if (!note) return;
        note.title = document.getElementById('noteTitle').value;
        this.scheduleAutoSave();
    },

    async togglePin() {
        const note = this.getCurrentNote();
        if (!note) return;
        note.pinned = !note.pinned;
        this.updateActionStates(note);
        await this.saveCurrentNote();
        Utils.toast(note.pinned ? 'Pinned' : 'Unpinned', 'info');
    },

    async toggleFavorite() {
        const note = this.getCurrentNote();
        if (!note) return;
        note.favorite = !note.favorite;
        this.updateActionStates(note);
        await this.saveCurrentNote();
        Utils.toast(note.favorite ? 'Added to favorites' : 'Removed from favorites', 'info');
    },

    async archiveNote() {
        const note = this.getCurrentNote();
        if (!note) return;
        note.archived = !note.archived;
        await this.saveCurrentNote();
        App.updateCounts();
        if (note.archived) {
            App.currentNoteId = null;
            App.showEmptyState();
            Utils.toast('Note archived', 'info');
        } else {
            Utils.toast('Note unarchived', 'info');
        }
        Sidebar.renderNotesList();
    },

    async duplicateNote() {
        const note = this.getCurrentNote();
        if (!note) return;
        const dup = JSON.parse(JSON.stringify(note));
        dup.id = Utils.uuid();
        dup.title = (note.title || 'Untitled') + ' (Copy)';
        dup.createdAt = new Date().toISOString();
        dup.updatedAt = new Date().toISOString();
        dup.blocks.forEach(b => b.id = Utils.uuid());

        await window.api.notes.save(dup);
        App.notes.unshift(dup);
        App.updateCounts();
        this.openNote(dup.id);
        Utils.toast('Note duplicated', 'success');
    },

    async exportNote() {
        const note = this.getCurrentNote();
        if (!note) return;
        const ok = await window.api.notes.exportMarkdown(note);
        if (ok) Utils.toast('Exported as Markdown', 'success');
    },

    async deleteNote() {
        const note = this.getCurrentNote();
        if (!note) return;
        await window.api.notes.delete(note.id);
        App.notes = App.notes.filter(n => n.id !== note.id);
        App.currentNoteId = null;
        App.updateCounts();
        App.showEmptyState();
        Sidebar.renderNotesList();
        Utils.toast('Note deleted', 'success');
    }
};
