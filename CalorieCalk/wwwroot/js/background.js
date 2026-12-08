/*
 * CalorieCalk - site-wide animated background.
 *
 * Loaded in the <head> of Views/Shared/_Layout.cshtml, so it runs on EVERY page.
 * It reads the saved look from localStorage and applies it before the page is drawn,
 * so there is no flash of the default background when you change page.
 *
 * The Background page (Views/Home/Background.cshtml + js/background-settings.js) changes the
 * look through the small API at the bottom of this file: window.SiteBackground.
 *
 * Kept in a static .js file on purpose: Razor (.cshtml) treats "@" as C#, which is what broke
 * the old inline CSS/JS versions of the background.
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'calorieCalk.background.v1';
    const MY_THEMES_KEY = 'calorieCalk.background.myThemes.v1';
    const MAX_MY_THEMES = 12;

    // How long one animation cycle takes at "normal" speed (ms). Speed changes playbackRate.
    const BASE_SPEED_SECONDS = 11;
    const FLOW_MS = BASE_SPEED_SECONDS * 1000;
    const RAINBOW_MS = FLOW_MS * 2;
    const PULSE_MS = FLOW_MS / 2;

    // Built-in themes. They change colours and motion only (your particle effect is kept).
    const PRESETS = [
        { id: 'purple-haze', name: 'Purple Haze', base: '#000000', colors: ['#2c003e', '#6f00ff', '#3d0099'], angle: -69, speed: 11 },
        { id: 'ocean', name: 'Ocean Deep', base: '#000814', colors: ['#003566', '#00b4d8', '#0077b6'], angle: 135, speed: 14 },
        { id: 'sunset', name: 'Sunset', base: '#1a0500', colors: ['#dd2476', '#ff512f', '#f09819'], angle: -45, speed: 13 },
        { id: 'green-glow', name: 'Green Glow', base: '#06140f', colors: ['#1f4037', '#99f2c8', '#2e7d5b'], angle: 135, speed: 12 },
        { id: 'aurora', name: 'Aurora', base: '#020617', colors: ['#00ff87', '#60efff', '#7f00ff'], angle: 160, speed: 16 },
        { id: 'fire', name: 'Fire', base: '#0d0000', colors: ['#7a0000', '#ff4500', '#ffae00'], angle: 0, speed: 6, pulse: true },
        { id: 'candy', name: 'Candy', base: '#1a0024', colors: ['#ff6ec4', '#7873f5', '#4adede'], angle: 45, speed: 10 },
        { id: 'dark', name: 'Dark Mode', base: '#0f0f1a', colors: ['#1e1e2f', '#34345a', '#1e1e2f'], angle: -69, speed: 20 },
        { id: 'light', name: 'Light Mode', base: '#ffffff', colors: ['#f4f7f6', '#cfe3ff', '#d9f7ea'], angle: -69, speed: 18 },
        { id: 'party', name: 'Too Much!', base: '#000000', colors: ['#ff0080', '#00e5ff', '#ffe600'], angle: -69, speed: 4, rainbow: true, pulse: true }
    ];

    const PARTICLE_TYPES = ['none', 'stars', 'bubbles', 'snow', 'food', 'fireflies'];
    const TEXT_COLORS = ['auto', 'light', 'dark'];

    const DEFAULTS = Object.freeze({
        preset: 'purple-haze',
        base: '#000000',
        colors: Object.freeze(['#2c003e', '#6f00ff', '#3d0099']),
        hue: 270,            // position of the "Quick colour" slider (0-360 colours, 361-450 "too much")
        intensity: 100,      // glow strength in %, 0 = only the base colour
        angle: -69,          // gradient direction in degrees
        speed: 11,           // seconds per animation cycle (1 = very fast, 30 = very slow)
        flow: true,          // gradient drifts across the screen
        rainbow: false,      // colours cycle through the rainbow
        pulse: false,        // glow breathes in and out
        paused: false,       // the Pause / Play button
        particles: 'none',
        particleCount: 60,
        interactive: true,   // particles move away from the mouse / finger
        textColor: 'auto'    // text drawn straight on the background: auto, light or dark
    });

    /* ---------------------------------------------------------------- helpers */

    const clamp = (value, min, max, fallback) => {
        const n = Number(value);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
    const copy = (s) => ({ ...s, colors: s.colors.slice() });

    function hexToRgb(hex) {
        const n = parseInt(hex.slice(1), 16);
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
    }

    function hslToHex(h, s, l) {
        h = ((h % 360) + 360) % 360;
        s /= 100;
        l /= 100;
        const k = n => (n + h / 30) % 12;
        const a = s * Math.min(l, 1 - l);
        const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
        return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
    }

    function hexToHue(hex) {
        const { r, g, b } = hexToRgb(hex);
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        if (d === 0) return 0;
        let h;
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        return Math.round((h * 60 + 360) % 360);
    }

    function rgba(hex, alpha) {
        const { r, g, b } = hexToRgb(hex);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // Relative luminance (0 = black, 1 = white), used to pick readable text colours.
    function luminance(hex) {
        const lin = v => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        const { r, g, b } = hexToRgb(hex);
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    }

    function mix(hexA, hexB, amountOfB) {
        const a = hexToRgb(hexA), b = hexToRgb(hexB);
        return rgbToHex(
            a.r + (b.r - a.r) * amountOfB,
            a.g + (b.g - a.g) * amountOfB,
            a.b + (b.b - a.b) * amountOfB);
    }

    function colorName(hue) {
        const h = Number(hue) % 360;
        if (h < 15 || h >= 345) return 'Red';
        if (h < 45) return 'Orange';
        if (h < 70) return 'Yellow';
        if (h < 150) return 'Green';
        if (h < 195) return 'Cyan';
        if (h < 255) return 'Blue';
        if (h < 295) return 'Purple';
        return 'Magenta';
    }

    /**
     * Turns the "Quick colour" slider value into three glow colours.
     * 0-360 is a normal colour wheel. 361-450 is the "TOO MUCH!" overdrive that spreads the
     * three colours further and further apart on the wheel.
     * On a light base colour it makes pastel colours so the page stays light.
     */
    function colorsFromHue(value, base) {
        value = clamp(value, 0, 450, 270);
        const light = isHex(base) && luminance(base) > 0.5;
        const L = light ? [92, 78, 86] : [15, 50, 30];

        if (value <= 360) {
            const h = value % 360;
            return {
                colors: [hslToHex(h, 100, L[0]), hslToHex(h, 100, L[1]), hslToHex(h, 100, L[2])],
                label: `${colorName(h)} (${Math.round(value)}°)`,
                overdrive: 0
            };
        }

        const over = value - 360;                       // 1..90
        const h = (value * 3) % 360;
        const spread = Math.round(over * 1.6);          // up to 144° apart
        const glow = light ? 70 : Math.min(72, 50 + Math.round(over * 0.25));
        return {
            colors: [hslToHex(h, 100, L[0] + (light ? 0 : 5)), hslToHex(h + spread, 100, glow), hslToHex(h - spread, 100, L[2] + (light ? 0 : 5))],
            label: `🔥 TOO MUCH! (${spread}° mix)`,
            overdrive: spread
        };
    }

    /** CSS gradient for a look, used by the page background and the little theme previews. */
    function gradientCss(look) {
        const a = clamp(look.intensity, 0, 100, 100) / 100;
        const c = look.colors.map(col => rgba(col, a));
        return `linear-gradient(${look.angle}deg, ${look.base} 0%, ${c[0]} 22%, ${c[1]} 50%, ${c[2]} 78%, ${look.base} 100%)`;
    }

    /** "dark" or "light" - what the background mostly looks like. */
    function backgroundTone(s) {
        if (s.textColor === 'light') return 'dark';
        if (s.textColor === 'dark') return 'light';
        const a = s.intensity / 100;
        const stops = [s.base, ...s.colors.map(c => mix(s.base, c, a)), s.base];
        const avg = stops.reduce((sum, c) => sum + luminance(c), 0) / stops.length;
        return avg > 0.4 ? 'light' : 'dark';
    }

    /* ------------------------------------------------------------- settings */

    function sanitize(raw) {
        const s = copy(DEFAULTS);
        if (!raw || typeof raw !== 'object') return s;

        if (typeof raw.preset === 'string') s.preset = raw.preset.slice(0, 60);
        if (isHex(raw.base)) s.base = raw.base.toLowerCase();
        if (Array.isArray(raw.colors) && raw.colors.length === 3 && raw.colors.every(isHex)) {
            s.colors = raw.colors.map(c => c.toLowerCase());
        }
        s.hue = Math.round(clamp(raw.hue, 0, 450, s.hue));
        s.intensity = Math.round(clamp(raw.intensity, 0, 100, s.intensity));
        s.angle = Math.round(clamp(raw.angle, -180, 180, s.angle));
        s.speed = clamp(raw.speed, 1, 30, s.speed);
        ['flow', 'rainbow', 'pulse', 'interactive'].forEach(k => {
            if (typeof raw[k] === 'boolean') s[k] = raw[k];
        });
        s.paused = raw.paused === true;
        if (PARTICLE_TYPES.includes(raw.particles)) s.particles = raw.particles;
        s.particleCount = Math.round(clamp(raw.particleCount, 10, 200, s.particleCount));
        if (TEXT_COLORS.includes(raw.textColor)) s.textColor = raw.textColor;
        return s;
    }

    function readJson(key) {
        try {
            const text = localStorage.getItem(key);
            return text ? JSON.parse(text) : null;
        } catch (e) {
            return null; // storage blocked or corrupted - fall back to defaults
        }
    }

    function writeJson(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            /* storage full or blocked (e.g. some private modes) - the look still works for this page */
        }
    }

    let settings = sanitize(readJson(STORAGE_KEY));

    // The background always animates unless you press Pause. (It used to start paused when Windows
    // had "Show animations" turned off, which is common on school PCs - that looked like it was broken.)
    const isPaused = () => settings.paused === true;

    /* --------------------------------------------------- colours (CSS vars) */

    function applyColors() {
        const root = document.documentElement;
        const a = settings.intensity / 100;
        root.style.setProperty('--bg-base', settings.base);
        settings.colors.forEach((c, i) => root.style.setProperty(`--bg-c${i + 1}`, rgba(c, a)));
        root.style.setProperty('--bg-angle', `${settings.angle}deg`);
        root.setAttribute('data-bg-tone', backgroundTone(settings));
    }

    /* ---------------------------------------------- motion (Web Animations) */

    let layer = null;
    const anims = { flow: null, rainbow: null, pulse: null };

    // Moves the oversized gradient along its own direction, so the motion is visible at every angle.
    function flowKeyframes(angle) {
        const rad = angle * Math.PI / 180;
        const dx = Math.sin(rad), dy = -Math.cos(rad);
        const pos = (x, y) => `${(50 + 50 * x).toFixed(1)}% ${(50 + 50 * y).toFixed(1)}%`;
        return [
            { backgroundPosition: pos(-dx, -dy), easing: 'ease-in-out' },
            { backgroundPosition: pos(dx, dy), easing: 'ease-in-out' },
            { backgroundPosition: pos(-dx, -dy) }
        ];
    }

    const animationFactories = {
        flow: () => layer.animate(flowKeyframes(settings.angle), { duration: FLOW_MS, iterations: Infinity }),
        rainbow: () => layer.animate(
            [{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(360deg)' }],
            { duration: RAINBOW_MS, iterations: Infinity }),
        pulse: () => layer.animate(
            [{ opacity: 1, easing: 'ease-in-out' }, { opacity: 0.45, easing: 'ease-in-out' }, { opacity: 1 }],
            { duration: PULSE_MS, iterations: Infinity })
    };

    function applyMotion() {
        if (!layer || typeof layer.animate !== 'function') return;

        const rate = BASE_SPEED_SECONDS / settings.speed;
        const paused = isPaused();

        Object.keys(anims).forEach(name => {
            const wanted = settings[name];
            let anim = anims[name];

            if (!wanted) {
                if (anim) anim.cancel();
                anims[name] = null;
                return;
            }
            if (!anim) {
                anim = anims[name] = animationFactories[name]();
            } else if (name === 'flow' && anim.effect && typeof anim.effect.setKeyframes === 'function') {
                anim.effect.setKeyframes(flowKeyframes(settings.angle)); // keeps the current position
            }

            if (typeof anim.updatePlaybackRate === 'function') anim.updatePlaybackRate(rate);
            else anim.playbackRate = rate;

            if (paused) anim.pause();
            else anim.play();
        });

        Particles.configure({
            type: settings.particles,
            count: settings.particleCount,
            speedFactor: Math.min(3, Math.max(0.35, rate)),
            interactive: settings.interactive,
            paused: paused,
            tone: backgroundTone(settings)
        });
    }

    /* ------------------------------------------------- particles (canvas) */

    const Particles = (() => {
        const TAU = Math.PI * 2;
        const FOOD = ['🍎', '🥦', '🥕', '🍌', '🍇', '🥑', '🍓', '🍊', '🥒', '🍐', '🌽', '🍉', '🥗', '🍋'];
        const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

        let canvas = null, ctx = null;
        let list = [];
        let w = 0, h = 0, dpr = 1;
        let cfg = { type: 'none', count: 0, speedFactor: 1, interactive: true, paused: false, tone: 'dark' };
        let rafId = 0, lastTime = 0, clock = 0;
        const pointer = { x: -9999, y: -9999 };

        const rand = (a, b) => a + Math.random() * (b - a);

        function spawn(anywhere) {
            const p = { x: rand(0, w), y: rand(0, h), phase: rand(0, TAU) };
            switch (cfg.type) {
                case 'stars':
                    p.r = rand(0.5, 1.9); p.vx = rand(-0.06, 0.06); p.vy = rand(-0.06, 0.06); p.twinkle = rand(0.6, 2.2);
                    break;
                case 'bubbles':
                    p.r = rand(4, 18); p.vx = 0; p.vy = -rand(0.25, 0.9); p.sway = rand(0.3, 0.9);
                    if (!anywhere) p.y = h + p.r;
                    break;
                case 'snow':
                    p.r = rand(1, 3.6); p.vx = 0; p.vy = rand(0.3, 1.1); p.sway = rand(0.2, 0.8);
                    if (!anywhere) p.y = -p.r;
                    break;
                case 'food':
                    p.char = FOOD[Math.floor(Math.random() * FOOD.length)];
                    p.size = rand(18, 34); p.r = p.size / 2;
                    p.vx = rand(-0.15, 0.15); p.vy = -rand(0.2, 0.6);
                    p.rot = rand(0, TAU); p.vr = rand(-0.012, 0.012);
                    if (!anywhere) p.y = h + p.size;
                    break;
                case 'fireflies':
                    p.r = rand(1.2, 2.8); p.vx = rand(-0.4, 0.4); p.vy = rand(-0.4, 0.4);
                    break;
            }
            return p;
        }

        function resize() {
            if (!canvas) return;
            const oldW = w || window.innerWidth, oldH = h || window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            list.forEach(p => { p.x *= w / oldW; p.y *= h / oldH; });
            if (cfg.paused) draw();
        }

        function step(p, k) {
            if (cfg.interactive) {
                const dx = p.x - pointer.x, dy = p.y - pointer.y;
                const d2 = dx * dx + dy * dy, R = 130;
                if (d2 < R * R && d2 > 0.01) {
                    const d = Math.sqrt(d2), push = (1 - d / R) * 4 * k;
                    p.x += (dx / d) * push;
                    p.y += (dy / d) * push;
                }
            }

            switch (cfg.type) {
                case 'stars':
                    p.x += p.vx * k; p.y += p.vy * k;
                    break;
                case 'bubbles':
                    p.y += p.vy * k;
                    p.x += Math.sin(clock * 0.0015 * p.sway + p.phase) * 0.35 * k;
                    break;
                case 'snow':
                    p.y += p.vy * k;
                    p.x += Math.sin(clock * 0.001 + p.phase) * p.sway * 0.6 * k;
                    break;
                case 'food':
                    p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k;
                    break;
                case 'fireflies':
                    p.vx = Math.max(-0.7, Math.min(0.7, p.vx + rand(-0.06, 0.06) * k));
                    p.vy = Math.max(-0.7, Math.min(0.7, p.vy + rand(-0.06, 0.06) * k));
                    p.x += p.vx * k; p.y += p.vy * k;
                    break;
            }

            // Leave one side of the screen -> come back on the other side.
            const m = (p.r || 4) + 30;
            if (p.y < -m) { p.y = h + m; p.x = rand(0, w); }
            else if (p.y > h + m) { p.y = -m; p.x = rand(0, w); }
            if (p.x < -m) p.x = w + m;
            else if (p.x > w + m) p.x = -m;
        }

        function draw() {
            if (!ctx) return;
            ctx.clearRect(0, 0, w, h);
            if (cfg.type === 'none') return;

            const onLight = cfg.tone === 'light';
            const ink = onLight ? '30, 41, 59' : '255, 255, 255';

            for (const p of list) {
                switch (cfg.type) {
                    case 'stars': {
                        const t = 0.5 + 0.5 * Math.sin(clock * 0.002 * p.twinkle + p.phase);
                        ctx.globalAlpha = 0.3 + 0.7 * t;
                        ctx.fillStyle = `rgb(${ink})`;
                        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
                        break;
                    }
                    case 'bubbles':
                        ctx.globalAlpha = 0.6;
                        ctx.lineWidth = 1.2;
                        ctx.strokeStyle = `rgba(${ink}, 0.8)`;
                        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke();
                        ctx.globalAlpha = 0.35;
                        ctx.fillStyle = `rgb(${ink})`;
                        ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.25, 0, TAU); ctx.fill();
                        break;
                    case 'snow':
                        ctx.globalAlpha = 0.85;
                        ctx.fillStyle = onLight ? 'rgb(148, 163, 184)' : '#ffffff';
                        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
                        break;
                    case 'food':
                        ctx.globalAlpha = 0.9;
                        ctx.save();
                        ctx.translate(p.x, p.y);
                        ctx.rotate(p.rot);
                        ctx.font = `${p.size}px ${EMOJI_FONT}`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(p.char, 0, 0);
                        ctx.restore();
                        break;
                    case 'fireflies': {
                        const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * 0.003 + p.phase));
                        const color = onLight ? '245, 159, 0' : '255, 233, 122';
                        ctx.fillStyle = `rgb(${color})`;
                        ctx.globalAlpha = glow * 0.18;
                        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.5, 0, TAU); ctx.fill();
                        ctx.globalAlpha = glow;
                        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
                        break;
                    }
                }
            }
            ctx.globalAlpha = 1;
        }

        function frame(now) {
            const dt = lastTime ? Math.min(50, now - lastTime) : 16.7; // cap so a hidden tab doesn't "jump"
            lastTime = now;
            const k = (dt / 16.7) * cfg.speedFactor;
            clock += dt * cfg.speedFactor;
            for (const p of list) step(p, k);
            draw();
            rafId = requestAnimationFrame(frame);
        }

        function start() {
            if (rafId) return;
            lastTime = 0;
            rafId = requestAnimationFrame(frame);
        }

        function stop() {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = 0;
        }

        function init(el) {
            canvas = el;
            ctx = canvas.getContext('2d');
            resize();
            window.addEventListener('resize', resize);
            window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
            const forget = () => { pointer.x = pointer.y = -9999; };
            document.addEventListener('pointerleave', forget);
            window.addEventListener('blur', forget);
        }

        function configure(next) {
            if (!canvas) return;
            const typeChanged = next.type !== cfg.type;
            cfg = { ...cfg, ...next };

            if (cfg.type === 'none') {
                list = [];
                stop();
                draw();
                return;
            }

            if (typeChanged) list = [];
            while (list.length < cfg.count) list.push(spawn(true));
            if (list.length > cfg.count) list.length = cfg.count;

            if (cfg.paused) {
                stop();
                draw(); // keep the particles visible, just frozen
            } else {
                start();
            }
        }

        return { init, configure };
    })();

    /* ------------------------------------------------------------- startup */

    const listeners = new Set();

    function notify() {
        const snapshot = copy(settings);
        listeners.forEach(fn => {
            try { fn(snapshot); } catch (e) { console.error(e); }
        });
    }

    function applyAll() {
        applyColors();
        applyMotion();
    }

    function ensureElement(id, tag) {
        let el = document.getElementById(id);
        if (!el) {
            el = document.createElement(tag);
            el.id = id;
            el.setAttribute('aria-hidden', 'true');
            document.body.prepend(el);
        }
        return el;
    }

    function init() {
        layer = ensureElement('site-bg', 'div');
        Particles.init(ensureElement('site-particles', 'canvas'));
        applyMotion();
    }

    // Colours are applied right away (we are still in <head>), motion once the page exists.
    applyColors();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    // Keep every open tab in sync: another tab saved new settings -> use them here too.
    window.addEventListener('storage', e => {
        if (e.key === STORAGE_KEY) {
            settings = sanitize(readJson(STORAGE_KEY));
            applyAll();
            notify();
        } else if (e.key === MY_THEMES_KEY) {
            notify();
        }
    });

    // Coming back with the browser's Back button can show an old copy of the page:
    // re-read the settings so it matches what you picked on the Background tab.
    window.addEventListener('pageshow', e => {
        if (e.persisted) {
            settings = sanitize(readJson(STORAGE_KEY));
            applyAll();
            notify();
        }
    });

    /* ------------------------------------------------------------ public API */

    function set(patch) {
        settings = sanitize({ ...settings, ...patch });
        writeJson(STORAGE_KEY, settings);
        applyAll();
        notify();
    }

    function lookFromPreset(p) {
        return {
            preset: p.id,
            base: p.base,
            colors: p.colors.slice(),
            hue: hexToHue(p.colors[1]),
            intensity: 100,
            angle: p.angle,
            speed: p.speed,
            flow: p.flow !== false,
            rainbow: !!p.rainbow,
            pulse: !!p.pulse
        };
    }

    function randomize() {
        const rand = (a, b) => a + Math.random() * (b - a);
        const h = Math.floor(rand(0, 360));
        const darkBase = Math.random() < 0.6;
        const particles = Math.random() < 0.4 ? 'none' : PARTICLE_TYPES[1 + Math.floor(Math.random() * (PARTICLE_TYPES.length - 1))];
        const colors = [
            hslToHex(h, rand(80, 100), rand(15, 25)),
            hslToHex(h + rand(30, 150), 100, rand(45, 60)),
            hslToHex(h - rand(20, 100), rand(85, 100), rand(28, 40))
        ];
        set({
            preset: 'custom',
            base: darkBase ? '#000000' : hslToHex(h, 60, 6),
            colors,
            hue: hexToHue(colors[1]),
            intensity: Math.round(rand(70, 100)),
            angle: Math.round(rand(-180, 180)),
            speed: Math.round(rand(5, 18)),
            flow: true,
            rainbow: Math.random() < 0.2,
            pulse: Math.random() < 0.25,
            particles
        });
    }

    // "My themes": snapshots of everything you set up (except pause), saved under a name you choose.
    const myThemes = {
        list() {
            const raw = readJson(MY_THEMES_KEY);
            if (!Array.isArray(raw)) return [];
            return raw
                .filter(t => t && typeof t.id === 'string' && typeof t.name === 'string')
                .slice(0, MAX_MY_THEMES)
                .map(t => ({ id: t.id, name: t.name.slice(0, 40), look: sanitize(t.look) }));
        },
        save(name) {
            const themes = myThemes.list();
            const clean = String(name || '').trim().slice(0, 40) || `My theme ${themes.length + 1}`;
            const look = copy(settings);
            delete look.paused;
            const theme = { id: 'my-' + Date.now().toString(36), name: clean, look };
            const next = [theme, ...themes.filter(t => t.name.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_MY_THEMES);
            writeJson(MY_THEMES_KEY, next);
            set({ preset: theme.id });
            return theme;
        },
        remove(id) {
            writeJson(MY_THEMES_KEY, myThemes.list().filter(t => t.id !== id));
            if (settings.preset === id) set({ preset: 'custom' });
            else notify();
        },
        apply(id) {
            const theme = myThemes.list().find(t => t.id === id);
            if (!theme) return;
            const look = copy(theme.look);
            delete look.paused;
            set({ ...look, preset: theme.id });
        },
        max: MAX_MY_THEMES
    };

    window.SiteBackground = {
        PRESETS,
        PARTICLE_TYPES,
        DEFAULTS,
        get: () => copy(settings),
        set,
        reset: () => set({ ...copy(DEFAULTS), particles: 'none' }),
        applyPreset(id) {
            const p = PRESETS.find(x => x.id === id);
            if (p) set(lookFromPreset(p));
        },
        presetLook: (id) => {
            const p = PRESETS.find(x => x.id === id);
            return p ? lookFromPreset(p) : null;
        },
        randomize,
        myThemes,
        isPaused,
        togglePause: () => set({ paused: !isPaused() }),
        presetName(id) {
            const p = PRESETS.find(x => x.id === id) || myThemes.list().find(t => t.id === id);
            return p ? p.name : 'Custom';
        },
        colorsFromHue,
        hexToHue,
        colorName,
        gradientCss,
        backgroundTone,
        onChange(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
        }
    };
})();
