using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace FurugiApp.Services;

public sealed record SupabaseAuthSession(string UserId, string Email, string AccessToken, string RefreshToken, int ExpiresIn);

/// <summary>Supabase Auth、PostgREST、Storageとの通信を担当します。</summary>
public sealed class SupabaseService(IConfiguration configuration, IHttpClientFactory clients)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly string _url = (configuration["Supabase:Url"] ?? throw new InvalidOperationException("Supabase:Urlを環境変数で設定してください。")).TrimEnd('/');
    private readonly string _anonKey = configuration["Supabase:AnonKey"] ?? throw new InvalidOperationException("Supabase:AnonKeyを環境変数で設定してください。");

    public async Task<SupabaseAuthSession?> SignInAsync(string email, string password, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Post, "/auth/v1/token?grant_type=password", null,
            new { email, password }, null, cancellationToken);
        using var document = await ReadJsonAsync(response, cancellationToken);
        var root = document.RootElement;
        if (!root.TryGetProperty("access_token", out var accessToken) || !root.TryGetProperty("user", out var user))
            return null;
        return new SupabaseAuthSession(
            user.GetProperty("id").GetString() ?? throw new InvalidDataException("SupabaseのユーザーIDがありません。"),
            user.TryGetProperty("email", out var userEmail) ? userEmail.GetString() ?? email : email,
            accessToken.GetString() ?? throw new InvalidDataException("Supabaseのアクセストークンがありません。"),
            root.TryGetProperty("refresh_token", out var refreshToken) ? refreshToken.GetString() ?? "" : "",
            root.TryGetProperty("expires_in", out var expiresIn) ? expiresIn.GetInt32() : 3600);
    }

    public async Task<bool> RegisterAsync(string email, string password, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Post, "/auth/v1/signup", null,
            new { email, password }, null, cancellationToken);
        using var document = await ReadJsonAsync(response, cancellationToken);
        return document.RootElement.TryGetProperty("user", out _) || document.RootElement.TryGetProperty("id", out _);
    }

    public async Task LogoutAsync(string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Post, "/auth/v1/logout", null, null, accessToken, cancellationToken);
    }

    public async Task UploadClothingImageAsync(string userId, Guid id, string extension, byte[] image, string accessToken, CancellationToken cancellationToken)
    {
        var path = ClothingPath(userId, id, extension);
        var contentType = extension switch
        {
            "png" => "image/png",
            "webp" => "image/webp",
            _ => "image/jpeg"
        };
        using var response = await SendAsync(HttpMethod.Post, $"/storage/v1/object/clothes/{path}", image, null, accessToken, cancellationToken, contentType);
    }

    public async Task DeleteClothingImageAsync(string path, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Delete, "/storage/v1/object/clothes", new { prefixes = new[] { path } }, null, accessToken, cancellationToken);
    }

    public async Task DeleteClothingRowAsync(Guid id, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Delete, $"/rest/v1/clothes?id=eq.{id}", null, null, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public async Task<string> CreateSignedImageUrlAsync(string path, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Post, $"/storage/v1/object/sign/clothes/{path}", null,
            new { expiresIn = 300 }, accessToken, cancellationToken);
        using var document = await ReadJsonAsync(response, cancellationToken);
        var signedPath = document.RootElement.GetProperty("signedURL").GetString()
            ?? throw new InvalidDataException("署名付き画像URLを取得できませんでした。");
        return signedPath.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? signedPath : _url + "/storage/v1" + (signedPath.StartsWith('/') ? signedPath : "/" + signedPath);
    }

    public async Task InsertClothingAsync(Guid id, string category, string imagePath, string accessToken, CancellationToken cancellationToken,
        string name = "", string color = "", string[]? seasons = null, string? memo = null)
    {
        using var response = await SendAsync(HttpMethod.Post, "/rest/v1/clothes", null,
            new
            {
                id,
                category,
                image_path = imagePath,
                name,
                color,
                seasons = seasons ?? [],
                memo
            }, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public async Task UpdateClothingInfoAsync(Guid id, string name, string category, string color, string[] seasons, string? memo, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Patch, $"/rest/v1/clothes?id=eq.{id}", null,
            new { name, category, color, seasons, memo }, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public async Task UpdateClothingImagePathAsync(Guid id, string imagePath, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Patch, $"/rest/v1/clothes?id=eq.{id}", null,
            new { image_path = imagePath }, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public async Task UpdateClothingCategoryAsync(Guid id, string category, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Patch, $"/rest/v1/clothes?id=eq.{id}", null,
            new { category }, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public async Task<List<SupabaseClothingRow>> ListClothesAsync(string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Get, "/rest/v1/clothes?select=id,name,category,color,seasons,memo,image_path,created_at&order=created_at.desc", null, null, accessToken, cancellationToken);
        return await JsonSerializer.DeserializeAsync<List<SupabaseClothingRow>>(await response.Content.ReadAsStreamAsync(cancellationToken), JsonOptions, cancellationToken)
            ?? throw new InvalidDataException("Supabaseの服一覧が不正です。");
    }

    public async Task<List<SupabaseOutfitRow>> ListOutfitsAsync(string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Get, "/rest/v1/outfits?select=id,name,created_at,items&order=created_at.desc", null, null, accessToken, cancellationToken);
        return await JsonSerializer.DeserializeAsync<List<SupabaseOutfitRow>>(await response.Content.ReadAsStreamAsync(cancellationToken), JsonOptions, cancellationToken)
            ?? throw new InvalidDataException("Supabaseのコーデ一覧が不正です。");
    }

    public async Task InsertOutfitAsync(Guid id, string name, object items, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Post, "/rest/v1/outfits", null, new { id, name, items }, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public async Task DeleteOutfitAsync(Guid id, string accessToken, CancellationToken cancellationToken)
    {
        using var response = await SendAsync(HttpMethod.Delete, $"/rest/v1/outfits?id=eq.{id}", null, null, accessToken, cancellationToken, prefer: "return=minimal");
    }

    public static string ClothingPath(string userId, Guid id, string extension) => $"{userId}/{id:N}.{extension}";

    private async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, object? bodyBytes, object? jsonBody,
        string? accessToken, CancellationToken cancellationToken, string? contentType = null, string? prefer = null)
    {
        using var request = new HttpRequestMessage(method, _url + path);
        request.Headers.Add("apikey", _anonKey);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken ?? _anonKey);
        if (prefer is not null) request.Headers.Add("Prefer", prefer);
        if (bodyBytes is byte[] bytes)
            request.Content = new ByteArrayContent(bytes);
        else if (bodyBytes is not null)
            request.Content = JsonContent.Create(bodyBytes, options: JsonOptions);
        else if (jsonBody is not null)
            request.Content = JsonContent.Create(jsonBody, options: JsonOptions);
        if (request.Content is not null && contentType is not null)
            request.Content.Headers.ContentType = new MediaTypeHeaderValue(contentType);

        var response = await clients.CreateClient("Supabase").SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var statusCode = response.StatusCode;
            var detail = await response.Content.ReadAsStringAsync(cancellationToken);
            response.Dispose();
            throw new HttpRequestException($"Supabaseへの処理に失敗しました ({(int)statusCode}): {detail}", null, statusCode);
        }
        return response;
    }

    private static async Task<JsonDocument> ReadJsonAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        return await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
    }
}

public sealed record SupabaseClothingRow(
    Guid Id,
    string Name,
    string Category,
    string Color,
    string[] Seasons,
    string Memo,
    [property: JsonPropertyName("image_path")] string ImagePath,
    [property: JsonPropertyName("created_at")] DateTimeOffset CreatedAt);
public sealed record SupabaseOutfitRow(
    Guid Id,
    string Name,
    [property: JsonPropertyName("created_at")] DateTimeOffset CreatedAt,
    List<FurugiApp.Models.OutfitItem> Items);
