using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class OutfitService(ClothesService clothes, SupabaseService supabase)
{
    public async Task<IReadOnlyList<Outfit>> ListAsync(string owner, string accessToken, CancellationToken cancellationToken) =>
        (await supabase.ListOutfitsAsync(accessToken, cancellationToken))
            .Select(outfit => new Outfit(outfit.Id, outfit.Name, outfit.CreatedAt, outfit.Items) { Owner = owner })
            .ToArray();

    public async Task<Outfit> CreateAsync(string owner, string accessToken, SaveOutfitRequest input, CancellationToken cancellationToken)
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

        var clothingIds = (await clothes.ListAsync(owner, accessToken, cancellationToken)).Select(item => item.Id).ToHashSet();
        if (input.Items.Any(item => !clothingIds.Contains(item.Id)))
        {
            throw new ArgumentException("見つからない服が含まれています。ボードから外してください。");
        }

        var outfit = new Outfit(Guid.NewGuid(), name, DateTimeOffset.UtcNow, input.Items.ToArray()) { Owner = owner };
        await supabase.InsertOutfitAsync(outfit.Id, outfit.Name, outfit.Items, accessToken, cancellationToken);
        return outfit;
    }

    public async Task<bool> DeleteAsync(string owner, string accessToken, Guid id, CancellationToken cancellationToken)
    {
        var owned = (await supabase.ListOutfitsAsync(accessToken, cancellationToken)).Any(outfit => outfit.Id == id);
        if (!owned) return false;
        await supabase.DeleteOutfitAsync(id, accessToken, cancellationToken);
        return true;
    }
}
