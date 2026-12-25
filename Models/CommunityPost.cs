using System.ComponentModel.DataAnnotations;

namespace FurugiApp.Models;

/// <summary>このPCに保存された投稿。</summary>
public sealed record CommunityPost(Guid Id, string Title, string Caption, DateTimeOffset CreatedAt, byte[] Image)
{
    public string Owner { get; init; } = "momo";
}

/// <summary>投稿の一覧に表示する情報。</summary>
public sealed record CommunityPostResponse(Guid Id, string Title, string Caption, DateTimeOffset CreatedAt);

/// <summary>保存済みコーデの投稿に必要な情報。</summary>
public sealed record CreateCommunityPostRequest
{
    [Required]
    public Guid? OutfitId { get; init; }

    [StringLength(200)]
    public string? Caption { get; init; }

    [Required]
    public IFormFile? Image { get; init; }
}
