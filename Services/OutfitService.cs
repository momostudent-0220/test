using System.Text.Json;
using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class OutfitService(IWebHostEnvironment environment, ClothesService clothes)
{
    private readonly string _dataPath = Path.Combine(environment.ContentRootPath, "App_Data", "outfits.json");
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<Outfit>> ListAsync(string owner, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            return (await ReadAsync(cancellationToken)).Where(outfit => string.Equals(outfit.Owner, owner, StringComparison.OrdinalIgnoreCase)).OrderByDescending(outfit => outfit.CreatedAt).ToArray();
        }
        finally
        {
            _gate.Release();
        }
    }

    public async Task<Outfit> CreateAsync(string owner, SaveOutfitRequest input, CancellationToken cancellationToken)
    {
        var name = input.Name.Trim();
        if (name.Length is < 1 or > 40 || input.Items.Count is < 1 or > 20 ||
            input.Items.Any(item => item.Id == Guid.Empty || !double.IsFinite(item.X) ||
                !double.IsFinite(item.Y) || !double.IsFinite(item.Size) ||
                item.X is < 0 or > 100 || item.Y is < 0 or > 100 || item.Size is < 12 or > 100) ||
            input.Items.Select(item => item.Id).Distinct().Count() != input.Items.Count)
        {
            throw new ArgumentException("名前は40文字以内、服は1〜20件で入力してください。");
        }

        var clothingIds = (await clothes.ListAsync(owner, cancellationToken)).Select(item => item.Id).ToHashSet();
        if (input.Items.Any(item => !clothingIds.Contains(item.Id)))
        {
            throw new ArgumentException("見つからない服が含まれています。ボードから外してください。");
        }

        var outfit = new Outfit(Guid.NewGuid(), name, DateTimeOffset.UtcNow, input.Items.ToArray()) { Owner = owner };
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var outfits = await ReadAsync(cancellationToken);
            outfits.Add(outfit);
            await WriteAsync(outfits, cancellationToken);
            return outfit;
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
            var outfits = await ReadAsync(cancellationToken);
            var index = outfits.FindIndex(outfit => outfit.Id == id && string.Equals(outfit.Owner, owner, StringComparison.OrdinalIgnoreCase));
            if (index < 0) return false;
            outfits.RemoveAt(index);
            await WriteAsync(outfits, cancellationToken);
            return true;
        }
        finally
        {
            _gate.Release();
        }
    }

    private async Task<List<Outfit>> ReadAsync(CancellationToken cancellationToken)
    {
        if (!File.Exists(_dataPath)) return [];
        await using var stream = File.OpenRead(_dataPath);
        return await JsonSerializer.DeserializeAsync<List<Outfit>>(stream, _jsonOptions, cancellationToken)
            ?? throw new InvalidDataException("コーデのデータが空です。");
    }

    private async Task WriteAsync(List<Outfit> outfits, CancellationToken cancellationToken)
    {
        var directory = Path.GetDirectoryName(_dataPath)!;
        Directory.CreateDirectory(directory);
        var temporaryPath = Path.Combine(directory, $"outfits-{Guid.NewGuid():N}.tmp");
        await using (var stream = new FileStream(temporaryPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
        {
            await JsonSerializer.SerializeAsync(stream, outfits, _jsonOptions, cancellationToken);
            await stream.FlushAsync(cancellationToken);
        }
        File.Move(temporaryPath, _dataPath, overwrite: true);
    }
}
