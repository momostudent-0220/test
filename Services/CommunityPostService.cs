using System.Text.Json;
using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class CommunityPostService(IWebHostEnvironment environment, OutfitService outfits)
{
    private const int MaxImageBytes = 5 * 1024 * 1024;
    private readonly string _dataPath = Path.Combine(environment.ContentRootPath, "App_Data", "posts.json");
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<CommunityPostResponse>> ListAsync(string owner, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            return (await ReadAsync(cancellationToken)).Where(post => string.Equals(post.Owner, owner, StringComparison.OrdinalIgnoreCase)).OrderByDescending(post => post.CreatedAt)
                .Select(ToResponse).ToArray();
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<CommunityPost?> GetAsync(string owner, Guid id, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            return (await ReadAsync(cancellationToken)).FirstOrDefault(post => post.Id == id && string.Equals(post.Owner, owner, StringComparison.OrdinalIgnoreCase));
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<CommunityPostResponse> CreateAsync(string owner, string accessToken, CreateCommunityPostRequest input, CancellationToken cancellationToken)
    {
        var outfit = (await outfits.ListAsync(owner, accessToken, cancellationToken)).FirstOrDefault(item => item.Id == input.OutfitId);
        if (outfit is null) throw new ArgumentException("保存したコーデが見つかりません。");
        var caption = (input.Caption ?? "").Trim();
        if (caption.Length > 200) throw new ArgumentException("コメントは200文字以内にしてください。");
        if (input.Image is null || input.Image.Length is <= 0 or > MaxImageBytes)
            throw new ArgumentException("コーデ画像は5MB以下のPNGにしてください。");

        await using var buffer = new MemoryStream();
        await input.Image.CopyToAsync(buffer, cancellationToken);
        var image = buffer.ToArray();
        if (image.Length > MaxImageBytes || ClothesService.DetectImageContentType(image) != "image/png")
            throw new ArgumentException("コーデ画像は5MB以下のPNGにしてください。");

        var post = new CommunityPost(Guid.NewGuid(), outfit.Name, caption, DateTimeOffset.UtcNow, image) { Owner = owner };
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var posts = await ReadAsync(cancellationToken);
            posts.Add(post);
            await WriteAsync(posts, cancellationToken);
            return ToResponse(post);
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<bool> DeleteAsync(string owner, Guid id, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var posts = await ReadAsync(cancellationToken);
            var index = posts.FindIndex(post => post.Id == id && string.Equals(post.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (index < 0) return false;
            posts.RemoveAt(index);
            await WriteAsync(posts, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    private static CommunityPostResponse ToResponse(CommunityPost post)
        => new(post.Id, post.Title, post.Caption, post.CreatedAt);

    private async Task<List<CommunityPost>> ReadAsync(CancellationToken cancellationToken)
    {
        if (!File.Exists(_dataPath)) return [];
        await using var stream = File.OpenRead(_dataPath);
        return await JsonSerializer.DeserializeAsync<List<CommunityPost>>(stream, _jsonOptions, cancellationToken)
            ?? throw new InvalidDataException("投稿データが空です。");
    }

    private async Task WriteAsync(List<CommunityPost> posts, CancellationToken cancellationToken)
    {
        var directory = Path.GetDirectoryName(_dataPath)!;
        Directory.CreateDirectory(directory);
        var temporaryPath = Path.Combine(directory, $"posts-{Guid.NewGuid():N}.tmp");
        await using (var stream = new FileStream(temporaryPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
        {
            await JsonSerializer.SerializeAsync(stream, posts, _jsonOptions, cancellationToken);
            await stream.FlushAsync(cancellationToken);
        }
        File.Move(temporaryPath, _dataPath, overwrite: true);
    }
}
