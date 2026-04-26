/* ── App Lock ──────────────────────────────────────────────── */
const AppLock = {
    init() {
        document.getElementById('unlockBtn').addEventListener('click', () => this.tryUnlock());
        document.getElementById('pinInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.tryUnlock();
        });
    },

    show() {
        document.getElementById('lockScreen').classList.remove('hidden');
        document.getElementById('pinInput').value = '';
        document.getElementById('lockError').classList.add('hidden');
        setTimeout(() => document.getElementById('pinInput').focus(), 100);
    },

    hide() {
        document.getElementById('lockScreen').classList.add('hidden');
    },

    tryUnlock() {
        const pin = document.getElementById('pinInput').value;
        if (!pin) return;

        const hash = Utils.hashPin(pin);
        if (hash === App.settings.appLockPin) {
            this.hide();
            document.getElementById('lockError').classList.add('hidden');
        } else {
            document.getElementById('lockError').classList.remove('hidden');
            document.getElementById('pinInput').value = '';
            document.getElementById('pinInput').focus();
            // Subtle shake animation
            const container = document.querySelector('.lock-container');
            container.style.animation = 'none';
            container.offsetHeight; // Trigger reflow
            container.style.animation = 'shake 0.4s ease';
        }
    }
};

// Add shake animation for wrong PIN
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `@keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-8px)} 75%{transform:translateX(8px)} }`;
document.head.appendChild(shakeStyle);
