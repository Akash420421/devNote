/* ── Settings Controller ───────────────────────────────────── */
const Settings = {
    init() {
        // Theme buttons
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                App.settings.theme = btn.dataset.theme;
                Theme.apply(btn.dataset.theme);
                this.save();
            });
        });

        // Accent colors
        document.querySelectorAll('.accent-swatch').forEach(swatch => {
            swatch.addEventListener('click', () => {
                document.querySelectorAll('.accent-swatch').forEach(s => s.classList.remove('active'));
                swatch.classList.add('active');
                App.settings.accentColor = swatch.dataset.color;
                Theme.setAccentColor(swatch.dataset.color);
                this.save();
            });
        });

        // Font size slider
        document.getElementById('fontSizeSlider').addEventListener('input', (e) => {
            const size = parseInt(e.target.value);
            document.getElementById('fontSizeValue').textContent = size + 'px';
            App.settings.fontSize = size;
            Theme.setFontSize(size);
            this.save();
        });

        // Auto save toggle
        document.getElementById('autoSaveToggle').addEventListener('change', (e) => {
            App.settings.autoSave = e.target.checked;
            this.save();
        });

        // PIN setup
        document.getElementById('setupPinBtn').addEventListener('click', () => {
            document.getElementById('pinModal').classList.remove('hidden');
            document.getElementById('newPinInput').value = '';
            document.getElementById('confirmPinInput').value = '';
            document.getElementById('pinError').classList.add('hidden');
            document.getElementById('newPinInput').focus();
        });

        document.getElementById('confirmPinBtn').addEventListener('click', () => {
            const pin = document.getElementById('newPinInput').value;
            const confirm = document.getElementById('confirmPinInput').value;

            if (pin.length < 4) {
                document.getElementById('pinError').textContent = 'PIN must be at least 4 digits';
                document.getElementById('pinError').classList.remove('hidden');
                return;
            }

            if (pin !== confirm) {
                document.getElementById('pinError').textContent = 'PINs do not match';
                document.getElementById('pinError').classList.remove('hidden');
                return;
            }

            App.settings.appLockPin = Utils.hashPin(pin);
            this.save();
            document.getElementById('pinModal').classList.add('hidden');
            Utils.toast('App PIN set', 'success');
            this.refresh();
        });

        // Remove PIN
        document.getElementById('removePinBtn').addEventListener('click', () => {
            App.settings.appLockPin = null;
            this.save();
            Utils.toast('PIN removed', 'info');
            this.refresh();
        });

        // Backup/Restore
        document.getElementById('backupBtn').addEventListener('click', async () => {
            const ok = await window.api.backup.export();
            if (ok) Utils.toast('Backup exported', 'success');
        });

        document.getElementById('restoreBtn').addEventListener('click', async () => {
            const ok = await window.api.backup.import();
            if (ok) {
                Utils.toast('Backup restored, reloading...', 'success');
                App.settings = await window.api.settings.load();
                await App.loadNotes();
                this.refresh();
            }
        });

        // Storage
        document.getElementById('changeStorageBtn')?.addEventListener('click', async () => {
            if (window.api.storage) {
                const path = await window.api.storage.pickFolder();
                if (path) {
                    const ok = await window.api.storage.setPath(path);
                    if (ok) {
                        document.getElementById('storagePathInput').value = path;
                        Utils.toast('Storage location updated. Restart app to apply fully.', 'success');
                    }
                }
            }
        });

        document.getElementById('openStorageBtn')?.addEventListener('click', () => {
            if (window.api.storage) {
                window.api.storage.openFolder();
            }
        });

    },

    refresh() {
        // Update UI to match current settings
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === App.settings.theme);
        });

        document.querySelectorAll('.accent-swatch').forEach(swatch => {
            swatch.classList.toggle('active', swatch.dataset.color === App.settings.accentColor);
        });

        const slider = document.getElementById('fontSizeSlider');
        slider.value = App.settings.fontSize || 14;
        document.getElementById('fontSizeValue').textContent = (App.settings.fontSize || 14) + 'px';

        document.getElementById('autoSaveToggle').checked = App.settings.autoSave !== false;

        // PIN state
        const hasPIN = !!App.settings.appLockPin;
        document.getElementById('setupPinBtn').textContent = hasPIN ? 'Change PIN' : 'Set PIN';
        document.getElementById('removePinRow').classList.toggle('hidden', !hasPIN);

        // Storage Path
        if (window.api.storage) {
            window.api.storage.getPath().then(path => {
                if(document.getElementById('storagePathInput')) {
                    document.getElementById('storagePathInput').value = path;
                }
            });
        }
    },

    async save() {
        await window.api.settings.save(App.settings);
    }
};
