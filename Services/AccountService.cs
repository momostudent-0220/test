using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;

namespace FurugiApp.Services;

public sealed class AccountService(IWebHostEnvironment environment)
{
    private sealed record Account(string Username, string PasswordHash);

    private readonly string _path = Path.Combine(environment.ContentRootPath, "App_Data", "users.json");
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly PasswordHasher<string> _hasher = new();
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static bool ValidUsername(string? username) =>
        username is not null && Regex.IsMatch(username, @"\A[a-zA-Z0-9_-]{3,32}\z");

    public static bool ValidPassword(string? password) =>
        password is { Length: >= 12 and <= 128 } && !string.IsNullOrWhiteSpace(password);

    public async Task<bool> RegisterAsync(string username, string password, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var accounts = await ReadAsync(cancellationToken);
            if (accounts.Any(account => string.Equals(account.Username, username, StringComparison.OrdinalIgnoreCase)))
                return false;

            accounts.Add(new Account(username, _hasher.HashPassword(username, password)));
            var temporaryPath = _path + ".tmp";
            await using (var stream = new FileStream(temporaryPath, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                await JsonSerializer.SerializeAsync(stream, accounts, JsonOptions, cancellationToken);
                await stream.FlushAsync(cancellationToken);
            }
            File.Move(temporaryPath, _path, overwrite: true);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<string?> AuthenticateAsync(string username, string password, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var accounts = await ReadAsync(cancellationToken);
            var account = accounts.Find(item => string.Equals(item.Username, username, StringComparison.OrdinalIgnoreCase));
            if (account is null) return null;

            var result = _hasher.VerifyHashedPassword(account.Username, account.PasswordHash, password);
            return result == PasswordVerificationResult.Failed ? null : account.Username;
        }
        finally
        {
            _gate.Release();
        }
    }

    private async Task<List<Account>> ReadAsync(CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
        try
        {
            await using var stream = new FileStream(_path, FileMode.Open, FileAccess.Read, FileShare.Read);
            var accounts = await JsonSerializer.DeserializeAsync<List<Account>>(stream, JsonOptions, cancellationToken)
                ?? throw new JsonException("アカウントデータが不正です。");
            if (accounts.Any(account => account is null || !ValidUsername(account.Username) || string.IsNullOrEmpty(account.PasswordHash)))
                throw new JsonException("アカウントデータが不正です。");
            return accounts;
        }
        catch (FileNotFoundException)
        {
            return [];
        }
    }
}
