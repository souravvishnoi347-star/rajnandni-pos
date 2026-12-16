export type MarketplaceId = "meesho" | "amazon" | "instagram";

export type GarmentCategory =
  | "kurti"
  | "saree"
  | "lehenga"
  | "blouse"
  | "handbag"
  | "kidswear";

export type ModelPresetId =
  | "indian_studio"
  | "indian_festive"
  | "indian_plus"
  | "mannequin_ghost";

export type AngleId = "front" | "three_quarter" | "side_drape" | "back";

export type GeminiImageModel =
  | "gemini-nano-banana-2.1"
  | "gemini-3.1-flash-lite-image"
  | "gemini-3-pro-image";

export interface MarketplacePreset {
  id: MarketplaceId;
  label: string;
  aspectRatio: "3:4" | "4:5" | "1:1";
  backgroundRule: string;
  badge: string;
}

export const MARKETPLACE_PRESETS: Record<MarketplaceId, MarketplacePreset> = {
  meesho: {
    id: "meesho",
    label: "Meesho",
    aspectRatio: "3:4",
    badge: "3:4 Studio / Pastel",
    backgroundRule:
      "Clean, bright, soft neutral off-white or subtle warm studio backdrop (#F7F5F2) with soft natural shadows, crisp full-garment visibility, high-converting Indian e-commerce catalog look, no text, no watermarks, no borders.",
  },
  amazon: {
    id: "amazon",
    label: "Amazon / Flipkart",
    aspectRatio: "3:4",
    badge: "3:4 Pure White BG",
    backgroundRule:
      "Pure solid #FFFFFF seamless studio white background, commercial e-commerce product photography lighting, crisp edges, zero props, zero text, zero watermarks.",
  },
  instagram: {
    id: "instagram",
    label: "Instagram / WhatsApp",
    aspectRatio: "4:5",
    badge: "4:5 Boutique Editorial",
    backgroundRule:
      "Warm luxury Indian boutique editorial studio background with soft golden hour lighting and subtle heritage interior blur, high-end couture look, no text, no watermarks.",
  },
};

export const MODEL_PRESETS: Record<
  ModelPresetId,
  { id: ModelPresetId; label: string; prompt: string }
> = {
  indian_studio: {
    id: "indian_studio",
    label: "Indian Model (Classic Studio)",
    prompt:
      "A graceful young North Indian female fashion model (mid-20s, warm medium skin tone, natural makeup, neat soft-wavy dark hair, minimal ethnic earrings), standing with confident natural posture.",
  },
  indian_festive: {
    id: "indian_festive",
    label: "Indian Model (Festive / Bridal)",
    prompt:
      "An elegant Indian female couture model (mid-20s, radiant skin, subtle festive bindi, traditional jhumkas, soft-styled dark hair), poised with warm graceful expression.",
  },
  indian_plus: {
    id: "indian_plus",
    label: "Indian Model (Curvy / Plus-Size)",
    prompt:
      "A confident curvy Indian female fashion model (late-20s, size XL/XXL, natural warm smile, neat dark hair, minimal jewelry), natural flattering posture.",
  },
  mannequin_ghost: {
    id: "mannequin_ghost",
    label: "Ghost Mannequin (No Face)",
    prompt:
      "Invisible ghost mannequin 3D product photography (no human model, no visible mannequin stand), showing realistic garment shape, drape, and inner collar structure cleanly.",
  },
};

export const GARMENT_CATEGORIES: { id: GarmentCategory; label: string; fitNote: string }[] = [
  {
    id: "kurti",
    label: "Kurti / Suit Set",
    fitNote: "Ensure exact kurti length, sleeve style, neckline embroidery, dupatta drape (if present), and bottom wear coordination.",
  },
  {
    id: "saree",
    label: "Saree",
    fitNote: "Drape the saree neatly in classic Nivi style showing the pallu border, pleats, and matching blouse accurately.",
  },
  {
    id: "lehenga",
    label: "Lehenga / Bridal",
    fitNote: "Showcase the full flared lehenga skirt, choli/blouse embroidery, and gracefully draped dupatta.",
  },
  {
    id: "blouse",
    label: "Blouse",
    fitNote: "Frame from waist up to highlight exact blouse cut, neckline, sleeve work, and back/front hooks.",
  },
  {
    id: "handbag",
    label: "Handbag / Clutch",
    fitNote: "Model holding or wearing the handbag naturally at hip/shoulder level so hardware, stitching, and size proportion are crystal clear.",
  },
  {
    id: "kidswear",
    label: "Kids Wear",
    fitNote: "Use an age-appropriate cheerful Indian child model wearing the exact outfit cleanly in a bright studio.",
  },
];

export const ANGLE_CONFIGS: Record<
  AngleId,
  { id: AngleId; label: string; shortLabel: string; instruction: string }
> = {
  front: {
    id: "front",
    label: "Front Hero Shot",
    shortLabel: "Front",
    instruction:
      "Full front-facing catalog pose looking straight at the camera, arms relaxed naturally so the entire front design, neckline, sleeves, and hem are 100% unobstructed and clearly visible.",
  },
  three_quarter: {
    id: "three_quarter",
    label: "3/4th Angle Pose",
    shortLabel: "3/4th Pose",
    instruction:
      "Keep the EXACT same model, face, hair, lighting, and garment from the previous image, but turn the model 35 degrees into a natural 3/4th e-commerce pose to show garment fitting, silhouette, and side fall.",
  },
  side_drape: {
    id: "side_drape",
    label: "Side / Styling Pose",
    shortLabel: "Side / Styling",
    instruction:
      "Keep the EXACT same model, face, hair, lighting, and garment from the previous image, posed in a graceful slight side-profile / movement pose showcasing fabric drape, flare, and border details.",
  },
  back: {
    id: "back",
    label: "Back View",
    shortLabel: "Back View",
    instruction:
      "Keep the EXACT same model, hair, lighting, and background from the previous image, now turned around showing a clean full back view of the outfit. Follow the uploaded back reference image accurately if provided.",
  },
};

export const MODEL_OPTIONS: {
  id: GeminiImageModel;
  label: string;
  costHint: string;
  badge: string;
}[] = [
  {
    id: "gemini-3.1-flash-lite-image",
    label: "Nano Banana 2 Lite",
    costHint: "~₹3 / image (Fastest & Cheapest)",
    badge: "Best Value",
  },
  {
    id: "gemini-nano-banana-2.1",
    label: "Nano Banana 2.1",
    costHint: "Balanced Quality & Multi-Turn Consistency",
    badge: "Recommended",
  },
  {
    id: "gemini-3-pro-image",
    label: "Nano Banana Pro",
    costHint: "Highest Detail (Heavy Zari / Bridal)",
    badge: "Pro Detail",
  },
];

export function buildAnglePrompt(params: {
  angle: AngleId;
  marketplace: MarketplaceId;
  category: GarmentCategory;
  modelPreset: ModelPresetId;
  productNotes?: string;
  hasCustomModelRef?: boolean;
  hasBackPhoto?: boolean;
}): string {
  const mp = MARKETPLACE_PRESETS[params.marketplace];
  const cat = GARMENT_CATEGORIES.find((c) => c.id === params.category) ?? GARMENT_CATEGORIES[0];
  const modelDesc = params.hasCustomModelRef
    ? "Use the exact person/model shown in the provided model reference photo (preserve their face, skin tone, and hair)."
    : MODEL_PRESETS[params.modelPreset].prompt;
  const angleCfg = ANGLE_CONFIGS[params.angle];

  const fidelityRules = [
    "STRICT GARMENT FIDELITY: Preserve the exact fabric color, print pattern, embroidery, zari/sequin work, lace border, neckline cut, and sleeve design from the uploaded raw product photo.",
    "Do NOT invent new patterns, alter colors, or simplify intricate embroidery.",
    cat.fitNote,
  ].join(" ");

  if (params.angle === "front") {
    return [
      `Create a high-resolution commercial e-commerce fashion catalog photograph for ${mp.label}.`,
      modelDesc,
      `The model is wearing the exact ${cat.label} shown in the uploaded raw product image.`,
      angleCfg.instruction,
      fidelityRules,
      params.productNotes?.trim() ? `Additional product details: ${params.productNotes.trim()}.` : "",
      `Background & Lighting: ${mp.backgroundRule}`,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  return [
    angleCfg.instruction,
    params.angle === "back" && params.hasBackPhoto
      ? "Use the newly attached BACK raw product photo as the ground truth for the back neckline, ties/dori, and back embroidery."
      : "",
    fidelityRules,
    `Background & Lighting: ${mp.backgroundRule}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
