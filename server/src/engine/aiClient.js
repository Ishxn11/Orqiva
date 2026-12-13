export const DEFAULT_AI_MODELS = {
    gemini: "gemini-2.5-flash",
    openai: "gpt-4o-mini"
};

function extractJson(rawText) {
    if (!rawText) return null;
    const trimmed = rawText.trim();
    const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
    return JSON.parse(candidate);
}

async function callGemini({ apiKey, model, systemPrompt, prompt, temperature, responseFormat }) {
    const resolvedModel = model?.trim() || DEFAULT_AI_MODELS.gemini;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        resolvedModel
    )}:generateContent`;

    const generationConfig = {
        temperature: Number.isFinite(Number(temperature)) ? Number(temperature) : 0.7
    };

    if (responseFormat === "json") {
        generationConfig.responseMimeType = "application/json";
    }

    const body = {
        contents: [
            {
                role: "user",
                parts: [{ text: prompt }]
            }
        ],
        generationConfig
    };

    if (systemPrompt?.trim()) {
        body.systemInstruction = {
            parts: [{ text: systemPrompt.trim() }]
        };
    }

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message =
            data?.error?.message || `Gemini API error (HTTP ${response.status})`;
        throw new Error(message);
    }

    const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((part) => part.text || "")
        .join("")
        .trim();

    if (!text) {
        throw new Error("Gemini returned an empty response.");
    }

    return {
        provider: "gemini",
        model: resolvedModel,
        text,
        usage: data?.usageMetadata
            ? {
                  inputTokens: data.usageMetadata.promptTokenCount ?? null,
                  outputTokens: data.usageMetadata.candidatesTokenCount ?? null,
                  totalTokens: data.usageMetadata.totalTokenCount ?? null
              }
            : null
    };
}

async function callOpenAI({ apiKey, model, systemPrompt, prompt, temperature, responseFormat }) {
    const resolvedModel = model?.trim() || DEFAULT_AI_MODELS.openai;
    const messages = [];

    if (systemPrompt?.trim()) {
        messages.push({ role: "system", content: systemPrompt.trim() });
    }
    messages.push({ role: "user", content: prompt });

    const body = {
        model: resolvedModel,
        temperature: Number.isFinite(Number(temperature)) ? Number(temperature) : 0.7,
        messages
    };

    if (responseFormat === "json") {
        body.response_format = { type: "json_object" };
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message =
            data?.error?.message || `OpenAI API error (HTTP ${response.status})`;
        throw new Error(message);
    }

    const text = data?.choices?.[0]?.message?.content?.trim() || "";
    if (!text) {
        throw new Error("OpenAI returned an empty response.");
    }

    return {
        provider: "openai",
        model: resolvedModel,
        text,
        usage: data?.usage
            ? {
                  inputTokens: data.usage.prompt_tokens ?? null,
                  outputTokens: data.usage.completion_tokens ?? null,
                  totalTokens: data.usage.total_tokens ?? null
              }
            : null
    };
}

export async function runAiPrompt({
    provider = "gemini",
    apiKey,
    model,
    systemPrompt = "",
    prompt,
    temperature = 0.7,
    responseFormat = "text"
}) {
    const normalizedProvider = String(provider || "").toLowerCase();

    if (!apiKey) {
        throw new Error(`Missing API key for AI provider "${normalizedProvider}".`);
    }
    if (!prompt || !String(prompt).trim()) {
        throw new Error("AI Prompt node requires a non-empty prompt.");
    }

    let result;
    if (normalizedProvider === "gemini") {
        result = await callGemini({
            apiKey,
            model,
            systemPrompt,
            prompt: String(prompt),
            temperature,
            responseFormat
        });
    } else if (normalizedProvider === "openai") {
        result = await callOpenAI({
            apiKey,
            model,
            systemPrompt,
            prompt: String(prompt),
            temperature,
            responseFormat
        });
    } else {
        throw new Error(`Unsupported AI provider "${provider}". Use "gemini" or "openai".`);
    }

    let parsed = null;
    if (responseFormat === "json") {
        try {
            parsed = extractJson(result.text);
        } catch {
            throw new Error("AI response was not valid JSON. Adjust your prompt to return strict JSON.");
        }
    }

    return {
        ...result,
        parsed
    };
}

export async function testAiConnection({ provider, apiKey, model }) {
    const result = await runAiPrompt({
        provider,
        apiKey,
        model,
        prompt: "Reply with the single word: OK",
        temperature: 0,
        responseFormat: "text"
    });

    return {
        ok: true,
        provider: result.provider,
        model: result.model,
        reply: result.text.slice(0, 60)
    };
}