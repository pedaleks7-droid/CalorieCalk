# Learn how CalorieCalk works

This folder is a step-by-step course about **this exact project**: the calorie calculator, the animated
background, the Background page, and the bugs we found and fixed along the way.

Every lesson:

1. shows the **real lines** from the project (with file name and line numbers),
2. explains **what each line does** and **why it was written that way**,
3. lists **similar commands** you can use for the same kind of job,
4. ends with **🧪 Try it** experiments you can do in the code, with the exact result you should see.

All the experiments were tested on a copy of this project before being written here.

> **Line numbers** match the code on `master` when this course was written (commit `200d196`).
> When you start changing files, lines move. In Visual Studio press **Ctrl+G** to jump to a line,
> or **Ctrl+F** and search for a piece of the code shown in the lesson.

---

## The lessons

| # | Lesson | You will learn |
|---|--------|----------------|
| 1 | [How the site runs](01-how-the-site-runs.md) | `Program.cs`, the request pipeline, routing, controllers, static files, and why the site once showed up with no styling |
| 2 | [Razor views and the layout](02-razor-views-and-layout.md) | `.cshtml` files, `@` syntax, the shared layout, sections, tag helpers, and the two Razor errors that broke the build |
| 3 | [The calorie calculator](03-calculator.md) | HTML forms, Bootstrap, JavaScript events, validation, the Mifflin-St Jeor formula |
| 4 | [CSS behind the background](04-css-for-the-background.md) | CSS variables, gradients, `position: fixed`, `z-index`, stacking contexts, glass panels, transitions |
| 5 | [The background engine](05-background-engine.md) | `background.js`: saving settings, colour maths, the Web Animations API, syncing tabs, the public API |
| 6 | [Particles on a canvas](06-particles.md) | `<canvas>`, the animation loop, movement maths, mouse interaction |
| 7 | [The Background page](07-background-page.md) | Building UI from data, the "one source of truth" pattern, event wiring |
| 8 | [Git and debugging](08-git-and-debugging.md) | The Git commands we used, pull requests, how each bug was found, browser DevTools |

Do them in order the first time: each lesson uses ideas from the ones before it.

---

## The whole project on one page

```
CalorieCalk/
├── Program.cs                     ← starts the web server, decides how requests are handled     (lesson 1)
├── Controllers/
│   └── HomeController.cs          ← one method ("action") per page: Index, Background, Privacy   (lesson 1)
├── Views/
│   ├── _ViewStart.cshtml          ← "every page uses _Layout"                                     (lesson 2)
│   ├── _ViewImports.cshtml        ← turns on tag helpers (asp-action, asp-append-version, ...)    (lesson 2)
│   ├── Shared/_Layout.cshtml      ← the frame around every page: menu, footer, background layers  (lesson 2)
│   └── Home/
│       ├── Index.cshtml           ← the calculator page                                           (lesson 3)
│       ├── Background.cshtml      ← the Background settings page                                  (lesson 7)
│       └── Privacy.cshtml
└── wwwroot/                       ← files sent to the browser exactly as they are
    ├── css/site.css               ← general styles + calculator styles                            (lessons 3, 4)
    ├── css/background.css         ← background layers, glass panels, Background page styles       (lesson 4)
    ├── js/calculator.js           ← calculator logic                                              (lesson 3)
    ├── js/background.js           ← the background engine, runs on EVERY page                     (lessons 5, 6)
    ├── js/background-settings.js  ← connects the Background page controls to the engine          (lesson 7)
    └── lib/                       ← Bootstrap and jQuery (ready-made libraries)
```

## What happens when you open a page

This is the most important picture in the whole course. Come back to it whenever you feel lost.

```
 1. Browser asks for          https://localhost:7291/Home/Background
                                          │
 2. Program.cs pipeline       HTTPS redirect → is it a file in wwwroot? (no) → routing
                                          │
 3. Routing                   "/Home/Background" → HomeController.Background()
                                          │
 4. The action                return View();   → Views/Home/Background.cshtml
                                          │       placed inside Views/Shared/_Layout.cshtml
                                          │
 5. Razor runs on the SERVER  all the @... C# code is executed, the result is plain HTML
                                          │
 6. Browser receives HTML     and finds <link href="/css/background.css"> and <script src="/js/background.js">
                                          │
 7. Browser asks for each     /css/background.css, /js/background.js, ...  → answered from wwwroot
    file it needs                         │       (this is the step that failed when everything looked plain)
                                          │
 8. JavaScript runs in the    background.js reads your saved settings, sets the colours,
    BROWSER                   starts the animations; calculator.js waits for you to press Calculate
```

Two kinds of code live in this project:

| | Runs on the **server** (your PC acting as a web server) | Runs in the **browser** |
|---|---|---|
| Languages | C# (`.cs`) and Razor (`.cshtml`) | JavaScript (`.js`), CSS (`.css`), HTML |
| When | Before the page is sent | After the page arrives |
| Can it see what the user types? | Only if the page sends it to the server | Yes, immediately |
| Examples here | `Program.cs`, `HomeController.cs`, `_Layout.cshtml` | `calculator.js`, `background.js`, `background.css` |

The calculator and the background run **entirely in the browser**. The server only sends the files.

---

## How to experiment safely

### 1. Make a practice branch first

That way you can break anything and get back to the working version in one click.

- **Visual Studio:** menu **Git → New Branch…**, name it `practice`, tick **Checkout branch**, click **Create**.
- **Terminal** (in Visual Studio: **View → Terminal**):

```powershell
git switch -c practice
```

To throw all your experiments away later and go back to the working site:

```powershell
git switch master
```

```powershell
git branch -D practice
```

(Lesson 8 explains these commands in detail.)

### 2. Know what needs a restart

| You changed… | What to do to see it |
|---|---|
| A `.css` or `.js` file in `wwwroot` | Save, then reload the browser with **Ctrl+F5** (reload without the cache) |
| A `.cshtml` view | Save, then click **Hot Reload** (🔥) in Visual Studio, or stop and start the site |
| A `.cs` file (C#) | Hot Reload works for small changes; otherwise stop (**Shift+F5**) and start again (**F5**) |

> Careful: **Ctrl+F5 in Visual Studio** means "start without debugging".
> **Ctrl+F5 in the browser** means "reload and ignore the cache". Both are useful, but they're different.

### 3. Open the browser's developer tools: F12

You'll use them in almost every lesson:

- **Console**: see JavaScript errors, and type JavaScript that runs on the page right now.
- **Elements**: see the real HTML, click an element, and change its CSS live.
- **Network**: see every file the page asked for, and whether it loaded (200) or failed (404).
- **Application → Local Storage**: see the settings the background saved.

Lesson 8 has a full DevTools guide.

### 4. Undo one file

If one file is broken and you just want it back as it was:

- **Visual Studio:** **Git Changes** window → right-click the file → **Undo Changes**.
- **Terminal**, in the solution folder (the one that contains `CalorieCalk.sln`):

```powershell
git restore CalorieCalk/wwwroot/js/calculator.js
```

---

Ready? Start with **[Lesson 1: How the site runs](01-how-the-site-runs.md)**.
