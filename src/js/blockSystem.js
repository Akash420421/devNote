/* ── Block System ──────────────────────────────────────────── */
const BlockSystem = {
    blockRenderers: {},

    registerRenderer(type, renderer) {
        this.blockRenderers[type] = renderer;
    },

    renderBlocks(note) {
        const container = document.getElementById('blocksContainer');
        container.innerHTML = '';

        if (!note.blocks || note.blocks.length === 0) {
            container.innerHTML = '<div class="search-empty">No blocks yet. Click "Add Block" to get started.</div>';
            return;
        }

        note.blocks.sort((a, b) => a.order - b.order).forEach(block => {
            const el = this.createBlockElement(block, note);
            container.appendChild(el);
        });

        this.initDragDrop(note);
    },

    createBlockElement(block, note) {
        const card = document.createElement('div');
        card.className = 'block-card';
        card.dataset.blockId = block.id;
        card.draggable = true;

        // Block type SVG icons
        const icons = {
            notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
            apikeys: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
            images: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21,15 16,10 5,21"/></svg>',
            files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13,2 13,9 20,9"/></svg>',
            prompts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
            links: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
            code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16,18 22,12 16,6"/><polyline points="8,6 2,12 8,18"/></svg>',
            custom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>'
        };

        card.innerHTML = `
      <div class="block-header">
        <span class="block-drag-handle">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="4" r="2"/><circle cx="16" cy="4" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="20" r="2"/><circle cx="16" cy="20" r="2"/></svg>
        </span>
        <span class="block-type-badge ${block.type}">${icons[block.type] || icons.custom}</span>
        <input class="block-title-input" value="${Utils.escapeHtml(block.title)}" spellcheck="false">
        <button class="block-collapse-btn" title="Collapse">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6,9 12,15 18,9"/></svg>
        </button>
        <button class="block-delete-btn" title="Delete Block">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="block-body"></div>
    `;

        // Title rename
        const titleInput = card.querySelector('.block-title-input');
        titleInput.addEventListener('input', Utils.debounce(() => {
            block.title = titleInput.value;
            NoteManager.scheduleAutoSave();
        }, 500));

        // Collapse toggle
        card.querySelector('.block-collapse-btn').addEventListener('click', () => {
            card.classList.toggle('collapsed');
        });

        // Delete
        card.querySelector('.block-delete-btn').addEventListener('click', () => {
            this.deleteBlock(block.id, note);
        });

        // Render block body content
        const body = card.querySelector('.block-body');
        const renderer = this.blockRenderers[block.type] || this.blockRenderers['custom'];
        if (renderer) {
            renderer.render(body, block, note);
        }

        return card;
    },

    addBlock(type) {
        const note = NoteManager.getCurrentNote();
        if (!note) return;

        const defaultTitles = {
            notes: 'Notes', apikeys: 'API Keys', images: 'Images', files: 'Files',
            prompts: 'Prompts', links: 'Links', code: 'Code', custom: 'Custom Block'
        };

        const defaultContent = {
            notes: { text: '', checklist: [] },
            apikeys: { keys: [] },
            images: { images: [] },
            files: { files: [] },
            prompts: { prompts: [] },
            links: { links: [] },
            code: { code: '', language: 'javascript' },
            custom: { text: '' }
        };

        const newBlock = {
            id: Utils.uuid(),
            type,
            title: defaultTitles[type] || 'New Block',
            content: defaultContent[type] || { text: '' },
            order: note.blocks.length
        };

        note.blocks.push(newBlock);
        NoteManager.scheduleAutoSave();
        this.renderBlocks(note);

        document.getElementById('noteBlockCount').textContent = `${note.blocks.length} blocks`;
        Utils.toast(`${defaultTitles[type]} block added`, 'success');
    },

    deleteBlock(blockId, note) {
        note.blocks = note.blocks.filter(b => b.id !== blockId);
        note.blocks.forEach((b, i) => b.order = i);
        NoteManager.scheduleAutoSave();
        this.renderBlocks(note);
        document.getElementById('noteBlockCount').textContent = `${note.blocks.length} blocks`;
        Utils.toast('Block removed', 'info');
    },

    initDragDrop(note) {
        const container = document.getElementById('blocksContainer');
        const cards = container.querySelectorAll('.block-card');
        let dragSrc = null;

        cards.forEach(card => {
            const handle = card.querySelector('.block-header');

            handle.addEventListener('dragstart', (e) => {
                dragSrc = card;
                card.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', card.dataset.blockId);
            });

            handle.addEventListener('dragend', () => {
                card.classList.remove('dragging');
                cards.forEach(c => c.classList.remove('drag-over'));
                dragSrc = null;
            });

            card.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (card !== dragSrc) {
                    card.classList.add('drag-over');
                }
            });

            card.addEventListener('dragleave', () => {
                card.classList.remove('drag-over');
            });

            card.addEventListener('drop', (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');
                if (card === dragSrc || !dragSrc) return;

                const srcId = dragSrc.dataset.blockId;
                const dstId = card.dataset.blockId;
                const srcIdx = note.blocks.findIndex(b => b.id === srcId);
                const dstIdx = note.blocks.findIndex(b => b.id === dstId);
                if (srcIdx === -1 || dstIdx === -1) return;

                const [moved] = note.blocks.splice(srcIdx, 1);
                note.blocks.splice(dstIdx, 0, moved);
                note.blocks.forEach((b, i) => b.order = i);

                NoteManager.scheduleAutoSave();
                this.renderBlocks(note);
            });
        });
    }
};
