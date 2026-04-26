/* ── Tags System ───────────────────────────────────────────── */
const Tags = {
    showAddModal() {
        const modal = document.getElementById('tagModal');
        modal.classList.remove('hidden');
        const input = document.getElementById('tagInput');
        input.value = '';
        input.focus();

        // Show suggestions from all existing tags
        this.updateSuggestions();
    },

    updateSuggestions() {
        const allTags = new Set();
        App.notes.forEach(n => (n.tags || []).forEach(t => allTags.add(t)));

        const container = document.getElementById('tagSuggestions');
        container.innerHTML = [...allTags].map(tag => `
      <span class="tag" style="cursor:pointer" data-tag="${Utils.escapeHtml(tag)}">${Utils.escapeHtml(tag)}</span>
    `).join('');

        container.querySelectorAll('.tag').forEach(el => {
            el.addEventListener('click', () => {
                document.getElementById('tagInput').value = el.dataset.tag;
            });
        });
    },

    renderNoteTags(tags) {
        const container = document.getElementById('noteTags');
        container.innerHTML = tags.map(tag => `
      <span class="tag">
        ${Utils.escapeHtml(tag)}
        <span class="tag-remove" data-tag="${Utils.escapeHtml(tag)}">&times;</span>
      </span>
    `).join('');

        container.querySelectorAll('.tag-remove').forEach(btn => {
            btn.addEventListener('click', () => {
                this.removeTag(btn.dataset.tag);
            });
        });
    },

    removeTag(tagName) {
        const note = NoteManager.getCurrentNote();
        if (!note) return;
        note.tags = (note.tags || []).filter(t => t !== tagName);
        this.renderNoteTags(note.tags);
        NoteManager.scheduleAutoSave();
    }
};

// Confirm tag button
document.getElementById('confirmTagBtn').addEventListener('click', () => {
    const input = document.getElementById('tagInput');
    const tag = input.value.trim();
    if (!tag) return;

    const note = NoteManager.getCurrentNote();
    if (!note) return;

    if (!note.tags) note.tags = [];
    if (!note.tags.includes(tag)) {
        note.tags.push(tag);
        Tags.renderNoteTags(note.tags);
        NoteManager.scheduleAutoSave();
        Utils.toast(`Tag "${tag}" added`, 'success');
    }

    document.getElementById('tagModal').classList.add('hidden');
});
