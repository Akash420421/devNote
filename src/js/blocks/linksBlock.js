/* ── Links Block Renderer ──────────────────────────────────── */
BlockSystem.registerRenderer('links', {
    render(body, block, note) {
        this.renderLinks(body, block, note);
    },

    renderLinks(body, block, note) {
        const links = block.content.links || [];

        body.innerHTML = `
      <div class="link-input-row">
        <input type="url" class="link-url-input" placeholder="Paste URL and press Enter...">
        <button class="btn btn-sm btn-primary add-link-submit">Add</button>
      </div>
      <div class="link-list">
        ${links.map((link, i) => `
          <div class="link-item" data-index="${i}">
            <div class="link-favicon">
              ${link.favicon ? `<img src="${link.favicon}" alt="" onerror="this.style.display='none'">` : `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              `}
            </div>
            <div class="link-info">
              <div class="link-title">${Utils.escapeHtml(link.title || link.url)}</div>
              <div class="link-url">${Utils.escapeHtml(link.url)}</div>
              <input class="link-desc" type="text" value="${Utils.escapeHtml(link.description || '')}" placeholder="Add a description..." spellcheck="false">
            </div>
            <div class="link-actions">
              <button class="open-link-btn" title="Open in browser">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </button>
              <button class="copy-link-btn" title="Copy URL">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
              <button class="delete-link-btn" title="Delete">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

        // Add link
        const urlInput = body.querySelector('.link-url-input');
        const addLink = async () => {
            const url = urlInput.value.trim();
            if (!url) return;

            // Simple URL validation
            let validUrl = url;
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                validUrl = 'https://' + url;
            }

            const newLink = { url: validUrl, title: '', favicon: '', description: '' };
            links.push(newLink);
            urlInput.value = '';
            this.renderLinks(body, block, note);
            NoteManager.scheduleAutoSave();

            // Fetch metadata
            try {
                const meta = await window.api.links.fetchMeta(validUrl);
                const idx = links.indexOf(newLink);
                if (idx !== -1) {
                    links[idx].title = meta.title || '';
                    if (meta.favicon) {
                        links[idx].favicon = meta.favicon.startsWith('http') ? meta.favicon : new URL(meta.favicon, validUrl).href;
                    }
                    this.renderLinks(body, block, note);
                    NoteManager.scheduleAutoSave();
                }
            } catch (e) { /* Silently fail */ }
        };

        urlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addLink(); });
        body.querySelector('.add-link-submit').addEventListener('click', addLink);

        // Event handlers per link
        body.querySelectorAll('.link-item').forEach((item, i) => {
            // Description
            item.querySelector('.link-desc').addEventListener('input', Utils.debounce((e) => {
                links[i].description = e.target.value;
                NoteManager.scheduleAutoSave();
            }, 500));

            // Open
            item.querySelector('.open-link-btn').addEventListener('click', () => {
                window.api.shell.openExternal(links[i].url);
            });

            // Copy
            item.querySelector('.copy-link-btn').addEventListener('click', async () => {
                await Utils.copyToClipboard(links[i].url);
                Utils.toast('URL copied', 'success');
            });

            // Delete
            item.querySelector('.delete-link-btn').addEventListener('click', () => {
                links.splice(i, 1);
                this.renderLinks(body, block, note);
                NoteManager.scheduleAutoSave();
            });
        });
    }
});
