namespace CalorieCalk
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                Args = args,
                ContentRootPath = FindContentRoot(args)
            });

            // Also serve the generated CalorieCalk.styles.css when the site is not started from Visual Studio.
            // (Does nothing for a published site, which has those files in its own wwwroot.)
            builder.WebHost.UseStaticWebAssets();

            // Add services to the container.
            builder.Services.AddControllersWithViews();

            var app = builder.Build();

            if (app.Environment.WebRootPath is null)
            {
                app.Logger.LogWarning(
                    "Could not find the wwwroot folder in {ContentRoot}. Pages will load without CSS and JavaScript.",
                    app.Environment.ContentRootPath);
            }

            // Configure the HTTP request pipeline.
            if (!app.Environment.IsDevelopment())
            {
                app.UseExceptionHandler("/Home/Error");
                // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
                app.UseHsts();
            }

            app.UseHttpsRedirection();
            app.UseStaticFiles();

            app.UseRouting();

            app.UseAuthorization();

            app.MapControllerRoute(
                name: "default",
                pattern: "{controller=Home}/{action=Index}/{id?}");

            app.Run();
        }

        /// <summary>
        /// All CSS, JavaScript and Bootstrap files are in the project's "wwwroot" folder. Visual Studio normally
        /// starts the site inside the project folder, so they are found. But if the site is started from somewhere
        /// else (for example by running CalorieCalk.exe in bin\Debug\net8.0), the server can't find wwwroot and
        /// every page shows up as plain unstyled text. This finds the folder that really contains wwwroot.
        /// Returns null to keep the normal behaviour.
        /// </summary>
        private static string? FindContentRoot(string[] args)
        {
            // Someone chose the folder on purpose: respect that.
            if (Environment.GetEnvironmentVariable("ASPNETCORE_CONTENTROOT") is not null ||
                args.Any(a => a.StartsWith("--contentRoot", StringComparison.OrdinalIgnoreCase)))
            {
                return null;
            }

            // The normal case: started inside the project (or published) folder.
            if (Directory.Exists(Path.Combine(Directory.GetCurrentDirectory(), "wwwroot")))
            {
                return null;
            }

            // Look next to the program, then in the folders above it (bin\Debug\net8.0 -> ... -> project folder).
            for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            {
                if (Directory.Exists(Path.Combine(dir.FullName, "wwwroot")))
                {
                    return dir.FullName;
                }
            }

            return null;
        }
    }
}
