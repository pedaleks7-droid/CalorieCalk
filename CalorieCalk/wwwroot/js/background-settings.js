/*
 * CalorieCalk - logic for the Background page (Views/Home/Background.cshtml).
 * All the real work happens in js/background.js; this file only connects the controls to
 * window.SiteBackground and keeps the controls in sync when settings change (also from other tabs).
 */
(function () {
    'use strict';

    const SB = window.SiteBackground;
    if (!SB) return;

    const $ = (id) => document.getElementById(id);

    const els = {
        presetGrid: $('presetGrid'),
        myThemesGrid: $('myThemesGrid'),
        myThemesEmpty: $('myThemesEmpty'),
        saveThemeForm: $('saveThemeForm'),
        themeName: $('themeName'),
        hueSlider: $('hueSlider'),
        hueBadge: $('hueBadge'),
        colors: [$('color1'), $('color2'), $('color3')],
        baseColor: $('baseColor'),
        intensitySlider: $('intensitySlider'),
        intensityBadge: $('intensityBadge'),
        flowSwitch: $('flowSwitch'),
        rainbowSwitch: $('rainbowSwitch'),
        pulseSwitch: $('pulseSwitch'),
        speedSlider: $('speedSlider'),
        speedBadge: $('speedBadge'),
        directionSlider: $('directionSlider'),
        directionBadge: $('directionBadge'),
        directionArrow: $('directionArrow'),
        amountSlider: $('amountSlider'),
        amountBadge: $('amountBadge'),
        interactiveSwitch: $('interactiveSwitch'),
        motionNote: $('motionNote'),
        pauseBtn: $('pauseBtn'),
        peekBtn: $('peekBtn'),
        peekExit: $('peekExit'),
        randomBtn: $('randomBtn'),
        resetBtn: $('resetBtn')
    };

    // The speed slider goes slow (left) -> fast (right), but we store seconds per cycle.
    const SPEED_MAX = 31;
    const sliderToSeconds = (v) => Math.round((SPEED_MAX - Number(v)) * 10) / 10;
    const secondsToSlider = (s) => SPEED_MAX - s;

    /* ------------------------------------------------------------ theme cards */

    function makeCard(id, name, look, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-card';
        btn.dataset.id = id;
        btn.setAttribute('aria-pressed', 'false');
        btn.title = name;

        const swatch = document.createElement('span');
        swatch.className = 'preset-swatch';
        swatch.style.backgroundImage = SB.gradientCss(look);
        swatch.style.backgroundColor = look.base;

        const label = document.createElement('span');
        label.className = 'preset-name';
        label.textContent = name; // textContent: names typed by users are never treated as HTML

        btn.append(swatch, label);
        btn.addEventListener('click', onClick);
        return btn;
    }

    function buildPresets() {
        els.presetGrid.replaceChildren(...SB.PRESETS.map(p =>
            makeCard(p.id, p.name, SB.presetLook(p.id), () => SB.applyPreset(p.id))));
    }

    let shownThemes = null;

    function buildMyThemes() {
        const themes = SB.myThemes.list();
        const key = JSON.stringify(themes);
        if (key === shownThemes) return; // only rebuild when the saved list really changed
        shownThemes = key;

        els.myThemesEmpty.classList.toggle('d-none', themes.length > 0);
        els.myThemesGrid.classList.toggle('d-none', themes.length === 0);

        els.myThemesGrid.replaceChildren(...themes.map(t => {
            const item = document.createElement('div');
            item.className = 'preset-item';
            item.appendChild(makeCard(t.id, t.name, t.look, () => SB.myThemes.apply(t.id)));

            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'preset-delete';
            del.textContent = '×';
            del.title = `Delete "${t.name}"`;
            del.setAttribute('aria-label', `Delete theme ${t.name}`);
            del.addEventListener('click', () => {
                if (window.confirm(`Delete the theme "${t.name}"?`)) SB.myThemes.remove(t.id);
            });
            item.appendChild(del);
            return item;
        }));
    }

    /* ------------------------------------------- show the current settings */

    function setIfChanged(input, value) {
        const v = String(value);
        if (input.value !== v) input.value = v;
    }

    function render(s) {
        // Highlight the active theme card
        document.querySelectorAll('.preset-card').forEach(card => {
            card.setAttribute('aria-pressed', String(card.dataset.id === s.preset));
        });

        // Colours
        setIfChanged(els.hueSlider, s.hue);
        const quick = SB.colorsFromHue(s.hue, s.base);
        els.hueBadge.textContent = quick.label;
        els.hueBadge.style.background = quick.overdrive
            ? 'linear-gradient(90deg, #ff00cc, #00ffff, #ffcc00)'
            : `hsl(${s.hue % 360}, 85%, 45%)`;
        els.hueBadge.style.color = quick.overdrive ? '#111' : '#fff';
        els.hueSlider.style.setProperty('--thumb-color', s.colors[1]);

        s.colors.forEach((c, i) => setIfChanged(els.colors[i], c));
        setIfChanged(els.baseColor, s.base);

        setIfChanged(els.intensitySlider, s.intensity);
        els.intensityBadge.textContent = `${s.intensity}%`;

        // Motion
        els.flowSwitch.checked = s.flow;
        els.rainbowSwitch.checked = s.rainbow;
        els.pulseSwitch.checked = s.pulse;

        setIfChanged(els.speedSlider, secondsToSlider(s.speed));
        els.speedBadge.textContent = `${s.speed}s per cycle`;

        setIfChanged(els.directionSlider, s.angle);
        els.directionBadge.textContent = `${s.angle}°`;
        els.directionArrow.style.transform = `rotate(${s.angle}deg)`;

        const paused = SB.isPaused();
        els.pauseBtn.textContent = paused ? '▶ Play' : '⏸ Pause';
        els.pauseBtn.setAttribute('aria-pressed', String(paused));
        els.motionNote.classList.toggle('d-none', !(SB.prefersReducedMotion() && paused));

        // Effects
        const particleRadio = document.querySelector(`input[name="particles"][value="${s.particles}"]`);
        if (particleRadio) particleRadio.checked = true;
        setIfChanged(els.amountSlider, s.particleCount);
        els.amountBadge.textContent = String(s.particleCount);
        els.amountSlider.disabled = s.particles === 'none';
        els.interactiveSwitch.checked = s.interactive;
        els.interactiveSwitch.disabled = s.particles === 'none';

        // Text colour
        const textRadio = document.querySelector(`input[name="textColor"][value="${s.textColor}"]`);
        if (textRadio) textRadio.checked = true;
    }

    /* ------------------------------------------------------------ controls */

    // Quick colour: one slider makes all three glow colours.
    els.hueSlider.addEventListener('input', () => {
        const hue = Number(els.hueSlider.value);
        const { colors } = SB.colorsFromHue(hue, SB.get().base);
        SB.set({ hue, colors, preset: 'custom' });
    });

    // Individual colour pickers
    els.colors.forEach((input, i) => {
        input.addEventListener('input', () => {
            const colors = SB.get().colors;
            colors[i] = input.value;
            SB.set({ colors, hue: SB.hexToHue(colors[1]), preset: 'custom' });
        });
    });

    els.baseColor.addEventListener('input', () => SB.set({ base: els.baseColor.value, preset: 'custom' }));

    els.intensitySlider.addEventListener('input', () => SB.set({ intensity: Number(els.intensitySlider.value) }));

    els.flowSwitch.addEventListener('change', () => SB.set({ flow: els.flowSwitch.checked }));
    els.rainbowSwitch.addEventListener('change', () => SB.set({ rainbow: els.rainbowSwitch.checked }));
    els.pulseSwitch.addEventListener('change', () => SB.set({ pulse: els.pulseSwitch.checked }));

    els.speedSlider.addEventListener('input', () => SB.set({ speed: sliderToSeconds(els.speedSlider.value) }));
    els.directionSlider.addEventListener('input', () => SB.set({ angle: Number(els.directionSlider.value) }));

    document.querySelectorAll('input[name="particles"]').forEach(radio => {
        radio.addEventListener('change', () => { if (radio.checked) SB.set({ particles: radio.value }); });
    });
    els.amountSlider.addEventListener('input', () => SB.set({ particleCount: Number(els.amountSlider.value) }));
    els.interactiveSwitch.addEventListener('change', () => SB.set({ interactive: els.interactiveSwitch.checked }));

    document.querySelectorAll('input[name="textColor"]').forEach(radio => {
        radio.addEventListener('change', () => { if (radio.checked) SB.set({ textColor: radio.value }); });
    });

    els.pauseBtn.addEventListener('click', () => SB.togglePause());
    els.randomBtn.addEventListener('click', () => SB.randomize());
    els.resetBtn.addEventListener('click', () => SB.reset());

    els.saveThemeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        SB.myThemes.save(els.themeName.value);
        els.themeName.value = '';
    });

    /* ---------------------------------------------------------------- peek */

    // The exit button must live outside <main>, because peek mode hides <main>.
    document.body.appendChild(els.peekExit);

    function setPeek(on) {
        document.body.classList.toggle('bg-peek', on);
        if (on) els.peekExit.focus();
        else els.peekBtn.focus();
    }

    els.peekBtn.addEventListener('click', () => setPeek(true));
    els.peekExit.addEventListener('click', () => setPeek(false));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && document.body.classList.contains('bg-peek')) setPeek(false);
    });

    /* --------------------------------------------------------------- start */

    buildPresets();
    buildMyThemes();
    render(SB.get());

    SB.onChange((s) => {
        buildMyThemes();
        render(s);
    });
})();
