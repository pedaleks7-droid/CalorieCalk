using CalorieCalk.Models;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;

namespace CalorieCalk.Controllers
{
    public class HomeController : Controller
    {
        private readonly ILogger<HomeController> _logger;

        public HomeController(ILogger<HomeController> logger)
        {
            _logger = logger;
        }

        public IActionResult Index()
        {
            return View();
        }

        public IActionResult Privacy()
        {
            return View();
        }

        // Settings page for the animated site background (Views/Home/Background.cshtml)
        public IActionResult Background()
        {
            return View();
        }

        // The page used to be called "backround" - keep old links and bookmarks working.
        [ActionName("backround")]
        public IActionResult OldBackgroundLink()
        {
            return RedirectToAction(nameof(Background));
        }

        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }
    }
}
