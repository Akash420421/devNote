/* ── Images Block Renderer ─────────────────────────────────── */
BlockSystem.registerRenderer('images', {
    render(body, block, note) {
        this.renderImages(body, block, note);
    },

    renderImages(body, block, note) {
        const images = block.content.images || [];

        body.innerHTML = `
      <div class="images-drop-zone" id="dropZone_${block.id}">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21,15 16,10 5,21"/>
        </svg>
        <p>Drop images here or click to browse</p>
      </div>
      <div class="images-grid">${images.map((img, i) => `
        <div class="image-thumb" data-index="${i}">
          <img src="${img.dataUrl || ''}" alt="${Utils.escapeHtml(img.name || '')}" loading="lazy">
          <div class="image-thumb-overlay">
            <button class="image-thumb-delete" title="Delete" data-index="${i}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
      `).join('')}</div>
    `;

        const dropZone = body.querySelector('.images-drop-zone');

        // Drag & drop
        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            this.handleFiles(e.dataTransfer.files, block, note, body);
        });

        // Click to browse
        dropZone.addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.multiple = true;
            input.addEventListener('change', () => {
                this.handleFiles(input.files, block, note, body);
            });
            input.click();
        });

        // Lightbox
        body.querySelectorAll('.image-thumb img').forEach(img => {
            img.addEventListener('click', (e) => {
                e.stopPropagation();
                const lightbox = document.getElementById('lightbox');
                document.getElementById('lightboxImg').src = img.src;
                lightbox.classList.remove('hidden');
            });
        });

        // Lightbox close
        document.getElementById('lightbox').addEventListener('click', () => {
            document.getElementById('lightbox').classList.add('hidden');
        });

        // Delete
        body.querySelectorAll('.image-thumb-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const idx = parseInt(btn.dataset.index);
                images.splice(idx, 1);
                this.renderImages(body, block, note);
                NoteManager.scheduleAutoSave();
            });
        });
    },

    handleFiles(files, block, note, body) {
        if (!block.content.images) block.content.images = [];

        Array.from(files).forEach(file => {
            if (!file.type.startsWith('image/')) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                block.content.images.push({
                    name: file.name,
                    dataUrl: e.target.result,
                    addedAt: new Date().toISOString()
                });
                this.renderImages(body, block, note);
                NoteManager.scheduleAutoSave();
            };
            reader.readAsDataURL(file);
        });
    }
});
