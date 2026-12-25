using System.ComponentModel.DataAnnotations;

namespace FurugiApp.Models;

public sealed class JudgeRequest
{
    [Required(ErrorMessage = "気になる服の写真を選んでください。")]
    public IFormFile? Photo { get; set; }

    public bool Consent { get; set; }
}

public sealed record JudgeResult(string Decision, int Score, string Summary, IReadOnlyList<string> Reasons);
