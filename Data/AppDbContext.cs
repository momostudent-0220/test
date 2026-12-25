using FurugiApp.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace FurugiApp.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Profile> Profiles => Set<Profile>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<Clothes> Clothes => Set<Clothes>();
    public DbSet<Outfit> Outfits => Set<Outfit>();
    public DbSet<OutfitItem> OutfitItems => Set<OutfitItem>();
    public DbSet<Judgment> Judgments => Set<Judgment>();
    public DbSet<ImageGeneration> ImageGenerations => Set<ImageGeneration>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<Invite> Invites => Set<Invite>();
    public DbSet<Report> Reports => Set<Report>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Profile>().Property(x => x.Plan).HasDefaultValue("free");
        modelBuilder.Entity<Outfit>().Property(x => x.IsSample).HasDefaultValue(false);
        modelBuilder.Entity<Post>().Property(x => x.IsHidden).HasDefaultValue(false);
        modelBuilder.Entity<OutfitItem>().HasKey(x => new { x.OutfitId, x.ClothesId });

        modelBuilder.Entity<Subscription>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Clothes>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Outfit>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<OutfitItem>().HasOne<Outfit>().WithMany().HasForeignKey(x => x.OutfitId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<OutfitItem>().HasOne<Clothes>().WithMany().HasForeignKey(x => x.ClothesId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Judgment>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<ImageGeneration>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<ImageGeneration>().HasOne<Outfit>().WithMany().HasForeignKey(x => x.OutfitId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Post>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Post>().HasOne<Outfit>().WithMany().HasForeignKey(x => x.OutfitId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Invite>().HasOne<Profile>().WithMany().HasForeignKey(x => x.CreatedBy).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Invite>().HasOne<Profile>().WithMany().HasForeignKey(x => x.UsedBy).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Report>().HasOne<Post>().WithMany().HasForeignKey(x => x.PostId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Report>().HasOne<Profile>().WithMany().HasForeignKey(x => x.ReporterId).OnDelete(DeleteBehavior.Restrict);
    }
}
