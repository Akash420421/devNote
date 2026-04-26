/* ── Global Search ─────────────────────────────────────────── */
const Search = {
    currentFilter: 'all',

    init() {
        const modal = document.getElementById('searchModal');
        const input = document.getElementById('searchInput');

        // Close search
        modal.querySelector('.modal-backdrop').addEventListener('click', () => this.close());

        // Search input
        input.addEventListener('input', Utils.debounce(() => this.performSearch(), 200));

        // Filters
        document.querySelectorAll('.search-filter').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.search-filter').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFilter = btn.dataset.filter;
                this.performSearch();
            });
        });
    },

    toggle() {
        const modal = document.getElementById('searchModal');
        if (modal.classList.contains('hidden')) {
            this.open();
        } else {
            this.close();
        }
    },

    open() {
        document.getElementById('searchModal').classList.remove('hidden');
        document.getElementById('searchInput').value = '';
        document.getElementById('searchInput').focus();
        document.getElementById('searchResults').innerHTML = '<div class="search-empty">Type to start searching</div>';
    },

    close() {
        document.getElementById('searchModal').classList.add('hidden');
    },

    performSearch() {
        const query = document.getElementById('searchInput').value.trim().toLowerCase();
        const results = document.getElementById('searchResults');

        if (!query) {
            results.innerHTML = '<div class="search-empty">Type to start searching</div>';
            return;
        }

        const matches = [];

        App.notes.forEach(note => {
            // Search title
            if (note.title?.toLowerCase().includes(query)) {
                matches.push({
                    noteId: note.id,
                    title: note.title || 'Untitled',
                    preview: `Note title matches`,
                    type: 'note'
                });
            }

            // Search tags
            (note.tags || []).forEach(tag => {
                if (tag.toLowerCase().includes(query)) {
                    matches.push({
                        noteId: note.id,
                        title: note.title || 'Untitled',
                        preview: `Tag: ${tag}`,
                        type: 'tag'
                    });
                }
            });

            // Search blocks
            (note.blocks || []).forEach(block => {
                if (this.currentFilter !== 'all' && block.type !== this.currentFilter) return;

                let content = '';
                if (block.type === 'notes') content = block.content.text || '';
                else if (block.type === 'apikeys') content = (block.content.keys || []).map(k => k.label).join(' ');
                else if (block.type === 'prompts') content = (block.content.prompts || []).map(p => p.text + ' ' + p.category).join(' ');
                else if (block.type === 'links') content = (block.content.links || []).map(l => l.title + ' ' + l.url + ' ' + l.description).join(' ');
                else if (block.type === 'code') content = block.content.code || '';
                else if (block.type === 'custom') content = block.content.text || '';
                else if (block.type === 'files') content = (block.content.files || []).map(f => f.name).join(' ');

                if (content.toLowerCase().includes(query)) {
                    const idx = content.toLowerCase().indexOf(query);
                    const start = Math.max(0, idx - 30);
                    const end = Math.min(content.length, idx + query.length + 40);
                    let preview = content.substring(start, end);
                    preview = preview.replace(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>');

                    matches.push({
                        noteId: note.id,
                        title: note.title || 'Untitled',
                        preview: `${block.title}: ${preview}`,
                        type: block.type
                    });
                }
            });
        });

        if (matches.length === 0) {
            results.innerHTML = '<div class="search-empty">No results found</div>';
            return;
        }

        results.innerHTML = matches.slice(0, 20).map(m => `
      <div class="search-result-item" data-note-id="${m.noteId}">
        <div>
          <div class="search-result-title">${Utils.escapeHtml(m.title)}</div>
          <div class="search-result-preview">${m.preview}</div>
        </div>
      </div>
    `).join('');

        results.querySelectorAll('.search-result-item').forEach(item => {
            item.addEventListener('click', () => {
                NoteManager.openNote(item.dataset.noteId);
                this.close();
            });
        });
    }
};
