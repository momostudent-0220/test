using System.Text.Json;
using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class ClothesService(IWebHostEnvironment environment)
{
    private const int MaxImageBytes = 5 * 1024 * 1024;
    private static readonly string[] Seasons = ["春", "夏", "秋", "冬"];
    private readonly string _dataPath = Path.Combine(environment.ContentRootPath, "App_Data", "clothes.json");
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<Clothing>> ListAsync(string owner, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            return (await ReadAsync(cancellationToken)).Where(item => string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase)).OrderByDescending(item => item.CreatedAt).ToArray();
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<Clothing> CreateAsync(string owner, CreateClothing input, CancellationToken cancellationToken)
    {
        var name = ValidateInfo(input.Name, input.Category, input.Color, input.Seasons);

        var (image, contentType) = await ReadPhotoAsync(input.Photo, cancellationToken);

        var item = new Clothing
        {
            Id = Guid.NewGuid(),
            Owner = owner,
            Name = name,
            Category = input.Category,
            Color = input.Color,
            Seasons = input.Seasons,
            Memo = input.Memo ?? "",
            CreatedAt = DateTimeOffset.UtcNow,
            ImageContentType = contentType,
            Image = image
        };

        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await ReadAsync(cancellationToken);
            items.Add(item);
            await WriteAsync(items, cancellationToken);
            return item;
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
            var items = await ReadAsync(cancellationToken);
            var index = items.FindIndex(item => item.Id == id && string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (index < 0) return false;
            items.RemoveAt(index);
            await WriteAsync(items, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<bool> UpdateInfoAsync(string owner, Guid id, UpdateClothingInfoRequest input, CancellationToken cancellationToken)
    {
        var name = ValidateInfo(input.Name, input.Category, input.Color, input.Seasons);
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await ReadAsync(cancellationToken);
            var item = items.FirstOrDefault(item => item.Id == id && string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (item is null) return false;

            item.Name = name;
            item.Category = input.Category;
            item.Color = input.Color;
            item.Seasons = input.Seasons;
            if (input.Memo is not null) item.Memo = input.Memo;
            await WriteAsync(items, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    private static string ValidateInfo(string name, string category, string color, string[] seasons)
    {
        name = name.Trim();
        if (name.Length == 0 || name.Length > 80 ||
            !ClothingOptions.CategoryGroups.Any(group => group.Categories.Contains(category)) ||
            !ClothingOptions.Colors.Contains(color) ||
            seasons.Any(season => !Seasons.Contains(season)) ||
            seasons.Distinct().Count() != seasons.Length)
        {
            throw new ArgumentException("入力内容を確認してください。");
        }
        return name;
    }

    public async Task<bool> UpdateImageAsync(string owner, Guid id, IFormFile? photo, CancellationToken cancellationToken)
    {
        var (image, contentType) = await ReadPhotoAsync(photo, cancellationToken);
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await ReadAsync(cancellationToken);
            var item = items.FirstOrDefault(item => item.Id == id && string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (item is null) return false;

            item.Image = image;
            item.ImageContentType = contentType;
            await WriteAsync(items, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    private static async Task<(byte[] Image, string ContentType)> ReadPhotoAsync(
        IFormFile? photo, CancellationToken cancellationToken)
    {
        if (photo is null || photo.Length == 0 || photo.Length > MaxImageBytes)
        {
            throw new ArgumentException("写真は5MB以下のJPEG・PNG・WebPを選んでください。");
        }

        await using var buffer = new MemoryStream();
        await photo.CopyToAsync(buffer, cancellationToken);
        var image = buffer.ToArray();
        var contentType = DetectImageContentType(image);
        if (contentType is null)
        {
            throw new ArgumentException("写真はJPEG・PNG・WebPを選んでください。");
        }

        return (image, contentType);
    }

    private async Task WriteAsync(List<Clothing> items, CancellationToken cancellationToken)
    {
        var directory = Path.GetDirectoryName(_dataPath)!;
        Directory.CreateDirectory(directory);
        var temporaryPath = Path.Combine(directory, $"clothes-{Guid.NewGuid():N}.tmp");
        await using (var stream = new FileStream(temporaryPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
        {
            await JsonSerializer.SerializeAsync(stream, items, _jsonOptions, cancellationToken);
            await stream.FlushAsync(cancellationToken);
        }
        File.Move(temporaryPath, _dataPath, overwrite: true);
    }

    private async Task<List<Clothing>> ReadAsync(CancellationToken cancellationToken)
    {
        if (!File.Exists(_dataPath))
        {
            return [];
        }

        await using var stream = File.OpenRead(_dataPath);
        return await JsonSerializer.DeserializeAsync<List<Clothing>>(stream, _jsonOptions, cancellationToken)
            ?? throw new InvalidDataException("服のデータが空です。");
    }

    public static string? DetectImageContentType(byte[] bytes)
    {
        ReadOnlySpan<byte> image = bytes;
        if (image.StartsWith(new byte[] { 0xff, 0xd8, 0xff })) return "image/jpeg";
        if (image.StartsWith(new byte[] { 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a })) return "image/png";
        if (image.Length >= 12 && image[..4].SequenceEqual("RIFF"u8) &&
            image.Slice(8, 4).SequenceEqual("WEBP"u8)) return "image/webp";
        return null;
    }
}
