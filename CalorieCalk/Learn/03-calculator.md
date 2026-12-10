# Lesson 3: The calorie calculator

**Files in this lesson:** `Views/Home/Index.cshtml` (the form), `wwwroot/js/calculator.js` (the logic),
`wwwroot/css/site.css` lines 23-102 (the look)

The calculator runs **completely in the browser**. The server sends the form and the script once. After that
every calculation happens on your PC, without contacting the server. That's why the results appear instantly.

---

## 3.1 The maths first

The calculator uses the **Mifflin-St Jeor** formula, a well-known estimate of the energy your body uses at rest,
called the **BMR** (Basal Metabolic Rate):

```
BMR (male)   = 10 × weight(kg) + 6.25 × height(cm) − 5 × age + 5
BMR (female) = 10 × weight(kg) + 6.25 × height(cm) − 5 × age − 161
```

Then:

| Result | Formula |
|---|---|
| To keep your weight | BMR × activity factor (1.2 to 1.9) |
| Lose ~0.5 kg a week | keep − 500, **but never below 1500 (male) / 1200 (female)** |
| Gain ~0.5 kg a week | keep + 500 |
| BMI | weight ÷ (height in metres)² |

Why 500? About 7,700 kcal of body fat ≈ 1 kg, so 500 kcal × 7 days ≈ 3,500 kcal ≈ 0.5 kg a week.

**Worked example:** 30 years old, male, 80 kg, 180 cm, lightly active (1.375).

```
BMR   = 10×80 + 6.25×180 − 5×30 + 5  = 800 + 1125 − 150 + 5 = 1780
keep  = 1780 × 1.375                 = 2447.5   → shown as 2,448
lose  = 2447.5 − 500                 = 1947.5   → 1,948
gain  = 2447.5 + 500                 = 2947.5   → 2,948
BMI   = 80 ÷ (1.80 × 1.80)           = 24.69…   → 24.7  (Healthy weight)
```

Type these values into the site and check you get exactly these numbers. You should. Every number in this lesson
was tested.

---

## 3.2 The form: `Views/Home/Index.cshtml`

### The card and the form (lines 9-14)

```html
9   <div class="calc-card">
...
13      <form id="calcForm" novalidate>
14          <div class="row g-3">
```

- `calc-card` is our own class (`site.css` lines 25-35): white, rounded, with a shadow, so the form is readable
  on top of the moving background.
- `id="calcForm"` is how the JavaScript finds the form. **An `id` must be unique on the page.**
- `novalidate` switches off the browser's built-in error bubbles. We show our own, nicer messages instead. Experiment 6
  shows what happens without it.
- `row g-3` is the **Bootstrap grid**. A row is divided into **12 columns**. `col-6` = half the width (6 of 12),
  `col-12` = the full width. `g-3` = the gap between them. So age and gender sit side by side, and the activity
  select gets its own full line (line 41).

  > **Similar:** `col-4` (a third), `col-3` (a quarter), `col-md-6` (half, but only on medium screens and up:
  > full width on phones).

### A number field (lines 15-19)

```html
15  <div class="col-6">
16      <label for="age" class="form-label fw-semibold">Age (years)</label>
17      <input type="number" class="form-control" id="age" min="15" max="100" step="1" inputmode="numeric" placeholder="e.g. 25" required />
18      <div class="invalid-feedback">Enter an age from 15 to 100.</div>
19  </div>
```

| Piece | Why |
|---|---|
| `<label for="age">` | Linked to the input with `id="age"`. Clicking the text puts the cursor in the box, and screen readers read it out. |
| `type="number"` | Only numbers can be typed, and there are ▲▼ arrows. JavaScript can read it with `valueAsNumber` (section 3.3). |
| `min` / `max` / `step` | The allowed range. The browser uses them for the arrows, and they document the limits. |
| `inputmode="numeric"` | Phones show the number keyboard. (`decimal` for weight and height, which can have a decimal point.) |
| `placeholder` | Grey hint text shown while the box is empty. |
| `required` | Marks the field as necessary. |
| `class="form-control"` | Bootstrap's input style. |
| `<div class="invalid-feedback">` | **Hidden by Bootstrap**, until the input just before it gets the class `is-invalid`. Then it appears in red. Our JavaScript adds and removes that class. |

### Choices (lines 22-26 and 42-49)

```html
23  <select id="gender" class="form-select">
24      <option value="Male">Male</option>
25      <option value="Female">Female</option>
26  </select>
...
44  <option value="1.2">Sedentary (little or no exercise)</option>
45  <option value="1.375" selected>Lightly active (exercise 1–3 days a week)</option>
```

- What the user **sees** is the text between the tags. What JavaScript **reads** is the `value`. So the activity
  options carry the multiplier as their value. The JavaScript never needs to know what "Lightly active" means.
- `selected` = the option chosen when the page opens.

### The button (line 53)

```html
53  <button type="submit" id="calcBtn" class="btn btn-success btn-lg w-100 fw-semibold mt-4">Calculate Calories</button>
```

`type="submit"` means that clicking it **or pressing Enter in any field** submits the form. We listen for the
form's `submit` event (section 3.3), so both work.
Bootstrap classes: `btn btn-success` (green button), `btn-lg` (large), `w-100` (full width), `mt-4` (margin on top).

### The results (lines 56-96)

```html
56  <div id="resultBox" class="mt-4 d-none" aria-live="polite">
59      <span class="result-value" id="calorieOutput">0</span>
67      <strong id="loseOutput">0</strong>
74      <strong id="gainOutput">0</strong>
79  <p id="loseNote" class="small text-muted mt-2 mb-0 d-none"></p>
84      <strong><span id="bmrOutput">0</span> kcal / day</strong>
88      <strong><span id="bmiOutput">0</span> <span id="bmiCategory" class="badge"></span></strong>
```

- `d-none` (Bootstrap) = `display: none`, so the box is hidden. The JavaScript removes that class to show it.
- Every place where a number appears has its own `id`, so the JavaScript can find it and fill it in.
- `aria-live="polite"` makes screen readers read the new results out when they change.

---

## 3.3 The logic: `wwwroot/js/calculator.js`, line by line

### The wrapper (lines 9-13 and 119)

```js
9   (function () {
10      'use strict';
11
12      const form = document.getElementById('calcForm');
13      if (!form) return;
...
119 })();
```

- **Lines 9 and 119: an IIFE** (*Immediately Invoked Function Expression*). `(function () { ... })` creates a
  function and the `()` at the end runs it straight away. **Why?** Everything declared inside (`FIELDS`,
  `calculate`, ...) stays **private** to this file. Without it, those names would be *global* and could clash with
  another script that also has a `format` function. You can prove it: on the calculator page, type `calculate` in
  the Console (F12) → `ReferenceError: calculate is not defined`.
- **Line 10: `'use strict'`** makes JavaScript stricter. For example, a typo in a variable name becomes an error
  instead of silently creating a new global variable.
- **Lines 12-13: a guard.** If this script ever ran on a page without the form, `form` would be `null` and the
  lines below would crash. `return` simply stops. `!form` means "form is empty/null".

  > **Similar ways to find elements:**
  > `document.querySelector('#calcForm')` (any CSS selector, returns the first match),
  > `document.querySelectorAll('.result-tile')` (all matches),
  > `form.querySelector('.is-invalid')` (search only inside `form`, used on line 103).

### Small helpers and settings (lines 15-27)

```js
15  const $ = (id) => document.getElementById(id);
16
17  const FIELDS = {
18      age: { min: 15, max: 100 },
19      weight: { min: 30, max: 300 },
20      height: { min: 100, max: 250 }
21  };
22
23  // Don't suggest eating less than this to lose weight (common health guideline).
24  const MIN_CALORIES = { Male: 1500, Female: 1200 };
25  const DEFICIT = 500; // about 0.5 kg per week
26
27  const format = (n) => Math.round(n).toLocaleString();
```

- **Line 15:** an **arrow function**. `(id) => document.getElementById(id)` is a short way to write
  `function (id) { return document.getElementById(id); }`. The name `$` is just a short name (it's also what jQuery
  uses), so `$('age')` = `document.getElementById('age')`.
- **`const`** = a name that can't be pointed at something else later. Use `let` when it must change (line 59).
  Avoid the old `var`.
- **Lines 17-21: an object of objects.** `FIELDS.age.min` → `15`. Putting the limits in **one place** means the
  checking code (`readField`) works for any field. To add a field, you add one line here.
  ⚠ The same limits are also in the HTML (`min="15" max="100"`). If you change one, change the other.
- **Lines 24-25: named constants** instead of "magic numbers". `maintain - DEFICIT` explains itself, while
  `maintain - 500` doesn't. You change it in one place (experiment 2).
- **Line 27:** `Math.round(2447.5)` → `2448`, then `.toLocaleString()` → `"2,448"`. The thousands separator
  follows the **browser's language**, so on some PCs you'll see `2 448` or `2.448` instead.

  > **Similar:** `Math.floor` (always down), `Math.ceil` (always up), `n.toFixed(1)` (exactly 1 decimal, used for BMI
  > on line 76), `Math.min`, `Math.max`, `Math.abs`.

### Reading and checking one field (lines 29-37)

```js
30  function readField(id, showErrors) {
31      const input = $(id);
32      const { min, max } = FIELDS[id];
33      const value = input.valueAsNumber;
34      const ok = Number.isFinite(value) && value >= min && value <= max;
35      if (showErrors) input.classList.toggle('is-invalid', !ok);
36      return ok ? value : null;
37  }
```

- **Line 32: destructuring.** `const { min, max } = FIELDS[id];` is short for
  `const min = FIELDS[id].min; const max = FIELDS[id].max;`.
  `FIELDS[id]` uses **square brackets** because the property name is in a variable (`id` = `'age'` → `FIELDS['age']`).
- **Line 33: `valueAsNumber`**, not `value`. **`input.value` is always text** (a *string*), even in a number box:
  `"25"`, not `25`. `valueAsNumber` gives a real number, or **`NaN`** ("Not a Number") when the box is empty or invalid.
- **Line 34:** `Number.isFinite(value)` is `false` for `NaN`, so an empty box fails. `&&` = **and**: all three
  must be true.
- **Line 35: `classList.toggle('is-invalid', !ok)`.** With a second argument, `toggle` means *"add the class if this is
  true, remove it if false"*. So the field is red exactly when it's not OK. `showErrors` lets the same function check
  quietly, without marking anything red (used while you type, line 115).

  > **Similar:** `classList.add('x')`, `classList.remove('x')`, `classList.contains('x')` (true/false),
  > `classList.toggle('x')` (flip it on or off).

- **Line 36: the ternary operator.** `condition ? a : b`: if OK, return the number. Otherwise return `null`, meaning "no valid value".

### Reading the whole form (lines 39-49)

```js
39  function readForm(showErrors) {
40      const values = {
41          age: readField('age', showErrors),
42          weight: readField('weight', showErrors),
43          height: readField('height', showErrors),
44          gender: $('gender').value,
45          activity: parseFloat($('activity').value)
46      };
47      const valid = values.age !== null && values.weight !== null && values.height !== null;
48      return valid ? values : null;
49  }
```

- All three `readField` calls run **before** the check on line 47, so *every* bad field turns red at once, not
  just the first one.
- **Line 45: `parseFloat("1.375")`** → `1.375`. Option values are text, so we convert them. (`parseInt` gives whole
  numbers, and `Number("1.375")` works too.)
- **Line 47: `!==`** means "is not equal" (strict). Use `===` and `!==` in JavaScript: the old `==` converts types
  in surprising ways (`0 == ''` is `true`!).
- It returns either a neat object `{ age: 30, weight: 80, height: 180, gender: 'Male', activity: 1.375 }`, or `null`.

### BMI category (lines 51-56)

```js
51  function bmiCategory(bmi) {
52      if (bmi < 18.5) return { text: 'Underweight', css: 'bg-info text-dark' };
53      if (bmi < 25) return { text: 'Healthy weight', css: 'bg-success' };
54      if (bmi < 30) return { text: 'Overweight', css: 'bg-warning text-dark' };
55      return { text: 'Obese', css: 'bg-danger' };
56  }
```

**Early returns:** the first `if` that is true returns and the function stops. So line 53 only runs when
`bmi >= 18.5`, and we never need to write `bmi >= 18.5 && bmi < 25`. Each result carries both the text and the
Bootstrap colour classes for the badge.

### The calculation (lines 58-69)

```js
58  function calculate(v) {
59      let bmr = 10 * v.weight + 6.25 * v.height - 5 * v.age;
60      bmr += v.gender === 'Male' ? 5 : -161;
61
62      const maintain = bmr * v.activity;
63      const minimum = MIN_CALORIES[v.gender] || 1200;
64      const lose = Math.max(minimum, maintain - DEFICIT);
65      const gain = maintain + DEFICIT;
66      const bmi = v.weight / Math.pow(v.height / 100, 2);
67
68      return { bmr, maintain, lose, loseLimited: maintain - DEFICIT < minimum, minimum, gain, bmi };
69  }
```

- **Lines 59-60:** exactly the formula from 3.1. `let` because line 60 changes it. `+=` means "add to it".
- **Line 63: `a || b`** = "a, or b if a is empty". If `v.gender` were ever something unexpected,
  `MIN_CALORIES[v.gender]` would be `undefined` and we'd fall back to 1200.
- **Line 64: `Math.max(minimum, ...)`** picks the bigger of the two numbers. That's a neat way to say "never go below the
  minimum" without an `if`.
- **Line 66:** `Math.pow(x, 2)` = x². (`x ** 2` does the same.) `/ 100` turns cm into metres.
- **Line 68:** `{ bmr, maintain, ... }` is **shorthand** for `{ bmr: bmr, maintain: maintain, ... }`.
  `loseLimited` is `true` when the minimum had to be used. `show` uses it to display a note.

**Why is `calculate` separate from `show`?** `calculate` only does maths. It doesn't touch the page. That makes it
easy to check, to reuse (it's used in two places), and to move somewhere else (lesson 1, experiment 4 has the same
formula in C#).

### Showing the results (lines 71-96)

```js
72  $('calorieOutput').textContent = format(r.maintain);
...
76  $('bmiOutput').textContent = r.bmi.toFixed(1);
77
78  const note = $('loseNote');
79  note.textContent = r.loseLimited
80      ? `To lose weight safely, don't go below about ${format(r.minimum)} kcal a day. Moving more works better than eating less here.`
81      : '';
82  note.classList.toggle('d-none', !r.loseLimited);
83
84  const badge = $('bmiCategory');
85  if (v.age >= 18) {
86      const cat = bmiCategory(r.bmi);
87      badge.textContent = cat.text;
88      badge.className = `badge ${cat.css}`;
89  } else {
90      // Adult BMI categories don't apply to teenagers (they use age-based charts).
91      badge.textContent = 'under 18: ask a doctor about BMI';
92      badge.className = 'badge bg-secondary';
93  }
94
95  $('resultBox').classList.remove('d-none');
```

- **`textContent`** replaces the text inside an element. It never treats the text as HTML, so it's safe (lesson 7
  compares it with `innerHTML`).
- **Line 80: a template literal.** Backticks `` ` `` instead of quotes, and `${...}` inserts a value. It's the JavaScript
  version of C#'s `$"...{x}..."`.
- **Line 82:** the same `toggle(class, condition)` trick, so the note is visible only when the minimum kicked in.
- **Line 88: `className = ...`** replaces **all** the classes at once. That's what we want here: otherwise the old
  colour (`bg-success`) would stay when the category changes to `bg-warning`.
- **Line 95:** finally show the box.

### Events: making it react (lines 98-118)

```js
99  form.addEventListener('submit', (e) => {
100     e.preventDefault();
101     const v = readForm(true);
102     if (!v) {
103         const firstBad = form.querySelector('.is-invalid');
104         if (firstBad) firstBad.focus();
105         return;
106     }
107     show(v, calculate(v));
108 });
```

- **`addEventListener('submit', function)`:** "when the form is submitted, run this function". It runs for the
  button click **and** for Enter. `e` is the **event object**, with details about what happened.
- **Line 100: `e.preventDefault()`** is essential. A form's *default* behaviour is to **send the data to the server
  and load a new page**. We don't want that: the page would reload and the results would vanish
  (experiment 7).
- **Lines 102-105:** if something is invalid, put the cursor in the first red field, and stop.

```js
112 form.addEventListener('input', (e) => {
113     if (e.target.classList.contains('is-invalid')) readField(e.target.id, true);
114     if (!$('resultBox').classList.contains('d-none')) {
115         const v = readForm(false);
116         if (v) show(v, calculate(v));
117     }
118 });
```

- **`input`** fires on **every keystroke** in a text or number box, and when a `<select>` changes.
- **One listener for the whole form.** We didn't add a listener to each field. Events **bubble up**: an `input`
  event in `#age` travels up to its parents, including the form. `e.target` tells us which field it came from.
  This is called **event delegation**.
- **Line 113:** if the field the user is fixing is red, check it again, so the red mark disappears **as soon as**
  the value becomes OK.
- **Lines 114-117:** if results are already showing, recalculate **live** (quietly, `false`), so changing the
  activity level updates the numbers straight away.

> **Other events you can listen for:** `click`, `change` (after a field loses focus or a select changes),
> `keydown` (a key is pressed: `e.key` tells you which), `focus` / `blur` (entering/leaving a field),
> `mouseover`, `DOMContentLoaded` (the HTML has finished loading).

---

## 3.4 Try it in the Console first (no code changes needed)

Open the calculator page, press F12 → **Console**, and type these one at a time (press Enter after each).
These outputs were tested:

| Type this | You get | Lesson |
|---|---|---|
| `document.getElementById('weight').value` (box empty) | `''` | `.value` is always text |
| `document.getElementById('weight').valueAsNumber` (box empty) | `NaN` | not a number |
| `document.getElementById('age').value = '25'` | the box now shows 25 | JavaScript can change the page |
| `typeof document.getElementById('age').value` | `'string'` | even in a number box |
| `document.getElementById('age').valueAsNumber` | `25` | a real number |
| `parseFloat('1.375')` | `1.375` | text → number |
| `Math.round(2447.5)` | `2448` | |
| `(2447.5).toLocaleString()` | `'2,447.5'` (depends on your language) | |
| `(24.691358).toFixed(1)` | `'24.7'` | note: text again |
| `Number.isFinite(NaN)` | `false` | |
| `calculate` | `ReferenceError: calculate is not defined` | the IIFE keeps it private |
| `document.getElementById('resultBox').classList.remove('d-none')` | the (empty) results appear | |

---

## 🧪 Try it in the code

Test values to check your work (all tested on the original code):

| Input | Keep | Lose | Gain | BMR | BMI |
|---|---|---|---|---|---|
| 30, Male, 80 kg, 180 cm, Lightly active | 2,448 | 1,948 | 2,948 | 1,780 | 24.7 Healthy weight |
| same, then change activity to **Extra active** (live update) | 3,382 | 2,882 | 3,882 | 1,780 | |
| 70, Female, 45 kg, 150 cm, Sedentary | 1,052 | **1,200** + the safety note | 1,552 | 877 | 20.0 |
| 16, Male, 60 kg, 170 cm, Lightly active | 2,183 | 1,683 | 2,683 | 1,588 | 20.8 *under 18: ask a doctor about BMI* |
| Age 12, everything else empty | no results; age, weight and height turn red; the cursor goes to Age | | | | |

### Experiment 1: add an activity level

In `Index.cshtml`, after line 48, add:

```html
<option value="2.1">Athlete (training twice a day)</option>
```

With 30 / Male / 80 / 180 and **Athlete** selected: keep = 1780 × 2.1 = **3,738**.
You didn't touch the JavaScript, because it just reads the `value`. That's the benefit of putting data in the HTML.

### Experiment 2: change the deficit

In `calculator.js` line 25, change `500` to `750`. Save and press **Ctrl+F5** in the browser.
With 30 / Male / 80 / 180: keep **2,448** (unchanged), lose **1,698**, gain **3,198**. One constant changed
two results. (The labels on the page still say 0.5 kg. Change them in `Index.cshtml` to ~0.75 kg if you keep it.)

### Experiment 3: add a third tile, "Lose ~0.25 kg a week"

**HTML** (`Index.cshtml`): the two tiles are `col-6` (half each). Three tiles need `col-4` (a third each).
Change both `col-6` on lines 64 and 71 to `col-4`, then add a new tile between them (after line 70):

```html
<div class="col-4">
    <div class="result-tile lose">
        Lose ~0.25 kg a week
        <strong id="mildOutput">0</strong>
        kcal / day
    </div>
</div>
```

**JavaScript** (`calculator.js`):

1. After line 64, add:
   ```js
   const mild = Math.max(minimum, maintain - DEFICIT / 2);
   ```
2. On line 68, add `mild` to the returned object:
   ```js
   return { bmr, maintain, lose, mild, loseLimited: maintain - DEFICIT < minimum, minimum, gain, bmi };
   ```
3. After line 73, add:
   ```js
   $('mildOutput').textContent = format(r.mild);
   ```

**Result** with 30 / Male / 80 / 180: **2,198** (2447.5 − 250). If you forget step 2, you'll see `NaN`. Can you
explain why? (`r.mild` is `undefined`, and `Math.round(undefined)` is `NaN`.)

### Experiment 4: show protein, carbs and fat

**HTML:** in the list on line 81, before the BMI `<li>` (line 86), add:

```html
<li>
    <span>Protein / Carbs / Fat</span>
    <strong id="macroOutput">0</strong>
</li>
```

**JavaScript:** after line 76, add:

```js
const protein = r.maintain * 0.30 / 4; // 30% of calories, 4 kcal per gram
const carbs = r.maintain * 0.40 / 4;   // 40% of calories, 4 kcal per gram
const fat = r.maintain * 0.30 / 9;     // 30% of calories, 9 kcal per gram
$('macroOutput').textContent = `${format(protein)} g / ${format(carbs)} g / ${format(fat)} g`;
```

**Result** with 30 / Male / 80 / 180: **184 g / 245 g / 82 g**.

### Experiment 5: remember the inputs after a reload

This uses `localStorage`, the browser's small permanent storage, which lesson 5 explains in depth.

**1.** Above line 98 (`// Calculate button or Enter key`), add:

```js
const SAVE_KEY = 'calorieCalk.calculator.v1';
const SAVED_FIELDS = ['age', 'gender', 'weight', 'height', 'activity'];

function saveInputs() {
    const data = {};
    SAVED_FIELDS.forEach(id => { data[id] = $(id).value; });
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

function restoreInputs() {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!data) return;
    SAVED_FIELDS.forEach(id => { if (data[id] !== undefined) $(id).value = data[id]; });
    const v = readForm(false);
    if (v) show(v, calculate(v));
}
```

**2.** In the submit handler, after `show(v, calculate(v));` (line 107), add `saveInputs();`.

**3.** Just before the last line, `})();`, add `restoreInputs();`.

**Result:** calculate once, then reload the page (even close the browser). The values come back and the results
appear by themselves. See the saved data in F12 → **Application → Local Storage** → your site →
`calorieCalk.calculator.v1`. Right-click → **Delete** to forget it.

- `forEach(id => ...)` runs the function once for each item in the array.
- `JSON.stringify(obj)` turns an object into text (localStorage can only store text), and `JSON.parse(text)` turns it back.
- `|| 'null'`: when nothing is saved yet, `getItem` returns `null`, and we parse the text `'null'` → `null` → return.

### Experiment 6: remove `novalidate` (break it on purpose)

Delete `novalidate` from line 13 and click **Calculate** with empty boxes. Now the **browser** stops the form:
it shows its own bubble, *"Please fill out this field."* (and for age 12: *"Value must be greater than or equal
to 15."*), and our `submit` code **never runs**, so there are no red boxes and no cursor jump. Put it back.

### Experiment 7: remove `e.preventDefault()` (break it on purpose)

Delete line 100 and calculate. The results flash and **disappear**, the boxes are **emptied**, and the address
bar now ends in `/?`. The browser did a form's default action: it "sent" the form (to the same page, since there's
no `action`) and loaded a fresh page. Put it back.

### Experiment 8: find the red-mark logic

Type age `12`, click Calculate, then slowly type `0` after it, making `120`. Then change it to `20`. Watch when the red
border appears and disappears. Which line does that? (Line 113: on every keystroke, a field that is already red
is re-checked.)

---

## Cheat sheet

```
HTML holds the data   (min/max, option values)   →  JS reads it  →  calculate() does maths  →  show() writes text
input.value            text                       input.valueAsNumber   number or NaN
el.textContent = x     safe text                  el.classList.add/remove/toggle/contains
form 'submit'          click + Enter              e.preventDefault()  stops the page reload
form 'input'           every keystroke            e.target  = the field it came from (event bubbling)
(function(){ ... })()  keeps names private
```

**Next: [Lesson 4: CSS behind the background](04-css-for-the-background.md)**
