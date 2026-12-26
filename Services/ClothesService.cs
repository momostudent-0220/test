using System.Text.Json;
using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class ClothesService(IWebHostEnvironment environment, SupabaseService supabase)
{
    private const int MaxImageBytes = 5 * 1024 * 1024;
    private static readonly string[] Seasons = ["春", "夏", "秋", "冬"];
    private readonly string _dataPath = Path.Combine(environment.ContentRootPath, "App_Data", "clothes.json");
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<Clothing>> ListAsync(string owner, string accessToken, CancellationToken cancellationToken)
    {
        var remoteItems = await supabase.ListClothesAsync(accessToken, cancellationToken);
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var localItems = await ReadAsync(cancellationToken);
            return remoteItems.Select(remote =>
            {
                var local = localItems.FirstOrDefault(item => item.Id == remote.Id);
                return new Clothing
                {
                    Id = remote.Id,
                    Owner = owner,
                    Name = !string.IsNullOrWhiteSpace(remote.Name) ? remote.Name : local?.Name ?? "",
                    Category = !string.IsNullOrWhiteSpace(remote.Category) ? remote.Category : local?.Category ?? "",
                    Color = !string.IsNullOrWhiteSpace(remote.Color) ? remote.Color : local?.Color ?? "",
                    Seasons = remote.Seasons is { Length: > 0 } ? remote.Seasons : local?.Seasons ?? [],
                    Memo = !string.IsNullOrWhiteSpace(remote.Memo) ? remote.Memo : local?.Memo ?? "",
                    CreatedAt = remote.CreatedAt,
                    ImageContentType = "",
                    ImagePath = remote.ImagePath,
                    Image = []
                };
            }).ToArray();
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<Clothing> CreateAsync(string owner, string accessToken, CreateClothing input, CancellationToken cancellationToken)
    {
        var name = ValidateInfo(input.Name, input.Category, input.Color, input.Seasons);

        var (image, contentType) = await ReadPhotoAsync(input.Photo, cancellationToken);
        var id = Guid.NewGuid();
        var extension = contentType switch
        {
            "image/png" => "png",
            "image/webp" => "webp",
            _ => "jpg"
        };
        var imagePath = SupabaseService.ClothingPath(owner, id, extension);

        var item = new Clothing
        {
            Id = id,
            Owner = owner,
            Name = name,
            Category = input.Category,
            Color = input.Color,
            Seasons = input.Seasons,
            Memo = input.Memo ?? "",
            CreatedAt = DateTimeOffset.UtcNow,
            ImageContentType = contentType,
            ImagePath = imagePath,
            Image = []
        };

        await supabase.UploadClothingImageAsync(owner, id, extension, image, accessToken, cancellationToken);
        try
        {
            await supabase.InsertClothingAsync(id, input.Category, imagePath, accessToken, cancellationToken,
                name, input.Color, input.Seasons, input.Memo);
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
        catch (Exception originalException)
        {
            var cleanupErrors = new List<Exception>();
            try { await supabase.DeleteClothingRowAsync(id, accessToken, cancellationToken); } catch (Exception cleanupException) { cleanupErrors.Add(cleanupException); }
            try { await supabase.DeleteClothingImageAsync(imagePath, accessToken, cancellationToken); } catch (Exception cleanupException) { cleanupErrors.Add(cleanupException); }
            if (cleanupErrors.Count > 0)
                throw new AggregateException("登録に失敗し、Supabase上の一時データも削除できませんでした。", [originalException, .. cleanupErrors]);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(string owner, string accessToken, Guid id, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await ReadAsync(cancellationToken);
            var index = items.FindIndex(item => item.Id == id && string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (index < 0) return false;
            var item = items[index];
            await supabase.DeleteClothingRowAsync(id, accessToken, cancellationToken);
            if (!string.IsNullOrWhiteSpace(item.ImagePath))
                await supabase.DeleteClothingImageAsync(item.ImagePath, accessToken, cancellationToken);
            items.RemoveAt(index);
            await WriteAsync(items, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<bool> UpdateInfoAsync(string owner, string accessToken, Guid id, UpdateClothingInfoRequest input, CancellationToken cancellationToken)
    {
        var name = ValidateInfo(input.Name, input.Category, input.Color, input.Seasons);
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await ReadAsync(cancellationToken);
            var item = items.FirstOrDefault(item => item.Id == id && string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (item is null) return false;

            var oldInfo = (item.Name, item.Category, item.Color, item.Seasons, item.Memo);
            await supabase.UpdateClothingInfoAsync(id, name, input.Category, input.Color, input.Seasons, input.Memo, accessToken, cancellationToken);
            item.Name = name;
            item.Category = input.Category;
            item.Color = input.Color;
            item.Seasons = input.Seasons;
            if (input.Memo is not null) item.Memo = input.Memo;
            try
            {
                await WriteAsync(items, cancellationToken);
            }
            catch (Exception originalException)
            {
                try
                {
                    await supabase.UpdateClothingInfoAsync(id, oldInfo.Name, oldInfo.Category, oldInfo.Color,
                        oldInfo.Seasons, oldInfo.Memo, accessToken, cancellationToken);
                }
                catch (Exception rollbackException)
                {
                    throw new AggregateException("服の情報保存に失敗し、Supabase側の詳細も復元できませんでした。", originalException, rollbackException);
                }
                throw;
            }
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

    public async Task<bool> UpdateImageAsync(string owner, string accessToken, Guid id, IFormFile? photo, CancellationToken cancellationToken)
    {
        var (image, contentType) = await ReadPhotoAsync(photo, cancellationToken);
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await ReadAsync(cancellationToken);
            var item = items.FirstOrDefault(item => item.Id == id && string.Equals(item.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (item is null) return false;
            var oldPath = item.ImagePath;
            var extension = contentType == "image/webp" ? "webp" : "jpg";
            var newPath = SupabaseService.ClothingPath(owner, Guid.NewGuid(), extension);
            var newId = Path.GetFileNameWithoutExtension(newPath);
            await supabase.UploadClothingImageAsync(owner, Guid.ParseExact(newId, "N"), extension, image, accessToken, cancellationToken);
            try
            {
                await supabase.UpdateClothingImagePathAsync(id, newPath, accessToken, cancellationToken);
                item.ImagePath = newPath;
                item.Image = [];
                item.ImageContentType = contentType;
                await WriteAsync(items, cancellationToken);
            }
            catch (Exception originalException)
            {
                var cleanupErrors = new List<Exception>();
                if (!string.IsNullOrWhiteSpace(oldPath))
                {
                    try { await supabase.UpdateClothingImagePathAsync(id, oldPath, accessToken, cancellationToken); } catch (Exception cleanupException) { cleanupErrors.Add(cleanupException); }
                }
                try { await supabase.DeleteClothingImageAsync(newPath, accessToken, cancellationToken); } catch (Exception cleanupException) { cleanupErrors.Add(cleanupException); }
                if (cleanupErrors.Count > 0)
                    throw new AggregateException("画像更新に失敗し、Supabase側の復元処理も完了できませんでした。", [originalException, .. cleanupErrors]);
                throw;
            }
            if (!string.IsNullOrWhiteSpace(oldPath))
                await supabase.DeleteClothingImageAsync(oldPath, accessToken, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    public Task<string> CreateSignedUrlAsync(string imagePath, string accessToken, CancellationToken cancellationToken) =>
        supabase.CreateSignedImageUrlAsync(imagePath, accessToken, cancellationToken);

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

        if (contentType is not ("image/jpeg" or "image/png" or "image/webp"))
            throw new ArgumentException("アップロード可能な形式はJPEG・PNG・WebPです。");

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
