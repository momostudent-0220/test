using FurugiApp.Models;
using FurugiApp.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FurugiApp.Controllers;

[Authorize(Policy = "Account")]
public sealed class JudgeController(JudgeService judgeService) : Controller
{
    [HttpPost("/judge/run")]
    [ValidateAntiForgeryToken]
    [RequestSizeLimit(6 * 1024 * 1024)]
    [EnableRateLimiting("ai-judge")]
    public async Task<IActionResult> Run([FromForm] JudgeRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new { message = "気になる服の写真を選んでください。" });
        }

        try
        {
            var owner = User.Identity?.Name ?? throw new InvalidOperationException("認証されたユーザー名がありません。");
            return Ok(await judgeService.JudgeAsync(owner, request, cancellationToken));
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
        catch (AiServiceException exception)
        {
            return StatusCode(exception.StatusCode, new { message = exception.Message });
        }
    }
}
