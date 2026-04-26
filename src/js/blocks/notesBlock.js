/* ── Notes Block Renderer ──────────────────────────────────── */
BlockSystem.registerRenderer('notes', {
    render(body, block, note) {
        body.innerHTML = `
      <div class="notes-toolbar">
        <button class="notes-toolbar-btn" data-action="bold" title="Bold"><b>B</b></button>
        <button class="notes-toolbar-btn" data-action="italic" title="Italic"><i>I</i></button>
        <button class="notes-toolbar-btn" data-action="code" title="Code">&lt;/&gt;</button>
        <button class="notes-toolbar-btn" data-action="bullet" title="Bullet List">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>
        </button>
        <button class="notes-toolbar-btn" data-action="checklist" title="Checklist">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="6" height="6" rx="1"/><polyline points="4.5,6 5.5,7 7.5,4.5"/><line x1="12" y1="6" x2="21" y2="6"/><rect x="3" y="14" width="6" height="6" rx="1"/><line x1="12" y1="17" x2="21" y2="17"/></svg>
        </button>
      </div>
      <textarea class="notes-textarea" placeholder="Start writing your notes...">${Utils.escapeHtml(block.content.text || '')}</textarea>
      <div class="checklist-container"></div>
    `;

        // Textarea
        const textarea = body.querySelector('.notes-textarea');
        textarea.addEventListener('input', Utils.debounce(() => {
            block.content.text = textarea.value;
            NoteManager.scheduleAutoSave();
        }, 500));

        // Toolbar actions
        body.querySelectorAll('.notes-toolbar-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                const ta = textarea;
                const start = ta.selectionStart;
                const end = ta.selectionEnd;
                const selected = ta.value.substring(start, end);

                let insert = '';
                if (action === 'bold') insert = `**${selected || 'bold text'}**`;
                if (action === 'italic') insert = `*${selected || 'italic text'}*`;
                if (action === 'code') insert = selected.includes('\n') ? `\`\`\`\n${selected || 'code'}\n\`\`\`` : `\`${selected || 'code'}\``;
                if (action === 'bullet') insert = `\n- ${selected || 'item'}`;
                if (action === 'checklist') {
                    this.addChecklistItem(block, body.querySelector('.checklist-container'), note);
                    return;
                }

                ta.value = ta.value.substring(0, start) + insert + ta.value.substring(end);
                block.content.text = ta.value;
                NoteManager.scheduleAutoSave();
                ta.focus();
            });
        });

        // Render existing checklist
        this.renderChecklist(block, body.querySelector('.checklist-container'), note);
    },

    renderChecklist(block, container, note) {
        const items = block.content.checklist || [];
        container.innerHTML = items.map((item, i) => `
      <div class="checklist-item ${item.checked ? 'checked' : ''}" data-index="${i}">
        <input type="checkbox" ${item.checked ? 'checked' : ''}>
        <input type="text" value="${Utils.escapeHtml(item.text)}" placeholder="Todo item...">
        <button class="checklist-delete" title="Remove">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `).join('');

        // Add button
        const addBtn = document.createElement('button');
        addBtn.className = 'add-checklist-btn';
        addBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add item';
        addBtn.addEventListener('click', () => this.addChecklistItem(block, container, note));
        container.appendChild(addBtn);

        // Event handlers
        container.querySelectorAll('.checklist-item').forEach(el => {
            const idx = parseInt(el.dataset.index);
            el.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
                items[idx].checked = e.target.checked;
                el.classList.toggle('checked', e.target.checked);
                NoteManager.scheduleAutoSave();
            });
            el.querySelector('input[type="text"]').addEventListener('input', Utils.debounce((e) => {
                items[idx].text = e.target.value;
                NoteManager.scheduleAutoSave();
            }, 500));
            el.querySelector('.checklist-delete').addEventListener('click', () => {
                items.splice(idx, 1);
                this.renderChecklist(block, container, note);
                NoteManager.scheduleAutoSave();
            });
        });
    },

    addChecklistItem(block, container, note) {
        if (!block.content.checklist) block.content.checklist = [];
        block.content.checklist.push({ text: '', checked: false });
        this.renderChecklist(block, container, note);
        NoteManager.scheduleAutoSave();
        // Focus new item
        const inputs = container.querySelectorAll('.checklist-item input[type="text"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
    }
});
