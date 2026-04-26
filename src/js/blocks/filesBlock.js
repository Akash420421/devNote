/* ── Files Block Renderer ──────────────────────────────────── */
BlockSystem.registerRenderer('files', {
    render(body, block, note) {
        this.renderFilesList(body, block, note);
    },

    renderFilesList(body, block, note) {
        const files = block.content.files || [];

        body.innerHTML = `
      <div class="file-list">
        ${files.map((file, i) => `
          <div class="file-item" data-index="${i}">
            <div class="file-icon">${Utils.getFileIcon(file.name)}</div>
            <div class="file-info">
              <div class="file-name">${Utils.escapeHtml(file.name)}</div>
              <div class="file-size">${Utils.formatFileSize(file.size || 0)}</div>
            </div>
            <div class="file-actions">
              <button class="preview-btn" title="Preview">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="delete-file-btn" title="Remove">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
      <button class="add-file-btn">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Upload File
      </button>
    `;

        // Add file
        body.querySelector('.add-file-btn').addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.txt,.json,.pdf,.md,.docx,.js,.ts,.py,.html,.css';
            input.multiple = true;
            input.addEventListener('change', () => {
                this.handleFiles(input.files, block, note, body);
            });
            input.click();
        });

        // Preview
        body.querySelectorAll('.preview-btn').forEach((btn, i) => {
            btn.addEventListener('click', () => {
                const file = files[i];
                if (file.content) {
                    this.showPreview(file);
                }
            });
        });

        // Delete
        body.querySelectorAll('.delete-file-btn').forEach((btn, i) => {
            btn.addEventListener('click', () => {
                files.splice(i, 1);
                this.renderFilesList(body, block, note);
                NoteManager.scheduleAutoSave();
            });
        });
    },

    handleFiles(fileList, block, note, body) {
        if (!block.content.files) block.content.files = [];

        Array.from(fileList).forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                block.content.files.push({
                    name: file.name,
                    size: file.size,
                    content: e.target.result,
                    addedAt: new Date().toISOString()
                });
                this.renderFilesList(body, block, note);
                NoteManager.scheduleAutoSave();
            };
            reader.readAsText(file);
        });
    },

    showPreview(file) {
        // Create a simple preview modal
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-content" style="max-width:640px; max-height:80vh; overflow:hidden;">
        <div class="modal-header">
          <h3>${Utils.escapeHtml(file.name)}</h3>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body" style="overflow:auto; max-height:60vh;">
          <pre style="font-family:var(--font-mono); font-size:var(--font-size-sm); line-height:1.5; white-space:pre-wrap; word-break:break-all; color:var(--text-primary);">${Utils.escapeHtml(file.content || 'No preview available')}</pre>
        </div>
      </div>
    `;
        document.body.appendChild(modal);

        const close = () => modal.remove();
        modal.querySelector('.modal-backdrop').addEventListener('click', close);
        modal.querySelector('.modal-close').addEventListener('click', close);
    }
});
