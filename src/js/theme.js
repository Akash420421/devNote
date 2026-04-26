/* ── Theme Manager ─────────────────────────────────────────── */
const Theme = {
    init() {
        // Theme will be applied after settings load
    },

    apply(theme) {
        document.documentElement.setAttribute('data-theme', theme);
    },

    setAccentColor(hslString) {
        const parts = hslString.split(',').map(s => s.trim());
        if (parts.length === 3) {
            document.documentElement.style.setProperty('--accent-h', parts[0]);
            document.documentElement.style.setProperty('--accent-s', parts[1]);
            document.documentElement.style.setProperty('--accent-l', parts[2]);
        }
    },

    setFontSize(size) {
        document.documentElement.style.setProperty('--font-size-base', size + 'px');
    }
};
