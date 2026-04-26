/* ── Update Manager ────────────────────────────────────────── */
const UpdateManager = {
    init() {
        if (!window.api.updates) return;

        // Listen for status updates
        window.api.updates.onStatus((status, info) => {
            this.handleStatus(status, info);
        });

        // Listen for download progress
        window.api.updates.onProgress((percent) => {
            this.updateProgress(percent);
        });

        // Check for updates on startup
        this.check();

        // Bind UI events
        document.getElementById('updateIgnoreBtn')?.addEventListener('click', () => this.hide());
        document.getElementById('updateActionBtn')?.addEventListener('click', () => this.handleAction());
    },

    check() {
        console.log('Checking for updates...');
        window.api.updates.check();
    },

    handleStatus(status, info) {
        const toast = document.getElementById('updateToast');
        const title = document.getElementById('updateTitle');
        const desc = document.getElementById('updateDesc');
        const actionBtn = document.getElementById('updateActionBtn');

        switch (status) {
            case 'available':
                toast.classList.remove('hidden');
                title.textContent = 'New Update Available';
                desc.textContent = `Version ${info.version} is ready to download.`;
                actionBtn.textContent = 'Download';
                actionBtn.dataset.action = 'download';
                break;

            case 'downloaded':
                toast.classList.remove('hidden');
                title.textContent = 'Update Ready';
                desc.textContent = 'New version has been downloaded. Restart to apply.';
                actionBtn.textContent = 'Restart';
                actionBtn.dataset.action = 'install';
                document.getElementById('updateProgress')?.classList.add('hidden');
                break;

            case 'error':
                console.error('Update error:', info);
                this.hide();
                break;

            case 'not-available':
                console.log('App is up to date.');
                this.hide();
                break;
        }
    },

    handleAction() {
        const actionBtn = document.getElementById('updateActionBtn');
        const action = actionBtn.dataset.action;

        if (action === 'download') {
            actionBtn.disabled = true;
            actionBtn.textContent = 'Downloading...';
            document.getElementById('updateProgress')?.classList.remove('hidden');
            window.api.updates.download();
        } else if (action === 'install') {
            window.api.updates.install();
        }
    },

    updateProgress(percent) {
        const fill = document.getElementById('updateProgressFill');
        if (fill) fill.style.width = `${percent}%`;
    },

    hide() {
        document.getElementById('updateToast')?.classList.add('hidden');
    }
};
