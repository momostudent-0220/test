using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FurugiApp.Models;

namespace FurugiApp.Services;

public sealed class OpenAiClient(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<OpenAiClient> logger)
{
    private const string Endpoint = "https://api.openai.com/v1/chat/completions";
    private const string DefaultModel = "gpt-4o-mini";
    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<JudgeResult> JudgeAsync(
        byte[] photo,
        string contentType,
        IReadOnlyList<Clothing> closet,
        CancellationToken cancellationToken)
    {
        var apiKey = configuration["OpenAI:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new AiServiceException(
                "AIを使うには、環境変数 OpenAI__ApiKey にAPIキーを設定してください。",
                StatusCodes.Status503ServiceUnavailable);
        }

        var closetDescription = closet.Count == 0
            ? "手持ちの服はまだ登録されていません。"
            : string.Join("\n", closet.Take(20).Select(item =>
                $"- {item.Name}: 種類={item.Category}, 色={item.Color}, 季節={string.Join("・", item.Seasons)}"));

        using var request = new HttpRequestMessage(HttpMethod.Post, Endpoint);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        request.Content = JsonContent.Create(new
        {
            model = configuration["OpenAI:Model"] ?? DefaultModel,
            max_completion_tokens = 500,
            response_format = new { type = "json_object" },
            messages = new object[]
            {
                new
                {
                    role = "system",
                    content = "あなたは古着選びを手伝うアドバイザーです。写真と手持ち情報に基づいて日本語で回答してください。断定や購入の強要を避け、情報が不明なら不明と伝えてください。必ずJSONオブジェクトだけを返し、decisionはbuyまたはskip、scoreは0から100の整数、summaryは短い説明、reasonsは2から4個の短い理由の配列にしてください。"
                },
                new
                {
                    role = "user",
                    content = new object[]
                    {
                        new
                        {
                            type = "text",
                            text = $"購入を迷っている服の写真と、手持ちの服の一覧です。色や着回し、似た服の有無を考慮して提案してください。\n手持ちの服:\n{closetDescription}"
                        },
                        new
                        {
                            type = "image_url",
                            image_url = new
                            {
                                url = $"data:{contentType};base64,{Convert.ToBase64String(photo)}",
                                detail = "low"
                            }
                        }
                    }
                }
            }
        });

        using var response = await SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("AI provider returned HTTP {StatusCode}", (int)response.StatusCode);
            throw new AiServiceException(
                "AIサービスからエラーが返されました。API設定や利用状況を確認してください.");
        }

        JsonDocument document;
        try
        {
            document = await JsonDocument.ParseAsync(
                await response.Content.ReadAsStreamAsync(cancellationToken),
                cancellationToken: cancellationToken);
        }
        catch (JsonException exception)
        {
            logger.LogWarning(exception, "AI provider response was not valid JSON");
            throw new AiServiceException("AIサービスの応答形式を読み取れませんでした。");
        }

        using (document)
        {
            if (!document.RootElement.TryGetProperty("choices", out var choices) ||
                choices.ValueKind != JsonValueKind.Array ||
                choices.GetArrayLength() == 0 ||
                !choices[0].TryGetProperty("message", out var message) ||
                !message.TryGetProperty("content", out var content) ||
                content.ValueKind != JsonValueKind.String)
            {
                throw new AiServiceException("AIサービスの応答形式を読み取れませんでした。");
            }

            AiResponse? result;
            try
            {
                result = JsonSerializer.Deserialize<AiResponse>(content.GetString()!, _jsonOptions);
            }
            catch (JsonException exception)
            {
                logger.LogWarning(exception, "AI response was not valid JSON");
                throw new AiServiceException("AIの回答を読み取れませんでした。もう一度お試しください。");
            }

            if (result is null ||
                result.Decision is not ("buy" or "skip") ||
                result.Score is < 0 or > 100 ||
                string.IsNullOrWhiteSpace(result.Summary) ||
                result.Summary.Length > 300 ||
                result.Reasons is null ||
                result.Reasons.Length is < 1 or > 5 ||
                result.Reasons.Any(reason => string.IsNullOrWhiteSpace(reason) || reason.Length > 200))
            {
                throw new AiServiceException("AIの回答が指定形式と異なります。もう一度お試しください。");
            }

            return new JudgeResult(result.Decision, result.Score, result.Summary, result.Reasons);
        }
    }

    private async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        try
        {
            return await httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        }
        catch (HttpRequestException exception)
        {
            logger.LogWarning(exception, "Could not reach AI provider");
            throw new AiServiceException("AIサービスに接続できませんでした。ネットワークを確認してください.");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new AiServiceException("AIサービスの応答が時間内にありませんでした。もう一度お試しください.");
        }
    }

    private sealed class AiResponse
    {
        public string Decision { get; init; } = "";
        public int Score { get; init; }
        public string Summary { get; init; } = "";
        public string[] Reasons { get; init; } = [];
    }
}
