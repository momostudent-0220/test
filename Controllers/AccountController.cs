using System.Security.Claims;
using FurugiApp.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FurugiApp.Controllers;

public sealed class AccountController(SupabaseService supabase, ILogger<AccountController> logger) : Controller
{
    [HttpPost("/account/login")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting("account")]
    public async Task<IActionResult> Login(string? email, string? password, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 254 || password is null || password.Length > 128)
            return Redirect("/?screen=login&error=1");

        try
        {
            var session = await supabase.SignInAsync(email.Trim(), password, cancellationToken);
            if (session is null) return Redirect("/?screen=login&error=1");

            var identity = new ClaimsIdentity(
            [
                new Claim(ClaimTypes.NameIdentifier, session.UserId),
                new Claim(ClaimTypes.Name, session.Email),
                new Claim(ClaimTypes.Email, session.Email),
                new Claim("sub", session.UserId),
                new Claim("access_token", session.AccessToken),
                new Claim("refresh_token", session.RefreshToken)
            ], CookieAuthenticationDefaults.AuthenticationScheme);
            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                new ClaimsPrincipal(identity),
                new AuthenticationProperties { ExpiresUtc = DateTimeOffset.UtcNow.AddSeconds(Math.Max(60, session.ExpiresIn - 60)) });
            return Redirect("/?screen=profile");
        }
        catch (HttpRequestException exception)
        {
            if (exception.StatusCode is System.Net.HttpStatusCode.BadRequest or System.Net.HttpStatusCode.Unauthorized)
                return Redirect("/?screen=login&error=1");
            logger.LogWarning(exception, "Supabaseログインに失敗しました。");
            return Redirect("/?screen=login&error=service");
        }
    }

    [HttpPost("/account/register")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting("account")]
    public async Task<IActionResult> Register(string? email, string? password, string? confirmPassword, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 254 || !IsValidPassword(password))
            return Redirect("/?screen=register&error=invalid");
        if (password != confirmPassword)
            return Redirect("/?screen=register&error=mismatch");

        try
        {
            if (!await supabase.RegisterAsync(email.Trim(), password!, cancellationToken))
                return Redirect("/?screen=register&error=confirm");
        }
        catch (HttpRequestException exception)
        {
            if (exception.StatusCode is System.Net.HttpStatusCode.BadRequest or System.Net.HttpStatusCode.UnprocessableEntity)
                return Redirect("/?screen=register&error=invalid");
            logger.LogWarning(exception, "Supabaseアカウント登録に失敗しました。");
            return Redirect("/?screen=register&error=service");
        }
        return Redirect("/?screen=login&registered=1");
    }

    [HttpPost("/account/logout")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        var accessToken = User.FindFirst("access_token")?.Value;
        if (!string.IsNullOrWhiteSpace(accessToken))
        {
            try
            {
                await supabase.LogoutAsync(accessToken, HttpContext.RequestAborted);
            }
            catch (HttpRequestException exception)
            {
                logger.LogWarning(exception, "Supabaseログアウト処理に失敗しました。");
            }
        }
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Redirect("/?screen=profile");
    }

    private static bool IsValidPassword(string? password) =>
        password is { Length: >= 12 and <= 128 } && !string.IsNullOrWhiteSpace(password);
}
