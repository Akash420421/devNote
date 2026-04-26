/* ── Code Block Renderer ───────────────────────────────────── */
BlockSystem.registerRenderer('code', {
    render(body, block, note) {
        const languages = ['javascript', 'python', 'html', 'css', 'json', 'typescript', 'bash', 'sql', 'markdown', 'other'];

        body.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
        <select class="code-lang-select">
          ${languages.map(l => `<option value="${l}" ${block.content.language === l ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-ghost copy-code-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copy
        </button>
      </div>
      <textarea class="code-textarea" placeholder="Paste or write code here..." spellcheck="false">${Utils.escapeHtml(block.content.code || '')}</textarea>
    `;

        // Language select
        body.querySelector('.code-lang-select').addEventListener('change', (e) => {
            block.content.language = e.target.value;
            NoteManager.scheduleAutoSave();
        });

        // Code input
        const textarea = body.querySelector('.code-textarea');
        textarea.addEventListener('input', Utils.debounce(() => {
            block.content.code = textarea.value;
            NoteManager.scheduleAutoSave();
        }, 500));

        // Tab support
        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
                textarea.selectionStart = textarea.selectionEnd = start + 2;
                block.content.code = textarea.value;
                NoteManager.scheduleAutoSave();
            }
        });

        // Copy
        body.querySelector('.copy-code-btn').addEventListener('click', async () => {
            await Utils.copyToClipboard(block.content.code || '');
            Utils.toast('Code copied', 'success');
        });
    }
});

/* ── Custom Block Renderer ────────────────────────────────── */
BlockSystem.registerRenderer('custom', {
    render(body, block, note) {
        body.innerHTML = `
      <textarea class="custom-textarea" placeholder="Write anything...">${Utils.escapeHtml(block.content.text || '')}</textarea>
    `;

        body.querySelector('.custom-textarea').addEventListener('input', Utils.debounce((e) => {
            block.content.text = e.target.value;
            NoteManager.scheduleAutoSave();
        }, 500));
    }
});
