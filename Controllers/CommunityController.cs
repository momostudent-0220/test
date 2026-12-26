using FurugiApp.Models;
using FurugiApp.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FurugiApp.Controllers;

[Authorize(Policy = "Account")]
public sealed class CommunityController(CommunityPostService posts) : Controller
{
    private string Owner => User.FindFirst("sub")?.Value ?? throw new InvalidOperationException("SupabaseユーザーIDがありません。");
    private string AccessToken => User.FindFirst("access_token")?.Value ?? throw new InvalidOperationException("Supabaseアクセストークンがありません。");
    [HttpGet("/community/posts")]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
        => Json(await posts.ListAsync(Owner, cancellationToken));

    [HttpGet("/community/posts/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var post = await posts.GetAsync(Owner, id, cancellationToken);
        return post is null ? NotFound() : Json(new CommunityPostResponse(post.Id, post.Title, post.Caption, post.CreatedAt));
    }

    [HttpGet("/community/posts/{id:guid}/image")]
    public async Task<IActionResult> Image(Guid id, CancellationToken cancellationToken)
    {
        var post = await posts.GetAsync(Owner, id, cancellationToken);
        Response.Headers.CacheControl = "no-store";
        return post is null ? NotFound() : File(post.Image, "image/png");
    }

    [HttpPost("/community/posts")]
    [ValidateAntiForgeryToken]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> Create([FromForm] CreateCommunityPostRequest input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid) return BadRequest(new { message = "コーデとコメントを確認してください。" });
        try
        {
            var post = await posts.CreateAsync(Owner, AccessToken, input, cancellationToken);
            return CreatedAtAction(nameof(Get), new { id = post.Id }, post);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpDelete("/community/posts/{id:guid}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
        => await posts.DeleteAsync(Owner, id, cancellationToken)
            ? NoContent()
            : NotFound(new { message = "投稿が見つかりません。" });
}
