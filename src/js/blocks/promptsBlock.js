/* ── Prompts Block Renderer ────────────────────────────────── */
BlockSystem.registerRenderer('prompts', {
    render(body, block, note) {
        this.renderPrompts(body, block, note);
    },

    renderPrompts(body, block, note) {
        const prompts = block.content.prompts || [];

        body.innerHTML = `
      <div class="prompt-list">
        ${prompts.map((prompt, i) => {
            const versions = prompt.versions || [prompt.text || ''];
            const currentVersion = prompt.currentVersion || 0;
            return `
          <div class="prompt-item" data-index="${i}">
            <div class="prompt-item-header">
              <span class="prompt-category">
                <input type="text" value="${Utils.escapeHtml(prompt.category || 'General')}" placeholder="Category" spellcheck="false">
              </span>
              <span class="prompt-version">
                <select>
                  ${versions.map((_, vi) => `<option value="${vi}" ${vi === currentVersion ? 'selected' : ''}>v${vi + 1}</option>`).join('')}
                </select>
              </span>
            </div>
            <textarea class="prompt-text" placeholder="Write your prompt...">${Utils.escapeHtml(versions[currentVersion] || '')}</textarea>
            <div class="prompt-actions">
              <button class="btn btn-sm btn-ghost new-version-btn" title="Save as new version">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                New Version
              </button>
              <button class="btn btn-sm btn-ghost copy-prompt-btn" title="Copy prompt">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                Copy
              </button>
              <button class="btn btn-sm btn-ghost delete-prompt-btn" title="Delete">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        `}).join('')}
      </div>
      <button class="add-prompt-btn">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add Prompt
      </button>
    `;

        // Event handlers
        body.querySelectorAll('.prompt-item').forEach((item, i) => {
            const prompt = prompts[i];
            if (!prompt.versions) prompt.versions = [prompt.text || ''];
            if (prompt.currentVersion === undefined) prompt.currentVersion = 0;

            // Category change
            item.querySelector('.prompt-category input').addEventListener('input', Utils.debounce((e) => {
                prompt.category = e.target.value;
                NoteManager.scheduleAutoSave();
            }, 500));

            // Version select
            item.querySelector('.prompt-version select').addEventListener('change', (e) => {
                prompt.currentVersion = parseInt(e.target.value);
                const textarea = item.querySelector('.prompt-text');
                textarea.value = prompt.versions[prompt.currentVersion] || '';
                NoteManager.scheduleAutoSave();
            });

            // Text change
            item.querySelector('.prompt-text').addEventListener('input', Utils.debounce((e) => {
                prompt.versions[prompt.currentVersion] = e.target.value;
                prompt.text = e.target.value;
                NoteManager.scheduleAutoSave();
            }, 500));

            // New version
            item.querySelector('.new-version-btn').addEventListener('click', () => {
                const currentText = prompt.versions[prompt.currentVersion] || '';
                prompt.versions.push(currentText);
                prompt.currentVersion = prompt.versions.length - 1;
                this.renderPrompts(body, block, note);
                NoteManager.scheduleAutoSave();
                Utils.toast(`Version v${prompt.versions.length} created`, 'success');
            });

            // Copy
            item.querySelector('.copy-prompt-btn').addEventListener('click', async () => {
                await Utils.copyToClipboard(prompt.versions[prompt.currentVersion] || '');
                Utils.toast('Prompt copied', 'success');
            });

            // Delete
            item.querySelector('.delete-prompt-btn').addEventListener('click', () => {
                prompts.splice(i, 1);
                this.renderPrompts(body, block, note);
                NoteManager.scheduleAutoSave();
            });
        });

        // Add prompt
        body.querySelector('.add-prompt-btn').addEventListener('click', () => {
            prompts.push({ category: 'General', text: '', versions: [''], currentVersion: 0 });
            this.renderPrompts(body, block, note);
            NoteManager.scheduleAutoSave();
        });
    }
});
