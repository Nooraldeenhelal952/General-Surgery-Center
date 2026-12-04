(function () {
    'use strict';

    if (!window.App) {
        console.warn('[Extras] window.App not loaded — aborting');
        return;
    }

    /* ══════════ 1. CONFIG ══════════ */
    const K = {
        cursor: 'app.cursor',
        cursorColor: 'app.cursorColor',
        cursorStrict: 'app.cursorStrict',
        soundOn: 'app.soundEnabled',
        soundVol: 'app.soundVolume',
        notifs: 'app.notifications',
        notifsUnread: 'app.notificationsUnread',
        notifSoundStyle: 'app.notifSoundStyle',
        pageSoundOn:  'app.pageSoundEnabled',
        pageSoundVol: 'app.pageSoundVolume',
        pageSoundStyle: 'app.pageSoundStyle'
    };

    const DEFAULTS = {
        cursor: 'default',
        cursorColor: '#00e5ff',
        cursorStrict: 'true',
        notifSoundStyle: 'classic'
    };

    const MAX_NOTIFS = 100;

    /* ══════════ 2. UTILS ══════════ */
    const escapeHtml = (s) => window.App.escapeHtml(s);
    const get = (k, fb) => { try { return localStorage.getItem(k) ?? fb; } catch { return fb; } };
    const set = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };
    const rm  = (k) => { try { localStorage.removeItem(k); } catch {} };
    const parseJSON = (s, fb) => { try { return JSON.parse(s) ?? fb; } catch { return fb; } };

    function utf8ToB64(str) {
        const bytes = new TextEncoder().encode(str);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    function b64ToUtf8(b64) {
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new TextDecoder().decode(bytes);
    }

    /* ─── Color helpers ─── */
    function normalizeHex(hex) {
        if (!hex) return '#000000';
        hex = String(hex).trim().replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#000000';
        return '#' + hex.toLowerCase();
    }

    function hexToRgb(hex) {
        hex = normalizeHex(hex).slice(1);
        const n = parseInt(hex, 16);
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }

    function rgba(hex, a) {
        const { r, g, b } = hexToRgb(hex);
        return `rgba(${r},${g},${b},${a})`;
    }

    function shade(hex, pct) {
        const { r, g, b } = hexToRgb(hex);
        const t = pct < 0 ? 0 : 255;
        const p = Math.abs(pct) / 100;
        const nr = Math.round((t - r) * p + r);
        const ng = Math.round((t - g) * p + g);
        const nb = Math.round((t - b) * p + b);
        const h = (x) => x.toString(16).padStart(2, '0');
        return '#' + h(nr) + h(ng) + h(nb);
    }

    const relTime = (ts) => {
        const s = Math.floor((Date.now() - ts) / 1000);
        if (s < 60) return 'الآن';
        if (s < 3600) return `قبل ${Math.floor(s / 60)} د`;
        if (s < 86400) return `قبل ${Math.floor(s / 3600)} س`;
        if (s < 604800) return `قبل ${Math.floor(s / 86400)} يوم`;
        return new Date(ts).toLocaleDateString('ar-EG');
    };

    /* ══════════ 3. BEAUTIFUL CURSORS ══════════ */
    const svgCursor = (inner, size = 28, hx = 4, hy = 2) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
        return `url("data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}") ${hx} ${hy}, auto`;
    };

    const ARROW_PATH = 'M4 2 L4 22 L9 18 L13 26 L17 24 L13 16 L20 16 Z';

    const CURSOR_ALIASES = {
        'neon-arrow': 'arrow', 'emerald-arrow': 'arrow', 'sunset-arrow': 'arrow',
        'gold-star': 'star', 'pink-heart': 'heart',
        'purple-diamond': 'diamond', 'rainbow-ring': 'ring',
        'cyan-dot': 'dot', 'violet-orb': 'orb'
    };

    const CURSORS = [
        {
            id: 'default', label: 'افتراضي', icon: 'fa-mouse-pointer',
            static: 'auto', premium: false, colorable: false
        },
        {
            id: 'arrow', label: 'سهم', icon: 'fa-location-arrow',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stop-color="${shade(c, 25)}"/>
                        <stop offset="1" stop-color="${shade(c, -25)}"/>
                    </linearGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="1.2"/></filter>
                </defs>
                <path d="${ARROW_PATH}" fill="${rgba(c, 0.5)}" filter="url(#glow)"/>
                <path d="${ARROW_PATH}" fill="url(#g)" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>
            `, 28, 4, 2)
        },
        {
            id: 'star', label: 'نجمة', icon: 'fa-star',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="${shade(c, 30)}"/>
                        <stop offset="1" stop-color="${shade(c, -20)}"/>
                    </linearGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="1.5"/></filter>
                </defs>
                <path d="M14 2 l3.5 8.2 l8.5 1 l-6.5 6.3 l1.5 8.5 l-7-4 l-7 4 l1.5-8.5 l-6.5-6.3 l8.5-1 z"
                      fill="${rgba(c, 0.6)}" filter="url(#glow)"/>
                <path d="M14 2 l3.5 8.2 l8.5 1 l-6.5 6.3 l1.5 8.5 l-7-4 l-7 4 l1.5-8.5 l-6.5-6.3 l8.5-1 z"
                      fill="url(#g)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
            `, 28, 14, 14)
        },
        {
            id: 'heart', label: 'قلب', icon: 'fa-heart',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="${shade(c, 25)}"/>
                        <stop offset="1" stop-color="${shade(c, -25)}"/>
                    </linearGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="1.5"/></filter>
                </defs>
                <path d="M14 25 C14 25 3 17 3 9.5 C3 5.5 6 3 9.5 3 C11.5 3 13 4 14 6 C15 4 16.5 3 18.5 3 C22 3 25 5.5 25 9.5 C25 17 14 25 14 25 Z"
                      fill="${rgba(c, 0.6)}" filter="url(#glow)"/>
                <path d="M14 25 C14 25 3 17 3 9.5 C3 5.5 6 3 9.5 3 C11.5 3 13 4 14 6 C15 4 16.5 3 18.5 3 C22 3 25 5.5 25 9.5 C25 17 14 25 14 25 Z"
                      fill="url(#g)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
            `, 28, 14, 14)
        },
        {
            id: 'diamond', label: 'ألماس', icon: 'fa-gem',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stop-color="${shade(c, 25)}"/>
                        <stop offset="1" stop-color="${shade(c, -25)}"/>
                    </linearGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="1.5"/></filter>
                </defs>
                <path d="M14 2 L26 14 L14 26 L2 14 Z" fill="${rgba(c, 0.6)}" filter="url(#glow)"/>
                <path d="M14 2 L26 14 L14 26 L2 14 Z" fill="url(#g)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
                <path d="M14 8 L20 14 L14 20 L8 14 Z" fill="#fff" opacity="0.4"/>
            `, 28, 14, 14)
        },
        {
            id: 'ring', label: 'حلقة', icon: 'fa-circle-notch',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stop-color="${shade(c, 30)}"/>
                        <stop offset="0.5" stop-color="${c}"/>
                        <stop offset="1" stop-color="${shade(c, -30)}"/>
                    </linearGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="1.5"/></filter>
                </defs>
                <circle cx="14" cy="14" r="10" fill="none" stroke="${rgba(c, 0.55)}" stroke-width="4" filter="url(#glow)"/>
                <circle cx="14" cy="14" r="10" fill="none" stroke="url(#g)" stroke-width="3.5"/>
                <circle cx="14" cy="14" r="3.5" fill="#fff" opacity="0.9"/>
            `, 28, 14, 14)
        },
        {
            id: 'dot', label: 'نقطة', icon: 'fa-circle',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <radialGradient id="g">
                        <stop offset="0" stop-color="${shade(c, 60)}"/>
                        <stop offset="0.5" stop-color="${c}"/>
                        <stop offset="1" stop-color="${shade(c, -30)}"/>
                    </radialGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="2"/></filter>
                </defs>
                <circle cx="14" cy="14" r="9" fill="${rgba(c, 0.5)}" filter="url(#glow)"/>
                <circle cx="14" cy="14" r="7" fill="url(#g)" stroke="#fff" stroke-width="2"/>
            `, 28, 14, 14)
        },
        {
            id: 'orb', label: 'كرة', icon: 'fa-meteor',
            premium: true, colorable: true,
            build: (c) => svgCursor(`
                <defs>
                    <radialGradient id="g">
                        <stop offset="0" stop-color="${shade(c, 55)}"/>
                        <stop offset="0.5" stop-color="${c}"/>
                        <stop offset="1" stop-color="${shade(c, -40)}"/>
                    </radialGradient>
                    <filter id="glow"><feGaussianBlur stdDeviation="2"/></filter>
                </defs>
                <circle cx="14" cy="14" r="9" fill="${rgba(c, 0.55)}" filter="url(#glow)"/>
                <circle cx="14" cy="14" r="7" fill="url(#g)" stroke="#fff" stroke-width="2"/>
                <ellipse cx="11" cy="11" rx="2.5" ry="2" fill="#fff" opacity="0.6"/>
            `, 28, 14, 14)
        },
        { id: 'crosshair', label: 'تقاطع', icon: 'fa-crosshairs', static: 'crosshair', premium: false, colorable: false },
        { id: 'text',      label: 'كتابة',  icon: 'fa-i-cursor',   static: 'text',      premium: false, colorable: false },
        { id: 'none',      label: 'مخفي',   icon: 'fa-eye-slash',  static: 'none',      premium: false, colorable: false }
    ];

    function findCursor(id) {
        const mapped = CURSOR_ALIASES[id] || id;
        return CURSORS.find(x => x.id === mapped) || CURSORS[0];
    }

    function buildCursorCss(id, color) {
        const c = findCursor(id);
        if (c.static !== undefined) return c.static;
        if (c.build) return c.build(normalizeHex(color));
        return 'auto';
    }

    function applyCursor() {
        const id = get(K.cursor, DEFAULTS.cursor);
        const color = get(K.cursorColor, DEFAULTS.cursorColor);
        const strict = get(K.cursorStrict, DEFAULTS.cursorStrict) === 'true';
        const c = findCursor(id);

        document.body.classList.toggle('cursor-strict', strict);

        if (c.id === 'default') {
            document.body.classList.remove('custom-cursor');
            document.documentElement.style.removeProperty('--app-cursor');
        } else {
            document.body.classList.add('custom-cursor');
            document.documentElement.style.setProperty('--app-cursor', buildCursorCss(id, color));
        }
    }

    /* ══════════ 4. SOUNDS (Web Audio) ══════════ */
    const sound = { ctx: null, enabled: true, volume: 0.3 };

    function getAudioCtx() {
        if (!sound.ctx) {
            try {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                sound.ctx = new Ctx();
            } catch (e) {
                console.warn('[Extras] Web Audio not supported');
                return null;
            }
        }
        if (sound.ctx.state === 'suspended') sound.ctx.resume().catch(() => {});
        return sound.ctx;
    }

    /* 8 أنماط صوتية للتنبيهات × 4 أنواع */
    const NOTIFICATION_SOUNDS = {
        classic: {
            success: { notes: [523.25, 783.99], dur: 0.15, gap: 0.09, type: 'sine',     vol: 0.25 },
            error:   { notes: [220, 164.81],    dur: 0.2,  gap: 0.08, type: 'sawtooth', vol: 0.18 },
            warning: { notes: [587.33, 587.33], dur: 0.1,  gap: 0.14, type: 'triangle', vol: 0.22 },
            info:    { notes: [880],            dur: 0.12, gap: 0,    type: 'sine',     vol: 0.18 }
        },
        soft: {
            success: { notes: [440, 554.37], dur: 0.18, gap: 0.1,  type: 'sine', vol: 0.18 },
            error:   { notes: [329.63, 220], dur: 0.22, gap: 0.1,  type: 'sine', vol: 0.15 },
            warning: { notes: [493.88],      dur: 0.15, gap: 0,    type: 'sine', vol: 0.18 },
            info:    { notes: [587.33],      dur: 0.12, gap: 0,    type: 'sine', vol: 0.14 }
        },
        chime: {
            success: { notes: [1046.5, 1318.5, 1567.98], dur: 0.35, gap: 0.08, type: 'sine', vol: 0.16 },
            error:   { notes: [392, 311.13],             dur: 0.4,  gap: 0.1,  type: 'sine', vol: 0.16 },
            warning: { notes: [880, 880],                dur: 0.3,  gap: 0.15, type: 'sine', vol: 0.15 },
            info:    { notes: [1567.98],                 dur: 0.4,  gap: 0,    type: 'sine', vol: 0.13 }
        },
        pop: {
            success: { notes: [{freq: 900, freqEnd: 500}, {freq: 700, freqEnd: 350}], dur: 0.06, gap: 0.05, type: 'sine', vol: 0.4 },
            error:   { notes: [{freq: 400, freqEnd: 150}],                            dur: 0.08, gap: 0,    type: 'sine', vol: 0.4 },
            warning: { notes: [{freq: 600, freqEnd: 400}, {freq: 600, freqEnd: 400}], dur: 0.05, gap: 0.08, type: 'sine', vol: 0.35 },
            info:    { notes: [{freq: 800, freqEnd: 500}],                            dur: 0.06, gap: 0,    type: 'sine', vol: 0.3 }
        },
        retro: {
            success: { notes: [523.25, 659.25, 783.99], dur: 0.06, gap: 0.05, type: 'square', vol: 0.12 },
            error:   { notes: [261.63, 196],            dur: 0.1,  gap: 0.08, type: 'square', vol: 0.12 },
            warning: { notes: [440, 440],               dur: 0.06, gap: 0.08, type: 'square', vol: 0.12 },
            info:    { notes: [659.25],                 dur: 0.06, gap: 0,    type: 'square', vol: 0.1  }
        },
        modern: {
            success: { notes: [783.99, 1046.5], dur: 0.08, gap: 0.06, type: 'sine', vol: 0.22 },
            error:   { notes: [392, 261.63],    dur: 0.1,  gap: 0.07, type: 'sine', vol: 0.2  },
            warning: { notes: [659.25, 523.25], dur: 0.07, gap: 0.08, type: 'sine', vol: 0.2  },
            info:    { notes: [523.25, 659.25], dur: 0.06, gap: 0.05, type: 'sine', vol: 0.16 }
        },
        melody: {
            success: { notes: [523.25, 659.25, 783.99, 1046.5], dur: 0.12, gap: 0.06, type: 'sine', vol: 0.2  },
            error:   { notes: [392, 329.63, 261.63],            dur: 0.14, gap: 0.07, type: 'sine', vol: 0.18 },
            warning: { notes: [587.33, 739.99, 587.33],         dur: 0.1,  gap: 0.07, type: 'sine', vol: 0.18 },
            info:    { notes: [659.25, 783.99],                 dur: 0.08, gap: 0.06, type: 'sine', vol: 0.15 }
        },
        minimal: {
            success: { notes: [880],    dur: 0.04, gap: 0, type: 'sine', vol: 0.22 },
            error:   { notes: [220],    dur: 0.06, gap: 0, type: 'sine', vol: 0.22 },
            warning: { notes: [523.25], dur: 0.05, gap: 0, type: 'sine', vol: 0.2  },
            info:    { notes: [698.46], dur: 0.04, gap: 0, type: 'sine', vol: 0.16 }
        }
    };

    const NOTIF_SOUND_STYLES = [
        { id: 'classic', label: 'كلاسيك',  icon: 'fa-music' },
        { id: 'soft',    label: 'ناعم',    icon: 'fa-feather' },
        { id: 'chime',   label: 'أجراس',   icon: 'fa-bell' },
        { id: 'pop',     label: 'فقاعات',  icon: 'fa-circle' },
        { id: 'retro',   label: 'ريترو',   icon: 'fa-gamepad' },
        { id: 'modern',  label: 'حديث',    icon: 'fa-mobile-alt' },
        { id: 'melody',  label: 'لحن',     icon: 'fa-music' },
        { id: 'minimal', label: 'بسيط',    icon: 'fa-minus' }
    ];

    const getNoteFreq = (n) => typeof n === 'number' ? n : (n && n.freq) || 440;
    const getNoteFreqEnd = (n) => (typeof n === 'object' && n && n.freqEnd) || null;

    function playSound(type, styleOverride) {
        if (!sound.enabled || sound.volume <= 0) return;
        const ctx = getAudioCtx();
        if (!ctx) return;

        const styleId = styleOverride || get(K.notifSoundStyle, 'classic');
        const styleSet = NOTIFICATION_SOUNDS[styleId] || NOTIFICATION_SOUNDS.classic;
        const cfg = styleSet[type] || styleSet.info;
        if (!cfg) return;

        const now = ctx.currentTime;
        cfg.notes.forEach((note, i) => {
            const freq = getNoteFreq(note);
            const freqEnd = getNoteFreqEnd(note);
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const startAt = now + i * cfg.gap;

            osc.type = cfg.type;
            osc.frequency.setValueAtTime(freq, startAt);
            if (freqEnd) {
                osc.frequency.exponentialRampToValueAtTime(freqEnd, startAt + cfg.dur);
            }

            const peak = cfg.vol * sound.volume * 2;
            gain.gain.setValueAtTime(0, startAt);
            gain.gain.linearRampToValueAtTime(peak, startAt + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, startAt + cfg.dur);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(startAt);
            osc.stop(startAt + cfg.dur + 0.05);
        });
    }

    function initSound() {
        sound.enabled = get(K.soundOn, 'true') !== 'false';
        sound.volume = parseFloat(get(K.soundVol, '0.3')) || 0.3;
    }

    /* Navigation sounds */
    const NAV_SOUNDS = {
        swoosh: (ctx, vol) => {
            const now = ctx.currentTime;
            const duration = 0.06;
            const bufSize = Math.floor(ctx.sampleRate * duration);
            const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(4000, now);
            filter.frequency.exponentialRampToValueAtTime(800, now + duration);
            filter.Q.value = 1.5;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(Math.max(0.001, vol * 0.45), now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
            src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
            src.start(now); src.stop(now + duration + 0.02);
        },
        click: (ctx, vol) => {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1400, now);
            osc.frequency.exponentialRampToValueAtTime(900, now + 0.03);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(vol * 0.55, now + 0.003);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.04);
        },
        pop: (ctx, vol) => {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(900, now);
            osc.frequency.exponentialRampToValueAtTime(200, now + 0.05);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(vol * 0.6, now + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.06);
        },
        whoosh: (ctx, vol) => {
            const now = ctx.currentTime;
            const duration = 0.08;
            const bufSize = Math.floor(ctx.sampleRate * duration);
            const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(300, now);
            filter.frequency.exponentialRampToValueAtTime(2500, now + duration * 0.5);
            filter.frequency.exponentialRampToValueAtTime(400, now + duration);
            filter.Q.value = 5;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(vol * 0.55, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
            src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
            src.start(now); src.stop(now + duration + 0.02);
        },
        tick: (ctx, vol) => {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(2200, now);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(vol * 0.5, now + 0.001);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.03);
        },
        chime: (ctx, vol) => {
            const now = ctx.currentTime;
            const notes = [1046.5, 1568];
            notes.forEach((freq, i) => {
                const startAt = now + i * 0.025;
                const dur = 0.045;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, startAt);
                gain.gain.setValueAtTime(0, startAt);
                gain.gain.linearRampToValueAtTime(vol * 0.3, startAt + 0.004);
                gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(startAt); osc.stop(startAt + dur + 0.01);
            });
        },
        pulse: (ctx, vol) => {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(320, now);
            osc.frequency.exponentialRampToValueAtTime(640, now + 0.04);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(900, now);
            filter.frequency.exponentialRampToValueAtTime(2200, now + 0.04);
            filter.Q.value = 8;
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(vol * 0.4, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
            osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.06);
        }
    };

    const NAV_SOUND_IDS = ['swoosh', 'click', 'pop', 'whoosh', 'tick', 'chime', 'pulse'];

    function playNavigateSound(styleId) {
        const enabled = get(K.pageSoundOn, 'true') !== 'false';
        const vol = parseFloat(get(K.pageSoundVol, '0.5')) || 0.5;
        if (!enabled || vol <= 0) return;

        const ctx = getAudioCtx();
        if (!ctx) return;

        let style = styleId || get(K.pageSoundStyle, 'swoosh');
        if (style === 'random') {
            style = NAV_SOUND_IDS[Math.floor(Math.random() * NAV_SOUND_IDS.length)];
        }
        const fn = NAV_SOUNDS[style] || NAV_SOUNDS.swoosh;
        try { fn(ctx, vol); } catch (e) { console.warn('[Extras] nav sound:', e); }
    }

    function preloadAudioOnFirstInteraction() {
        const init = () => {
            try { getAudioCtx(); } catch {}
        };
        document.addEventListener('pointerdown', init, { once: true, passive: true });
        document.addEventListener('keydown', init, { once: true, passive: true });
    }

    /* ══════════ 5. NOTIFICATION CENTER ══════════ */
    const notifState = {
        list: [], unread: 0,
        container: null, panel: null, bell: null,
        badge: null, listEl: null, filter: 'all'
    };

    function loadNotifs() {
        notifState.list = parseJSON(get(K.notifs, '[]'), []);
        notifState.unread = parseInt(get(K.notifsUnread, '0'), 10) || 0;
    }

    function saveNotifs() {
        set(K.notifs, JSON.stringify(notifState.list.slice(0, MAX_NOTIFS)));
        set(K.notifsUnread, notifState.unread);
    }

    function addNotif(entry) {
        notifState.list.unshift(entry);

        if (notifState.list.length > MAX_NOTIFS) {
            const pinned = notifState.list.filter(n => n.pinned);
            const nonPinned = notifState.list.filter(n => !n.pinned);
            const slotsForNonPinned = Math.max(0, MAX_NOTIFS - pinned.length);
            const keptNonPinned = nonPinned.slice(0, slotsForNonPinned);
            const keptPinned = pinned.slice(0, MAX_NOTIFS);

            notifState.list = [...keptPinned, ...keptNonPinned]
                .sort((a, b) => {
                    if (a.pinned && !b.pinned) return -1;
                    if (!a.pinned && b.pinned) return 1;
                    return b.time - a.time;
                })
                .slice(0, MAX_NOTIFS);
        }

        notifState.unread++;
        saveNotifs();
        updateBadge();
        playSound(entry.type);
        if (notifState.panel?.classList.contains('open')) {
            renderNotifList();
            updateTabCounts();
        } else if (notifState.bell) {
            notifState.bell.classList.add('shake');
            setTimeout(() => notifState.bell?.classList.remove('shake'), 600);
        }
    }

    function updateBadge() {
        if (!notifState.badge) return;
        if (notifState.unread > 0) {
            notifState.badge.textContent = notifState.unread > 99 ? '99+' : notifState.unread;
            notifState.badge.style.display = 'flex';
            notifState.bell.classList.add('has-unread');
        } else {
            notifState.badge.style.display = 'none';
            notifState.bell.classList.remove('has-unread');
        }
    }

    function renderNotifList() {
        if (!notifState.listEl) return;
        const sorted = [...notifState.list].sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return b.time - a.time;
        });
        const list = notifState.filter === 'unread'
            ? sorted.filter(n => n.unread) : sorted;

        if (!list.length) {
            notifState.listEl.innerHTML = `
                <div class="notif-empty">
                    <i class="fas fa-bell-slash"></i>
                    ${notifState.filter === 'unread' ? 'لا توجد تنبيهات غير مقروءة' : 'لا توجد تنبيهات'}
                </div>`;
            return;
        }

        const icons = { success: 'fa-check', error: 'fa-times', warning: 'fa-exclamation', info: 'fa-info' };

        notifState.listEl.innerHTML = list.map(n => `
            <div class="notif-item ${n.type} ${n.unread ? 'unread' : ''} ${n.pinned ? 'pinned' : ''}"
                 data-id="${n.id}">
                <div class="n-icon"><i class="fas ${icons[n.type] || 'fa-info'}"></i></div>
                <div class="n-content">
                    ${n.title ? `<div class="n-title">${escapeHtml(n.title)}${n.pinned ? '<i class="fas fa-thumbtack pin-badge"></i>' : ''}</div>` : (n.pinned ? `<div class="n-title"><i class="fas fa-thumbtack pin-badge"></i></div>` : '')}
                    <div class="n-msg">${n.html ? n.message : escapeHtml(n.message)}</div>
                    <div class="n-time"><i class="fas fa-clock"></i> ${relTime(n.time)}</div>
                </div>
                <div class="n-tools">
                    <button class="pin-btn ${n.pinned ? 'pinned' : ''}" data-pin="${n.id}" title="${n.pinned ? 'إلغاء التثبيت' : 'تثبيت'}">
                        <i class="fas fa-thumbtack"></i>
                    </button>
                    <button class="remove-btn" data-remove="${n.id}" title="حذف">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    function updateTabCounts() {
        if (!notifState.panel) return;
        const unread = notifState.list.filter(n => n.unread).length;
        notifState.panel.querySelectorAll('.notif-tabs button').forEach(btn => {
            const f = btn.dataset.filter;
            const count = f === 'unread' ? unread : notifState.list.length;
            const cEl = btn.querySelector('.count');
            if (cEl) cEl.textContent = count;
        });
    }

    function markAllRead() {
        let changed = false;
        notifState.list.forEach(n => { if (n.unread) { n.unread = false; changed = true; } });
        if (!changed) return;
        notifState.unread = 0;
        saveNotifs(); updateBadge(); renderNotifList(); updateTabCounts();
    }

    function clearNotifs() {
        const pinnedCount = notifState.list.filter(n => n.pinned).length;
        const removable = notifState.list.length - pinnedCount;
        if (!removable) return;

        const backup = notifState.list.slice();
        const backupUnread = notifState.unread;

        notifState.list = notifState.list.filter(n => n.pinned);
        notifState.unread = notifState.list.filter(n => n.unread).length;

        saveNotifs();
        updateBadge();
        renderNotifList();
        updateTabCounts();

        window.__notifClearBackup = { list: backup, unread: backupUnread };
    }

    function undoClear() {
        if (!window.__notifClearBackup) return;
        notifState.list = window.__notifClearBackup.list;
        notifState.unread = window.__notifClearBackup.unread;
        window.__notifClearBackup = null;
        saveNotifs();
        updateBadge();
        renderNotifList();
        updateTabCounts();
    }

    function removeNotif(id) {
        const idx = notifState.list.findIndex(n => n.id === id);
        if (idx === -1) return;
        if (notifState.list[idx].unread) notifState.unread = Math.max(0, notifState.unread - 1);
        notifState.list.splice(idx, 1);
        saveNotifs(); updateBadge(); renderNotifList(); updateTabCounts();
    }

    function togglePin(id) {
        const n = notifState.list.find(x => x.id === id);
        if (!n) return;
        n.pinned = !n.pinned;
        saveNotifs(); renderNotifList();
    }

    function buildNotifPanel() {
        const container = document.createElement('div');
        container.className = 'notif-container';
        container.innerHTML = `
            <button class="notif-bell" type="button" aria-label="التنبيهات" title="التنبيهات">
                <i class="fas fa-bell"></i>
                <span class="badge-count" style="display:none;">0</span>
            </button>
            <div class="notif-panel" role="dialog" aria-label="مركز التنبيهات">
                <div class="notif-header">
                    <h3><i class="fas fa-bell"></i> التنبيهات</h3>
                    <div class="notif-actions">
                        <button class="notif-clear" type="button" title="مسح الكل">
                            <i class="fas fa-trash-alt"></i> مسح
                        </button>
                    </div>
                </div>
                <div class="notif-tabs">
                    <button class="active" data-filter="all" type="button">الكل <span class="count">0</span></button>
                    <button data-filter="unread" type="button">غير مقروء <span class="count">0</span></button>
                </div>
                <div class="notif-list"></div>
            </div>`;

        notifState.container = container;
        notifState.bell = container.querySelector('.notif-bell');
        notifState.badge = container.querySelector('.badge-count');
        notifState.panel = container.querySelector('.notif-panel');
        notifState.listEl = container.querySelector('.notif-list');

        notifState.bell.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = !notifState.panel.classList.contains('open');
            notifState.panel.classList.toggle('open');
            if (willOpen) {
                renderNotifList(); updateTabCounts();
                setTimeout(markAllRead, 900);
            }
        });

        container.querySelector('.notif-clear').addEventListener('click', (e) => {
            e.stopPropagation();
            clearNotifs();
        });

        container.querySelectorAll('.notif-tabs button').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                notifState.filter = btn.dataset.filter;
                container.querySelectorAll('.notif-tabs button').forEach(b =>
                    b.classList.toggle('active', b === btn));
                renderNotifList();
            });
        });

        notifState.listEl.addEventListener('click', (e) => {
            const pinBtn = e.target.closest('[data-pin]');
            if (pinBtn) { e.stopPropagation(); togglePin(pinBtn.dataset.pin); return; }
            const removeBtn = e.target.closest('[data-remove]');
            if (removeBtn) { e.stopPropagation(); removeNotif(removeBtn.dataset.remove); return; }
            const item = e.target.closest('.notif-item');
            if (item) {
                const n = notifState.list.find(x => x.id === item.dataset.id);
                if (n && n.unread) {
                    n.unread = false;
                    notifState.unread = Math.max(0, notifState.unread - 1);
                    saveNotifs(); updateBadge(); renderNotifList(); updateTabCounts();
                }
            }
        });

        document.addEventListener('click', (e) => {
            if (!container.contains(e.target)) notifState.panel.classList.remove('open');
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') notifState.panel.classList.remove('open');
        });

        return container;
    }

    function initNotifCenter() {
        loadNotifs();
        const mount = document.querySelector('.top-bar-actions');
        if (!mount) return;
        if (mount.querySelector('.notif-container')) return;
        const panel = buildNotifPanel();
        const settingsContainer = mount.querySelector('.display-settings-container');
        if (settingsContainer) mount.insertBefore(panel, settingsContainer);
        else mount.prepend(panel);
        updateBadge();
    }

    /* ══════════ 6. WRAP App.notify ══════════ */
    function wrapNotify() {
        const originalNotify = window.App.notify;
        if (!originalNotify || originalNotify._wrapped) return;

        const wrapped = function (message, type = 'info', opts = {}) {
            try {
                const isHtml = typeof message === 'string' && /<[a-z][\s\S]*>/i.test(message);
                addNotif({
                    id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
                    message: String(message),
                    html: isHtml,
                    title: opts.title || '',
                    type: ['success','error','warning','info'].includes(type) ? type : 'info',
                    time: Date.now(),
                    unread: true,
                    pinned: false
                });
            } catch (e) { console.error('[Extras] notif error:', e); }
            return originalNotify.call(window.App, message, type, opts);
        };

        wrapped._wrapped = true;
        wrapped._original = originalNotify;
        window.App.notify = wrapped;
        ['success', 'error', 'warning', 'info'].forEach(t => {
            window.App[t] = (msg, opts) => wrapped(msg, t, opts);
        });
        if (typeof window.showToast === 'function') {
            window.showToast = (msg, type = 'success') => wrapped(msg, type);
        }
    }

    /* ══════════ 7. THEME PREVIEW ══════════ */
    const previewState = { active: false, original: null };

    function attachThemePreview() {
        const grid = document.querySelector('#dspThemes');
        if (!grid || grid.dataset.previewBound === '1') return;
        grid.dataset.previewBound = '1';

        grid.addEventListener('mouseover', (e) => {
            const item = e.target.closest('.dsp-theme-item');
            if (!item || item.classList.contains('active')) return;
            const id = item.dataset.theme;
            if (!id) return;
            if (!previewState.active) {
                previewState.original = window.App.getTheme();
                previewState.active = true;
                document.body.classList.add('theme-preview-active');
            }
            window.App.applyTheme(id);
            document.querySelectorAll('.dsp-theme-item.previewing').forEach(el => el.classList.remove('previewing'));
            item.classList.add('previewing');
        });

        grid.addEventListener('mouseleave', () => {
            if (!previewState.active) return;
            const orig = previewState.original;
            window.App.applyTheme(orig);
            document.body.classList.remove('theme-preview-active');
            document.querySelectorAll('.dsp-theme-item.previewing').forEach(el => el.classList.remove('previewing'));
            previewState.active = false;
            previewState.original = null;
        });

        grid.addEventListener('click', (e) => {
            const clickedItem = e.target.closest('.dsp-theme-item');
            if (clickedItem) {
                previewState.active = false;
                previewState.original = null;
            } else {
                if (previewState.active && previewState.original) {
                    window.App.applyTheme(previewState.original);
                    previewState.active = false;
                    previewState.original = null;
                }
            }
            document.body.classList.remove('theme-preview-active');
            document.querySelectorAll('.dsp-theme-item.previewing').forEach(el => el.classList.remove('previewing'));
        });
    }

    /* ══════════ 8. EXPORT / IMPORT ══════════ */
    function collectSettings() {
        const out = {};
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('app.')) out[k] = localStorage.getItem(k);
            }
        } catch {}
        return {
            _meta: { app: 'shared-app', version: 6, exported: new Date().toISOString() },
            settings: out
        };
    }

    function applySettings(settings) {
        const keys = Object.keys(settings).filter(k => k.startsWith('app.'));
        if (!keys.length) throw new Error('لا توجد إعدادات صالحة');
        keys.forEach(k => { try { localStorage.setItem(k, settings[k]); } catch {} });
        return keys.length;
    }

    function exportFile() {
        try {
            const data = collectSettings();
            const json = JSON.stringify(data, null, 2);
            const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `app-settings-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            window.App.success('تم تصدير ملف الإعدادات');
        } catch (err) { console.error(err); window.App.error('فشل التصدير'); }
    }

    function importFile() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.style.display = 'none';

        input.addEventListener('change', async () => {
            const file = input.files?.[0];
            if (!file) return;
            try {
                const text = await file.text();
                const data = JSON.parse(text);
                const settings = data.settings || data;
                const count = await previewImportCount(settings);
                if (!count) return;
                if (!(await confirmImport(count))) return;
                applySettings(settings);
                window.App.success('تم الاستيراد — جاري إعادة التحميل...', { duration: 1500 });
                setTimeout(() => window.location.reload(), 1000);
            } catch (err) {
                console.error('[Extras] import:', err);
                window.App.error('فشل الاستيراد: ' + (err.message || 'ملف غير صالح'));
            } finally { input.remove(); }
        });

        document.body.appendChild(input);
        input.click();
    }

    async function previewImportCount(settings) {
        const keys = Object.keys(settings || {}).filter(k => k.startsWith('app.'));
        if (!keys.length) { window.App.error('الملف لا يحتوي على إعدادات صالحة'); return 0; }
        return keys.length;
    }

    function confirmImport(count) {
        return window.App.confirm({
            title: 'استيراد الإعدادات؟',
            html: `سيتم استبدال <strong>${count}</strong> إعداد حالي.<br>هل أنت متأكد؟`,
            confirmText: 'استيراد', icon: 'question'
        });
    }

    function exportURL() {
        try {
            const data = collectSettings();
            const json = JSON.stringify(data);
            const b64 = utf8ToB64(json)
                .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            const url = `${location.origin}${location.pathname}#import=${b64}`;
            if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(url)
                    .then(() => window.App.success('تم نسخ الرابط إلى الحافظة'))
                    .catch(() => showURLDialog(url));
            } else { showURLDialog(url); }
        } catch (err) { console.error(err); window.App.error('فشل توليد الرابط'); }
    }

    function showURLDialog(url) {
        if (typeof Swal === 'undefined') { prompt('انسخ الرابط:', url); return; }
        Swal.fire({
            title: 'انسخ الرابط',
            html: `<div style="text-align:right;">
                <p style="font-size:.8rem;color:var(--text-muted);margin-bottom:.5rem;">
                    يحتوي على كل إعداداتك. شاركه أو الصقه في متصفح آخر.
                </p>
                <textarea readonly rows="6"
                    style="width:100%;padding:.5rem;font-family:monospace;font-size:.7rem;
                           border:2px solid var(--border);border-radius:6px;background:var(--bg-hover);
                           color:var(--text-primary);resize:vertical;direction:ltr;text-align:left;"
                    onclick="this.select()">${url}</textarea>
            </div>`,
            showConfirmButton: true, confirmButtonText: 'نسخ',
            showCancelButton: true, cancelButtonText: 'إغلاق',
            preConfirm: () => {
                const ta = Swal.getHtmlContainer().querySelector('textarea');
                if (ta) { ta.select(); try { document.execCommand('copy'); } catch {} }
                return true;
            }
        }).then(r => { if (r.isConfirmed) window.App.success('تم النسخ'); });
    }

    function checkURLImport() {
        const hash = location.hash || '';
        const m = hash.match(/[#&]import=([A-Za-z0-9_-]+)/);
        if (!m) return;
        try { history.replaceState(null, '', location.pathname + location.search); } catch {}
        const b64 = m[1];
        try {
            let std = b64.replace(/-/g, '+').replace(/_/g, '/');
            while (std.length % 4) std += '=';
            const json = b64ToUtf8(std);
            const data = JSON.parse(json);
            const settings = data.settings || data;
            previewImportCount(settings).then(count => {
                if (!count) return;
                setTimeout(() => {
                    window.App.confirm({
                        title: 'استيراد الإعدادات من الرابط؟',
                        html: `تم العثور على <strong>${count}</strong> إعداد.<br>سيتم استبدال إعداداتك الحالية.`,
                        confirmText: 'استيراد', icon: 'question'
                    }).then(ok => {
                        if (!ok) return;
                        try {
                            applySettings(settings);
                            window.App.success('تم الاستيراد — جاري إعادة التحميل...', { duration: 1500 });
                            setTimeout(() => window.location.reload(), 1000);
                        } catch (err) { window.App.error('فشل التطبيق: ' + err.message); }
                    });
                }, 1200);
            });
        } catch (err) {
            console.warn('[Extras] URL parse failed', err);
            window.App.error('الرابط تالف أو غير صالح');
        }
    }

    function resetAllSettings() {
        window.App.confirm({
            title: 'مسح كل الإعدادات؟',
            text: 'سيتم إرجاع كل شيء للوضع الافتراضي (الثيم، الخطوط، التنبيهات، المؤشر...)',
            confirmText: 'مسح الكل', danger: true, icon: 'warning'
        }).then(ok => {
            if (!ok) return;
            try {
                const toRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.startsWith('app.')) toRemove.push(k);
                }
                toRemove.forEach(k => localStorage.removeItem(k));
            } catch {}
            window.App.success('تم المسح — جاري إعادة التحميل...', { duration: 1500 });
            setTimeout(() => window.location.reload(), 1000);
        });
    }

    /* ══════════ 9. INJECT SETTINGS SECTIONS ══════════ */
    const PRESET_COLORS = [
        '#00e5ff', '#4ade80', '#a855f7', '#ff0080',
        '#fbbf24', '#ff5722', '#ffffff', '#000000'
    ];

    function buildSwatchesHTML(current) {
        const c = normalizeHex(current);
        return PRESET_COLORS.map(color =>
            `<button type="button" class="dsp-swatch ${normalizeHex(color) === c ? 'active' : ''}"
                     data-color="${color}" style="background:${color}" title="${color}"></button>`
        ).join('');
    }

    function syncSwatches(container, color) {
        const c = normalizeHex(color);
        container.querySelectorAll('.dsp-swatch').forEach(el => {
            el.classList.toggle('active', normalizeHex(el.dataset.color) === c);
        });
    }

    function injectSettingsSections() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return false;
        const resetSection = panel.querySelector('#dspReset')?.closest('.dsp-section');
        if (!resetSection) return false;
        if (panel.querySelector('[data-extras="1"]')) return true;

        const cursorSection = document.createElement('div');
        cursorSection.className = 'dsp-section';
        cursorSection.setAttribute('data-extras', '1');
        cursorSection.innerHTML = `
            <div class="dsp-title">
                <i class="fas fa-mouse-pointer"></i> شكل المؤشر
                <span style="margin-right:auto;font-size:.6rem;font-weight:700;
                             color:var(--text-muted);background:var(--bg-hover);
                             padding:.1rem .5rem;border-radius:1rem;">
                    ${CURSORS.filter(c => c.premium).length} شكل
                </span>
            </div>
            <div class="dsp-cursor-grid" id="dspCursors"></div>

            <div class="dsp-color-row" id="dspCursorColorRow">
                <label for="dspCursorColor"><i class="fas fa-palette"></i> لون المؤشر</label>
                <div class="dsp-color-picker">
                    <input type="color" id="dspCursorColor" aria-label="لون المؤشر">
                    <div class="dsp-swatches" id="dspCursorSwatches"></div>
                </div>
            </div>

            <div class="dsp-trail-row">
                <label for="dspCursorStrict"><i class="fas fa-lock"></i> تثبيت المؤشر على كل العناصر</label>
                <button type="button" class="dsp-switch" id="dspCursorStrict" aria-label="تثبيت المؤشر"></button>
            </div>
        `;

        const soundSection = document.createElement('div');
        soundSection.className = 'dsp-section';
        soundSection.setAttribute('data-extras', '1');
        soundSection.innerHTML = `
            <div class="dsp-title"><i class="fas fa-volume-up"></i> الأصوات</div>
            <div class="dsp-sound-row">
                <label><i class="fas fa-bell"></i> تشغيل صوت التنبيهات</label>
                <button type="button" class="dsp-switch" id="dspSoundToggle"></button>
            </div>

            <div class="dsp-title" style="margin-top:10px;margin-bottom:6px;">
                <i class="fas fa-music"></i> نمط صوت التنبيهات
            </div>
            <div class="dsp-effect-grid" id="dspNotifSoundStyles"></div>

            <div style="padding:.4rem .75rem 0;margin-top:8px;">
                <label style="font-size:.7rem;font-weight:700;color:var(--text-muted);
                              display:flex;justify-content:space-between;margin-bottom:.35rem;">
                    <span><i class="fas fa-volume-down"></i> مستوى الصوت</span>
                    <span id="dspSoundVolLabel">30%</span>
                </label>
                <input type="range" class="dsp-range" id="dspSoundVolume"
                       min="0" max="100" step="5" value="30">
                <div style="display:flex;justify-content:space-between;
                            font-size:.6rem;color:var(--text-muted);margin-top:.2rem;">
                    <span>هادئ</span><span>عالي</span>
                </div>
            </div>
        `;

        const ioSection = document.createElement('div');
        ioSection.className = 'dsp-section';
        ioSection.setAttribute('data-extras', '1');
        ioSection.innerHTML = `
            <div class="dsp-title"><i class="fas fa-file-export"></i> نقل الإعدادات</div>
            <div class="dsp-io-grid">
                <button class="dsp-io-btn export" type="button" id="dspExport">
                    <i class="fas fa-download"></i> ملف
                </button>
                <button class="dsp-io-btn import" type="button" id="dspImport">
                    <i class="fas fa-upload"></i> استيراد
                </button>
                <button class="dsp-io-btn url" type="button" id="dspExportURL" style="grid-column:1 / -1;">
                    <i class="fas fa-link"></i> نسخ رابط الإعدادات
                </button>
                <button class="dsp-io-btn reset" type="button" id="dspResetAll" style="grid-column:1 / -1;">
                    <i class="fas fa-broom"></i> مسح كل الإعدادات
                </button>
            </div>
        `;

        resetSection.before(cursorSection);
        resetSection.before(soundSection);
        resetSection.before(ioSection);

        const cursorGrid = cursorSection.querySelector('#dspCursors');
        cursorGrid.innerHTML = CURSORS.map(c => `
            <button class="dsp-cursor-btn" data-cursor="${c.id}" type="button" title="${c.label}">
                <span class="preview-icon"><i class="fas ${c.icon}"></i></span>
                <span>${c.label}</span>
                ${c.premium ? '<span class="new-badge">جديد</span>' : ''}
            </button>
        `).join('');

        function syncCursorUI() {
            const current = get(K.cursor, DEFAULTS.cursor);
            const color = get(K.cursorColor, DEFAULTS.cursorColor);
            cursorGrid.querySelectorAll('.dsp-cursor-btn').forEach(el => {
                const id = el.dataset.cursor;
                el.classList.toggle('active', findCursor(id).id === findCursor(current).id);
                const c = findCursor(id);
                el.style.cursor = c.static !== undefined
                    ? c.static
                    : buildCursorCss(id, color);
            });
            const isColorable = findCursor(current).colorable;
            const row = cursorSection.querySelector('#dspCursorColorRow');
            if (row) {
                row.style.opacity = isColorable ? '' : '0.45';
                row.style.pointerEvents = isColorable ? '' : 'none';
            }
        }

        cursorGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.dsp-cursor-btn');
            if (!btn) return;
            set(K.cursor, btn.dataset.cursor);
            applyCursor();
            syncCursorUI();
        });

        const cursorColorInput = cursorSection.querySelector('#dspCursorColor');
        const cursorSwatches = cursorSection.querySelector('#dspCursorSwatches');
        const curColor = normalizeHex(get(K.cursorColor, DEFAULTS.cursorColor));
        cursorColorInput.value = curColor;
        cursorSwatches.innerHTML = buildSwatchesHTML(curColor);

        function setCursorColor(color) {
            const c = normalizeHex(color);
            cursorColorInput.value = c;
            set(K.cursorColor, c);
            applyCursor();
            syncSwatches(cursorSwatches, c);
            syncCursorUI();
        }

        cursorColorInput.addEventListener('input', () => setCursorColor(cursorColorInput.value));
        cursorSwatches.addEventListener('click', (e) => {
            const b = e.target.closest('.dsp-swatch');
            if (b) setCursorColor(b.dataset.color);
        });

        const strictBtn = cursorSection.querySelector('#dspCursorStrict');
        function syncStrictUI() {
            strictBtn.classList.toggle('active',
                get(K.cursorStrict, DEFAULTS.cursorStrict) === 'true');
        }
        strictBtn.addEventListener('click', () => {
            const next = get(K.cursorStrict, DEFAULTS.cursorStrict) !== 'true';
            set(K.cursorStrict, String(next));
            applyCursor();
            syncStrictUI();
            if (next) {
                window.App.info('المؤشر مثبّت على كل العناصر 🔒');
            } else {
                window.App.info('المؤشر ذكي — يتحول لحقول الكتابة ✏️');
            }
        });
        syncStrictUI();

        const soundToggle = soundSection.querySelector('#dspSoundToggle');
        function syncSoundUI() { soundToggle.classList.toggle('active', sound.enabled); }
        soundToggle.addEventListener('click', () => {
            sound.enabled = !sound.enabled;
            set(K.soundOn, String(sound.enabled));
            syncSoundUI();
            if (sound.enabled) playSound('success');
        });
        syncSoundUI();

        const soundStyleGrid = soundSection.querySelector('#dspNotifSoundStyles');
        soundStyleGrid.innerHTML = NOTIF_SOUND_STYLES.map(s => `
            <button type="button" class="dsp-effect-btn" data-sound="${s.id}" title="${s.label}">
                <span class="effect-icon"><i class="fas ${s.icon}"></i></span>
                <span class="effect-label">${s.label}</span>
            </button>
        `).join('');

        function syncSoundStyleUI() {
            const cur = get(K.notifSoundStyle, DEFAULTS.notifSoundStyle);
            soundStyleGrid.querySelectorAll('.dsp-effect-btn').forEach(b =>
                b.classList.toggle('active', b.dataset.sound === cur));
        }

        soundStyleGrid.querySelectorAll('.dsp-effect-btn').forEach(btn => {
            btn.addEventListener('mouseenter', () => {
                if (!sound.enabled) return;
                try { playSound('success', btn.dataset.sound); } catch {}
            });
        });

        soundStyleGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.dsp-effect-btn');
            if (!btn) return;
            set(K.notifSoundStyle, btn.dataset.sound);
            syncSoundStyleUI();
            if (!sound.enabled) return;
            const style = btn.dataset.sound;
            ['success', 'error', 'warning', 'info'].forEach((t, i) => {
                setTimeout(() => {
                    try { playSound(t, style); } catch {}
                }, i * 400);
            });
        });

        const volInput = soundSection.querySelector('#dspSoundVolume');
        const volLabel = soundSection.querySelector('#dspSoundVolLabel');
        volInput.value = Math.round(sound.volume * 100);
        volLabel.textContent = Math.round(sound.volume * 100) + '%';
        let volDebounce = null;
        volInput.addEventListener('input', () => {
            const v = parseInt(volInput.value, 10) / 100;
            sound.volume = v;
            set(K.soundVol, v);
            volLabel.textContent = Math.round(v * 100) + '%';
            clearTimeout(volDebounce);
            volDebounce = setTimeout(() => {
                if (sound.enabled && v > 0) playSound('info');
            }, 250);
        });

        ioSection.querySelector('#dspExport').addEventListener('click', () => {
            panel.classList.remove('open'); setTimeout(exportFile, 150);
        });
        ioSection.querySelector('#dspImport').addEventListener('click', () => {
            panel.classList.remove('open'); setTimeout(importFile, 150);
        });
        ioSection.querySelector('#dspExportURL').addEventListener('click', () => {
            panel.classList.remove('open'); setTimeout(exportURL, 150);
        });
        ioSection.querySelector('#dspResetAll').addEventListener('click', () => {
            panel.classList.remove('open'); setTimeout(resetAllSettings, 150);
        });

        syncCursorUI();
        syncSoundStyleUI();

        return true;
    }

    /* ══════════ 10. PUBLIC API ══════════ */
    Object.assign(window.App, {
        cursor: {
            list: () => CURSORS.map(c => ({
                id: c.id, label: c.label, icon: c.icon,
                premium: c.premium, colorable: !!c.colorable
            })),
            set: (id) => { set(K.cursor, id); applyCursor(); },
            get: () => get(K.cursor, DEFAULTS.cursor),
            setColor: (color) => { set(K.cursorColor, normalizeHex(color)); applyCursor(); },
            getColor: () => get(K.cursorColor, DEFAULTS.cursorColor),
            setStrict: (on) => { set(K.cursorStrict, String(!!on)); applyCursor(); },
            isStrict: () => get(K.cursorStrict, DEFAULTS.cursorStrict) === 'true'
        },
        sounds: {
            setEnabled: (on) => { sound.enabled = !!on; set(K.soundOn, String(!!on)); },
            isEnabled: () => sound.enabled,
            setVolume: (v) => { sound.volume = Math.max(0, Math.min(1, v)); set(K.soundVol, sound.volume); },
            getVolume: () => sound.volume,
            play: (type = 'info', styleOverride) => playSound(type, styleOverride),
            playNavigate: (styleId) => playNavigateSound(styleId),
            navSoundIds: () => NAV_SOUND_IDS.slice(),
            notifStyles: () => NOTIF_SOUND_STYLES.slice(),
            getNotifStyle: () => get(K.notifSoundStyle, DEFAULTS.notifSoundStyle),
            setNotifStyle: (id) => {
                if (!NOTIFICATION_SOUNDS[id]) return;
                set(K.notifSoundStyle, id);
            },
            previewNotifStyle: (id) => {
                const style = id || get(K.notifSoundStyle, DEFAULTS.notifSoundStyle);
                ['success', 'error', 'warning', 'info'].forEach((t, i) => {
                    setTimeout(() => {
                        try { playSound(t, style); } catch {}
                    }, i * 400);
                });
            }
        },
        notifications: {
            list: () => notifState.list.slice(),
            unread: () => notifState.unread,
            add: (msg, type = 'info', opts = {}) => {
                const isHtml = typeof msg === 'string' && /<[a-z][\s\S]*>/i.test(msg);
                addNotif({
                    id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
                    message: String(msg),
                    html: isHtml,
                    title: opts.title || '',
                    type,
                    time: Date.now(),
                    unread: true,
                    pinned: !!opts.pinned
                });
            },
            markAllRead,
            clear: clearNotifs,
            undoClear,
            remove: removeNotif,
            pin: togglePin,
            open: () => {
                if (!notifState.panel) return;
                notifState.panel.classList.add('open');
                renderNotifList(); updateTabCounts();
                setTimeout(markAllRead, 900);
            },
            close: () => notifState.panel?.classList.remove('open')
        },
        settingsIO: { exportFile, importFile, exportURL, resetAll: resetAllSettings }
    });

    /* ══════════ 11. BOOT ══════════ */
    function init() {
        try {
            rm('app.cursorTrail');
            rm('app.haloColor');
            rm('app.haloRainbow');
        } catch {}

        try { initSound(); }       catch (e) { console.error('[Extras] sound:', e); }
        try { preloadAudioOnFirstInteraction(); } catch (e) {}
        try { applyCursor(); }     catch (e) { console.error('[Extras] cursor:', e); }
        try { wrapNotify(); }      catch (e) { console.error('[Extras] notify wrap:', e); }
        try { initNotifCenter(); } catch (e) { console.error('[Extras] notif:', e); }
        try { attachThemePreview(); } catch (e) { console.error('[Extras] preview:', e); }
        try { checkURLImport(); }  catch (e) { console.error('[Extras] url import:', e); }

        if (!injectSettingsSections()) {
            setTimeout(injectSettingsSections, 100);
            setTimeout(injectSettingsSections, 500);
            try {
                const obs = new MutationObserver(() => {
                    if (injectSettingsSections()) {
                        attachThemePreview();
                        obs.disconnect();
                    }
                });
                obs.observe(document.body, { childList: true, subtree: true });
            } catch {}
        }

        /* ═══════════════════════════════════════════════════════════════
           ✅ FIX — Auto-loader: pending class يضاف دايماً قبل فحص السكريبت
           — كان البَگ: return قبل إضافة الكلاس → مفيش أنيميشن
           — الحل: نضيف الكلاس أولاً، ثم نتحقق من السكريبت
           ═══════════════════════════════════════════════════════════════ */
        try {
            (function loadPageTransitions() {
                const scriptAlreadyExists = document.querySelector('script[src*="app-page-transitions"]');

                /* ✅ FIX: أضف pending class دايماً — بغض النظر عن وجود السكريبت */
                try {
                    const enabled = localStorage.getItem('app.pageTransitionEnabled') !== 'false';
                    const style = localStorage.getItem('app.pageAnimStyle') || 'fade-lift';
                    const reduced = window.matchMedia &&
                        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

                    if (enabled && style !== 'none' && !reduced) {
                        let navType = 'navigate';
                        try {
                            const nav = performance.getEntriesByType('navigation')[0];
                            if (nav) navType = nav.type;
                        } catch {}

                        const isRealNav = navType === 'back_forward' ||
                            (navType === 'navigate' && sessionStorage.getItem('app.navTo') === '1');

                        if (isRealNav) {
                            document.documentElement.classList.add('page-transitions-pending');

                            /* Fallback — لو page-transitions فشل يتحمّل */
                            setTimeout(() => {
                                document.documentElement.classList.remove('page-transitions-pending');
                            }, 800);
                        }
                    }
                } catch {}

                /* لو السكريبت موجود — مفيش داعي نحمّله تاني */
                if (scriptAlreadyExists) return;

                const extrasScript = Array.from(document.scripts)
                    .find(s => s.src && s.src.includes('app-extras.js'));
                if (!extrasScript) {
                    document.documentElement.classList.remove('page-transitions-pending');
                    return;
                }

                const script = document.createElement('script');
                script.src = extrasScript.src.replace('app-extras.js', 'app-page-transitions.js');
                script.async = true;
                document.head.appendChild(script);
            })();
        } catch (e) {
            console.warn('[Extras] page-transitions load failed:', e);
        }

        console.log('[Extras] Ready — silent clear notifications + 8 nav sounds + 8 notif styles');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();