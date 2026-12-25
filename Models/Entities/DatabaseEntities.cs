using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace FurugiApp.Models.Entities;

[Table("profiles")]
public sealed class Profile
{
    [Column("id")] public Guid Id { get; set; }
    [Column("plan")] public string Plan { get; set; } = "free";
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("subscriptions")]
public sealed class Subscription
{
    [Column("id")] public Guid Id { get; set; }
    [Column("user_id")] public Guid UserId { get; set; }
    [Column("stripe_customer_id")] public string? StripeCustomerId { get; set; }
    [Column("status")] public string Status { get; set; } = "";
    [Column("current_period_end")] public DateTimeOffset? CurrentPeriodEnd { get; set; }
}

[Table("clothes")]
public sealed class Clothes
{
    [Column("id")] public Guid Id { get; set; }
    [Column("user_id")] public Guid UserId { get; set; }
    [Column("image_url")] public string ImageUrl { get; set; } = "";
    [Column("cutout_url")] public string? CutoutUrl { get; set; }
    [Column("category")] public string Category { get; set; } = "";
    [Column("color")] public string Color { get; set; } = "";
    [Column("season")] public string? Season { get; set; }
    [Column("shop_name")] public string? ShopName { get; set; }
    [Column("era")] public string? Era { get; set; }
    [Column("memo")] public string? Memo { get; set; }
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("outfits")]
public sealed class Outfit
{
    [Column("id")] public Guid Id { get; set; }
    [Column("user_id")] public Guid UserId { get; set; }
    [Column("name")] public string? Name { get; set; }
    [Column("source")] public string Source { get; set; } = "";
    [Column("image_url")] public string? ImageUrl { get; set; }
    [Column("is_sample")] public bool IsSample { get; set; }
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("outfit_items")]
public sealed class OutfitItem
{
    [Column("outfit_id")] public Guid OutfitId { get; set; }
    [Column("clothes_id")] public Guid ClothesId { get; set; }
}

[Table("judgments")]
public sealed class Judgment
{
    [Column("id")] public Guid Id { get; set; }
    [Column("user_id")] public Guid UserId { get; set; }
    [Column("shop_photo_url")] public string ShopPhotoUrl { get; set; } = "";
    [Column("category")] public string? Category { get; set; }
    [Column("color")] public string? Color { get; set; }
    [Column("result")] public string Result { get; set; } = "";
    [Column("reason")] public string? Reason { get; set; }
    [Column("suggestion", TypeName = "jsonb")] public string? Suggestion { get; set; }
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("image_generations")]
public sealed class ImageGeneration
{
    [Column("id")] public Guid Id { get; set; }
    [Column("user_id")] public Guid UserId { get; set; }
    [Column("outfit_id")] public Guid? OutfitId { get; set; }
    [Column("image_url")] public string ImageUrl { get; set; } = "";
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("posts")]
public sealed class Post
{
    [Column("id")] public Guid Id { get; set; }
    [Column("user_id")] public Guid UserId { get; set; }
    [Column("outfit_id")] public Guid OutfitId { get; set; }
    [Column("visibility")] public string Visibility { get; set; } = "";
    [Column("is_hidden")] public bool IsHidden { get; set; }
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("invites")]
public sealed class Invite
{
    [Key, Column("code")] public string Code { get; set; } = "";
    [Column("created_by")] public Guid CreatedBy { get; set; }
    [Column("used_by")] public Guid? UsedBy { get; set; }
    [Column("used_at")] public DateTimeOffset? UsedAt { get; set; }
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}

[Table("reports")]
public sealed class Report
{
    [Column("id")] public Guid Id { get; set; }
    [Column("post_id")] public Guid PostId { get; set; }
    [Column("reporter_id")] public Guid ReporterId { get; set; }
    [Column("reason")] public string? Reason { get; set; }
    [Column("status")] public string Status { get; set; } = "";
    [Column("created_at")] public DateTimeOffset CreatedAt { get; set; }
}
