using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class JudgeService(ClothesService clothes, OpenAiClient aiClient)
{
    private const int MaxImageBytes = 5 * 1024 * 1024;

    public async Task<JudgeResult> JudgeAsync(
        string owner,
        string accessToken,
        JudgeRequest request,
        CancellationToken cancellationToken)
    {
        if (!request.Consent)
        {
            throw new ArgumentException("写真をAIサービスへ送信することに同意してください。");
        }

        var photo = request.Photo;
        if (photo is null || photo.Length == 0 || photo.Length > MaxImageBytes)
        {
            throw new ArgumentException("写真は5MB以下のJPEG・PNG・WebPを選んでください。");
        }

        await using var buffer = new MemoryStream();
        await photo.CopyToAsync(buffer, cancellationToken);
        var image = buffer.ToArray();
        var contentType = ClothesService.DetectImageContentType(image);
        if (contentType is null)
        {
            throw new ArgumentException("写真はJPEG・PNG・WebPを選んでください。");
        }

        var closetItems = await clothes.ListAsync(owner, accessToken, cancellationToken);
        return await aiClient.JudgeAsync(image, contentType, closetItems, cancellationToken);
    }
}
