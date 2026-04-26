/* ── API Keys Block Renderer ───────────────────────────────── */
BlockSystem.registerRenderer('apikeys', {
    render(body, block, note) {
        this.renderKeysList(body, block, note);
    },

    renderKeysList(body, block, note) {
        const keys = block.content.keys || [];

        body.innerHTML = `
      <div class="api-key-list">
        ${keys.map((key, i) => `
          <div class="api-key-item" data-index="${i}">
            <div class="api-key-label">
              <input type="text" value="${Utils.escapeHtml(key.label)}" placeholder="Service" spellcheck="false">
            </div>
            <div class="api-key-value">
              <input type="${key.revealed ? 'text' : 'password'}" value="${Utils.escapeHtml(key.key)}" placeholder="Enter API key" spellcheck="false">
            </div>
            <div class="api-key-actions">
              <button class="toggle-btn" title="${key.revealed ? 'Hide' : 'Reveal'}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  ${key.revealed
                ? '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'
                : '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'
            }
                </svg>
              </button>
              <button class="copy-btn" title="Copy">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
              <button class="delete-key-btn" title="Delete">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
      <button class="add-api-key-btn">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add API Key
      </button>
    `;

        // Event handlers
        body.querySelectorAll('.api-key-item').forEach((item, i) => {
            const labelInput = item.querySelector('.api-key-label input');
            const keyInput = item.querySelector('.api-key-value input');

            labelInput.addEventListener('input', Utils.debounce(() => {
                keys[i].label = labelInput.value;
                NoteManager.scheduleAutoSave();
            }, 500));

            keyInput.addEventListener('input', Utils.debounce(() => {
                keys[i].key = keyInput.value;
                NoteManager.scheduleAutoSave();
            }, 500));

            item.querySelector('.toggle-btn').addEventListener('click', () => {
                keys[i].revealed = !keys[i].revealed;
                this.renderKeysList(body, block, note);
            });

            item.querySelector('.copy-btn').addEventListener('click', async () => {
                await Utils.copyToClipboard(keys[i].key);
                Utils.toast('API key copied', 'success');
            });

            item.querySelector('.delete-key-btn').addEventListener('click', () => {
                keys.splice(i, 1);
                this.renderKeysList(body, block, note);
                NoteManager.scheduleAutoSave();
            });
        });

        body.querySelector('.add-api-key-btn').addEventListener('click', () => {
            keys.push({ label: '', key: '', revealed: false });
            this.renderKeysList(body, block, note);
            NoteManager.scheduleAutoSave();
            // Focus new label
            const labels = body.querySelectorAll('.api-key-label input');
            if (labels.length) labels[labels.length - 1].focus();
        });
    }
});
