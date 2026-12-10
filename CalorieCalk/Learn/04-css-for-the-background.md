# Lesson 4: CSS behind the background

**Files in this lesson:** `wwwroot/css/background.css` (all of it), and a little of `_Layout.cshtml`

The animated background is three things working together:

| Part | File | Job |
|---|---|---|
| **Where** it is and **how it looks** | `background.css` | Layers, gradient, panels: this lesson |
| **Which colours** and **how it moves** | `background.js` | Sets CSS variables, runs animations: lesson 5 |
| **Particles** | `background.js` (canvas) | Lesson 6 |

The best tool for this lesson is **F12 → Elements**. Click an element and its CSS appears on the right. You can
**untick** any line to switch it off, or click a value to change it. Nothing is saved, and a reload undoes everything.

---

## 4.1 How a CSS rule works (quick refresher)

```css
selector {
    property: value;
}
```

| Selector | Matches | Example in this project |
|---|---|---|
| `body` | every `<body>` tag | line 23 |
| `.glass-card` | elements with `class="glass-card"` | line 95 |
| `#site-bg` | the element with `id="site-bg"` | line 29 |
| `a b` (space) | `b` **anywhere inside** `a` | `html[data-bg-tone="dark"] body` (line 63) |
| `a > b` | `b` **directly inside** `a` (a child) | `main > h1` (line 71) |
| `a + b` | `b` **directly after** `a` (next sibling) | `.btn-check:checked + .btn` (line 411) |
| `[attr="x"]` | elements with that attribute value | `[aria-pressed="true"]` (line 272) |
| `:hover`, `:focus-visible`, `:checked` | elements in that state | lines 265, 411 |
| `::-webkit-slider-thumb` | a *part* of an element (the slider's knob) | line 357 |

**When two rules disagree, who wins?**
1. `!important` beats everything else.
2. Otherwise the **more specific** selector wins: `#id` > `.class` / `[attribute]` > `tag`.
3. If they're equally specific, the **later** rule wins. That's why the order of the `<link>` tags in `_Layout`
   matters (lesson 2.3).

---

## 4.2 CSS variables (lines 6-16)

```css
6   :root {
7       --bg-base: #000000;
8       --bg-c1: #2c003e;
9       --bg-c2: #6f00ff;
10      --bg-c3: #3d0099;
11      --bg-angle: -69deg;
12  }
13
14  html {
15      background-color: var(--bg-base);
16  }
```

- A name starting with `--` is a **custom property** (a CSS variable). `var(--bg-base)` reads it.
- `:root` means the `<html>` element. A variable set there can be used **everywhere** on the page.
- These are just the **starting values** (the Purple Haze theme). `background.js` replaces them with your saved
  colours by writing them straight onto the `<html>` tag. In F12 → Elements you'll see:
  ```html
  <html lang="en" data-bg-tone="dark" style="--bg-base: #000000; --bg-c1: rgba(44, 0, 62, 1); --bg-c2: rgba(111, 0, 255, 1); --bg-c3: rgba(61, 0, 153, 1); --bg-angle: -69deg;">
  ```
  (An inline `style="..."` beats a rule in a CSS file, so these win.)

**Why variables?** The gradient (line 38) is written **once**, and it uses the variables. To change the colours,
JavaScript only changes five small values. It never has to rebuild the gradient text, and every rule that uses the
variables updates by itself.

`var()` can have a **fallback**: `var(--thumb-color, #8000ff)` (line 363) means "use `--thumb-color`, or
`#8000ff` if it isn't set".

**Colour formats you'll see:**
`#6f00ff` (hex: red 6f, green 00, blue ff, each 00-ff),
`rgba(111, 0, 255, 0.5)` (red, green, blue 0-255 + **alpha** = transparency, 0 to 1),
`hsl(270, 100%, 50%)` (hue = the colour-wheel angle, saturation, lightness),
and names like `lime`, `white` or `transparent`.

---

## 4.3 Making the body see-through (lines 23-26)

```css
23  body {
24      background: transparent !important;
25      isolation: isolate;
26  }
```

Bootstrap paints `body` **white**. Anything *behind* the body (and our background is behind it, see 4.4) would be
hidden. Two separate defences:

1. **Line 24:** make the body transparent. `!important` so that nothing else can turn it white again.
2. **Line 25: `isolation: isolate`** makes the body a **stacking context**: a group whose layers are painted
   together, inside it. The background layers are *inside* the body, so they are now painted **on top of the body's
   own background**, even if that background is white. This is the "make it universal" fix: even a page that
   sets its own `body` background by mistake still shows the animated background.

Tested by switching the lines off (sampling the colour at the left edge of the home page):

| Line 24 | Line 25 | Result |
|---|---|---|
| ✅ | ✅ | purple background (normal) |
| ❌ | ✅ | **still purple**: isolation keeps the layers above the white body |
| ✅ | ❌ | still purple: the body is transparent anyway |
| ❌ | ❌ | **white page**, and the background only shows in the strip *below* the body |

Try it in F12: select `<body>` in Elements, then untick both lines in the Styles pane.

---

## 4.4 The two background layers (lines 28-53)

```css
29  #site-bg {
30      position: fixed;
31      top: 0;
32      right: 0;
33      bottom: 0;
34      left: 0;
35      z-index: -2;
36      pointer-events: none;
37      background-color: var(--bg-base);
38      background-image: linear-gradient(var(--bg-angle), var(--bg-base) 0%, var(--bg-c1) 22%, var(--bg-c2) 50%, var(--bg-c3) 78%, var(--bg-base) 100%);
39      background-size: 200% 200%;
40      background-position: 50% 50%;
41      will-change: background-position, filter, opacity;
42  }
...
45  #site-particles {
46      position: fixed;
...
51      z-index: -1;
52      pointer-events: none;
53  }
```

### `position: fixed` + `top/right/bottom/left: 0` (lines 30-34)

`position: fixed` takes the element out of the normal page flow and places it relative to the **screen**
(the *viewport*). It doesn't scroll. Setting all four sides to 0 stretches it to cover the whole screen.
That's why the background covers every page, however long, and stays put while you scroll.

> **Similar:** `inset: 0;` is a modern shorthand for all four.
> `position: absolute` = relative to the nearest positioned parent (used for the theme delete ✕, line 305).
> `position: relative` = stays in the flow, but becomes the reference point for absolute children (line 247).
> `position: sticky` = scrolls until it reaches an edge, then sticks.

### `z-index` (lines 35 and 51): the layer order

`z-index` is the "distance towards you". Higher numbers are in front. **Negative numbers go behind the normal
content.** The layers, from back to front:

```
  you 👀
  ─────────────────────────────────────
  peek-exit button     z-index: 1060   (line 123)
  menu, calculator,    normal content  (z-index: auto)
  text, footer
  #site-particles      z-index: -1     particles
  #site-bg             z-index: -2     gradient
  body background      (transparent)
  html background      var(--bg-base)  (visible before the page has loaded)
  ─────────────────────────────────────
```

### `pointer-events: none` (lines 36 and 52)

The layers are **invisible to the mouse**. Clicks go straight through them to whatever is underneath. Experiment 3 shows why
this matters.

### The gradient (line 38)

```
linear-gradient( angle , colour position , colour position , ... )
```

`linear-gradient(-69deg, black 0%, c1 22%, c2 50%, c3 78%, black 100%)` means: going in the direction
of −69°, start black, become c1 at 22% of the way, c2 in the middle, c3 at 78%, and fade back to black at the end.
It starts and ends with the base colour, so the edges are dark and the glow is in the middle.

> **Similar:** `radial-gradient(circle, red, blue)` (a circle from the centre outwards),
> `conic-gradient(red, yellow, red)` (round like a clock), `repeating-linear-gradient(...)` (stripes).
> Angles: `0deg` = bottom → top, `90deg` = left → right, `180deg` = top → bottom.
> Or use words: `to right`, `to bottom right` (used for the hue slider, line 339).

### Why `background-size: 200% 200%` (line 39)?

The gradient image is drawn **twice as wide and twice as tall as the screen**, so only part of it is visible.
`background-position` (line 40) chooses **which part**: `0% 0%` = the top-left corner of the big image, `50% 50%` = the
middle, `100% 100%` = the bottom-right.

The "flow" animation in `background.js` slowly changes `background-position`, so the visible window **slides
across the big gradient**. That's the movement you see.

**With `100% 100%` there would be nothing to slide**: the image would be exactly the size of the screen, and every
position would look the same. Experiment 4 proves it.

### `will-change` (line 41)

A hint for the browser: *"these properties will be animated, so prepare"*. The browser can then give the layer its
own spot on the graphics card, so the animation is smoother. Use it only for things that really animate.

---

## 4.5 Readable text on any background (lines 55-102)

### Semi-transparent menu with frosted glass (lines 57-61)

```css
57  .site-navbar {
58      background-color: rgba(255, 255, 255, 0.88);
59      -webkit-backdrop-filter: blur(10px);
60      backdrop-filter: blur(10px);
61  }
```

- `rgba(255, 255, 255, 0.88)` = white at 88% opacity, so a little of the background shines through.
- `backdrop-filter: blur(10px)` blurs **what is behind** the element: the "frosted glass" look.
- `-webkit-` is a **vendor prefix**: some browsers (Safari) needed their own name for the property when it was new.
  We write both so it works everywhere.

> **Similar filters:** `brightness(1.2)`, `contrast(1.5)`, `grayscale(1)`, `saturate(2)`, `hue-rotate(90deg)`
> (the rainbow effect animates this one on `#site-bg`), `drop-shadow(...)`.
> `filter` affects the element itself, while `backdrop-filter` affects what's behind it.

### Light or dark text, chosen by JavaScript (lines 63-92)

```css
63  html[data-bg-tone="dark"] body {
64      color: #f1f3f5;
65  }
66
67  html[data-bg-tone="light"] body {
68      color: #212529;
69  }
```

`background.js` works out whether your background is mostly dark or light (lesson 5) and sets
`<html data-bg-tone="dark">` or `"light"`. The CSS just reacts to that attribute. **JavaScript decides, CSS styles.**
Neither needs to know how the other works.

- `data-...` attributes are made-up attributes for your own data. In JavaScript they're also available as
  `element.dataset.bgTone`.
- Lines 71-75: `main > h1` = only headings **directly** inside `<main>` (text placed straight on the background)
  get a `text-shadow`. Headings inside a white card don't need it.
- `text-shadow: 0 2px 6px rgba(0,0,0,0.6)` = move it 0 right and 2px down, blur 6px, in 60% black.

### The glass card (lines 95-102)

```css
95  .glass-card {
96      background: rgba(255, 255, 255, 0.9);
97      color: #212529;
98      border-radius: 1rem;
99      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
100     -webkit-backdrop-filter: blur(8px);
101     backdrop-filter: blur(8px);
102 }
```

A reusable class. Any page can wrap text in `<div class="glass-card">` to make it readable on any background.
Privacy uses it, and so did your About page in lesson 2.
`rem` = a size relative to the page's base font size (1rem = 16px on a computer here, see `site.css` line 7).

---

## 4.6 "Full screen" peek mode (lines 104-129)

```css
106 header,
107 main,
108 .site-footer {
109     transition: opacity 0.35s ease;
110 }
111
112 body.bg-peek header,
113 body.bg-peek main,
114 body.bg-peek .site-footer {
115     opacity: 0;
116     pointer-events: none;
117 }
```

- **One class switches many things.** The **👁 Full screen** button just adds the class `bg-peek` to `<body>`
  (`background-settings.js` line 224). These rules then hide the header, the page and the footer. JavaScript
  doesn't need to touch each element.
- **`transition: opacity 0.35s ease`**: whenever `opacity` changes, animate the change over 0.35 seconds instead of
  jumping. That's what makes the fade. `ease` = start slow, speed up, end slow.
  > **Similar timing words:** `linear`, `ease-in`, `ease-out`, `ease-in-out`, `cubic-bezier(...)`.
- `opacity: 0` makes things invisible **but they're still there**, so `pointer-events: none` stops you clicking
  invisible buttons.
- Lines 119-129: the **👁 Back to settings** button is `display: none` (completely gone), and becomes
  `display: inline-block` only in peek mode. `z-index: 1060` keeps it above everything.

Try in the Console on any page: `document.body.classList.add('bg-peek')`. Everything fades away. Then
`document.body.classList.remove('bg-peek')`.

---

## 4.7 The Background page layout (lines 131-422)

### Centring with flexbox (lines 134-143)

```css
134 .bg-stage {
135     min-height: 46vh;
136     display: flex;
137     flex-direction: column;
138     align-items: center;
139     justify-content: center;
140     gap: 0.9rem;
...
```

- `vh` = % of the screen height. `46vh` = almost half the screen.
- **Flexbox** lines children up. `flex-direction: column` = top to bottom. `align-items: center` centres them
  across (horizontally here), and `justify-content: center` centres them along the direction (vertically here).
  `gap` = space between children.

> **Remember:** `justify-content` = along the main direction, `align-items` = across it.
> Other values: `flex-start`, `flex-end`, `space-between` (used on line 218), `space-around`.

`font-size: clamp(2rem, 5vw, 3.4rem)` (line 146): 5% of the screen width, **but at least** 2rem and **at most**
3.4rem. The heading grows with the window without ever getting silly.

`border-radius: 999px` (line 168): any huge radius makes a "pill" shape.

### The theme grid (lines 240-244)

```css
240 .preset-grid {
241     display: grid;
242     grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
243     gap: 0.75rem;
244 }
```

**CSS Grid** in one line: *"make as many columns as fit (`auto-fill`), each at least 104px and sharing the rest
equally (`1fr`)"*. Tested: a 1280px window gets **9 columns**, and a 400px phone gets **3**, without a single `@media` rule.

> **Similar:** `grid-template-columns: 1fr 1fr 1fr` (always 3), `200px 1fr` (fixed sidebar + the rest),
> `repeat(4, 1fr)`.

### Theme cards: hover, focus and "selected" (lines 250-293)

```css
262     transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
...
265 .preset-card:hover,
266 .preset-card:focus-visible {
267     transform: translateY(-2px);
...
272 .preset-card[aria-pressed="true"] {
273     border-color: #ffffff;
274     box-shadow: 0 0 0 3px rgba(138, 180, 255, 0.55);
275 }
```

- On hover the card lifts 2px (`translateY(-2px)`), smoothly thanks to `transition`.
  > **Similar transforms:** `scale(1.05)`, `rotate(5deg)`, `translateX(10px)`. Several can be combined: `translateY(-2px) scale(1.05)`.
- `:focus-visible` = focused **with the keyboard** (Tab), so keyboard users get the same effect.
- **`[aria-pressed="true"]`**: the selected theme is marked with an attribute that screen readers understand
  ("pressed"), and the CSS uses **the same attribute** to draw the white border. One attribute does two jobs, and
  they can never disagree.
- `box-shadow: 0 0 0 3px ...` (no offset, no blur, 3px *spread*) draws a solid ring around the card.

```css
286 .preset-card:hover .preset-swatch {
287     animation: swatch-flow 3s ease-in-out infinite;
288 }
289
290 @keyframes swatch-flow {
291     0%, 100% { background-position: 0% 50%; }
292     50% { background-position: 100% 50%; }
293 }
```

A **CSS animation**: `@keyframes` lists the stages, and `animation:` plays them. Hovering a card makes its little
preview slide, the same idea as the big background (the swatch is `background-size: 300%`, line 281).
This `@keyframes` is fine here because it's in a `.css` file. In a `.cshtml` file Razor would complain (lesson 2.6).

### The delete ✕ on your saved themes (lines 304-330)

```css
304 .preset-delete {
305     position: absolute;
306     top: -0.45rem;
307     right: -0.45rem;
...
317     opacity: 0;
...
321 .preset-item:hover .preset-delete,
322 .preset-delete:focus {
323     opacity: 1;
324 }
325
326 @media (hover: none) {
327     .preset-delete {
328         opacity: 1;
329     }
330 }
```

- `position: absolute` + negative `top`/`right` places the ✕ just over the card's corner. The card's wrapper is
  `position: relative` (line 247), so that's the reference point.
- Hidden until you hover the card, or reach it with Tab.
- **`@media (hover: none)`**: on phones and tablets, which can't hover, it's always visible. Otherwise you could never delete a theme on a phone.
  > **Similar media queries:** `@media (max-width: 575.98px)` (narrow screens, `site.css` line 97),
  > `@media (prefers-color-scheme: dark)`, `@media (prefers-reduced-motion: reduce)`, `@media print`.

### The rainbow slider (lines 333-381)

- `appearance: none` removes the browser's own slider look, so we can draw our own.
- The track is a `linear-gradient(to right, hsl(0,...) 0%, hsl(60,...) 13%, ...)`: the colour wheel, then
  white/magenta/cyan/yellow stripes for the "TOO MUCH!" part.
- `::-webkit-slider-thumb` (Chrome, Edge) and `::-moz-range-thumb` (Firefox) style the **knob**. Every browser has
  its own name for it, so we write both.
- The knob's colour is `var(--thumb-color, #8000ff)`. `background-settings.js` line 130 sets `--thumb-color` to your
  current main colour, so the knob always shows the colour you picked.

### Radio buttons that look like buttons (lines 406-414)

```css
411 .fx-panel .btn-check:checked + .btn {
412     background: #f8f9fa;
413     color: #111;
414 }
```

The particle choices on the Background page are really **radio buttons** (`<input type="radio" class="btn-check">`)
hidden by Bootstrap, each followed by a `<label class="btn">`. `:checked + .btn` = "the label right after a
**checked** radio": that's how the selected one turns white. You get real radio-button behaviour (only one
selected, arrow keys work) with a button look.

---

## 🧪 Try it

The first experiments use **F12** only (nothing is saved, and a reload undoes everything). The later ones change
`background.css`: save, then **Ctrl+F5**. All the results below were tested.

### Experiment 1: change a variable live

In the Console, on any page:

```js
document.documentElement.style.setProperty('--bg-c2', 'lime')
```

The middle of the glow turns green. Do the same for `--bg-c1` and `--bg-c3` and the whole glow is lime. Try
`--bg-angle` with `'0deg'` or `'90deg'`, and `--bg-base` with `'#003300'`. Change any setting on the Background page
and `background.js` writes your real colours back.

### Experiment 2: switch the body rules off

Elements → click `<body>` → in Styles find `background: transparent !important` and `isolation: isolate` →
untick them one at a time, then both. Compare with the table in 4.3.

### Experiment 3: bring the background to the front

In `background.css` line 35, change `z-index: -2;` to `z-index: 2;`.
The gradient now **covers the calculator**: you can't see it. But type in the boxes "blind" and press Enter: it still
calculates, because `pointer-events: none` lets clicks and typing pass through. Now also delete line 36
(`pointer-events: none;`). Now you can't click anything at all. Undo both.

### Experiment 4: stop the movement without touching JavaScript

Line 39: change `200% 200%` to `100% 100%`. The flow animation is still running (JavaScript keeps changing
`background-position`), but **nothing moves**: there's no extra image to slide. (Tested: two screenshots taken
2.5 seconds apart were identical, while with 200% they were clearly different.) Now try `400% 400%`: bigger, slower-looking
waves. Undo.

### Experiment 5: a round glow

Replace line 38 with:

```css
background-image: radial-gradient(circle, var(--bg-c2) 0%, var(--bg-c1) 40%, var(--bg-base) 80%);
```

The glow becomes a circle in the middle that drifts around as the flow moves it. Colours still follow your theme,
because it uses the same variables. Now try `conic-gradient(var(--bg-c1), var(--bg-c2), var(--bg-c3), var(--bg-c1))`. Undo.

### Experiment 6: more or less glass

Line 196: change `.fx-panel`'s `rgba(15, 15, 22, 0.68)` to `0.2` (very see-through) or `0.95` (almost solid).
Line 198: change `blur(14px)` to `blur(0)` and then `blur(30px)`. Which is most readable? This is the trade-off
behind the 0.68 we chose.

### Experiment 7: force light text mode

Console:

```js
document.documentElement.dataset.bgTone = 'light'
```

The body text turns dark (`rgb(33, 37, 41)`), because the rules on lines 67-69 now match. Set it back to `'dark'`.

### Experiment 8: change the hover effects

- Line 267: `translateY(-2px)` → `translateY(-6px) scale(1.05)`. The theme cards jump more.
- Line 287: `3s` → `0.6s`. The hovered preview races.
- Line 274: `3px` → `6px`. A thicker ring around the selected theme.

<details><summary>Challenge: make the peek fade slower</summary>

Line 109: `transition: opacity 0.35s ease;` → `transition: opacity 2s ease;`. Click **👁 Full screen** on the Background page.
</details>

---

## Cheat sheet

```
--name: value;  var(--name, fallback)        CSS variables; JS changes them with style.setProperty
position: fixed + top/right/bottom/left: 0   cover the screen, don't scroll
z-index: negative = behind the content       pointer-events: none = clicks pass through
isolation: isolate                           new stacking context: layers stay above the body's own background
linear-gradient(angle, colour %, ...)        background-size 200% + moving background-position = flowing
rgba(r,g,b,alpha)  backdrop-filter: blur()   glass panels
html[data-bg-tone="dark"] body               JS sets an attribute, CSS reacts
transition = animate changes      @keyframes + animation = animate on its own
display:flex / grid               layout;   @media (...) = rules for some screens only
```

**Next: [Lesson 5: The background engine](05-background-engine.md)**
