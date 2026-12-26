using FurugiApp.Models;
using FurugiApp.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FurugiApp.Controllers;

[Authorize(Policy = "Account")]
public sealed class ClosetController(ClothesService clothes, OutfitService outfits) : Controller
{
    private string Owner => User.FindFirst("sub")?.Value ?? throw new InvalidOperationException("SupabaseユーザーIDがありません。");
    private string AccessToken => User.FindFirst("access_token")?.Value ?? throw new InvalidOperationException("Supabaseアクセストークンがありません。");

    [HttpGet("/")]
    [AllowAnonymous]
    public IActionResult Index()
    {
        Response.Headers.CacheControl = "no-store";
        return View();
    }

    [HttpGet("/closet/outfits")]
    public async Task<IActionResult> Outfits(CancellationToken cancellationToken)
        => Json((await outfits.ListAsync(Owner, AccessToken, cancellationToken)).Select(outfit => new { outfit.Id, outfit.Name, outfit.CreatedAt, outfit.Items }));

    [HttpPost("/closet/outfits")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> CreateOutfit([FromForm] SaveOutfitRequest input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid) return BadRequest(new { message = "コーデの入力内容を確認してください。" });
        try
        {
            var outfit = await outfits.CreateAsync(Owner, AccessToken, input, cancellationToken);
            return Created("/closet/outfits", new { outfit.Id, outfit.Name, outfit.CreatedAt, outfit.Items });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpDelete("/closet/outfits/{id:guid}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteOutfit(Guid id, CancellationToken cancellationToken)
        => await outfits.DeleteAsync(Owner, AccessToken, id, cancellationToken)
            ? NoContent()
            : NotFound(new { message = "コーデが見つかりません。" });

    [HttpGet("/closet/items")]
    public async Task<IActionResult> Items(CancellationToken cancellationToken)
    {
        var items = await clothes.ListAsync(Owner, AccessToken, cancellationToken);
        return Json(items.Select(item => new
        {
            item.Id, item.Name, item.Category, item.Color, item.Seasons, item.Memo, item.CreatedAt
        }));
    }

    [HttpGet("/closet/images/{id:guid}")]
    public async Task<IActionResult> Image(Guid id, CancellationToken cancellationToken)
    {
        var items = await clothes.ListAsync(Owner, AccessToken, cancellationToken);
        var item = items.FirstOrDefault(item => item.Id == id);
        Response.Headers.CacheControl = "no-store";
        if (item is null) return NotFound();
        try
        {
            var signedUrl = await clothes.CreateSignedUrlAsync(item.ImagePath, AccessToken, cancellationToken);
            return Redirect(signedUrl);
        }
        catch (HttpRequestException)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "画像を読み込めませんでした。時間をおいて再度お試しください。" });
        }
    }

    [HttpDelete("/closet/items/{id:guid}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
        => await clothes.DeleteAsync(Owner, AccessToken, id, cancellationToken)
            ? NoContent()
            : NotFound(new { message = "服が見つかりません。" });

    [HttpPost("/closet/items")]
    [ValidateAntiForgeryToken]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> Create([FromForm] CreateClothing input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new { message = "名前と写真を入力してください。" });
        }
        try
        {
            var item = await clothes.CreateAsync(Owner, AccessToken, input, cancellationToken);
            return Ok(new { item.Id });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
        catch (HttpRequestException)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "Supabaseへ登録できませんでした。ログインし直して再度お試しください。" });
        }

    }

    [HttpPut("/closet/items/{id:guid}/info")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateInfo(
        Guid id, [FromForm] UpdateClothingInfoRequest input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new { message = "入力内容を確認してください。" });
        }

        try
        {
            return await clothes.UpdateInfoAsync(Owner, AccessToken, id, input, cancellationToken)
                ? Ok(new { id })
                : NotFound(new { message = "服が見つかりません。" });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpPut("/closet/items/{id:guid}/image")]
    [ValidateAntiForgeryToken]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> UpdateImage(
        Guid id, [FromForm] UpdateClothingImageRequest input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new { message = "写真を選択してください。" });
        }

        try
        {
            return await clothes.UpdateImageAsync(Owner, AccessToken, id, input.Photo, cancellationToken)
                ? Ok(new { id })
                : NotFound(new { message = "服が見つかりません。" });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
        catch (HttpRequestException)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "画像をSupabaseへ保存できませんでした。ログインし直して再度お試しください。" });
        }
    }
}
