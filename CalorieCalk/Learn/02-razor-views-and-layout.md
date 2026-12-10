# Lesson 2: Razor views and the layout

**Files in this lesson:** `Views/_ViewStart.cshtml`, `Views/_ViewImports.cshtml`, `Views/Shared/_Layout.cshtml`,
`Views/Home/Index.cshtml`, `Views/Home/Background.cshtml`

In lesson 1 an action ended with `return View();`. This lesson is about what happens next: how a `.cshtml` file
becomes the HTML your browser receives.

---

## 2.1 What Razor is

A `.cshtml` file is **HTML with C# mixed in**. The `@` sign switches from HTML to C#.

```cshtml
<title>@ViewData["Title"] - CalorieCalk</title>
```

becomes, for the calculator page:

```html
<title>Calorie Calculator - CalorieCalk</title>
```

Three things to remember:

1. **Razor runs on the server, before the page is sent.** The browser never sees `@...`, only the result.
   (Right-click a page → **View page source** to see exactly what the browser got.)
2. **Every `.cshtml` file is turned into a C# class when you build.** That's why a mistake in a view can give a
   C# error such as `CS0103` (section 2.8).
3. **Razor can't see what the user is doing.** By the time the user clicks anything, Razor has already finished.
   Clicks, typing and animations are JavaScript's job (lessons 3-7).

---

## 2.2 Two small files that affect every view

### `Views/_ViewStart.cshtml`

```cshtml
1  @{
2      Layout = "_Layout";
3  }
```

This runs **before every view** in the `Views` folder, and says *"put this page inside `_Layout.cshtml`"*.
That one line is why every page gets the menu, the footer and **the animated background**: they're all in the
layout. When you asked for the background to be "universal", this is the mechanism that made it so.

> A single view can opt out with `@{ Layout = null; }` (no layout), or pick another one with `@{ Layout = "_OtherLayout"; }`.

### `Views/_ViewImports.cshtml`

```cshtml
1  @using CalorieCalk
2  @using CalorieCalk.Models
3  @addTagHelper *, Microsoft.AspNetCore.Mvc.TagHelpers
```

- Lines 1-2: `using` lines shared by all views, so a view can write `ErrorViewModel` instead of `CalorieCalk.Models.ErrorViewModel`.
- Line 3: switches on **tag helpers** (section 2.4). Without this line, `asp-action="Privacy"` would be sent to the
  browser as a meaningless attribute and the link wouldn't work.

---

## 2.3 The layout, top to bottom: `Views/Shared/_Layout.cshtml`

### Line 1: ask for a service

```cshtml
1  @inject Microsoft.AspNetCore.Hosting.IWebHostEnvironment Env
```

`@inject` is dependency injection (lesson 1.5) for views: *"give me the `IWebHostEnvironment` service and call it
`Env`"*. We need it for the warning banner (lines 22-25), to know whether `wwwroot` was found.

### Lines 4-14: the `<head>`

```cshtml
7   <title>@ViewData["Title"] - CalorieCalk</title>
8   <link rel="stylesheet" href="~/lib/bootstrap/dist/css/bootstrap.min.css" />
9   <link rel="stylesheet" href="~/css/site.css" asp-append-version="true" />
10  <link rel="stylesheet" href="~/CalorieCalk.styles.css" asp-append-version="true" />
11  <link rel="stylesheet" href="~/css/background.css" asp-append-version="true" />
12  <!-- Loaded in <head> on purpose: applies the saved background before the page is drawn -->
13  <script src="~/js/background.js" asp-append-version="true"></script>
```

- **Line 7, `ViewData["Title"]`:** `ViewData` is a dictionary (a list of *name → value* pairs) that the view and the layout share.
  `Index.cshtml` line 2 sets `ViewData["Title"] = "Calorie Calculator"`, and the layout reads it here. This works
  because **the page's view runs first and the layout runs after it.**
- **`~/`** means "the root of the site" → `/`. So `~/css/site.css` becomes `/css/site.css`, which `UseStaticFiles`
  maps to `wwwroot\css\site.css`.
- **`asp-append-version="true"`** adds a fingerprint of the file's contents to the address. View the page source and
  you'll see something like:
  ```html
  <link rel="stylesheet" href="/css/site.css?v=Vbi_VENx7FRKDhPQWqMWIhzUhX6ifk4KfFnt2biDknY" />
  ```
  Browsers keep CSS and JS files in a **cache** so they don't have to download them again. The problem: after you
  change `site.css`, the browser might keep using the old copy. The `?v=` part changes whenever the file
  changes, so the browser sees a "new" address and downloads it again.
- **The order of the CSS files matters.** If two files set the same thing, the **later** file wins. Bootstrap
  comes first, then our files, so ours can override Bootstrap. `background.css` is last because it overrides
  some things in the files before it (for example, it makes the `body` background transparent).
- **Line 13, a script in the `<head>`:** scripts are normally placed at the end of the `<body>` (lines 68-70)
  so the page can appear before they run. `background.js` is loaded early **on purpose**: it reads your saved
  colours and sets them *before* the page is painted. If it ran at the end, you'd see a purple flash on every page
  before your own theme appeared. Lesson 5 shows how it then waits for the page to finish loading.

### Lines 16-27: the "files didn't load" banner

```cshtml
20  <div id="assets-missing" role="alert" style="background:#b00020; color:#fff; padding:12px 16px; font:16px/1.5 'Segoe UI', Arial, sans-serif;">
21      <strong>&#9888; The site's design files (CSS and JavaScript) did not load, so this page looks plain.</strong><br />
22      @if (Env.WebRootPath is null)
23      {
24          <span>The server could not find the <code style="color:#fff">wwwroot</code> folder in <code style="color:#fff">@Env.ContentRootPath</code>.</span><br />
25      }
26      Stop the site and start it again from Visual Studio with the green &#9654; button, then press Ctrl+F5 in the browser.
27  </div>
```

and at the end of `wwwroot/css/site.css`:

```css
104  /* The red "design files did not load" warning in _Layout: hidden whenever this file loads. */
105  #assets-missing {
106    display: none !important;
107  }
```

**The trick:** the banner is **visible by default**. Its red style is written *inline* (`style="..."`), so it needs
no CSS file. The only thing that hides it is `site.css`. So:

- `site.css` loads → the banner is hidden. You never see it.
- `site.css` fails to load → nothing hides the banner → it tells you what went wrong.

This kind of check can't fail silently: the banner shows up exactly when the CSS is broken.

- `@if (...) { ... }` is a C# `if` inside HTML. The HTML inside the braces is only output when the condition is true.
- `@Env.ContentRootPath` writes the folder path into the page.
- `&#9888;` is an **HTML entity**: a way to write a character by its number (⚠). `&#9654;` is ▶, `&copy;` is ©.
- `role="alert"` makes screen readers announce it.
- `!important` (in the CSS) beats any other rule, even an inline `style="..."`. That's needed here, because inline
  styles normally win over CSS files.

### Lines 29-31: the background layers

```cshtml
30  <div id="site-bg" aria-hidden="true"></div>
31  <canvas id="site-particles" aria-hidden="true" style="position:fixed; top:0; left:0; pointer-events:none;"></canvas>
```

Two empty elements that sit **behind** the whole page. `#site-bg` is the moving gradient (lesson 4) and the
`<canvas>` draws the particles (lesson 6). They're in the layout, so every page has them.
`aria-hidden="true"` tells screen readers to ignore them, because they're only decoration.

### Lines 33-56: the menu

```cshtml
47  <a class="nav-link text-dark" asp-area="" asp-controller="Home" asp-action="Background">🎨 Background</a>
```

becomes

```html
<a class="nav-link text-dark" href="/Home/Background">🎨 Background</a>
```

`asp-controller` and `asp-action` are **tag helper attributes** (section 2.4). They ask the routing system from
lesson 1 for the right address. The classes (`navbar`, `navbar-expand-sm`, `nav-link`, ...) are **Bootstrap**
classes: Bootstrap's CSS already knows how to style them, and `navbar-toggler` (lines 37-40) is the ☰ button
that appears on narrow screens. `site-navbar` (line 34) is our own class, which makes the menu semi-transparent
(lesson 4).

### Lines 57-61: where the page goes

```cshtml
57  <div class="container">
58      <main role="main" class="pb-3">
59          @RenderBody()
60      </main>
61  </div>
```

**`@RenderBody()` is the hole in the layout where the page's own view is placed.** For `/` it's the HTML of
`Index.cshtml`, and for `/Home/Background` it's `Background.cshtml`. A layout must call `RenderBody()` exactly once.

### Lines 68-71: scripts, and the `Scripts` section

```cshtml
68  <script src="~/lib/jquery/dist/jquery.min.js"></script>
69  <script src="~/lib/bootstrap/dist/js/bootstrap.bundle.min.js"></script>
70  <script src="~/js/site.js" asp-append-version="true"></script>
71  @await RenderSectionAsync("Scripts", required: false)
```

- Scripts at the **end** of `<body>`: by the time they run, all the HTML above them already exists, so they can
  find elements like `#calcForm`.
- **Line 71** is a second, *named* hole. A view can fill it with `@section Scripts { ... }`.
  `required: false` means a page doesn't have to.
  The calculator page fills it (`Index.cshtml` lines 99-101):
  ```cshtml
  99   @section Scripts {
  100      <script src="~/js/calculator.js" asp-append-version="true"></script>
  101  }
  ```
  and so does the Background page (`Background.cshtml` lines 199-201) with `background-settings.js`.
  **Why:** `calculator.js` is only needed on the calculator page. Putting it in the layout would load it on every
  page for nothing. And because the section is output **after** Bootstrap and jQuery, page scripts can use them.
- `await` is needed because `RenderSectionAsync` is *asynchronous* (it returns a task that finishes later).

---

## 2.4 Tag helpers

A **tag helper** is C# code that runs on an HTML tag on the server and changes it. They're switched on by
`_ViewImports.cshtml` line 3. The ones in this project:

| You write | The browser gets | Used in |
|---|---|---|
| `<a asp-controller="Home" asp-action="Privacy">` | `<a href="/Home/Privacy">` | menu, footer |
| `<a asp-controller="Home" asp-action="Index">` | `<a href="/">` (shortest address, because of the route defaults) | menu |
| `<link href="~/css/site.css" asp-append-version="true">` | `<link href="/css/site.css?v=Vbi_...">` | head |
| `<script src="~/js/x.js" asp-append-version="true">` | `<script src="/js/x.js?v=...">` | head, sections |

Others you'll meet in bigger projects:

```cshtml
<a asp-action="Square" asp-route-id="7">7²</a>                   → <a href="/Home/Square/7">
<a asp-action="Hello" asp-route-name="Sam">Hi</a>                → <a href="/Home/Hello?name=Sam">
<form asp-action="Save" method="post">                           → form that posts to /Home/Save (+ a security token)
<input asp-for="Age" />                                          → input linked to the Age property of the @model
<partial name="_Menu" />                                          → inserts Views/Shared/_Menu.cshtml here
<environment include="Development">...</environment>             → only output while developing
```

⚠ **A tag helper doesn't check whether the action exists.** `asp-action="Abuot"` (a typo) happily produces
`href="/Home/Abuot"`, which builds fine and gives a **404** when clicked.

---

## 2.5 Razor syntax, with examples that were tested

| Syntax | Example | Output |
|---|---|---|
| `@expression` | `<p>@DateTime.Now.Year</p>` | `<p>2026</p>` |
| `@(expression)`: use brackets for maths or anything with spaces | `<p>2 + 2 = @(2 + 2)</p>` | `<p>2 + 2 = 4</p>` |
| `@{ ... }`: a block of C# code, outputs nothing by itself | `@{ var hour = DateTime.Now.Hour; }` | (nothing) |
| `@if / else` | `@if (hour < 12) { <text>Good morning</text> } else { <text>Good afternoon</text> }` | `Good morning` |
| `@foreach` | `@foreach (var f in features) { <li>@f</li> }` | one `<li>` per item |
| `@for` | `@for (var i = 1; i <= 3; i++) { <span>@i</span> }` | `<span>1</span> <span>2</span> <span>3</span>` |
| `<text>`: plain text inside code, without an HTML tag around it | see `@if` above | `Good morning` |
| `@* ... *@`: Razor comment | `@* note to self *@` | **nothing**: not even in View Source |
| `<!-- ... -->`: HTML comment | `<!-- note -->` | sent to the browser, visible in View Source |
| `@@`: a real `@` character | `@@keyframes` | `@keyframes` |
| `@ViewData["X"]` | see the layout's title | the value |
| `@model Type` / `@Model.X` | `Error.cshtml` line 1, line 9 | data passed with `View(model)` |
| `@section Name { ... }` | `Index.cshtml` line 99 | fills `RenderSectionAsync("Name")` |
| `@inject Type Name` | `_Layout.cshtml` line 1 | gives the view a service |

Razor is clever about e-mail addresses: `team@calcalk.com` is output as normal text (it sees letters on both sides
of the `@`). It's **not** clever about CSS `@keyframes` or `@media`, which is section 2.8.

### Razor protects you: HTML encoding

```cshtml
<p>@("<b>bold?</b>")</p>
<p>@Html.Raw("<b>bold!</b>")</p>
```

gives

```html
<p>&lt;b&gt;bold?&lt;/b&gt;</p>        ← the browser shows the text  <b>bold?</b>  literally
<p><b>bold!</b></p>                    ← the browser shows  bold!  in bold
```

Normally `@` **encodes** text: `<` becomes `&lt;` and so on, so text can never turn into HTML tags. That's what
stops a user from typing `<script>...</script>` into a form and getting it run on everyone's page (an attack called
**XSS**, *cross-site scripting*). `Html.Raw` switches that protection off. Only use it for HTML you wrote yourself.
JavaScript has the same choice between `textContent` and `innerHTML` (lesson 7).

### What are the `b-fnqq8i9g93` attributes in View Source?

You'll see tags like `<span b-fnqq8i9g93>`. That's **CSS isolation**: the rules in `_Layout.cshtml.css` are
rewritten to only match tags that carry this attribute, so they can't affect any other view. The combined
result is the `CalorieCalk.styles.css` file from lesson 1.3, step 2.

---

## 2.6 The Razor errors that broke this project

### The original build error: RZ1034

When we started, the project didn't build at all:

```
backround.cshtml(151,2): error RZ1034: Found a malformed 'body' tag helper. Tag helpers must have a start and end tag or be self closing.
```

The old `backround.cshtml` contained a **whole second HTML page** (`<!DOCTYPE html>`, `<html>`, `<head>`, `<body>`)
inside a view that was already placed inside `_Layout`'s `<body>`, and its `<body>` was never closed. Razor
treats `<body>` as a tag helper and insists that it is opened and closed properly, so it refused to build.

How to read the error: `(151,2)` = **line 151, column 2**. `RZ` = a **R**a**z**or error. `CS` = a **C#** error.
Double-click the error in Visual Studio's *Error List* to jump to that spot.

**The rule it teaches:** a view is **only the middle part** of a page. No `<html>`, `<head>` or `<body>` tags.
The layout already has them. The rewritten `Background.cshtml` starts with `@{ ViewData["Title"] = ...; }` and
then normal content.

### The `@keyframes` trap: CS0103

CSS animations are written as `@keyframes name { ... }`. If you write that in a `<style>` block **inside a
`.cshtml` file**:

```
About.cshtml(19,7): error CS0103: The name 'keyframes' does not exist in the current context
```

Razor saw `@keyframes`, thought "a C# variable called `keyframes`", and couldn't find one.

Fixes:
1. Write `@@keyframes`. `@@` outputs a single `@`.
2. **Better:** put CSS in a `.css` file in `wwwroot/css`. That's why all the background animations live in
   `background.css` and `background.js`, and not in the view. `.css` files aren't processed by Razor, so `@` is
   just `@` there.

---

## 🧪 Try it

### Experiment 1: add an About page (controller + view + menu link)

**Step 1.** In `HomeController.cs`, under `Privacy`:

```csharp
public IActionResult About()
{
    ViewData["Today"] = DateTime.Now.ToString("dd MMMM yyyy");
    return View();
}
```

`ToString("dd MMMM yyyy")` formats the date as `10 December 2026`. Other formats you could try: `"dd/MM/yyyy"`, `"dddd"`
(day name), `"HH:mm"` (24-hour time).

**Step 2.** Right-click the `Views/Home` folder → **Add → View… → Razor View - Empty**, and name it `About.cshtml`.
Put this in it:

```cshtml
@{
    ViewData["Title"] = "About";
    var features = new[] { "Calorie calculator", "Animated background", "Saved themes" };
}

<div class="glass-card p-4 my-4 mx-auto" style="max-width: 720px;">
    <h1>@ViewData["Title"]</h1>
    <p>Today is @ViewData["Today"].</p>
    <p>2 + 2 = @(2 + 2)</p>
    <ul>
        @foreach (var feature in features)
        {
            <li>@feature</li>
        }
    </ul>
</div>
```

`glass-card` is a class from `background.css` (lesson 4) that gives the frosted-glass panel.

**Step 3.** In `_Layout.cshtml`, after the Privacy menu item (after line 51):

```cshtml
<li class="nav-item">
    <a class="nav-link text-dark" asp-area="" asp-controller="Home" asp-action="About">About</a>
</li>
```

**Result:** an **About** link in the menu. The page shows today's date, `2 + 2 = 4` and a list of three
features, with the animated background behind it, without writing any background code. That's the layout at work.

<details><summary>Challenge: count the features</summary>

Add `<p>This site has @features.Length features.</p>`. Arrays have `.Length`. A `List<string>` would use `.Count`.
</details>

### Experiment 2: see HTML encoding with your own eyes

Add both lines from section 2.5 to your About page and compare what the browser shows. Then right-click →
**View page source** and find them.

### Experiment 3: fill the Scripts section from another page

At the bottom of `Privacy.cshtml`, add:

```cshtml
@section Scripts {
    <script>console.log('Hello from the Privacy page');</script>
}
```

Open Privacy, then F12 → **Console**: `Hello from the Privacy page`. Other pages don't print it.

### Experiment 4: make the section required

In `_Layout.cshtml` line 71, change `required: false` to `required: true`. Open your About page (it has no
`Scripts` section):

```
InvalidOperationException: The layout page '/Views/Shared/_Layout.cshtml' cannot find the section 'Scripts' in the content page '/Views/Home/About.cshtml'.
```

Privacy (if you did experiment 3), the calculator and Background still work, because they have the section. Change it back.

### Experiment 5: see the warning banner

In `_Layout.cshtml` line 9, change `~/css/site.css` to `~/css/sitee.css` (a file that doesn't exist).
Reload. You get:

- the **red banner** at the top, because nothing hides it any more,
- F12 → Network: `sitee.css` → **404**,
- the calculator card is now transparent (its styles are in `site.css`),
- **but the background still moves**, because `background.css` and `background.js` loaded fine. Each file does its
  own job, so you can tell which one is missing.

The line about `wwwroot` doesn't appear, because `Env.WebRootPath` isn't `null` this time: the folder exists, and
only one file is missing. Change it back.

### Experiment 6: break it on purpose, then read the error

Make **one** change at a time, build (Ctrl+Shift+B), read the message, then undo it.
Learning to read these messages is the most useful skill in this lesson.

| Change | When it fails | Message |
|---|---|---|
| In a view, write `<style> @keyframes spin { } </style>` | **Build** | `error CS0103: The name 'keyframes' does not exist in the current context` |
| Now change it to `@@keyframes` | ✅ builds | |
| In a view, add `<body>` without `</body>` | **Build** | `error RZ1034: Found a malformed 'body' tag helper. Tag helpers must have a start and end tag or be self closing.` |
| In a view, write `team@calcalk.com` | ✅ builds | (Razor recognises an e-mail address) |
| In `HomeController.cs`, delete a `;` | **Build** | `error CS1002: ; expected` |
| Rename `About.cshtml` to `Abuot.cshtml` | **Open the page** | `InvalidOperationException: The view 'About' was not found. The following locations were searched: /Views/Home/About.cshtml /Views/Shared/About.cshtml` |
| In the menu, write `asp-action="Abuot"` | **Click the link** | 404 (the link is `/Home/Abuot`) |

The pattern: **build errors** (C#, Razor syntax) show up in the *Error List* before the site starts. **Runtime
errors** (a missing view, a bad link) only show up when that page is opened. Always click through your pages after a change.

---

## Cheat sheet

```
_ViewStart.cshtml    Layout = "_Layout"  → every page gets the menu, footer and background
_Layout.cshtml       @RenderBody() = the page,  @RenderSectionAsync("Scripts") = the page's scripts
ViewData["Title"]    set in the view, read in the layout (the view runs first)
~/                   site root;   asp-append-version = cache-busting ?v=
@x  @(a+b)  @{ }  @if  @foreach  @* *@  @@
@ encodes HTML (safe);  Html.Raw does not (careful)
A view never has <html>, <head> or <body>
```

**Next: [Lesson 3: The calorie calculator](03-calculator.md)**
