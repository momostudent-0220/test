using System.ComponentModel.DataAnnotations;

namespace FurugiApp.Models;

/// <summary>コーデの服とボード上の配置。</summary>
public sealed record OutfitItem
{
    public Guid Id { get; init; }
    public double X { get; init; }
    public double Y { get; init; }
    public double Size { get; init; }
}

/// <summary>保存済みコーデ。</summary>
public sealed record Outfit(Guid Id, string Name, DateTimeOffset CreatedAt, IReadOnlyList<OutfitItem> Items)
{
    public string Owner { get; init; } = "momo";
}

/// <summary>コーデを保存する入力。</summary>
public sealed record SaveOutfitRequest
{
    [Required, StringLength(40)]
    public string Name { get; init; } = "";

    public List<OutfitItem> Items { get; init; } = [];
}
