using System.Security.Claims;
using System.Text.Json;
using FurugiApp.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FurugiApp.Controllers;

public sealed class AccountController(AccountService accounts, ILogger<AccountController> logger) : Controller
{
    [HttpPost("/account/login")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting("account")]
    public async Task<IActionResult> Login(string? username, string? password, CancellationToken cancellationToken)
    {
        if (!AccountService.ValidUsername(username) || password is null || password.Length > 128)
            return Redirect("/?screen=login&error=1");

        string? authenticated;
        try
        {
            authenticated = await accounts.AuthenticateAsync(username!, password, cancellationToken);
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException or JsonException or FormatException)
        {
            logger.LogError(exception, "アカウントデータを読み込めませんでした。");
            return Redirect("/?screen=login&error=storage");
        }
        if (authenticated is null)
        {
            return Redirect("/?screen=login&error=1");
        }

        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.Name, authenticated)],
            CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity));
        return Redirect("/?screen=profile");
    }

    [HttpPost("/account/register")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting("account")]
    public async Task<IActionResult> Register(string? username, string? password, string? confirmPassword, CancellationToken cancellationToken)
    {
        if (!AccountService.ValidUsername(username) || !AccountService.ValidPassword(password))
            return Redirect("/?screen=register&error=invalid");
        if (password != confirmPassword)
            return Redirect("/?screen=register&error=mismatch");

        try
        {
            if (!await accounts.RegisterAsync(username!, password!, cancellationToken))
                return Redirect("/?screen=register&error=duplicate");
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException or JsonException)
        {
            logger.LogError(exception, "アカウントを保存できませんでした。");
            return Redirect("/?screen=register&error=storage");
        }
        return Redirect("/?screen=login&registered=1");
    }

    [HttpPost("/account/logout")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Redirect("/?screen=profile");
    }
}
