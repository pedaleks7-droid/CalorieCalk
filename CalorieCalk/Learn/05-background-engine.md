# Lesson 5: The background engine (`background.js`)

**File in this lesson:** `wwwroot/js/background.js`, lines 1-307 and 522-699 (the particles in lines 308-520 are lesson 6)

This is the biggest file in the project (699 lines), but it's built from a few simple ideas. Learn the **map**
first, then each piece.

---

## 5.1 The map

`background.js` is loaded in the `<head>` of **every page** (`_Layout.cshtml` line 13). Here is everything it does:

```
 page opens
     │
     ▼
 localStorage ──readJson()──► sanitize() ──► settings        (one object = the whole look)
                                               │
                     ┌─────────────────────────┼──────────────────────────┐
                     ▼                         ▼                          ▼
              applyColors()              applyMotion()               notify()
          CSS variables on <html>   animations on #site-bg      tells the Background page
          + data-bg-tone            + Particles.configure()      "settings changed"
          (lesson 4)                (lesson 6)                   (lesson 7)

 Someone changes something:   SiteBackground.set({ speed: 5 })
     → sanitize → save to localStorage → applyColors + applyMotion → notify

 Another tab saved something: 'storage' event → read again → apply → notify
```

**One object, `settings`, is the single source of truth.** Everything on screen is *drawn from it*. Nothing
changes the screen directly: you change `settings` (through `set`), and the screen follows. This is why
the colours, the animations, the Background page controls and your other tabs can never disagree.

### Open the Console and look at it right now

On any page, F12 → Console:

```js
SiteBackground.get()
```

```js
{preset: 'purple-haze', base: '#000000', colors: ['#2c003e', '#6f00ff', '#3d0099'], hue: 270, intensity: 100,
 angle: -69, speed: 11, flow: true, rainbow: false, pulse: false, paused: false, particles: 'none',
 particleCount: 60, interactive: true, textColor: 'auto'}
```

That's the entire look of the site: 15 values.

---

## 5.2 Constants and data (lines 14-60)

```js
14  (function () {
15      'use strict';
16
17      const STORAGE_KEY = 'calorieCalk.background.v1';
18      const MY_THEMES_KEY = 'calorieCalk.background.myThemes.v1';
19      const MAX_MY_THEMES = 12;
```

- The same **IIFE** wrapper as the calculator (lesson 3.3): everything is private, except what we deliberately
  hand out at the end (`window.SiteBackground`, line 666).
- **Storage keys** (lines 17-18): `localStorage` is shared by the whole site, so names start with the project
  name to avoid clashes. **`.v1`** is a *version*: if one day the settings change shape completely, we can switch
  to `.v2` and old saved data is simply ignored instead of breaking things.

```js
22  const BASE_SPEED_SECONDS = 11;
23  const FLOW_MS = BASE_SPEED_SECONDS * 1000;
24  const RAINBOW_MS = FLOW_MS * 2;
25  const PULSE_MS = FLOW_MS / 2;
```

One cycle of the flow takes 11 seconds at normal speed. The rainbow is twice as slow and the pulse twice as fast.
Because they're **calculated from one number**, they always stay in proportion.

### Themes are data, not code (lines 28-39)

```js
28  const PRESETS = [
29      { id: 'purple-haze', name: 'Purple Haze', base: '#000000', colors: ['#2c003e', '#6f00ff', '#3d0099'], angle: -69, speed: 11 },
30      { id: 'ocean', name: 'Ocean Deep', base: '#000814', colors: ['#003566', '#00b4d8', '#0077b6'], angle: 135, speed: 14 },
...
34      { id: 'fire', name: 'Fire', base: '#0d0000', colors: ['#7a0000', '#ff4500', '#ffae00'], angle: 0, speed: 6, pulse: true },
...
38      { id: 'party', name: 'Too Much!', base: '#000000', colors: ['#ff0080', '#00e5ff', '#ffe600'], angle: -69, speed: 4, rainbow: true, pulse: true }
39  ];
```

An **array** (`[...]`) of **objects** (`{...}`). Each theme is one line of data. The Background page builds its theme
cards **from this list** (lesson 7), so adding a theme = adding one line (experiment 1). `id` is for the
code (it never changes), and `name` is for people (you can rename it freely).

```js
41  const PARTICLE_TYPES = ['none', 'stars', 'bubbles', 'snow', 'food', 'fireflies'];
42  const TEXT_COLORS = ['auto', 'light', 'dark'];
43
44  const DEFAULTS = Object.freeze({
45      preset: 'purple-haze',
...
59      textColor: 'auto'    // text drawn straight on the background: auto, light or dark
60  });
```

- Lines 41-42 are **allow-lists**: the only values accepted (used by `sanitize`, 5.5).
- `DEFAULTS` is the look of a fresh visitor, and the fallback for anything broken.
- **`Object.freeze`** makes the object read-only. `DEFAULTS.speed = 99` is silently ignored (or is an error in strict
  mode). Nobody can damage the defaults by accident.

---

## 5.3 Small helpers (lines 64-69)

```js
64  const clamp = (value, min, max, fallback) => {
65      const n = Number(value);
66      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
67  };
68  const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
69  const copy = (s) => ({ ...s, colors: s.colors.slice() });
```

**`clamp`** keeps a number inside a range. `Math.max(min, n)` lifts it up to at least `min`, and `Math.min(max, ...)`
brings it down to at most `max`. Something that's not a number at all → `fallback`.

| `clamp(...)` | Result |
|---|---|
| `clamp(50, 1, 30, 11)` | `30` (too big) |
| `clamp(-5, 1, 30, 11)` | `1` (too small) |
| `clamp('7', 1, 30, 11)` | `7` (`Number('7')` → 7) |
| `clamp('banana', 1, 30, 11)` | `11` (not a number → fallback) |

**`isHex`** uses a **regular expression** (a text pattern) between `/.../`:

```
/^#[0-9a-f]{6}$/i
 ^             start of the text
  #            a # sign
   [0-9a-f]    one character: a digit or a letter a-f
           {6} exactly 6 of them
             $ end of the text  (so '#123456xyz' fails)
              i ignore upper/lower case
```

`.test(c)` → `true` or `false`. `typeof c === 'string'` comes first so `.test` is never run on a number or `null`.

> **Similar regex patterns:** `/^\d+$/` (only digits), `/^[a-z ]{1,40}$/i` (letters and spaces, 1-40 long),
> `/\s+/g` (all whitespace, used with `.replace`).

**`copy`** makes a **copy** of a settings object. `{ ...s }` is the **spread** syntax: "a new object with all of
`s`'s properties". `colors` is an array *inside* the object, and spread only copies the outer level (a *shallow*
copy). So `s.colors.slice()` copies the array too. **Why copy?** `get()` hands out a copy, so code that changes
the object it got can't secretly change our real `settings`.

---

## 5.4 Colour maths (lines 71-182)

You don't need to memorise these formulas. Do understand **what each function is for**, and the two very
common patterns marked ⭐.

| Function | Lines | In → out | Used for |
|---|---|---|---|
| `hexToRgb` | 71-74 | `'#6f00ff'` → `{r:111, g:0, b:255}` | everything below |
| `rgbToHex` | 76-78 | `111, 0, 255` → `'#6f00ff'` | building colours |
| `hslToHex` | 80-88 | hue 120, 100%, 50% → `'#00ff00'` | the Quick colour slider, Surprise me |
| `hexToHue` | 90-99 | `'#00ff00'` → `120` | putting the slider in the right place for a theme |
| `rgba` | 101-104 | `'#6f00ff', 0.5` → `'rgba(111, 0, 255, 0.5)'` | the intensity slider |
| `luminance` | 106-114 | colour → 0 (black) … 1 (white) | choosing light or dark text |
| `mix` ⭐ | 116-122 | two colours + amount → a colour in between | text tone at low intensity |
| `colorName` | 124-134 | `200` → `'Blue'` | the label under the slider |
| `colorsFromHue` | 142-165 | slider value → 3 glow colours | the Quick colour slider |
| `gradientCss` | 168-172 | a look → the CSS gradient text | theme preview swatches |
| `backgroundTone` ⭐ | 175-182 | a look → `'dark'` or `'light'` | `data-bg-tone` (lesson 4.5) |

### How a hex colour becomes numbers (lines 71-74)

```js
72  const n = parseInt(hex.slice(1), 16);
73  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
```

- `hex.slice(1)` drops the `#`, giving `'6f00ff'`. `parseInt(text, 16)` reads it as a **base-16** number: `7274751`.
- The 6 hex digits are 3 bytes packed together: `6f | 00 | ff`. `>> 16` shifts right by 16 bits (2 bytes), leaving
  `6f`. `& 255` keeps only the last byte. So r = 0x6f = 111, g = 0x00 = 0, b = 0xff = 255.
- The reverse (line 77): `v.toString(16)` writes a number in base 16 (`255` → `'ff'`), and `.padStart(2, '0')` makes
  `'f'` into `'0f'`.

### ⭐ `mix`: linear interpolation (lines 116-122)

```js
119  a.r + (b.r - a.r) * amountOfB,
```

**`start + (end − start) × t`** gives the point a fraction `t` of the way from `start` to `end`. At t = 0 you
get `start`, at t = 1 you get `end`, and at t = 0.5 you get exactly halfway. You'll use this formula everywhere: colours,
positions, animations, progress bars...

### ⭐ `backgroundTone`: averaging with `reduce` (lines 175-182)

```js
176  if (s.textColor === 'light') return 'dark';
177  if (s.textColor === 'dark') return 'light';
178  const a = s.intensity / 100;
179  const stops = [s.base, ...s.colors.map(c => mix(s.base, c, a)), s.base];
180  const avg = stops.reduce((sum, c) => sum + luminance(c), 0) / stops.length;
181  return avg > 0.4 ? 'light' : 'dark';
```

- Lines 176-177: if you **chose** a text colour on the Background page, obey it. ("Light text" means the background counts as dark.)
- Line 179: the 5 colours of the gradient (base, the 3 glows faded by intensity, base). `...` here spreads an array
  *into* another array.
- Line 180: **`reduce`** walks through an array carrying a running total. It starts at `0` and adds each colour's
  brightness. Divide by the count → the **average brightness**.
  > **Similar array methods:** `map` (change every item), `filter` (keep some), `find` (first match),
  > `some` / `every` (true/false), `includes`, `forEach` (just do something with each).
- Line 181: mostly bright → `'light'`, otherwise `'dark'`.

Try them in the Console (these outputs were tested):

```js
SiteBackground.colorsFromHue(120)      // {colors: ['#004d00', '#00ff00', '#009900'], label: 'Green (120°)', overdrive: 0}
SiteBackground.colorsFromHue(400)      // {colors: [...], label: '🔥 TOO MUCH! (64° mix)', overdrive: 64}
SiteBackground.colorName(200)          // 'Blue'
SiteBackground.hexToHue('#00ff00')     // 120
SiteBackground.backgroundTone(SiteBackground.presetLook('light'))   // 'light'
SiteBackground.backgroundTone(SiteBackground.presetLook('fire'))    // 'dark'
SiteBackground.gradientCss(SiteBackground.get())
// 'linear-gradient(-69deg, #000000 0%, rgba(44, 0, 62, 1) 22%, rgba(111, 0, 255, 1) 50%, rgba(61, 0, 153, 1) 78%, #000000 100%)'
```

---

## 5.5 Saving settings safely (lines 186-230)

### `localStorage`: the browser's notebook

- `localStorage.setItem('key', 'text')` saves text **in this browser, for this site**, permanently (until it's cleared).
- `localStorage.getItem('key')` reads it back. You get `null` if it was never saved.
- It only stores **text**, so objects go through `JSON.stringify` / `JSON.parse`.
- Nothing is sent to the server. That's why the Privacy page says your settings stay in your browser.
- See it in F12 → **Application → Local Storage → https://localhost:7291**.

> **Similar:** `sessionStorage` (same API, but forgotten when the tab closes), cookies (sent to the server with every
> request), a database on the server (shared between devices).

### `readJson` / `writeJson`: never crash because of storage (lines 209-224)

```js
209  function readJson(key) {
210      try {
211          const text = localStorage.getItem(key);
212          return text ? JSON.parse(text) : null;
213      } catch (e) {
214          return null; // storage blocked or corrupted - fall back to defaults
215      }
216  }
```

`try { ... } catch (e) { ... }`: if anything inside `try` throws an error, jump to `catch` instead of
crashing. Two real things can throw here: `JSON.parse` on broken text, and `localStorage` itself in some
private-browsing modes or when the storage is full. If the background script crashed, **no** page would have a
background, so a fallback is much better.

### `sanitize`: never trust saved data (lines 186-207)

```js
186  function sanitize(raw) {
187      const s = copy(DEFAULTS);
188      if (!raw || typeof raw !== 'object') return s;
189
190      if (typeof raw.preset === 'string') s.preset = raw.preset.slice(0, 60);
191      if (isHex(raw.base)) s.base = raw.base.toLowerCase();
192      if (Array.isArray(raw.colors) && raw.colors.length === 3 && raw.colors.every(isHex)) {
193          s.colors = raw.colors.map(c => c.toLowerCase());
194      }
195      s.hue = Math.round(clamp(raw.hue, 0, 450, s.hue));
196      s.intensity = Math.round(clamp(raw.intensity, 0, 100, s.intensity));
197      s.angle = Math.round(clamp(raw.angle, -180, 180, s.angle));
198      s.speed = clamp(raw.speed, 1, 30, s.speed);
199      ['flow', 'rainbow', 'pulse', 'interactive'].forEach(k => {
200          if (typeof raw[k] === 'boolean') s[k] = raw[k];
201      });
202      s.paused = raw.paused === true;
203      if (PARTICLE_TYPES.includes(raw.particles)) s.particles = raw.particles;
204      s.particleCount = Math.round(clamp(raw.particleCount, 10, 200, s.particleCount));
205      if (TEXT_COLORS.includes(raw.textColor)) s.textColor = raw.textColor;
206      return s;
207  }
```

**Anything** could be in `localStorage`: data from an older version of the site, a half-written value, or someone
experimenting in the Console. `sanitize` builds a settings object that is **guaranteed to be correct**:

1. **Start from a copy of the defaults** (line 187).
2. **Copy each value over only if it passes a check:** strings are cut to a maximum length (`slice(0, 60)`),
   colours must be hex, numbers are clamped, true/false must really be booleans (`typeof ... === 'boolean'`), and
   choices must be in the allow-list (`includes`).
3. **A value that fails keeps the default** (not the previous value).

Every other function can then rely on `settings` being valid. `sanitize` runs on **every** `set()` too (line 584),
so the Console can't break things either:

| You run | You get | Why |
|---|---|---|
| `SiteBackground.set({ speed: 0 })` | `speed: 1` | clamped to 1-30 |
| `SiteBackground.set({ angle: 500 })` | `angle: 180` | clamped to −180…180 |
| `SiteBackground.set({ base: 'red' })` | `base: '#000000'` | not a 6-digit hex → the default |

Line 202, `raw.paused === true`: only an actual `true` pauses. Anything else, including a missing value, means "playing".

### Lines 226-230

```js
226  let settings = sanitize(readJson(STORAGE_KEY));
...
230  const isPaused = () => settings.paused === true;
```

The settings are loaded **once**, when the script starts. Then they live in memory.

> **A bit of history (lines 228-229):** the first version also paused the background when Windows'
> *"Show animations in Windows"* setting was off (the browser reports it as `prefers-reduced-motion`). School PCs
> often have it off, so the background looked frozen and broken. Now it only pauses when **you** press Pause.

---

## 5.6 Colours: `applyColors` (lines 234-241)

```js
234  function applyColors() {
235      const root = document.documentElement;
236      const a = settings.intensity / 100;
237      root.style.setProperty('--bg-base', settings.base);
238      settings.colors.forEach((c, i) => root.style.setProperty(`--bg-c${i + 1}`, rgba(c, a)));
239      root.style.setProperty('--bg-angle', `${settings.angle}deg`);
240      root.setAttribute('data-bg-tone', backgroundTone(settings));
241  }
```

- `document.documentElement` = the `<html>` element.
- `style.setProperty('--name', value)` writes a CSS variable inline. Lesson 4.2 showed the result.
- Line 238: `forEach((c, i) => ...)` also gives the **index** `i` (0, 1, 2), which makes the names `--bg-c1`, `--bg-c2`, `--bg-c3`.
  The intensity becomes the alpha: 50% intensity → `rgba(..., 0.5)`, so the glow fades towards the base colour.
- Line 240 sets the attribute that the CSS uses to pick light or dark text.

That's all it takes to recolour the site: **four CSS variables and one attribute.** The CSS gradient does the rest.

---

## 5.7 Motion: the Web Animations API (lines 245-306)

CSS `@keyframes` (lesson 4.7) are fixed in the file. Our animation depends on **your angle**, and must change speed
**without jumping back to the start**. The **Web Animations API** lets JavaScript create and control animations:

```js
const animation = element.animate(keyframes, options);
```

| Method / property | Does |
|---|---|
| `element.animate([...], { duration, iterations })` | creates and starts an animation, and returns an `Animation` object |
| `animation.pause()` / `.play()` | freeze / continue from the same spot |
| `animation.cancel()` | remove it completely |
| `animation.updatePlaybackRate(2)` | twice as fast, smoothly, from where it is now |
| `animation.effect.setKeyframes([...])` | change *what* it animates, keeping its current time |
| `animation.playState` | `'running'`, `'paused'`, `'finished'`... |
| `element.getAnimations()` | every animation currently on the element |

### The flow keyframes (lines 249-258)

```js
249  function flowKeyframes(angle) {
250      const rad = angle * Math.PI / 180;
251      const dx = Math.sin(rad), dy = -Math.cos(rad);
252      const pos = (x, y) => `${(50 + 50 * x).toFixed(1)}% ${(50 + 50 * y).toFixed(1)}%`;
253      return [
254          { backgroundPosition: pos(-dx, -dy), easing: 'ease-in-out' },
255          { backgroundPosition: pos(dx, dy), easing: 'ease-in-out' },
256          { backgroundPosition: pos(-dx, -dy) }
257      ];
258  }
```

- **Why:** the gradient should drift **along its own direction**. A horizontal drift on a horizontal gradient
  would look like nothing is happening.
- Line 250: degrees → **radians** (the unit `Math.sin` needs). 180° = π radians.
- Line 251: `sin` and `cos` turn an angle into a direction: how far right (`dx`) and how far down (`dy`).
- Line 252: turns a direction from −1…1 into a `background-position` from 0%…100% (50% = the middle).
- Lines 253-257: go from one end to the other, then back. The 3rd keyframe = the 1st, so the loop is seamless.
  `easing: 'ease-in-out'` slows down at each end, like a pendulum.

Tested results:

| Angle | Keyframes (`background-position`) | Movement |
|---|---|---|
| `0` | `50% 100%` → `50% 0%` → `50% 100%` | up and down |
| `90` | `0% 50%` → `100% 50%` → `0% 50%` | left and right |
| `-69` (default) | `96.7% 67.9%` → `3.3% 32.1%` → back | diagonal |

### Three animations, created on demand (lines 260-268)

```js
260  const animationFactories = {
261      flow: () => layer.animate(flowKeyframes(settings.angle), { duration: FLOW_MS, iterations: Infinity }),
262      rainbow: () => layer.animate(
263          [{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(360deg)' }],
264          { duration: RAINBOW_MS, iterations: Infinity }),
265      pulse: () => layer.animate(
266          [{ opacity: 1, easing: 'ease-in-out' }, { opacity: 0.45, easing: 'ease-in-out' }, { opacity: 1 }],
267          { duration: PULSE_MS, iterations: Infinity })
268  };
```

An object whose values are **functions that create things**. This is called a *factory*. `animationFactories.pulse()`
makes a new pulse animation. They all run **at the same time** on the same element, each animating a different
property (`background-position`, `filter`, `opacity`). The browser combines them.
`iterations: Infinity` = loop forever.

### `applyMotion`: make the animations match the settings (lines 270-306)

```js
273  const rate = BASE_SPEED_SECONDS / settings.speed;
274  const paused = isPaused();
275
276  Object.keys(anims).forEach(name => {
277      const wanted = settings[name];
278      let anim = anims[name];
279
280      if (!wanted) {
281          if (anim) anim.cancel();
282          anims[name] = null;
283          return;
284      }
285      if (!anim) {
286          anim = anims[name] = animationFactories[name]();
287      } else if (name === 'flow' && anim.effect && typeof anim.effect.setKeyframes === 'function') {
288          anim.effect.setKeyframes(flowKeyframes(settings.angle)); // keeps the current position
289      }
290
291      if (typeof anim.updatePlaybackRate === 'function') anim.updatePlaybackRate(rate);
292      else anim.playbackRate = rate;
293
294      if (paused) anim.pause();
295      else anim.play();
296  });
```

- `Object.keys(anims)` → `['flow', 'rainbow', 'pulse']`, so the same code handles all three.
- **Lines 280-284:** the effect is switched off → cancel the animation if there is one, and forget it.
- **Lines 285-286:** the effect is switched on but doesn't exist yet → create it with its factory.
  **Lines 287-289:** it already exists and it's the flow → give it the keyframes for the current angle, so changing
  the direction doesn't restart the movement.
- **The idea:** *"compare what we have with what we want, and fix the difference."* This function can be called
  any number of times, after any change, and always ends up right. (Lesson 7 uses the same idea for the page.)
- **Speed:** `rate = 11 / speed`. The setting is "seconds per cycle" (bigger = slower), while `playbackRate` is a
  multiplier (bigger = faster). So speed 22 → rate 0.5 (half speed), and speed 5.5 → rate 2 (double). Both tested.
- `typeof x === 'function'` checks: **feature detection**. An older browser without `updatePlaybackRate` gets the
  simpler `playbackRate = rate` instead of crashing.
- Lines 298-305: the particles get their settings too (lesson 6).

See them in the Console:

```js
document.getElementById('site-bg').getAnimations()
// [Animation]  → the flow. Apply the Fire theme and you'll see 2 (flow + pulse)
document.getElementById('site-bg').getAnimations().map(a => a.playState)
// ['running']
```

---

## 5.8 Startup and staying in sync (lines 522-579)

```js
555  // Colours are applied right away (we are still in <head>), motion once the page exists.
556  applyColors();
557  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
558  else init();
```

- **Line 556:** the script runs in the `<head>`, where `<html>` already exists but `<body>` does not yet. CSS variables go on
  `<html>`, so we set them **immediately**, before anything is painted. No purple flash.
- **Lines 557-558:** `#site-bg` is in the `<body>`, which doesn't exist yet. `DOMContentLoaded` fires once the whole
  HTML has been read, and then `init` finds the elements and starts the animations. (The `else` is for the case where the
  script is loaded late, after the page is already there.)

```js
538  function ensureElement(id, tag) {
539      let el = document.getElementById(id);
540      if (!el) {
541          el = document.createElement(tag);
...
544          document.body.prepend(el);
```

If a page doesn't have the `#site-bg` div (for example, a page with a different layout), it is **created**.
That's one more layer of "universal".
> **Similar DOM methods:** `createElement`, `append` (add at the end), `prepend` (add at the start), `remove()`,
> `insertBefore`, `cloneNode`.

### Every tab in sync (lines 561-569)

```js
561  window.addEventListener('storage', e => {
562      if (e.key === STORAGE_KEY) {
563          settings = sanitize(readJson(STORAGE_KEY));
564          applyAll();
565          notify();
```

The **`storage` event fires in every *other* tab** of the same site when one tab changes `localStorage`.
So when the Background tab saves, the calculator tab in another window reloads the settings and changes colour
**instantly**. (It doesn't fire in the tab that made the change, which already knows.)

### The Back button (lines 573-579)

Browsers keep recently visited pages frozen in memory (the *back-forward cache*), so Back is instant. But a frozen
page still has the *old* colours. The `pageshow` event with `e.persisted === true` means "this page was just
restored from that cache", so we re-read the settings.

### Telling others about changes (lines 524-531, 694-697)

```js
524  const listeners = new Set();
525
526  function notify() {
527      const snapshot = copy(settings);
528      listeners.forEach(fn => {
529          try { fn(snapshot); } catch (e) { console.error(e); }
530      });
531  }
...
694  onChange(fn) {
695      listeners.add(fn);
696      return () => listeners.delete(fn);
697  }
```

This is the **observer pattern**: anyone interested registers a function with `onChange`, and every change calls
all of them with a fresh copy of the settings. The Background page uses it to update its sliders (lesson 7).

- A **`Set`** is a list without duplicates, so the same function can't be added twice.
- `try/catch` around each listener: one broken listener can't stop the others.
- `onChange` **returns a function that unsubscribes**. Tested:
  ```js
  const seen = [];
  const stop = SiteBackground.onChange(s => seen.push(s.preset));
  SiteBackground.applyPreset('candy');
  stop();
  SiteBackground.applyPreset('aurora');
  seen     // ['candy']   ← aurora was not seen, because we unsubscribed
  ```

> **Similar:** `addEventListener` / `removeEventListener` is the browser's own version of the same pattern.

---

## 5.9 The public API (lines 583-698)

### `set`: the only way in (lines 583-588)

```js
583  function set(patch) {
584      settings = sanitize({ ...settings, ...patch });
585      writeJson(STORAGE_KEY, settings);
586      applyAll();
587      notify();
588  }
```

`{ ...settings, ...patch }` = all the current settings, **then** the changed ones on top (later properties win).
So `set({ speed: 5 })` changes only the speed. Then: check → save → show → tell everyone.
**Every** change on the Background page goes through these four lines.

### Turning a theme into settings (lines 590-603)

```js
599  flow: p.flow !== false,
600  rainbow: !!p.rainbow,
601  pulse: !!p.pulse
```

- `!!x` turns anything into a real `true`/`false`. A missing `rainbow` (`undefined`) → `false`.
- `p.flow !== false`: flow is **on unless a theme says `flow: false`**. None of the themes mention it, so they all flow.
- Notice that `particles` isn't in the list, so choosing a theme **keeps your particle effect**.

### Surprise me (lines 605-628)

```js
606  const rand = (a, b) => a + Math.random() * (b - a);
607  const h = Math.floor(rand(0, 360));
608  const darkBase = Math.random() < 0.6;
```

- `Math.random()` gives a number from 0 up to (not including) 1. `a + random × (b − a)` stretches it to a…b.
  (It's the `mix` formula again, with a random `t`!)
- `Math.random() < 0.6` is true **60% of the time**. That's how to make "usually, but not always" choices.
- The three colours are picked **around** one random hue (`h + rand(30, 150)`, `h - rand(20, 100)`), so they
  usually go together.

### My themes (lines 630-664)

```js
645  const theme = { id: 'my-' + Date.now().toString(36), name: clean, look };
646  const next = [theme, ...themes.filter(t => t.name.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_MY_THEMES);
```

- `Date.now()` = milliseconds since 1970, which is a new number every time. `.toString(36)` writes it with digits and letters,
  giving a short **unique id** like `my-mj1x8k2a`.
- Line 646, read from the inside out: remove any old theme with **the same name** (`filter`, ignoring
  upper/lower case, so saving "Night" twice replaces it), put the new one **first** (`[theme, ...rest]`), and keep at most
  12 (`slice(0, 12)`).
- `list()` (lines 632-639) runs every saved theme through `sanitize` too. Saved themes are never trusted either.

### `window.SiteBackground` (lines 666-698)

```js
666  window.SiteBackground = {
667      PRESETS,
...
670      get: () => copy(settings),
671      set,
672      reset: () => set({ ...copy(DEFAULTS), particles: 'none' }),
673      applyPreset(id) {
674          const p = PRESETS.find(x => x.id === id);
675          if (p) set(lookFromPreset(p));
676      },
```

Everything inside the IIFE is private. **This object is the only door out**, placed on `window` so other scripts (and
you, in the Console) can use it. It's called an **API** (*Application Programming Interface*): a small, stable set of
functions that hides how things work inside. `background-settings.js` only ever uses this object. It never touches
`settings` or the animations directly.

---

## 🧪 Try it

### Console playground (no code changes)

On any page (the Background page is the most fun, because you can watch the controls move by themselves). All tested:

```js
SiteBackground.set({ angle: 0 })                                   // the glow now runs bottom → top
SiteBackground.set({ speed: 2 })                                   // very fast
SiteBackground.set({ colors: ['#ff0000', '#00ff00', '#0000ff'] })  // red, green, blue
SiteBackground.applyPreset('fire')                                 // any id from PRESETS
SiteBackground.set({ particles: 'snow', particleCount: 200 })      // a blizzard
SiteBackground.onChange(s => console.log('changed to', s.preset))  // then click a theme card
SiteBackground.randomize()                                         // Surprise me
SiteBackground.togglePause()                                       // Pause / Play
SiteBackground.reset()                                             // back to the start
localStorage.getItem('calorieCalk.background.v1')                  // the saved text
```

**Two tabs:** open the calculator in one window and the Background page in another, side by side. Change anything
and watch the calculator window follow (the `storage` event, 5.8).

### Experiment 1: add your own theme

In `background.js`, add a line **before** the `party` line (line 38):

```js
{ id: 'mint', name: 'Mint', base: '#001a14', colors: ['#004d40', '#1de9b6', '#00796b'], angle: 90, speed: 9 },
```

Save, then Ctrl+F5 on the Background page. A new **Mint** card appears (11 themes), with its own preview, and it
works when clicked. You wrote **no** HTML. Note the comma at the end: items in an array are separated by commas.

<details><summary>Challenge: a theme with no movement</summary>

Add `flow: false` to your theme. `lookFromPreset` (line 599) turns the flow off for it.
</details>

### Experiment 2: watch `sanitize` repair bad data

Console:

```js
localStorage.setItem('calorieCalk.background.v1', JSON.stringify({ speed: 9999, base: 'banana', particles: 'dragons' }))
```

Reload, then `SiteBackground.get()`: **`speed: 30`** (clamped), **`base: '#000000'`** (not a colour → default),
**`particles: 'none'`** (not in the allow-list → default). Now break the JSON itself:

```js
localStorage.setItem('calorieCalk.background.v1', '{oops')
```

Reload: the default Purple Haze, and **no error** in the Console. `readJson`'s `try/catch` caught it.
`SiteBackground.reset()` cleans up.

### Experiment 3: a stronger pulse

Line 266: change `opacity: 0.45` to `opacity: 0.1`. Apply the **Fire** theme (it has pulse on). The glow now
almost disappears on each beat. (Tested: the pulse keyframes become `1 → 0.1 → 1`.)

### Experiment 4: keep fewer saved themes

Line 19: `MAX_MY_THEMES = 12` → `3`. On the Background page, save themes named A, B, C, D. Only **D, C, B** are
kept: the newest first, the oldest dropped by `slice(0, 3)`.

### Experiment 5: a brand-new motion effect, "Zoom"

This one touches 3 files, exactly like adding any new feature: **the engine, the page and the page's script**.

**`background.js`**

1. In `DEFAULTS`, after line 54 (`pulse: false, ...`), add:
   ```js
   zoom: false,         // gradient slowly zooms in and out
   ```
2. Line 199: add `'zoom'` to the list, so `sanitize` accepts it:
   ```js
   ['flow', 'rainbow', 'pulse', 'zoom', 'interactive'].forEach(k => {
   ```
3. Line 246: add a slot for the animation:
   ```js
   const anims = { flow: null, rainbow: null, pulse: null, zoom: null };
   ```
4. In `animationFactories`, after the `pulse` factory (line 267), put a comma after its closing `)` and add:
   ```js
   zoom: () => layer.animate(
       [{ backgroundSize: '200% 200%', easing: 'ease-in-out' }, { backgroundSize: '320% 320%', easing: 'ease-in-out' }, { backgroundSize: '200% 200%' }],
       { duration: FLOW_MS * 1.5, iterations: Infinity })
   ```
5. In `lookFromPreset`, line 601: `pulse: !!p.pulse` → `pulse: !!p.pulse,` and add `zoom: !!p.zoom` under it.

**`Views/Home/Background.cshtml`**, after the Pulse switch (after line 117):

```html
<div class="form-check form-switch">
    <input class="form-check-input" type="checkbox" role="switch" id="zoomSwitch" />
    <label class="form-check-label small" for="zoomSwitch">🔍 Zoom</label>
</div>
```

**`wwwroot/js/background-settings.js`** (lesson 7 explains these three places):

1. In `els`, after `pulseSwitch: $('pulseSwitch'),` add `zoomSwitch: $('zoomSwitch'),`
2. In `render`, after `els.pulseSwitch.checked = s.pulse;` add `els.zoomSwitch.checked = s.zoom;`
3. After the pulse listener (line 193) add:
   ```js
   els.zoomSwitch.addEventListener('change', () => SB.set({ zoom: els.zoomSwitch.checked }));
   ```

**Result:** a **🔍 Zoom** switch. Turn it on and the gradient breathes in and out while still flowing. It's **saved**,
so after a reload the switch is still on, and it's applied on **every page**, because `applyMotion` handles any
name in `anims`. Tested: `getAnimations()` then shows two running animations, `backgroundPosition` and `backgroundSize`.

Forget step 2 and the switch won't stay on: `sanitize` throws away the unknown `zoom` value every time. Try it!

---

## Cheat sheet

```
settings          one object = the whole look; everything is drawn from it
set(patch)        { ...settings, ...patch } → sanitize → save → apply → notify
sanitize          start from DEFAULTS, copy each value only if valid (clamp, isHex, includes, typeof)
try/catch         storage and JSON.parse can throw: fall back, never crash
CSS variables     applyColors: 4 variables + data-bg-tone on <html>
el.animate()      Web Animations: pause/play/cancel/updatePlaybackRate/setKeyframes/getAnimations
'storage' event   fires in OTHER tabs when localStorage changes → tabs stay in sync
onChange(fn)      observer pattern; returns an unsubscribe function
window.SiteBackground   the only public door (API)
start + (end − start) × t      mix / random range / animations
```

**Next: [Lesson 6: Particles on a canvas](06-particles.md)**
