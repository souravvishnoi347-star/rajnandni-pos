import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export const maxDuration = 60;

interface ImageInputPayload {
  data: string;
  mimeType: string;
}

interface GenerateRequestBody {
  apiKey?: string;
  model?: string;
  prompt: string;
  aspectRatio?: "3:4" | "4:5" | "1:1";
  imageSize?: "1K" | "2K";
  previousInteractionId?: string;
  images?: ImageInputPayload[];
}

function stripDataUrlPrefix(base64OrDataUrl: string): { data: string; mimeType?: string } {
  const match = base64OrDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { data: base64OrDataUrl };
}

function formatGeminiError(err: unknown): { message: string; status: number } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("api key not valid") || lower.includes("unauthorized") || lower.includes("401")) {
    return {
      status: 401,
      message: "Gemini API key invalid hai. Google AI Studio se valid key copy karke dobara check karein.",
    };
  }
  if (lower.includes("quota") || lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("billing")) {
    return {
      status: 429,
      message: "API quota ya billing limit hit ho gayi hai. Google Cloud Billing enabled hai ya nahi, ek baar check karein.",
    };
  }
  if (lower.includes("safety") || lower.includes("blocked") || lower.includes("policy")) {
    return {
      status: 422,
      message: "Safety filter ne yeh image block ki hai. Product notes ya angle adjust karke dobara try karein.",
    };
  }
  return { status: 500, message: raw || "Image generate karne me error aaya." };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateRequestBody;
    const apiKey = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key missing hai. Upar settings me apni Gemini API key enter karein." },
        { status: 400 }
      );
    }

    if (!body.prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = body.model || "gemini-nano-banana-2.1";
    const aspectRatio = body.aspectRatio || "3:4";
    const imageSize = body.imageSize || "1K";

    type InteractionContent =
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string };

    const inputParts: InteractionContent[] = [{ type: "text", text: body.prompt }];

    if (Array.isArray(body.images)) {
      for (const img of body.images) {
        if (!img?.data) continue;
        const parsed = stripDataUrlPrefix(img.data);
        inputParts.push({
          type: "image",
          mime_type: img.mimeType || parsed.mimeType || "image/jpeg",
          data: parsed.data,
        });
      }
    }

    const interaction = await ai.interactions.create({
      model,
      input: inputParts,
      ...(body.previousInteractionId
        ? { previous_interaction_id: body.previousInteractionId }
        : {}),
      response_format: {
        type: "image",
        mime_type: "image/jpeg",
        aspect_ratio: aspectRatio,
        image_size: imageSize,
      },
    });

    const generated = interaction.output_image;
    if (!generated?.data) {
      return NextResponse.json(
        {
          error:
            interaction.output_text ||
            "Model ne image return nahi ki. Ek baar dobara try karein ya Nano Banana 2.1 select karein.",
        },
        { status: 422 }
      );
    }

    const mime = generated.mime_type || "image/jpeg";
    return NextResponse.json({
      imageDataUrl: `data:${mime};base64,${generated.data}`,
      interactionId: interaction.id,
      model,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
