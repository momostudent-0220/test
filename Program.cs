using System.Net;
using FurugiApp.Data;
using FurugiApp.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

// 概要
// Point：このファイルは、Webアプリの準備と起動を担当します。
// Reason：起動時に必要な機能と、リクエストの処理順を設定するためです。
// Example：builderに機能を登録し、Buildでアプリを作り、Runで待ち受けを始めます。
// Point：つまり、Program.csはアプリの起動設定の入口です。

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Listen(IPAddress.Loopback, 5092));
builder.Services.AddControllersWithViews();
builder.Services.AddDbContext<AppDbContext>(options =>
{
    var connectionString = builder.Configuration.GetConnectionString("Supabase");
    if (string.IsNullOrWhiteSpace(connectionString))
    {
        throw new InvalidOperationException("SupabaseのDB接続文字列が設定されていません。");
    }

    options.UseNpgsql(connectionString);
});
builder.Services.AddSingleton<ClothesService>();
builder.Services.AddSingleton<OutfitService>();
builder.Services.AddSingleton<CommunityPostService>();
builder.Services.AddSingleton<AccountService>();
builder.Services.AddHttpClient<OpenAiClient>(client => client.Timeout = TimeSpan.FromSeconds(60));
builder.Services.AddScoped<JudgeService>();
builder.Services.AddAuthorization(options =>
    options.AddPolicy("Account", policy => policy.RequireAuthenticatedUser()
        .RequireAssertion(context => AccountService.ValidUsername(context.User.Identity?.Name))));
//上限値の設定
builder.Services.AddRateLimiter(options =>
{
    options.OnRejected = async (context, cancellationToken) =>
    {
        if (context.HttpContext.GetEndpoint()?.Metadata.GetMetadata<EnableRateLimitingAttribute>()?.PolicyName == "account")
        {
            context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            await context.HttpContext.Response.WriteAsync("操作が多すぎます。しばらく待ってから再度お試しください。", cancellationToken);
        }
    };
    options.AddFixedWindowLimiter("account", limiter =>
    {
        limiter.PermitLimit = 10;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });
    
    options.AddFixedWindowLimiter("ai-judge", limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });
});
// 認証の設定
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "FurugiApp.Account";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

var app = builder.Build();
// ミドルウェアの設定
app.Use(async (context, next) =>
{
    
    var remote = context.Connection.RemoteIpAddress;
    var host = context.Request.Host.Host;
    if (remote is null || !IPAddress.IsLoopback(remote) ||
        !string.Equals(host, "127.0.0.1", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return;
    }

    context.Response.Headers.XContentTypeOptions = "nosniff";
    await next();
});
app.UseStaticFiles();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllerRoute("default", "{controller=Closet}/{action=Index}/{id?}");
app.Run();
