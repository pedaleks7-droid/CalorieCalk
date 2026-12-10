# Lesson 6: Particles on a canvas

**File in this lesson:** `wwwroot/js/background.js` lines 308-520 (the `Particles` module), and line 31 of `_Layout.cshtml`

Stars, bubbles, snow, food and fireflies are **not** HTML elements. They're **drawn**, 60 times a second, on one
`<canvas>`. This lesson is about how animation in games and visual effects works.

---

## 6.1 Why a canvas?

```html
31  <canvas id="site-particles" aria-hidden="true" style="position:fixed; top:0; left:0; pointer-events:none;"></canvas>
```

You *could* make 200 `<div>`s and move each one with CSS, but the browser would have to manage 200 elements, with
styles, layout and events. A `<canvas>` is **one element you paint pixels on**, like a whiteboard. Drawing 200 dots
on it is very cheap.

The trade-off: a canvas **remembers nothing**. It has pixels, not objects. To move a star you must **wipe the board
and draw everything again** in the new place. So the program keeps its own list of particles, and redraws them all
in every frame.

The inline style (`position: fixed` etc.) is repeated from `background.css` on purpose: if the CSS file fails to
load, the canvas still won't push the page down or block clicks.

---

## 6.2 The module (lines 310-320, 519-520)

```js
310  const Particles = (() => {
311      const TAU = Math.PI * 2;
312      const FOOD = ['🍎', '🥦', '🥕', '🍌', '🍇', '🥑', '🍓', '🍊', '🥒', '🍐', '🌽', '🍉', '🥗', '🍋'];
313      const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
314
315      let canvas = null, ctx = null;
316      let list = [];
317      let w = 0, h = 0, dpr = 1;
318      let cfg = { type: 'none', count: 0, speedFactor: 1, interactive: true, paused: false, tone: 'dark' };
319      let rafId = 0, lastTime = 0, clock = 0;
320      const pointer = { x: -9999, y: -9999 };
...
519      return { init, configure };
520  })();
```

- **An IIFE inside the IIFE.** It returns an object with only two functions, `init` and `configure`. Everything else
  (the list, the drawing code) is private to the particles. The rest of `background.js` just says
  `Particles.configure({...})` (line 298) and doesn't care how it's done. This is the same "small public door"
  idea as `window.SiteBackground` (lesson 5.9), one level down.
- `TAU` = 2π = a full circle in radians. Drawing a circle means drawing an arc from 0 to `TAU`.
- `FOOD`: emoji are just text, so they can be drawn with `fillText`.
- `EMOJI_FONT`: a **list of fonts**. The browser uses the first one it has (Windows has Segoe UI Emoji, Macs have
  Apple Color Emoji...).
- `pointer` starts at −9999, far off screen, meaning "no mouse yet".

---

## 6.3 A particle is just an object (lines 324-350)

```js
322  const rand = (a, b) => a + Math.random() * (b - a);
323
324  function spawn(anywhere) {
325      const p = { x: rand(0, w), y: rand(0, h), phase: rand(0, TAU) };
326      switch (cfg.type) {
327          case 'stars':
328              p.r = rand(0.5, 1.9); p.vx = rand(-0.06, 0.06); p.vy = rand(-0.06, 0.06); p.twinkle = rand(0.6, 2.2);
329              break;
330          case 'bubbles':
331              p.r = rand(4, 18); p.vx = 0; p.vy = -rand(0.25, 0.9); p.sway = rand(0.3, 0.9);
332              if (!anywhere) p.y = h + p.r;
333              break;
...
338          case 'food':
339              p.char = FOOD[Math.floor(Math.random() * FOOD.length)];
340              p.size = rand(18, 34); p.r = p.size / 2;
341              p.vx = rand(-0.15, 0.15); p.vy = -rand(0.2, 0.6);
342              p.rot = rand(0, TAU); p.vr = rand(-0.012, 0.012);
343              if (!anywhere) p.y = h + p.size;
344              break;
...
348      }
349      return p;
350  }
```

| Property | Meaning |
|---|---|
| `x`, `y` | position in pixels (0, 0 = top-left corner; **y grows downwards**) |
| `vx`, `vy` | **velocity**: how many pixels to move per frame. Negative `vy` = moving **up** (bubbles and food rise, snow falls) |
| `r` | radius (size) |
| `phase` | a random starting point for wobbling and twinkling, so they don't all wobble together |
| `twinkle`, `sway` | how fast a star twinkles / how far a bubble or flake sways |
| `rot`, `vr` | rotation angle, and rotation speed (food spins slowly) |
| `char` | which emoji (food only) |

- **`switch (cfg.type) { case 'stars': ... break; }`** picks a block by value, like a chain of `if`s. **`break` is
  essential**: without it, the code "falls through" into the next case.
- `FOOD[Math.floor(Math.random() * FOOD.length)]`: the standard **random item from an array**. `random × 14` →
  0…13.99, and `floor` → a whole number 0…13.
- **`anywhere`**: when the effect starts, particles are scattered **anywhere** (`true`), so the screen is full
  straight away. (When a particle leaves the screen it comes back from the other side instead, see 6.5.)
  `if (!anywhere) p.y = h + p.r;` would place a new bubble just **below** the bottom edge.

---

## 6.4 Size and sharpness: `resize` (lines 352-363)

```js
355  dpr = Math.min(window.devicePixelRatio || 1, 2);
356  w = window.innerWidth;
357  h = window.innerHeight;
358  canvas.width = Math.round(w * dpr);
359  canvas.height = Math.round(h * dpr);
360  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
361  list.forEach(p => { p.x *= w / oldW; p.y *= h / oldH; });
```

- A canvas has **two sizes**: its size on the page (CSS: 100% × 100%), and how many pixels it **contains**
  (`canvas.width` / `canvas.height`). If they differ, the browser stretches the image, and it looks blurry.
- **`devicePixelRatio`**: on many laptops and phones, 1 "CSS pixel" is really 1.5, 2 or 3 screen pixels. So we make
  the canvas *that many times* bigger inside, and it stays sharp. `Math.min(..., 2)`: more than 2× costs a lot of
  speed for almost no visible difference.
- **Line 360, `setTransform(dpr, 0, 0, dpr, 0, 0)`**: "scale everything I draw by `dpr`". The rest of the code can
  then think in normal CSS pixels and never mention `dpr` again.
- **Line 361:** when the window changes size, move every particle **proportionally**, so they don't all bunch up on one side.
- It runs at start and on every `resize` event (line 488).

Check in the Console: `document.getElementById('site-particles').width` vs `innerWidth` (equal at 100% zoom on
an ordinary screen. Zoom the page with Ctrl and + and run it again).

---

## 6.5 Moving: `step` (lines 365-404)

`step(p, k)` moves one particle by one frame. `k` is "how much time passed", explained in 6.7. For now, read `k` as `1`.

### Run away from the mouse (lines 366-374)

```js
366  if (cfg.interactive) {
367      const dx = p.x - pointer.x, dy = p.y - pointer.y;
368      const d2 = dx * dx + dy * dy, R = 130;
369      if (d2 < R * R && d2 > 0.01) {
370          const d = Math.sqrt(d2), push = (1 - d / R) * 4 * k;
371          p.x += (dx / d) * push;
372          p.y += (dy / d) * push;
373      }
374  }
```

This is real 2D vector maths, the same as in games:

1. **Line 367:** `dx, dy` = the arrow **from the mouse to the particle**.
2. **Line 368:** **Pythagoras**: distance² = dx² + dy². We compare `d2 < R * R` instead of `sqrt(d2) < R`, because it gives the
   same answer and skips the slow square root for the particles that are far away (most of them).
3. **Line 369:** only particles within **130 px** react. `d2 > 0.01` avoids dividing by zero when a particle is exactly under the mouse.
4. **Line 370:** `push` is **strongest close to the mouse** (`1 - d/R` is 1 at the centre and 0 at the edge) × 4 pixels.
5. **Lines 371-372:** `dx / d, dy / d` is the arrow shortened to length 1 (a **unit vector**: just the direction).
   Times `push` → move the particle **away** from the mouse.

Tested with 200 stars and the mouse held still in the middle: the closest star ended up **126-127 px** from the mouse.
That leaves an empty circle the size of `R`.

### Each type moves its own way (lines 376-396)

```js
380  case 'bubbles':
381      p.y += p.vy * k;
382      p.x += Math.sin(clock * 0.0015 * p.sway + p.phase) * 0.35 * k;
383      break;
```

- **The basic rule of all movement:** `position += velocity`. Line 381 does exactly that.
- **Line 382: wobbling with `Math.sin`.** `sin` swings smoothly between −1 and +1 as its input grows. `clock` grows
  all the time, so `sin(clock × small number)` swings left-right-left forever. `p.phase` shifts each bubble's
  wobble, and `p.sway` changes its speed. **`sin` is the go-to function for anything that swings, bobs, breathes or
  twinkles** (the stars' twinkle in `draw` and the fireflies' glow use it too).

```js
391  case 'fireflies':
392      p.vx = Math.max(-0.7, Math.min(0.7, p.vx + rand(-0.06, 0.06) * k));
393      p.vy = Math.max(-0.7, Math.min(0.7, p.vy + rand(-0.06, 0.06) * k));
394      p.x += p.vx * k; p.y += p.vy * k;
```

Fireflies change their **velocity** a tiny random bit every frame. That's called a *random walk*, and it's why they wander
naturally instead of jittering. `Math.max(-0.7, Math.min(0.7, ...))` is the clamp from lesson 5.3, written inline,
so they never get too fast.

### Wrap around the edges (lines 398-403)

```js
399  const m = (p.r || 4) + 30;
400  if (p.y < -m) { p.y = h + m; p.x = rand(0, w); }
401  else if (p.y > h + m) { p.y = -m; p.x = rand(0, w); }
402  if (p.x < -m) p.x = w + m;
403  else if (p.x > w + m) p.x = -m;
```

A bubble that floats off the top **comes back at the bottom**, at a new random `x`, so the pattern doesn't
repeat. The margin `m` keeps the jump happening off-screen, where you can't see it. The number of particles never
changes, so there's no creating or deleting while it runs.

---

## 6.6 Drawing: `draw` (lines 406-461)

```js
408  ctx.clearRect(0, 0, w, h);
409  if (cfg.type === 'none') return;
410
411  const onLight = cfg.tone === 'light';
412  const ink = onLight ? '30, 41, 59' : '255, 255, 255';
```

- **Line 408: wipe the whole board first**, every frame (6.1). Remove this line and every particle leaves a trail
  (experiment 6).
- **Lines 411-412:** white particles on a dark background, dark-blue ones on a light background, using the same
  `tone` that chooses the text colour (lesson 5.4).

The **canvas 2D drawing commands** used here:

| Command | Does |
|---|---|
| `ctx.fillStyle = 'red'` / `strokeStyle` | colour for filling / outlines (any CSS colour) |
| `ctx.globalAlpha = 0.5` | transparency for everything drawn after it |
| `ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();` | a filled circle |
| `...; ctx.stroke();` with `ctx.lineWidth = 1.2` | a circle outline (bubbles, line 427) |
| `ctx.font = '24px ...'; ctx.fillText('🍎', x, y)` | draw text or emoji |
| `ctx.textAlign = 'center'; ctx.textBaseline = 'middle'` | make `(x, y)` the centre of the text |
| `ctx.save()` / `ctx.restore()` | remember / go back to the current settings (position, rotation, ...) |
| `ctx.translate(x, y)` | move the origin (0, 0) to x, y |
| `ctx.rotate(angle)` | rotate everything drawn after it (in radians) |

> **Similar:** `ctx.fillRect(x, y, w, h)` (rectangle), `ctx.moveTo` / `ctx.lineTo` (lines),
> `ctx.drawImage(img, x, y)` (pictures), `ctx.createLinearGradient(...)`.

### Rotating one emoji (lines 437-447)

```js
438  ctx.globalAlpha = 0.9;
439  ctx.save();
440  ctx.translate(p.x, p.y);
441  ctx.rotate(p.rot);
442  ctx.font = `${p.size}px ${EMOJI_FONT}`;
443  ctx.textAlign = 'center';
444  ctx.textBaseline = 'middle';
445  ctx.fillText(p.char, 0, 0);
446  ctx.restore();
```

`rotate` always spins around the point (0, 0). So we **move (0, 0) to the particle** (`translate`), rotate, draw at
(0, 0), and then `restore()` undoes the move and the rotation, so the next particle starts fresh. **save → translate →
rotate → draw → restore** is *the* recipe for drawing anything rotated.

### Glowing fireflies (lines 448-457)

Each firefly is drawn **twice**: a big, very transparent circle (`r * 4.5`, alpha `glow * 0.18`) for the halo, then a
small bright one. `glow` uses `sin` again, so each one fades in and out at its own pace.

---

## 6.7 The animation loop (lines 463-482)

```js
463  function frame(now) {
464      const dt = lastTime ? Math.min(50, now - lastTime) : 16.7; // cap so a hidden tab doesn't "jump"
465      lastTime = now;
466      const k = (dt / 16.7) * cfg.speedFactor;
467      clock += dt * cfg.speedFactor;
468      for (const p of list) step(p, k);
469      draw();
470      rafId = requestAnimationFrame(frame);
471  }
472
473  function start() {
474      if (rafId) return;
475      lastTime = 0;
476      rafId = requestAnimationFrame(frame);
477  }
478
479  function stop() {
480      if (rafId) cancelAnimationFrame(rafId);
481      rafId = 0;
482  }
```

### `requestAnimationFrame`

`requestAnimationFrame(frame)` = *"browser, call `frame` just before you next paint the screen"*. Inside `frame` we
ask again (line 470), so it repeats **once per screen refresh**, usually 60 times a second.

Why not `setInterval(frame, 16)`?
- It's synchronised with the screen, so the motion is smooth with no tearing.
- **The browser pauses it in background tabs**, so a hidden tab uses no CPU or battery.
- `frame` receives `now`, a very precise timestamp in milliseconds.

The same game-loop shape, **update everything → draw everything → ask for the next frame**, is used by almost every game.

### Delta time: `dt` and `k`

Not every screen runs at 60 Hz: some do 144 Hz, and a busy PC may skip frames. If we moved particles a fixed amount
**per frame**, they'd move 2.4× faster on a 144 Hz monitor.

- **Line 464:** `dt` = milliseconds since the last frame (16.7 ms at 60 Hz).
  `Math.min(50, ...)`: after you come back to a hidden tab, `dt` could be several minutes, and every particle would
  teleport. We cap it at 50 ms.
- **Line 466:** `k = dt / 16.7` is "how many 60 Hz frames' worth of time passed". It's 1 at 60 Hz and 0.42 at 144 Hz.
  `step` multiplies every movement by `k`, so particles move **the same speed per second** on every screen.
  (`× speedFactor` also lets the Speed slider affect particles, line 301.)
- **Line 467:** `clock` = total animation time, used by all the `sin` wobbles.

### Start and stop

- `rafId` remembers the pending request. `start()` does nothing if the loop is already running (line 474). That
  prevents two loops running at once, which would make everything move twice as fast.
- `cancelAnimationFrame` cancels the pending call, which stops the loop. This happens when the particles are set to
  *None* or the background is paused, so **no CPU is used** when there's nothing to animate.

---

## 6.8 Listening to the mouse (lines 484-493)

```js
489  window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
490  const forget = () => { pointer.x = pointer.y = -9999; };
491  document.addEventListener('pointerleave', forget);
492  window.addEventListener('blur', forget);
```

- **`pointermove`** covers mouse, pen **and touch**, all in one event. (`mousemove` is mouse only.)
- The listener **only stores the position**. The actual pushing happens in the next frame. Event handlers should
  be quick, and the animation loop does the heavy work.
- `{ passive: true }` promises we won't call `preventDefault()`, so the browser can scroll without waiting for us.
- `forget`: when the mouse leaves the page or the window loses focus, move the "mouse" far away so particles
  don't stay pushed aside forever.
- `pointer.x = pointer.y = -9999` is a **chained assignment**: both become −9999.

The canvas itself has `pointer-events: none`, so it never gets events. That's why we listen on `window`.

---

## 6.9 `configure`: following the settings (lines 495-517)

```js
497  const typeChanged = next.type !== cfg.type;
498  cfg = { ...cfg, ...next };
...
507  if (typeChanged) list = [];
508  while (list.length < cfg.count) list.push(spawn(true));
509  if (list.length > cfg.count) list.length = cfg.count;
510
511  if (cfg.paused) {
512      stop();
513      draw(); // keep the particles visible, just frozen
514  } else {
515      start();
516  }
```

The same "compare what we have with what we want" idea as `applyMotion` (lesson 5.7):

- A new type → throw the old particles away (line 507).
- Too few → `push` new ones (line 508). Too many → **setting `list.length` to a smaller number cuts the array** (line 509).
  So moving the Amount slider adds or removes particles **without restarting** the others.
- Paused → stop the loop, but draw once so the particles stay visible.

---

## 🧪 Try it

Choose an effect on the Background page first (the experiments say which), then edit `background.js`, save, and
press Ctrl+F5. All of these were tested.

### Experiment 1: draw on the canvas yourself (Console)

Set particles to **None**, then:

```js
const ctx = document.getElementById('site-particles').getContext('2d');
ctx.fillStyle = 'red';
ctx.beginPath(); ctx.arc(200, 200, 50, 0, Math.PI * 2); ctx.fill();
```

A red circle appears behind the page and **stays** (the loop isn't running). Now choose **Stars** and run the last
line again. The circle **vanishes within a frame**, because `clearRect` (line 408) wipes the board 60 times a second.
That's the canvas's "no memory" rule in action.

### Experiment 2: more food

Line 312: add `'🍒'` (and anything else, e.g. `'🍕'`) to the `FOOD` list, inside the brackets with a comma. Choose
**Healthy food**.

### Experiment 3: bigger food

Line 340: `rand(18, 34)` → `rand(40, 60)`. Giant fruit.

### Experiment 4: a bigger empty circle around the mouse

Line 368: `R = 130` → `R = 300`. Choose Stars with Amount 200 and hold the mouse still: the closest star now stays
**~291 px** away (tested; it was ~126 px with 130). Then try line 370: `* 4 * k` → `* 12 * k`. The empty circle is the
**same size** (that's set by `R`), but the stars now **flee three times faster** when you move into them.

### Experiment 5: magnet instead of push

Lines 371-372: change `+=` to `-=` on both lines:

```js
p.x -= (dx / d) * push;
p.y -= (dy / d) * push;
```

Choose **Snow** and hold the mouse still. Flakes that come near are **pulled in and collect around the
mouse**. One character flipped the direction of the vector.

### Experiment 6: remove the wipe

Comment out line 408 with `//`. Choose Fireflies: every firefly paints a **trail**, and the screen fills up.
Now you've seen why every frame starts with `clearRect`. Undo.

<details><summary>Challenge: short, fading trails instead</summary>

Replace line 408 with:

```js
ctx.globalAlpha = 0.15; ctx.globalCompositeOperation = 'destination-out';
ctx.fillRect(0, 0, w, h);
ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
```

Instead of wiping everything, each frame erases only 15% of what's there, so old positions fade out over a few frames.
</details>

### Experiment 7: a new particle type, "Confetti" 🎉

Four places, all following the patterns above.

**1. Allow it** (line 41):

```js
const PARTICLE_TYPES = ['none', 'stars', 'bubbles', 'snow', 'food', 'fireflies', 'confetti'];
```

**2. `spawn`**: a new `case` after `fireflies` (after line 347):

```js
case 'confetti':
    p.r = rand(3, 6);                                    // half the width of the paper piece
    p.color = `hsl(${Math.floor(rand(0, 360))}, 90%, 60%)`;
    p.vx = rand(-0.3, 0.3); p.vy = rand(0.6, 1.6);        // falls down
    p.rot = rand(0, TAU); p.vr = rand(-0.08, 0.08);      // spins
    if (!anywhere) p.y = -p.r;
    break;
```

Each piece gets its own random colour, from a random hue on the colour wheel.

**3. `step`**: a new `case` after `fireflies` (after line 395):

```js
case 'confetti':
    p.x += p.vx * k + Math.sin(clock * 0.002 + p.phase) * 0.4 * k;
    p.y += p.vy * k;
    p.rot += p.vr * k;
    break;
```

It falls, flutters sideways (`sin`) and spins.

**4. `draw`**: a new `case` after the fireflies block (after line 457, the `}` that closes `case 'fireflies': {`):

```js
case 'confetti':
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);    // small rectangle centred on the particle
    ctx.restore();
    break;
```

The save → translate → rotate → draw → restore recipe from 6.6, with a rectangle instead of an emoji.

**5. The button**: in `Background.cshtml`, after the Fireflies label (after line 162):

```html
<input type="radio" class="btn-check" name="particles" id="particles-confetti" value="confetti" />
<label class="btn btn-sm" for="particles-confetti">🎉 Confetti</label>
```

`background-settings.js` needs **no change**: it handles every radio button with `name="particles"` (lesson 7).

**Result:** a 🎉 Confetti button. Colourful spinning paper falls on every page, runs away from the mouse, follows
the Speed and Amount sliders, and is saved. Forget step 1 and the selection jumps straight back to **None**: `sanitize` rejects
the unknown type and uses the default.

---

## Cheat sheet

```
canvas = pixels, no memory → keep your own list, clear and redraw every frame
particle = { x, y, vx, vy, r, ... };   position += velocity × k
requestAnimationFrame(frame)           once per screen refresh; paused in hidden tabs
dt / k                                 same speed on 60 Hz and 144 Hz screens
Math.sin(time + phase)                 anything that swings, bobs, twinkles
dx, dy, d = √(dx²+dy²), (dx/d, dy/d)   distance and direction (vectors)
save → translate → rotate → draw → restore    draw something rotated
devicePixelRatio + setTransform        sharp on high-DPI screens
```

**Next: [Lesson 7: The Background page](07-background-page.md)**
