/* ── Sidebar Controller ────────────────────────────────────── */
const Sidebar = {
    isCollapsed: false,

    init() {
        // Toggle
        document.getElementById('sidebarToggle').addEventListener('click', () => this.toggle());

        // Create floating toggle for when sidebar is collapsed
        const floatToggle = document.createElement('button');
        floatToggle.id = 'sidebarFloatToggle';
        floatToggle.className = 'sidebar-float-toggle';
        floatToggle.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
        floatToggle.addEventListener('click', () => this.toggle());
        document.body.appendChild(floatToggle);

        // New note buttons
        document.getElementById('newNoteBtn').addEventListener('click', () => NoteManager.createNote());
        document.getElementById('emptyNewNoteBtn').addEventListener('click', () => NoteManager.createNote());

        // Navigation items
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => {
                App.setView(item.dataset.view);
            });
        });

        // Storage Button
        const storageBtn = document.getElementById('sidebarStorageBtn');
        if (storageBtn) {
            storageBtn.addEventListener('click', async () => {
                const path = await window.api.storage.getPath();
                if (document.getElementById('storagePathInput')) {
                    document.getElementById('storagePathInput').value = path;
                }
                document.getElementById('storageModal').classList.remove('hidden');
            });
        }

        // Storage Modal Actions
        const copyBtn = document.getElementById('copyStorageBtn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const path = document.getElementById('storagePathInput').value;
                Utils.copyToClipboard(path);
                Utils.toast('Path copied to clipboard', 'success');
            });
        }

        const changeBtn = document.getElementById('changeStorageBtn');
        if (changeBtn) {
            changeBtn.addEventListener('click', async () => {
                const path = await window.api.storage.pickFolder();
                if (path) {
                    const ok = await window.api.storage.setPath(path);
                    if (ok) {
                        document.getElementById('storagePathInput').value = path;
                        Utils.toast('Storage location updated. Restart app to apply fully.', 'success');
                    }
                }
            });
        }

        const openBtn = document.getElementById('openStorageBtn');
        if (openBtn) {
            openBtn.addEventListener('click', () => {
                window.api.storage.openFolder();
                App.closeAllModals();
            });
        }
    },

    toggle() {
        const sidebar = document.getElementById('sidebar');
        const floatToggle = document.getElementById('sidebarFloatToggle');
        this.isCollapsed = !this.isCollapsed;
        sidebar.classList.toggle('collapsed', this.isCollapsed);
        floatToggle.classList.toggle('visible', this.isCollapsed);
    },

    renderNotesList() {
        const list = document.getElementById('notesList');
        const notes = App.getFilteredNotes();

        if (notes.length === 0) {
            list.innerHTML = '<div class="search-empty" style="padding:24px 12px; font-size:12px;">No notes found</div>';
            return;
        }

        list.innerHTML = notes.map(note => `
      <div class="note-item ${note.id === App.currentNoteId ? 'active' : ''}" data-note-id="${note.id}">
        <div class="note-item-content">
          <div class="note-item-title">${Utils.escapeHtml(note.title || 'Untitled Note')}</div>
          <div class="note-item-date">${Utils.formatDate(note.updatedAt)}</div>
        </div>
        <div class="note-item-indicators">
          ${note.pinned ? '<svg class="note-indicator pinned" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2z"/></svg>' : ''}
          ${note.favorite ? '<svg class="note-indicator favorite" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>' : ''}
        </div>
      </div>
    `).join('');

        // Click handlers
        list.querySelectorAll('.note-item').forEach(item => {
            item.addEventListener('click', () => {
                NoteManager.openNote(item.dataset.noteId);
            });
        });
    }
};
