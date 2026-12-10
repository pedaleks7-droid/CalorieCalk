# Lesson 1: How the site runs

**Files in this lesson:** `CalorieCalk.csproj`, `Program.cs`, `Controllers/HomeController.cs`

By the end you will know what happens from the moment you press ▶ in Visual Studio until a page appears,
and you will add your own pages to the controller.

---

## 1.1 The big idea: MVC

ASP.NET Core **MVC** splits a website into three jobs:

| Letter | Job | In this project |
|---|---|---|
| **M**odel | The data a page shows | `Models/ErrorViewModel.cs` (only used by the error page) |
| **V**iew | What the page looks like (HTML + a little C#) | `Views/Home/Index.cshtml`, `Background.cshtml`, ... |
| **C**ontroller | Decides **which** view to show for a URL, and gives it data | `Controllers/HomeController.cs` |

Why split it up? Each file has one job, so when something is wrong you know where to look.
"The page looks wrong" → the view. "The wrong page opens" → the controller or the routing.

---

## 1.2 The project file: `CalorieCalk.csproj`

```xml
1  <Project Sdk="Microsoft.NET.Sdk.Web">
3    <PropertyGroup>
4      <TargetFramework>net8.0</TargetFramework>
5      <Nullable>enable</Nullable>
6      <ImplicitUsings>enable</ImplicitUsings>
7    </PropertyGroup>
9  </Project>
```

| Line | Meaning |
|---|---|
| 1 | `Sdk="Microsoft.NET.Sdk.Web"`: "this is a **web** project". It brings in the web server (Kestrel), MVC, Razor, and the rule that `wwwroot` holds the public files. |
| 4 | Build for **.NET 8**. |
| 5 | **Nullable reference types** on: C# warns you when something might be `null`. That's why you'll see `string?` (lesson 1.4): the `?` says "this is allowed to be null". |
| 6 | **Implicit usings** on: common `using` lines (`System`, `System.IO`, `System.Linq`, ...) are added for you. That's why `Program.cs` has no `using` lines at the top, but can still use `Directory`, `Path` and `.Any(...)`. |

> **Similar:** a console app uses `Sdk="Microsoft.NET.Sdk"`, and a class library uses the same SDK with no `Main`.
> NuGet packages you add appear here as `<PackageReference Include="..." Version="..." />`.

---

## 1.3 `Program.cs`, step by step

`Program.cs` is the **first code that runs**. Its job is to set up the web server and then wait for requests.

### Step 1: create a *builder* (lines 7-11)

```csharp
7   var builder = WebApplication.CreateBuilder(new WebApplicationOptions
8   {
9       Args = args,
10      ContentRootPath = FindContentRoot(args)
11  });
```

- A **builder** collects settings *before* the app exists. Think of it as filling in an order form before the
  factory builds the product.
- `args` are command-line arguments (for example `--urls http://localhost:5000`). We pass them on so they still work.
- `ContentRootPath` tells the server **which folder is "the project folder"**. Everything else (`wwwroot`,
  `Views`, `appsettings.json`) is looked up inside that folder. `FindContentRoot` is our own method. It is the fix
  for the "page looks plain" bug, and section 1.4 explains it.

> **Before the fix** the template's line was just `var builder = WebApplication.CreateBuilder(args);`.
> That still works, but it uses **the folder you started the program from** as the content root.

`new WebApplicationOptions { Args = args, ... }` is an **object initializer**: create an object and set some of its
properties in one go. Similar:

```csharp
var person = new Person { Name = "Sam", Age = 16 };
```

### Step 2: static web assets (line 15)

```csharp
15  builder.WebHost.UseStaticWebAssets();
```

During development some files are **not in `wwwroot`**. The main one here is `CalorieCalk.styles.css`. It is built
automatically from `Views/Shared/_Layout.cshtml.css` (this is called *CSS isolation*: CSS that only applies to one
view) and lives in the `obj` folder. When you build, .NET writes a small "map" file,
`bin\Debug\net8.0\CalorieCalk.staticwebassets.runtime.json`, which says *"these files are really in
`...\CalorieCalk\wwwroot\` and `...\obj\...\scopedcss\bundle\`"*. This line tells the server to read that map.

Visual Studio turns this on automatically for the *Development* environment. We call it ourselves so it also works
when the program is started another way (lesson 1.4, experiment 7).

### Step 3: register services (line 18)

```csharp
18  builder.Services.AddControllersWithViews();
```

A **service** is a ready-made object the framework can hand to your code when it needs one. This line registers
everything MVC needs: controllers, Razor views, tag helpers, model binding...

> **Similar:**
> `AddControllers()` = controllers only, no views (for a JSON API).
> `AddRazorPages()` = the "Razor Pages" style, where a page has no separate controller.
> `AddSession()`, `AddDbContext<...>()` = other services you add when you need sessions or a database.

### Step 4: build the app, and warn if `wwwroot` is missing (lines 20-27)

```csharp
20  var app = builder.Build();
21
22  if (app.Environment.WebRootPath is null)
23  {
24      app.Logger.LogWarning(
25          "Could not find the wwwroot folder in {ContentRoot}. Pages will load without CSS and JavaScript.",
26          app.Environment.ContentRootPath);
27  }
```

- Line 20: the order form is complete, so now the real `app` is built. After this you can't add services any more.
- `app.Environment` describes where the app runs:
  - `ContentRootPath`: the project folder (step 1).
  - `WebRootPath`: the full path of `wwwroot`. **If that folder doesn't exist, this is `null`.** That's exactly what
    happened in the bug, so we check for it.
- `is null` is the modern C# way to write `== null`.
- `LogWarning(...)`: prints a yellow `warn:` line in the console window. `{ContentRoot}` is a *placeholder*: the
  logger fills it with the next argument, `app.Environment.ContentRootPath`.

  > **Similar:** `LogInformation`, `LogError`, `LogDebug`. Same idea, different importance level.

### Step 5: the request pipeline (lines 29-46)

Every request (every page, every CSS file, every picture) goes **through these lines in order**, like a parcel
on a conveyor belt. Each `app.Use...` adds a station, called **middleware**:

```csharp
30  if (!app.Environment.IsDevelopment())
31  {
32      app.UseExceptionHandler("/Home/Error");
34      app.UseHsts();
35  }
36
37  app.UseHttpsRedirection();
38  app.UseStaticFiles();
39
40  app.UseRouting();
41
42  app.UseAuthorization();
43
44  app.MapControllerRoute(
45      name: "default",
46      pattern: "{controller=Home}/{action=Index}/{id?}");
```

| Line | Station | What it does with the request |
|---|---|---|
| 30-35 | Only when **not** developing | `UseExceptionHandler`: if the code crashes, show the friendly `/Home/Error` page instead of the technical one. `UseHsts`: tells browsers "always use HTTPS for this site". While developing you get the detailed error page instead, which is what you want. |
| 37 | `UseHttpsRedirection` | `http://...` → sends the browser to `https://...` |
| 38 | `UseStaticFiles` | **Is this a file in `wwwroot`?** (`/css/site.css` → `wwwroot\css\site.css`.) If yes: send the file and **stop here**. If not: pass it on. |
| 40 | `UseRouting` | Reads the URL and works out which controller and action it means. |
| 42 | `UseAuthorization` | Checks `[Authorize]` rules (this project has none, so it lets everything through). |
| 44-46 | `MapControllerRoute` | Runs the chosen controller action. |

**Why order matters:** `UseStaticFiles` comes *before* routing, so a request for a CSS file never reaches your
controller. If you moved it to the end, every CSS request would first go through routing and fail.

> **Similar middleware you could add:**
> `app.UseDefaultFiles()` (serve `index.html` automatically),
> `app.UseStatusCodePages()` (simple page for 404s),
> `app.UseAuthentication()` (log-in, goes before `UseAuthorization`),
> `app.UseSession()`.

### Step 6: how a URL becomes a method call (lines 44-46)

```
pattern: "{controller=Home}/{action=Index}/{id?}"
```

- `{controller}` = the first part of the URL. `Home` means the class `HomeController` (MVC adds the word "Controller").
- `{action}` = the second part: the **method** inside that class.
- `=Home` and `=Index` are **defaults**, used when that part of the URL is missing.
- `{id?}` = an optional third part, passed to a parameter called `id`.

These were all tested on this project:

| URL | Runs | Result |
|---|---|---|
| `/` | `HomeController.Index()` | Calculator (both defaults used) |
| `/Home` | `HomeController.Index()` | Calculator (action default used) |
| `/home/privacy` | `HomeController.Privacy()` | Privacy. **Not case-sensitive** |
| `/HOME/BACKGROUND` | `HomeController.Background()` | Background page |
| `/Home/Index/5` | `Index()` with id = 5 | Calculator (`Index` has no `id` parameter, so 5 is ignored) |
| `/Home/Nope` | (nothing) | **404**: there is no `Nope` method |
| `/Background` | (nothing) | **404**: this means "controller **Background**", which doesn't exist |
| `/Home/Square/7/8` | (nothing) | **404**: the pattern only has three parts |

### Step 7: start listening (line 48)

```csharp
48  app.Run();
```

Starts the web server and **waits** for requests until you stop it. The code after this line only runs when the server shuts down.

---

## 1.4 `FindContentRoot`: the fix for the "plain page" bug

### What went wrong

You saw every page as plain black text on white. There was no menu styling, no calculator card and no background.
The cause:

1. The site was started from the `bin\Debug\net8.0` folder (for example by running `CalorieCalk.exe` there, or from a
   shortcut).
2. The server uses the **current folder** as its content root, so it looked for `bin\Debug\net8.0\wwwroot`.
3. That folder doesn't exist, because `wwwroot` stays in the project folder and isn't copied to `bin` when you build.
4. So `UseStaticFiles` (line 38) had nothing to serve. Every request for `site.css`, `bootstrap.min.css`,
   `background.js`, ... got **404 Not Found**.
5. The HTML still arrived, because it comes from the views and those are compiled *into* the program. The result
   was HTML with no CSS: a plain page.

**Content root** = the project folder. **Web root** = the `wwwroot` folder inside it.

```
C:\...\CalorieCalk\CalorieCalk\           ← content root (what we want)
├── wwwroot\                              ← web root
└── bin\Debug\net8.0\                     ← where CalorieCalk.exe is
    └── (no wwwroot here!)                ← where the server looked when started from here
```

### The code, line by line (lines 58-83)

```csharp
58  private static string? FindContentRoot(string[] args)
```

- `private`: only `Program` can call it. `static`: no object is needed, because `Main` is static too.
- `string?`: returns a folder path, **or `null`**, which means "I have no opinion, keep the normal behaviour"
  (`WebApplicationOptions` treats a null `ContentRootPath` as "use the default").

```csharp
60  // Someone chose the folder on purpose: respect that.
61  if (Environment.GetEnvironmentVariable("ASPNETCORE_CONTENTROOT") is not null ||
62      args.Any(a => a.StartsWith("--contentRoot", StringComparison.OrdinalIgnoreCase)))
63  {
64      return null;
65  }
```

- **Rule 1: don't overrule a choice someone made on purpose.** There are two official ways to pick the content root: the
  environment variable `ASPNETCORE_CONTENTROOT`, or the command-line option `--contentRoot`.
- `Environment.GetEnvironmentVariable("NAME")` returns the variable's text, or `null` if it isn't set.
- `||` means **or**: if *either* side is true, the `if` runs.
- `args.Any(a => ...)` is **LINQ**: "is there **any** item `a` in `args` for which this is true?"
  `a => a.StartsWith(...)` is a **lambda**, a tiny unnamed function. Read `=>` as "goes to".
- `StringComparison.OrdinalIgnoreCase`: compare letters, ignoring upper/lower case, so `--contentroot` also counts.

  > **Similar LINQ:** `args.All(...)` (every item?), `args.Where(...)` (only matching items),
  > `args.First(...)`, `args.Count(...)`, `args.Contains("x")`.

```csharp
67  // The normal case: started inside the project (or published) folder.
68  if (Directory.Exists(Path.Combine(Directory.GetCurrentDirectory(), "wwwroot")))
69  {
70      return null;
71  }
```

- **Rule 2: if the normal behaviour works, use it.** Visual Studio starts the site *in the project folder*, so
  `wwwroot` is right there.
- `Directory.GetCurrentDirectory()` = the folder the program was started from.
- `Path.Combine(a, "wwwroot")` joins two parts of a path with the right `\` or `/`. **Always use this instead of
  `a + "\\wwwroot"`**, because it works on Windows, Mac and Linux.
- `Directory.Exists(path)` → `true` or `false`.

  > **Similar:** `File.Exists(path)`, `Directory.GetFiles(path, "*.css")`, `Path.GetFileName(path)`,
  > `Path.GetDirectoryName(path)`, `Path.GetExtension(path)`.

```csharp
73  // Look next to the program, then in the folders above it (bin\Debug\net8.0 -> ... -> project folder).
74  for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
75  {
76      if (Directory.Exists(Path.Combine(dir.FullName, "wwwroot")))
77      {
78          return dir.FullName;
79      }
80  }
81
82  return null;
```

- **Rule 3: otherwise go looking.** `AppContext.BaseDirectory` is the folder that contains `CalorieCalk.exe`/`.dll`,
  wherever you started it from.
- This `for` loop doesn't count numbers. It walks **up the folder tree**. Its three parts:
  1. start: `dir` = the program's folder
  2. keep going while: `dir is not null` (the parent of `C:\` is `null`, so the loop stops at the top)
  3. after each round: `dir = dir.Parent` (go one folder up)
- `net8.0` → `Debug` → `bin` → `CalorieCalk` ✅ This one contains `wwwroot`, so we return it.
- Line 82: we looked everywhere and found nothing, so we give up and keep the default. Lines 22-27 will then print the warning.

### Two lines, two safety nets

Line 10 and line 15 each fix a different part of the problem. This was tested by starting `CalorieCalk.exe` from
`bin\Debug\net8.0` with one or both lines turned off:

| Line 10 (`ContentRootPath`) | Line 15 (`UseStaticWebAssets`) | `site.css` | `CalorieCalk.styles.css` | Page |
|---|---|---|---|---|
| ✅ on | ✅ on | 200 | 200 | **Works** (the code you have now) |
| ❌ off | ✅ on | 200 | 200 | Works: the "map" file from step 2 points at the project's `wwwroot` |
| ✅ on | ❌ off | 200 | **404** | Almost: only the small menu style file is missing |
| ❌ off | ❌ off | **404** | **404** | **The original bug**: plain page with the red warning banner |

The red banner is lesson 2's job (`_Layout.cshtml` lines 20-27).

---

## 1.5 The controller: `HomeController.cs`

```csharp
5   namespace CalorieCalk.Controllers
6   {
7       public class HomeController : Controller
8       {
9           private readonly ILogger<HomeController> _logger;
10
11          public HomeController(ILogger<HomeController> logger)
12          {
13              _logger = logger;
14          }
```

- **Line 5:** `namespace` is like a folder for class names, so two classes can both be called `HomeController` in different
  namespaces without clashing.
- **Line 7:** `: Controller` means *inherits from* `Controller`. Our class gets all of `Controller`'s methods for free:
  `View()`, `RedirectToAction()`, `Content()`, `Json()`, `NotFound()`...
- **Lines 9-14: dependency injection.** The constructor asks for an `ILogger`. We never write `new HomeController(...)`
  ourselves: for **every request** MVC creates a new `HomeController` and passes in a logger from the services
  (step 3). We store it in `_logger`.
  - `readonly`: can only be set in the constructor, so nobody can replace it by accident later.
  - The `_` at the start is a naming habit for private fields.

### Actions

```csharp
16  public IActionResult Index()
17  {
18      return View();
19  }
```

An **action** is a `public` method on a controller. Its name is the `{action}` part of the URL.

- `IActionResult` means "some kind of response". It could be a page, a redirect, a file, JSON...
- `View()` with no name means **"the view with the same name as this action"**. MVC searches, in this order:
  1. `Views/Home/Index.cshtml` (`Home` = this controller's name)
  2. `Views/Shared/Index.cshtml`

  If neither exists you get, *when you open the page* (it still builds fine!):
  `InvalidOperationException: The view 'Index' was not found. The following locations were searched: /Views/Home/Index.cshtml /Views/Shared/Index.cshtml`

- `View("Privacy")` would show the Privacy view instead, whatever the action is called.

```csharp
26  // Settings page for the animated site background (Views/Home/Background.cshtml)
27  public IActionResult Background()
28  {
29      return View();
30  }
31
32  // The page used to be called "backround" - keep old links and bookmarks working.
33  [ActionName("backround")]
34  public IActionResult OldBackgroundLink()
35  {
36      return RedirectToAction(nameof(Background));
37  }
```

- The original page was called `backround` (with a typo) and its view was broken. We renamed it properly, but
  someone might have the old address bookmarked.
- `[ActionName("backround")]` is an **attribute**: extra information in `[...]` placed above a method. It says
  "the URL name of this action is `backround`", even though the C# method has a clearer name.
- `RedirectToAction(...)` sends the browser a **302** response: *"what you want is at another address, go there"*.
  The browser then asks for `/Home/Background` by itself.
- `nameof(Background)` produces the text `"Background"`. Why not just type `"Background"`? If you rename the method
  later, `nameof` gives a **build error** at this line, while a typed string would silently point to a page that
  no longer exists.

```csharp
39  [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
40  public IActionResult Error()
41  {
42      return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
43  }
```

- `[ResponseCache(... NoStore = true)]`: never cache the error page, so an old error doesn't keep showing.
- `View(model)` passes a **model** (data) to the view. `Views/Shared/Error.cshtml` reads it with `@model ErrorViewModel`.
- `Activity.Current?.Id`: the `?.` means "if `Activity.Current` is null, the whole thing is null instead of crashing".
- `a ?? b` means "`a`, but if `a` is null, use `b`".

### Other things an action can return

| Code | The browser gets |
|---|---|
| `return View();` | An HTML page from a `.cshtml` view |
| `return View("Other", data);` | A specific view, with data |
| `return Content("hi");` | Just the text `hi` |
| `return Json(new { a = 1 });` | JSON: `{"a":1}` |
| `return RedirectToAction("Index");` | 302, go to another action |
| `return Redirect("https://example.com");` | 302, go to any address |
| `return NotFound();` | 404 |
| `return BadRequest("why");` | 400 |
| `return File(bytes, "image/png");` | A file download or picture |
| `return StatusCode(418);` | Any status code you like |

---

## 🧪 Try it

Make your practice branch first (see the [start page](README.md#1-make-a-practice-branch-first)).
All these were tested on a copy of this project.

### Experiment 1: write to the log

In `HomeController.cs`, change `Index` to:

```csharp
public IActionResult Index()
{
    _logger.LogInformation("Someone opened the calculator at {Time}", DateTime.Now);
    return View();
}
```

Run the site and open the home page. In Visual Studio's **Output** window (choose *Show output from: CalorieCalk -
ASP.NET Core Web Server*) or the console window you'll see:

```
info: CalorieCalk.Controllers.HomeController[0]
      Someone opened the calculator at 12/10/2026 09:40:33
```

(The date is written the way your PC's language settings say.)

Every reload adds a new line. This is the easiest way to check "does my code even run?"

### Experiment 2: your first action, with a parameter

Add this inside the `HomeController` class, under `Privacy`:

```csharp
public IActionResult Hello(string name)
{
    return Content($"Hello {name}!");
}
```

Open `/Home/Hello?name=Sam` → **`Hello Sam!`**

- `?name=Sam` is the **query string**. MVC sees that the method has a parameter called `name` and fills it in.
  This is called **model binding**.
- `$"Hello {name}!"` is an **interpolated string**: `{...}` inserts a value.
- Try `/Home/Hello` with no name → **`Hello !`**. `name` was just empty.

<details><summary>Challenge: give it a default name</summary>

```csharp
public IActionResult Hello(string name = "stranger")
```
Now `/Home/Hello` shows `Hello stranger!`.
</details>

### Experiment 3: use the `{id?}` part of the route

```csharp
public IActionResult Square(int id)
{
    return Content($"{id} squared is {id * id}");
}
```

| Open | You get | Why |
|---|---|---|
| `/Home/Square/7` | `7 squared is 49` | The third URL part goes into `id` |
| `/Home/Square?id=12` | `12 squared is 144` | A query string works too |
| `/Home/Square/abc` | `0 squared is 0` | `abc` isn't an `int`, so `id` keeps its default value, `0` |

### Experiment 4: the calculator's formula on the server, as JSON

```csharp
public IActionResult Bmr(int age, double weight, double height, string gender = "Male")
{
    double bmr = 10 * weight + 6.25 * height - 5 * age + (gender == "Male" ? 5 : -161);
    return Json(new { age, weight, height, gender, bmr });
}
```

Open `/Home/Bmr?age=30&weight=80&height=180`:

```json
{"age":30,"weight":80,"height":180,"gender":"Male","bmr":1780}
```

and `/Home/Bmr?age=30&weight=80&height=180&gender=Female` → `"bmr":1614`.

- `new { age, weight, ... }` is an **anonymous object**, an object without a class. `Json(...)` turns it into JSON text.
- `condition ? a : b` is the **ternary operator**, a short `if/else` that gives back a value.
- This is the same formula as in `calculator.js` (lesson 3), in C#. Compare the two.

### Experiment 5: change which page opens first

In `Program.cs` line 46, change `{action=Index}` to `{action=Background}`. Restart.

- `/` now shows the **Background** page (tab title "Background - CalorieCalk").
- Look at the menu links (F12 → Elements): the Background link became `href="/"`, and Home became
  `href="/Home/Index"`. Tag helpers always generate the **shortest** URL that reaches an action, so they follow
  your route automatically. You never write addresses by hand.

Change it back to `Index` afterwards.

### Experiment 6: watch the redirect happen

1. Press F12 → **Network** tab, and tick **Preserve log**.
2. Open `/Home/backround` (the old, misspelled address).
3. You'll see two rows: `backround` with status **302** (click it → *Headers* → `Location: /Home/Background`),
   then `Background` with status **200**.

### Experiment 7: recreate the plain-page bug, then watch the fix work

1. In `Program.cs`, turn both safety nets off. Put `//` in front of line 15, and change lines 9-10 to:
   ```csharp
   Args = args
   // ContentRootPath = FindContentRoot(args)
   ```
   (The comma after `args` has to go, because `args` is now the last item.)
2. **Build** (Ctrl+Shift+B). Don't press ▶.
3. In **Solution Explorer**, right-click the **CalorieCalk** project (not the solution) → **Open in Terminal**.
   That opens a terminal in the project folder. Go into the `bin` folder and start the program from there:
   ```powershell
   cd bin\Debug\net8.0
   ```
   ```powershell
   .\CalorieCalk.exe --urls http://localhost:5000
   ```
4. The console shows:
   ```
   warn: CalorieCalk[0]
         Could not find the wwwroot folder in C:\...\CalorieCalk\bin\Debug\net8.0. Pages will load without CSS and JavaScript.
   ...
   info: Microsoft.Hosting.Lifetime[0]
         Content root path: C:\...\CalorieCalk\bin\Debug\net8.0
   ```
5. Open `http://localhost:5000`: a plain page with the **red banner**. F12 → Network shows `site.css` → **404**.
6. Press **Ctrl+C** in the terminal to stop it. Undo your changes, build again, and start it again from the same
   folder. Now the console says `Content root path: C:\...\CalorieCalk` (the project folder) and the page looks normal.
7. Go back to the project folder with `cd ..\..\..`.

---

## Cheat sheet

```
Program.cs     builder → services → Build() → middleware pipeline (order matters!) → Run()
URL            /{controller}/{action}/{id}      →  XxxController.Action(id)
View()         Views/{Controller}/{Action}.cshtml, then Views/Shared/{Action}.cshtml
Static files   /css/site.css  →  wwwroot/css/site.css   (never reaches a controller)
```

**Next: [Lesson 2: Razor views and the layout](02-razor-views-and-layout.md)**
