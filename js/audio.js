// ============================================
// AUDIO MANAGER
// ============================================

class AudioManager {
    constructor() {
        this.enabled = localStorage.getItem('sound') !== 'off';
        this.sounds = {
            move: assetUrl('assets/sounds/move.wav'),
            box: assetUrl('assets/sounds/box.wav'),
            aiMove: assetUrl('assets/sounds/ai-move.wav'),
            win: assetUrl('assets/sounds/win.wav'),
            lose: assetUrl('assets/sounds/lose.wav'),
            reset: assetUrl('assets/sounds/reset.wav'),
            click: assetUrl('assets/sounds/click.wav')
        };
        this.cache = {};
        this.unlocked = false;
    }

    preload() {
        Object.entries(this.sounds).forEach(([key, src]) => {
            const audio = new Audio(src);
            audio.preload = 'auto';
            this.cache[key] = audio;
        });
    }

    unlock() {
        if (this.unlocked) return;
        this.unlocked = true;
        Object.values(this.cache).forEach(audio => {
            audio.volume = 0;
            audio.play().then(() => {
                audio.pause();
                audio.currentTime = 0;
                audio.volume = 1;
            }).catch(() => {});
        });
    }

    play(name) {
        if (!this.enabled || !this.cache[name]) return;

        const audio = this.cache[name].cloneNode();
        audio.volume = 0.35;
        audio.play().catch(() => {});
    }

    toggle() {
        this.enabled = !this.enabled;
        localStorage.setItem('sound', this.enabled ? 'on' : 'off');
        this.updateButton();
        if (this.enabled) {
            this.play('click');
        }
        return this.enabled;
    }

    updateButton() {
        const btn = document.getElementById('btnToggleSound');
        const icon = document.getElementById('soundIcon');
        if (!btn || !icon) return;

        btn.classList.toggle('muted', !this.enabled);
        btn.title = this.enabled ? 'Matikan suara' : 'Nyalakan suara';
        icon.src = this.enabled
            ? assetUrl('assets/icons/sound-on.svg')
            : assetUrl('assets/icons/sound-off.svg');
        icon.alt = this.enabled ? 'Suara aktif' : 'Suara mati';
    }

    isEnabled() {
        return this.enabled;
    }
}

window.audioManager = new AudioManager();

document.addEventListener('DOMContentLoaded', () => {
    window.audioManager.preload();
    window.audioManager.updateButton();

    document.body.addEventListener('click', () => {
        window.audioManager.unlock();
    }, { once: true });
});
