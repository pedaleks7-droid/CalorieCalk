# Lesson 8: Git and debugging

Lessons 1-7 were about **what** the code does. This one is about **how** the work was done: how changes travelled
from my side to your PC, how each bug was found, and the tools you use to find your own bugs.

---

## 8.1 Git in one picture

**Git** records **snapshots** of the project called **commits**. Each commit has an id (like `2208313`), a message,
an author, and the exact changes. **GitHub** keeps a copy online (the *remote*, called `origin`), so several people
(or you on two PCs, or you and me) can share the work.

```
 your PC (Visual Studio)                          GitHub (origin)
 ┌──────────────────────────┐   git push  ──►   ┌──────────────────────┐
 │ working files (edit)     │                    │ master               │
 │   │ git add  (stage)      │   ◄── git pull     │ claude/funny-...     │
 │   ▼                       │                    │ pull requests        │
 │ commits (local history)   │                    └──────────────────────┘
 └──────────────────────────┘
```

### This project's real history

From `git log --oneline --graph` (newest at the top):

```
*   200d196 Merge pull request #3 from pedaleks7-droid/claude/funny-lovelace-cwxdv8
|\
| * 2208313 Load CSS/JS however the site is started, and warn if they don't
|/
*   a0c111e Merge pull request #2 from pedaleks7-droid/claude/funny-lovelace-cwxdv8
|\
| * 95e02f2 Make the background visible everywhere and fix the calculator
|/
*   ef4bc39 Merge pull request #1 from pedaleks7-droid/claude/funny-lovelace-cwxdv8
|\
| * 9bc065d Fix site background and add background settings page
|/
* 62c49f7 New Backraund
* c712e75 backround
* 0b3df0f test
* d6494d7 Add project files.
* 5cd0dfd Add .gitattributes and .gitignore.
```

- The bottom five are your commits.
- Each of mine was made on a **separate branch** (`claude/funny-lovelace-cwxdv8`), drawn as the side line `| *`.
- Each `Merge pull request #N` is the moment **you** clicked *Merge* on GitHub, joining the branch into `master`.

What each commit changed (`git show --stat <id>`):

| Commit | Files | What and why |
|---|---|---|
| `9bc065d` (PR #1) | `backround.cshtml` deleted (402 lines), `Background.cshtml`, `background.css`, `background.js`, `background-settings.js` new | Fixed the build error (lesson 2.6) and built the background engine and settings page |
| `95e02f2` (PR #2) | 8 files, including the new `calculator.js` | Background on every page (lesson 4.3), the calculator rewritten with validation and an activity level |
| `2208313` (PR #3) | `Program.cs`, `_Layout.cshtml`, `site.css` | The "plain page" fix (lesson 1.4) and the warning banner (lesson 2.3) |

---

## 8.2 The commands, and the same thing in Visual Studio

Run commands in **View → Terminal**, in the solution folder (the one with `CalorieCalk.sln`).

| Command | What it does | In Visual Studio |
|---|---|---|
| `git status` | Which files changed? What's staged? Which branch am I on? | **Git Changes** window (View → Git Changes) |
| `git diff` | Show the exact lines you changed and haven't committed | Git Changes → double-click a file |
| `git add <file>` / `git add .` | **Stage**: choose what goes into the next commit | Git Changes → **+** next to a file |
| `git commit -m "message"` | Save a snapshot of the staged changes, with a message | Type a message → **Commit Staged** (or **Commit All**) |
| `git push` | Send your commits to GitHub | **↑ Push** (or *Commit All and Push*) |
| `git pull` | Download commits from GitHub **and** merge them into your files | **↓ Pull** |
| `git fetch` | Download commits, but **don't** change your files yet | **Fetch** |
| `git log --oneline` | The history, one line per commit | **Git → View Branch History** |
| `git show <id>` | What one commit changed | Double-click a commit in the history |
| `git restore <file>` | **Undo** your changes to a file (back to the last commit) | Right-click the file → **Undo Changes** |
| `git switch <branch>` | Move to another branch | Branch name in the bottom-right status bar |
| `git switch -c <name>` | Create a new branch and move to it | **Git → New Branch…** |
| `git branch` | List branches | **Git → Manage Branches** |
| `git merge <branch>` | Bring another branch's commits into this one | Manage Branches → right-click → **Merge into current** |
| `git stash` / `git stash pop` | Put your changes aside / take them back | Git Changes → **Stash** ▾ |
| `git blame <file>` | Who last changed each line, and in which commit | Right-click in the editor → **Git → Blame** |

Some tested examples on this repository:

```powershell
git log --oneline -- CalorieCalk/wwwroot/js/calculator.js
```
```
95e02f2 Make the background visible everywhere and fix the calculator
```
(Only the commits that touched that file. `--` means "what follows are file names".)

```powershell
git show --stat 2208313
```
```
 CalorieCalk/Program.cs                  | 55 ++++++++++++++++++++++++++++++---
 CalorieCalk/Views/Shared/_Layout.cshtml | 18 +++++++++--
 CalorieCalk/wwwroot/css/site.css        |  5 +++
 3 files changed, 71 insertions(+), 7 deletions(-)
```

```powershell
git blame -L 74,74 CalorieCalk/Program.cs
```
```
22083137 (Claude 2026-12-09 09:35:04 +0000 74)  for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
```
(`-L 74,74` = only line 74. Blame answers *"why is this line here?"*: look up the commit and read its message.)

### Writing good commit messages

The first line is a short summary in the present tense, saying **what changed and why it matters**. Compare:

- ✅ `Load CSS/JS however the site is started, and warn if they don't`
- ❌ `backround`, `test`, `fix`

In six months you'll be the one reading `git log`, trying to find when something broke.

---

## 8.3 Branches and pull requests: how my changes reached you

A **branch** is a separate line of commits. `master` is the main one, the version that works. Work happens on another
branch, so `master` is never half-finished.

What happened each time:

1. I committed on the branch `claude/funny-lovelace-cwxdv8` and ran `git push -u origin claude/funny-lovelace-cwxdv8`
   (`-u` = remember this link, so later a plain `git push` is enough).
2. I opened a **pull request** (PR): a request on GitHub saying *"please pull these commits into `master`"*. It
   shows the description, every changed line, and a **Merge** button.
3. **You** read it and clicked **Merge pull request**. GitHub created the merge commit on `master`.
4. In Visual Studio, on `master`, you clicked **Pull**, and the new code arrived on your PC.

Why not change `master` directly? The PR is a **checkpoint**: you see exactly what will change before it changes, and
on a team someone reviews it. If a PR is bad, `master` was never touched.

### "Cannot pull because there are uncommitted changes"

You saw this message in Visual Studio. Git refused, because pulling would overwrite files you had changed but not
committed. Three ways out:

| Choice | When | How |
|---|---|---|
| **Commit** your changes | You want to keep them | Git Changes → message → **Commit All**, then **Pull** |
| **Stash** them | Keep them for later, but get the new code now | Git Changes → **Stash ▾ → Stash All**, **Pull**, then (optionally) **Stash ▾ → Pop** |
| **Undo** them | They were experiments you don't need | Git Changes → right-click → **Undo Changes**, then **Pull** |

Files can also change without you noticing, for example when Visual Studio updates a settings file. If you get this
message and don't remember editing anything, look in the Git Changes window to see which file it is.

### Your practice workflow

```powershell
git switch master
```
```powershell
git pull
```
```powershell
git switch -c practice
```

Experiment freely. Commit whenever something works (`git add .` then `git commit -m "Add Next theme button"`), so
you can always go back to that point. When you're done:

```powershell
git switch master
```
```powershell
git branch -D practice
```

`-D` deletes the branch **and its commits**. Use `-d` (small d) if you want Git to refuse when the branch has
commits that aren't merged anywhere yet.

---

## 8.4 The `dotnet` command line

Visual Studio's ▶ button runs these commands for you. Knowing them helps when something goes wrong. Run them in the
**project** folder (Solution Explorer → right-click **CalorieCalk** → **Open in Terminal**):

| Command | Does |
|---|---|
| `dotnet build` | Compile. Shows the same errors as the Error List (`CS1002`, `RZ1034`, ...) |
| `dotnet run` | Build and start the site, using the first profile in `Properties/launchSettings.json` (`http://localhost:5280`) |
| `dotnet run --launch-profile https` | Start with the `https` profile (`https://localhost:7291`) |
| `dotnet run --urls http://localhost:5000` | Start on another address |
| `dotnet watch` | Start, and **rebuild and reload automatically** whenever you save a file |
| `dotnet clean` | Delete the build output (`bin`, `obj` contents). Try this when a build acts strangely |
| `Ctrl+C` | Stop a running site |

`dotnet watch` is the best way to do the experiments in this course: save a `.cs`, `.cshtml`, `.css` or `.js` file and
the browser updates by itself.

---

## 8.5 Debugging tools

### Visual Studio breakpoints (C#)

1. Open `HomeController.cs`, click in the grey margin left of line 18 (`return View();` in `Index`), or press **F9**.
   A red dot appears.
2. Start with **F5** (debugging), then open the home page. Visual Studio **stops on that line** before it runs.
3. Hover over variables to see their values, or look in the **Locals** window. **F10** = run one line, **F11** = step
   *into* a method, **F5** = carry on.

Good places to try: `FindContentRoot` (`Program.cs` line 61). Watch the `for` loop climb from `net8.0` to the
project folder with F10, hovering over `dir.FullName`.

### Browser DevTools (JavaScript, CSS, network)

Press **F12** in the browser.

| Tab | Use it to | In this project |
|---|---|---|
| **Console** | Read JavaScript errors (red) and run JavaScript | `SiteBackground.get()`, every experiment in lessons 3-7 |
| **Elements** | See the real HTML, and edit CSS live | Untick `isolation: isolate` (lesson 4) |
| **Network** | See every file and its **status code** | 404 for `site.css` was the "plain page" bug |
| **Sources** | Set breakpoints in JavaScript | Click line 59 of `calculator.js` |
| **Application** | Local Storage, cookies | `calorieCalk.background.v1` |

**Network tab tips:** tick **Disable cache** (while DevTools is open, every reload downloads fresh files). Status
**200** = OK, **304** = "you already have the latest copy", **302** = redirect (lesson 1, experiment 6), **404** = not
found, **500** = the server code crashed.

**JavaScript breakpoints:** in **Sources**, press Ctrl+P, type `calculator.js`, and click a line number. Or write
`debugger;` on its own line in the code. While DevTools is open, the browser stops there.

**`console.log`**, the simplest debugger of all:

```js
function calculate(v) {
    console.log('calculate got', v);
    ...
```

```
calculate got {age: 30, weight: 80, height: 180, gender: 'Male', activity: 1.375}
```

Also: `console.table(SiteBackground.PRESETS)` shows all the themes as a table, and `console.error('...')` prints in red.

### Reading a JavaScript error

If you mistype an id on line 72 of `calculator.js` (`$('calorieOutpt')`) and click Calculate, the Console says:

```
Uncaught TypeError: Cannot set properties of null (setting 'textContent')
    at show (calculator.js:72:39)
```

Read it as: *"on line 72, inside `show`, you tried to set `textContent` on something that is `null`"*.
`$('calorieOutpt')` found no element, so it returned `null`. Click `calculator.js:72` to jump to the line.
**`null` + "Cannot read/set properties" almost always means a wrong id, or a script running before the HTML exists.**

---

## 8.6 How each bug was actually found

These are the real stories of this project, including the mistake.

### Bug 1: the project didn't build (PR #1)

- **Symptom:** `backround.cshtml(151,2): error RZ1034: Found a malformed 'body' tag helper...`
- **Diagnosis:** the message gives the file and line. Line 151 was inside a **second complete HTML page** (with
  `<html>`, `<head>` and an unclosed `<body>`) pasted into a view. The page also had CSS `@keyframes` and JavaScript
  inside the view, where Razor treats `@` as C# (lesson 2.6).
- **Fix:** rewrite the view as only the middle part of the page, and move all CSS/JS into `wwwroot` files.
- **Lesson:** **read the error message first.** The file, the line and the code (`RZ1034`) are usually enough.

### Bug 2: "there is no background on the Background tab" (PR #2), where the first guess was wrong

- **Symptom (as described):** the Background tab showed no background.
- **What I did:** without seeing your screen, I guessed two causes: (1) the setting panels covered most of the
  background, and (2) the background **started paused when Windows has animations turned off**, which is common on
  school PCs. I fixed both: the open "stage" at the top of the page, more see-through panels, and no more automatic
  pause (lesson 5.5). I also made the background survive any page's own body colour (`isolation`, lesson 4.3), and
  rewrote the calculator (Bug 4).
- **What was really wrong:** your next screenshot showed the *whole site* without any styling, not just the
  background. That was Bug 3, and it had probably been the real cause all along. My changes were still
  improvements, but they didn't fix your problem.
- **Lesson:** **reproduce the problem before fixing it.** A guess can produce a "fix" that changes things without
  touching the real cause. A screenshot, the exact error text, or the Network tab is worth more than a long description.

### Bug 3: every page plain and unstyled (PR #3)

- **Symptom:** your screenshot showed black text on white, no menu bar and no calculator card.
- **Reasoning:** *the HTML arrives but no CSS does.* The HTML comes from the compiled views, and the CSS comes from
  `wwwroot`. So the server couldn't find `wwwroot`. The Network tab would show **404** for every `.css` and `.js` file.
- **Reproduce:** started the program from `bin\Debug\net8.0` instead of the project folder → exactly the same plain
  page, and the console said `Content root path: ...\bin\Debug\net8.0`.
- **Fix:** `FindContentRoot` and `UseStaticWebAssets` (lesson 1.4), then started it from `bin` again to **prove** it
  was fixed (`Content root path: ...\CalorieCalk`).
- **Prevent:** the red banner (lesson 2.3) and the warning in the console mean this problem can never be silent again.
- **Lesson:** **symptom → reason about which part failed → reproduce → fix → prove it → make it loud next time.**

### Bug 4: the calculator gave answers for empty boxes

The original calculator (in `Index.cshtml` before PR #2) had:

```js
const age = parseFloat(document.getElementById('age').value) || 25;
const weight = parseFloat(document.getElementById('weight').value) || 70;
const height = parseFloat(document.getElementById('height').value) || 175;
...
const dailyCalories = Math.round(bmr * 1.375);
```

- An empty box gives `parseFloat('')` → `NaN`, and `NaN || 25` → **25**. So with empty boxes it quietly calculated for a
  made-up 25-year-old, 70 kg, 175 cm person and showed it as *your* result. Typing `0` was silently replaced the same
  way (`0 || 25` → 25), and negative numbers were accepted.
- The activity level was always `1.375`.
- **Fix:** `readField` checks every value and marks bad ones red (lesson 3.3), and the activity select was added.
- **Lesson:** **a program that guesses quietly is worse than one that says "this is wrong".** Validate input and tell
  the user.

---

## 8.7 How everything was tested

Before every pull request, the site was built and driven by an automated browser, **Playwright**. A script opened
the pages, typed into the calculator, clicked theme cards and read the results. For this course, every experiment and
every number in these lessons was run that way.

You can do it too (optional: it needs **Node.js** from nodejs.org). In an empty folder:

```powershell
npm init -y
```
```powershell
npm install playwright
```
```powershell
npx playwright install chromium
```

Create `test-calculator.js`:

```js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  await page.goto('http://localhost:5280/');

  await page.fill('#age', '30');
  await page.fill('#weight', '80');
  await page.fill('#height', '180');
  await page.click('#calcBtn');

  const result = await page.textContent('#calorieOutput');
  console.log(result === '2,448' ? 'PASS' : 'FAIL', 'calories =', result);

  await browser.close();
})();
```

Start the site with the `http` profile (in Visual Studio, choose **http** in the dropdown next to ▶), then:

```powershell
node test-calculator.js
```

```
PASS calories = 2,448
```

`headless: false` lets you **watch** the browser do it. Change `DEFICIT` or the formula and run it again: the test
tells you immediately whether you broke the result. That's the point of tests. (If your PC shows numbers as `2 448`
or `2.448`, that's the language setting from lesson 3.3: change the `'2,448'` in the script to match.)

---

## 🧪 Try it

### Experiment 1: a full Git round trip

1. `git switch -c practice`
2. Add the **Next theme** button from lesson 7.
3. `git status` (red = changed, not staged) → `git add .` → `git status` again (green = staged).
4. `git commit -m "Add Next theme button"`
5. `git log --oneline -3`: your commit is on top.
6. Change something else, then `git diff` to see it, and `git restore <file>` to undo it.
7. `git switch master`: the Next theme button is **gone** (it lives on `practice`). `git switch practice`: it's back.

### Experiment 2: stop the C# code

Put a breakpoint on `return View();` in `HomeController.Background` (line 29), start with F5, and click **🎨 Background** in
the menu. Visual Studio stops. Look at the **Call Stack** window. Press F5 to continue.

### Experiment 3: stop the JavaScript

F12 → Sources → Ctrl+P → `calculator.js` → click line 62 (`const maintain = ...`). Calculate with 30 / Male / 80 / 180.
The page freezes and the debugger shows `bmr = 1780` and the whole `v` object. Press F10 to step to the next line and
watch `maintain` become `2447.5`. Press F8 to continue.

### Experiment 4: bug hunt

I've hidden one small mistake in each of these. Make the change, then find the problem using only the tools from this
lesson (don't look at the answer straight away):

1. `calculator.js` line 60: change `'Male'` to `'male'`.
   <details><summary>What happens and why</summary>

   30 / Male / 80 / 180 now shows BMR **1,614** instead of 1,780 (keep: 2,219). Every man gets the women's formula,
   because `'Male' === 'male'` is `false` (comparisons are case-sensitive). No error appears, which makes this the
   hardest kind of bug: only a known correct answer (the test table in lesson 3) catches it.

   </details>
2. `calculator.js` line 72: change `calorieOutput` to `calorieOutpt`.
   <details><summary>What happens and why</summary>

   Nothing appears when you click Calculate. The Console shows `TypeError: Cannot set properties of null (setting 'textContent') at show (calculator.js:72:39)`.

   </details>
3. `_Layout.cshtml` line 13: change `background.js` to `backgroud.js`.
   <details><summary>What happens and why</summary>

   The background shows the default purple from the CSS, but it **doesn't move** and your saved settings don't apply.
   The CSS loaded, but the engine didn't. Network: `backgroud.js` → **404**. On the Background page the theme grid is
   **empty** and the controls do nothing, because `background-settings.js` finds no `window.SiteBackground` and stops
   at its line 10.

   </details>

---

## Where to go next

You now know every part of this project. Ideas to practise with, from easier to harder:

1. A new theme, a new particle emoji, a new activity level (lessons 3, 5, 6).
2. A dark/light switch for the calculator card, using a class on `<body>` like peek mode (lessons 4, 7).
3. A "history" list under the calculator that remembers your last 5 results in `localStorage` (lessons 3, 5).
4. Move the BMR formula to the server: send the form to a controller action and return JSON, like lesson 1's
   experiment 4, using `fetch('/Home/Bmr?age=30&...')` in JavaScript.
5. Share themes: export a theme as JSON text the user can copy, and an "import" box that reads it. Remember to
   run it through `sanitize`!

Good luck, and remember the most useful habit from this course: **change one thing, check the result, and read
the error message.**

**Back to the [start page](README.md)**
