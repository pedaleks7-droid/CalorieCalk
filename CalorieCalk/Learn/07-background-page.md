# Lesson 7: The Background page

**Files in this lesson:** `Views/Home/Background.cshtml` (the controls) and `wwwroot/js/background-settings.js`
(connecting them to the engine)

Lesson 5 built an engine with a public API, `window.SiteBackground`. This page is a **remote control** for it.
`background-settings.js` (245 lines) contains **no** colour maths, animation or saving. It only does three jobs:

1. **Build** the theme cards from data.
2. **Listen** to the controls, and tell the engine what changed (`SB.set(...)`).
3. **Render**: whenever the settings change (from *anywhere*), make every control show the current value.

---

## 7.1 The page's HTML

`Background.cshtml` is mostly ordinary Bootstrap HTML. The important part is **the `id`s**, because the script
finds every control by its `id`.

| Section | Lines | Controls (`id`) |
|---|---|---|
| The open "stage" at the top | 15-29 | `currentThemeName`, `pauseBtn`, `peekBtn`, `randomBtn`, `resetBtn` |
| Themes | 31-45 | `presetGrid` (**empty**, filled by JS), `myThemesGrid`, `myThemesEmpty`, `saveThemeForm`, `themeName` |
| Colours | 51-96 | `hueSlider`, `hueBadge`, `color1`-`color3`, `baseColor`, `intensitySlider`, `intensityBadge` |
| Motion | 102-140 | `flowSwitch`, `rainbowSwitch`, `pulseSwitch`, `speedSlider`, `speedBadge`, `directionSlider`, `directionArrow`, `directionBadge` |
| Effects | 142-177 | 6 radios `name="particles"`, `amountSlider`, `amountBadge`, `interactiveSwitch` |
| Text colour | 179-192 | 3 radios `name="textColor"` |
| Exit peek mode | 197 | `peekExit` |

Some HTML worth knowing:

```html
59   <input type="range" class="hue-slider" id="hueSlider" min="0" max="450" value="270" />
70   <input type="color" class="form-control form-control-color" id="color1" value="#2c003e" />
107  <input class="form-check-input" type="checkbox" role="switch" id="flowSwitch" checked />
146  <input type="radio" class="btn-check" name="particles" id="particles-none" value="none" checked />
147  <label class="btn btn-sm" for="particles-none">None</label>
```

- `type="range"` = a slider. `type="color"` = a colour picker. Its `.value` is always a hex colour like `#2c003e`,
  exactly the format `sanitize` expects.
- `type="checkbox"` + `role="switch"` + Bootstrap's `form-switch` = an on/off switch.
- **Radios with the same `name`** form a group: picking one un-picks the others. Lesson 4.7 showed how the CSS
  makes them look like buttons.
- The `value="..."` attributes in the HTML are only **starting values**. The script overwrites them with your saved
  settings as soon as it runs.
- The comment at the top of the file (lines 5-10, `<!-- ... -->`) explains the page to the next person who opens it.

---

## 7.2 Setup (lines 6-48)

```js
9   const SB = window.SiteBackground;
10  if (!SB) return;
11
12  const $ = (id) => document.getElementById(id);
13
14  const els = {
15      presetGrid: $('presetGrid'),
...
22      colors: [$('color1'), $('color2'), $('color3')],
...
42      resetBtn: $('resetBtn')
43  };
```

- **Line 9:** a short name for the engine's API. `background.js` loaded in the `<head>`, long before this script
  (which is in the `Scripts` section at the end of the body, lesson 2.3), so it's always ready.
  Line 10 is a guard, just in case.
- **Lines 14-43:** look up every element **once**, at the start, and keep them in one object. The rest of the code
  says `els.speedSlider` instead of searching the page again and again. It also documents, in one place, every element
  this script depends on.
- **Line 22:** an array of elements, so the three colour pickers can be handled in a loop.

### The upside-down speed slider (lines 45-48)

```js
46  const SPEED_MAX = 31;
47  const sliderToSeconds = (v) => Math.round((SPEED_MAX - Number(v)) * 10) / 10;
48  const secondsToSlider = (s) => SPEED_MAX - s;
```

Settings store **seconds per cycle** (more = slower), but people expect **right = faster**. So the slider is
flipped: slider value 1 → 30 s, 20 → 11 s, 30 → 1 s. `Math.round(x * 10) / 10` rounds to one decimal place (the slider
moves in steps of 0.5). Two tiny conversion functions keep that detail in one spot.
Tested: `SiteBackground.set({ speed: 3 })` in the Console moves the slider to **28**, and the badge says *3s per cycle*.

---

## 7.3 Building the theme cards from data (lines 52-107)

### One card (lines 52-72)

```js
52  function makeCard(id, name, look, onClick) {
53      const btn = document.createElement('button');
54      btn.type = 'button';
55      btn.className = 'preset-card';
56      btn.dataset.id = id;
57      btn.setAttribute('aria-pressed', 'false');
58      btn.title = name;
59
60      const swatch = document.createElement('span');
61      swatch.className = 'preset-swatch';
62      swatch.style.backgroundImage = SB.gradientCss(look);
63      swatch.style.backgroundColor = look.base;
64
65      const label = document.createElement('span');
66      label.className = 'preset-name';
67      label.textContent = name; // textContent: names typed by users are never treated as HTML
68
69      btn.append(swatch, label);
70      btn.addEventListener('click', onClick);
71      return btn;
72  }
```

This builds, in JavaScript, the same thing as writing this HTML by hand:

```html
<button type="button" class="preset-card" data-id="ocean" aria-pressed="false" title="Ocean Deep">
    <span class="preset-swatch" style="background-image: linear-gradient(...)"></span>
    <span class="preset-name">Ocean Deep</span>
</button>
```

- `btn.type = 'button'`: inside a form, a button defaults to `submit`. Being explicit avoids surprises.
- `btn.dataset.id = id` creates the attribute `data-id="ocean"`. `render` uses it later to find which card is active.
- **Line 62:** the preview uses **the same `gradientCss` function** as the real background, so the preview can
  never look different from the result.
- **Line 70:** each card gets its **own** click function, passed in as `onClick`. A *function as a parameter* is
  called a **callback**. `makeCard` doesn't know or care what a click does, so built-in themes and your own themes can
  share it.

### ⚠ `textContent` vs `innerHTML` (line 67)

| | `el.textContent = name` | `el.innerHTML = name` |
|---|---|---|
| `name` = `Ocean` | Ocean | Ocean |
| `name` = `<b>Hi</b>` | shows **`<b>Hi</b>`** literally | shows **Hi** in bold |
| `name` = `<img src=x onerror=alert('hacked')>` | shows the text | **runs the code** |

Theme names are **typed by users**. With `innerHTML`, a name can contain HTML, and HTML can contain JavaScript.
Experiment 3 shows this really happens, and that the code then runs **every time the page opens**, because the
name is saved. That's the same **XSS** attack as in lesson 2.5, on the JavaScript side.
**Rule: use `textContent` for any text that came from a user.** Use `innerHTML` only for HTML you wrote yourself.

### All the built-in themes, in one statement (lines 74-77)

```js
74  function buildPresets() {
75      els.presetGrid.replaceChildren(...SB.PRESETS.map(p =>
76          makeCard(p.id, p.name, SB.presetLook(p.id), () => SB.applyPreset(p.id))));
77  }
```

Read it from the inside out:
1. `SB.PRESETS.map(p => makeCard(...))`: for each theme in the data, make a card. The result is an array of 10 buttons.
2. `...` spreads that array into separate arguments.
3. `replaceChildren(a, b, c, ...)` empties the grid and puts these in it.

This is why a new line in `PRESETS` (lesson 5, experiment 1) is enough to get a new card: **the page is built from
the data**.

### Your saved themes (lines 79-107)

```js
79  let shownThemes = null;
80
81  function buildMyThemes() {
82      const themes = SB.myThemes.list();
83      const key = JSON.stringify(themes);
84      if (key === shownThemes) return; // only rebuild when the saved list really changed
85      shownThemes = key;
86
87      els.myThemesEmpty.classList.toggle('d-none', themes.length > 0);
88      els.myThemesGrid.classList.toggle('d-none', themes.length === 0);
```

- `buildMyThemes` runs on **every** settings change (line 242), including every tiny slider move. Rebuilding the
  cards each time would be wasteful and would make them flicker. So it turns the list into text (`JSON.stringify`)
  and compares it with the last one it drew. **Same text → nothing changed → stop.** It's a cheap way to compare
  a whole list.
- Lines 87-88: show *"Nothing saved yet"* **or** the grid, never both (the `toggle(class, condition)` trick from lesson 3).

```js
101  del.addEventListener('click', () => {
102      if (window.confirm(`Delete the theme "${t.name}"?`)) SB.myThemes.remove(t.id);
103  });
```

`window.confirm(text)` shows the browser's OK/Cancel box and returns `true` or `false`. You can't undo a
delete, so we ask first.
> **Similar:** `alert(text)` (just OK), `prompt(text)` (asks for text, and returns it or `null`).

---

## 7.4 `render`: one function shows everything (lines 109-167)

```js
111  function setIfChanged(input, value) {
112      const v = String(value);
113      if (input.value !== v) input.value = v;
114  }
115
116  function render(s) {
117      // Highlight the active theme card
118      document.querySelectorAll('.preset-card').forEach(card => {
119          card.setAttribute('aria-pressed', String(card.dataset.id === s.preset));
120      });
...
143      setIfChanged(els.speedSlider, secondsToSlider(s.speed));
144      els.speedBadge.textContent = `${s.speed}s per cycle`;
...
148      els.directionArrow.style.transform = `rotate(${s.angle}deg)`;
...
156      const particleRadio = document.querySelector(`input[name="particles"][value="${s.particles}"]`);
157      if (particleRadio) particleRadio.checked = true;
...
160      els.amountSlider.disabled = s.particles === 'none';
```

`render(s)` takes a settings object and makes **every control on the page agree with it**: slider positions, badge
text, switches, the selected radio, the highlighted card, the Pause button's text.

- **Line 119:** every card gets `aria-pressed="true"` or `"false"`, depending on whether its `data-id` is the current
  preset. The CSS ring from lesson 4.7 follows automatically.
- **`setIfChanged` (lines 111-114):** only write to an input if the value is really different. While you are
  *dragging* a slider, `render` runs on every move. Writing the value back into the slider you're dragging, or into
  a colour picker that's open, can make it jump or stutter, so we leave it alone when it already shows the right
  value. `String(value)` is needed because `input.value` is always text (lesson 3.3).
- **Line 148:** the little ↑ arrow is rotated with a CSS `transform` to point in the gradient's direction.
- **Line 156:** a CSS selector built with a template literal, e.g. `input[name="particles"][value="snow"]`, finds
  exactly the right radio button.
- **Line 160:** the Amount slider is greyed out (`disabled`) when there are no particles to count.

### The pattern behind it: "one source of truth"

```
          you move a slider              another tab changes something       Console: SB.set(...)
                 │                                   │                               │
                 ▼                                   ▼                               ▼
           SB.set({...})  ──────────────►   settings in background.js  ◄─────────────┘
                                                     │
                                                  notify()
                                                     │
                                                     ▼
                                     render(s): EVERY control is redrawn from s
```

**Controls never update each other directly.** The hue slider doesn't change the colour pickers itself. It calls
`SB.set`, the engine calls `notify`, and `render` updates **all** the controls, including the colour pickers.
Benefits:

- Changing something **in another tab** or **in the Console** updates this page too, with no extra code.
- Clicking a theme moves *every* slider to the theme's values, again with no extra code.
- There's only one place to look when a control shows the wrong value: `render`.

This is the same idea modern frameworks like React and Vue are built on: *the screen is a function of the state*.

---

## 7.5 Listening to the controls (lines 169-216)

Each listener does just one thing: **turn what the user did into a `SB.set(...)` call.**

```js
172  els.hueSlider.addEventListener('input', () => {
173      const hue = Number(els.hueSlider.value);
174      const { colors } = SB.colorsFromHue(hue, SB.get().base);
175      SB.set({ hue, colors, preset: 'custom' });
176  });
```

- **`input`** fires continuously **while dragging**, so the background changes live. (`change` would only fire when
  you let go.)
- Line 175, `{ hue, colors, preset: 'custom' }`: shorthand properties (lesson 3.3). Setting `preset: 'custom'`
  means "this isn't a built-in theme any more", so no card is highlighted and the stage says *Custom*.

```js
179  els.colors.forEach((input, i) => {
180      input.addEventListener('input', () => {
181          const colors = SB.get().colors;
182          colors[i] = input.value;
183          SB.set({ colors, hue: SB.hexToHue(colors[1]), preset: 'custom' });
184      });
185  });
```

One loop gives all three colour pickers a listener. `i` (0, 1, 2) says **which** colour to replace. `SB.get()` returns
a **copy** (lesson 5.3), so changing `colors[i]` is safe: the real settings only change through `set`.

```js
191  els.flowSwitch.addEventListener('change', () => SB.set({ flow: els.flowSwitch.checked }));
...
198  document.querySelectorAll('input[name="particles"]').forEach(radio => {
199      radio.addEventListener('change', () => { if (radio.checked) SB.set({ particles: radio.value }); });
200  });
```

- Switches use **`checked`** (true/false), not `value`.
- **Lines 198-200 handle every particle radio, including ones that don't exist yet.** They read `radio.value`, so a new
  `<input name="particles" value="confetti">` in the HTML works without touching this file (lesson 6, experiment 7).

```js
212  els.saveThemeForm.addEventListener('submit', (e) => {
213      e.preventDefault();
214      SB.myThemes.save(els.themeName.value);
215      els.themeName.value = '';
216  });
```

The same form pattern as the calculator: `preventDefault` so the page doesn't reload, then do the work. Pressing Enter in
the name box saves too.

---

## 7.6 Peek mode (lines 218-233)

```js
221  document.body.appendChild(els.peekExit);
222
223  function setPeek(on) {
224      document.body.classList.toggle('bg-peek', on);
225      if (on) els.peekExit.focus();
226      else els.peekBtn.focus();
227  }
...
231  document.addEventListener('keydown', (e) => {
232      if (e.key === 'Escape' && document.body.classList.contains('bg-peek')) setPeek(false);
233  });
```

- **Line 221:** peek mode hides `<main>` (lesson 4.6), and the exit button is written inside the view, which is inside
  `<main>`. So it would vanish too! `appendChild` **moves** an element that already exists, here to the end of `<body>`,
  outside `<main>`.
- **Lines 225-226: focus management.** Keyboard users must never be left focused on something invisible. Entering peek
  mode moves the focus to the exit button, and leaving it moves the focus back.
- **Escape** also exits. `e.key` is the name of the key: `'Escape'`, `'Enter'`, `'p'`, `'ArrowUp'`, ...

---

## 7.7 Start (lines 235-244)

```js
237  buildPresets();
238  buildMyThemes();
239  render(SB.get());
240
241  SB.onChange((s) => {
242      buildMyThemes();
243      render(s);
244  });
```

Build the cards, show the current settings once, then **subscribe**: from now on, every change anywhere calls
`render`. These four lines connect the page to the observer pattern from lesson 5.8.

---

## 🧪 Try it

All tested on this project.

### Experiment 1: watch `render` work by itself

Open the Background page, then in the Console:

```js
SiteBackground.set({ speed: 3 })
SiteBackground.applyPreset('aurora')
SiteBackground.set({ particles: 'bubbles', particleCount: 150 })
```

Watch the sliders, switches, radios and highlighted card **move by themselves**. You didn't touch the page, only the
settings.

### Experiment 2: cut the connection

Comment out lines 241-244 (put `//` before each line). Reload and click **Ocean Deep**. The background **does**
change (the engine got the `set` call), but the page **doesn't**: the stage still says *Purple Haze*, no card is
highlighted, and the sliders stay where they were. That's exactly what `onChange` → `render` was doing for you. Undo.

### Experiment 3: see why `textContent` matters

1. Save a theme named `<b>Hi</b>`. The card shows `<b>Hi</b>` as plain text. Safe.
2. Now change line 67 to `label.innerHTML = name;`, Ctrl+F5, and save a theme named `<b>Hi</b>` again. The name is
   now **bold**: the text became HTML.
3. Save a theme named `<img src=x onerror=alert('hacked')>`. An alert box pops up. **Reload the page: it pops up
   again**, because the "name" is saved and runs every time the page opens. On a real site where other people could
   see your theme names, this would run **your** code in **their** browser.
4. Change line 67 back to `textContent`, and delete those themes with their ✕.

### Experiment 4: a "Next theme" button

**HTML** (`Background.cshtml`): before the Surprise me button (line 25), add:

```html
<button type="button" id="nextBtn" class="btn fx-btn">⏭ Next theme</button>
```

**JavaScript** (`background-settings.js`): after the Reset listener (line 210), add:

```js
$('nextBtn').addEventListener('click', () => {
    const ids = SB.PRESETS.map(p => p.id);
    const now = ids.indexOf(SB.get().preset);   // -1 when a custom look is active
    const next = ids[(now + 1) % ids.length];   // % wraps around from the last theme to the first
    SB.applyPreset(next);
});
```

- `map(p => p.id)` → `['purple-haze', 'ocean', ...]`. `indexOf` → the position of the current one, or **−1** if it's not there.
- **`%` (remainder)** makes it wrap around: with 10 themes, after number 9 comes `(9 + 1) % 10 = 0`, the first again.
  And from a custom look, `(-1 + 1) % 10 = 0`, so it starts at the first theme.
- Tested: Purple Haze → **Ocean Deep**, Too Much! (the last) → **Purple Haze**, a custom look → **Purple Haze**.

### Experiment 5: press P to pause

Under the code from experiment 4, add:

```js
// Press P to pause / play (but not while typing a theme name)
document.addEventListener('keydown', (e) => {
    if (e.target.matches('input[type="text"], textarea')) return;
    if (e.key === 'p' || e.key === 'P') SB.togglePause();
});
```

- `e.target` = the element that had focus when the key was pressed. `matches(selector)` checks it against a CSS selector.
  Without that line, typing a theme name with a "p" in it ("Purple") would pause the background!
- Tested: P pauses, P again plays, and typing `p` in the name box only types the letter.
- The Pause button's text changes too, even though this code never touches it. Why? (Answer: `togglePause` → `set` →
  `notify` → `render` line 151.)

<details><summary>Challenge: arrow keys change the speed</summary>

```js
document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    if (e.key === 'ArrowUp') SB.set({ speed: SB.get().speed - 1 });     // fewer seconds = faster
    if (e.key === 'ArrowDown') SB.set({ speed: SB.get().speed + 1 });
});
```

You don't need to check the limits: `sanitize` clamps the speed to 1-30 for you.
</details>

### Experiment 6: a quick colour button

Add `<button type="button" id="redBtn" class="btn fx-btn">🔴 Red</button>` next to the other stage buttons, and:

```js
$('redBtn').addEventListener('click', () => {
    const { colors } = SB.colorsFromHue(0, SB.get().base);
    SB.set({ hue: 0, colors, preset: 'custom' });
});
```

That's the same thing the hue slider does (lines 172-176), with a fixed hue. The slider jumps to red on its own.

---

## Cheat sheet

```
els = { ... }                     find every element once
build from data                   PRESETS.map(makeCard) → replaceChildren(...)
textContent for user text         innerHTML only for your own HTML (XSS!)
control → SB.set(...)             never update other controls directly
SB.onChange(render)               render(s) makes every control match the settings
setIfChanged                      don't fight the control the user is dragging
'input' = while dragging/typing   'change' = when done / switches / radios
e.key, e.target.matches(...)      keyboard shortcuts, but not while typing
(i + 1) % length                  wrap around a list
```

**Next: [Lesson 8: Git and debugging](08-git-and-debugging.md)**
