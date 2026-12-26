using System.ComponentModel.DataAnnotations;

namespace FurugiApp.Models;

public sealed class Clothing
{
    // Owner がない旧データは、指定された momo に引き継ぐ。
    public string Owner { get; set; } = "momo";
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public string Color { get; set; } = "";
    public string[] Seasons { get; set; } = [];
    public string Memo { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
    public string ImageContentType { get; set; } = "";
    public string ImagePath { get; set; } = "";
    public byte[] Image { get; set; } = [];
}

public sealed class CreateClothing
{
    [Required(ErrorMessage = "アイテム名を入力してください。")]
    [StringLength(80, ErrorMessage = "アイテム名は80文字以内にしてください。")]
    public string Name { get; set; } = "";

    [Required]
    public string Category { get; set; } = "";
    [Required]
    public string Color { get; set; } = "";

    public string[] Seasons { get; set; } = [];

    [StringLength(1000)]
    [DisplayFormat(ConvertEmptyStringToNull = false)]
    public string? Memo { get; set; }

    [Required(ErrorMessage = "服の写真を選択してください。")]
    public IFormFile? Photo { get; set; }
}

/// <summary>服の画像を更新するための写真。</summary>
public sealed record UpdateClothingImageRequest
{
    [Required]
    public IFormFile? Photo { get; init; }
}

/// <summary>服の名前、種類、色、季節を更新する入力。</summary>
public sealed record UpdateClothingInfoRequest
{
    [Required]
    [StringLength(80)]
    public string Name { get; init; } = "";

    [Required]
    public string Category { get; init; } = "";
    [Required]
    public string Color { get; init; } = "";

    public string[] Seasons { get; init; } = [];

    [StringLength(1000)]
    [DisplayFormat(ConvertEmptyStringToNull = false)]
    public string? Memo { get; init; }
}
