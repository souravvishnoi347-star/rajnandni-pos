"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  Check,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  ANGLE_CONFIGS,
  AngleId,
  buildAnglePrompt,
  GARMENT_CATEGORIES,
  GarmentCategory,
  GeminiImageModel,
  MARKETPLACE_PRESETS,
  MarketplaceId,
  MODEL_OPTIONS,
  MODEL_PRESETS,
  ModelPresetId,
} from "@/lib/studioPrompts";
import { compressImageForAI, downloadDataUrl } from "@/lib/imageUtils";

interface UploadedPhoto {
  dataUrl: string;
  mimeType: string;
  name: string;
}

interface GeneratedShot {
  angle: AngleId;
  label: string;
  status: "pending" | "generating" | "done" | "error";
  imageDataUrl?: string;
  interactionId?: string;
  error?: string;
}

const API_KEY_STORAGE = "rajnandni_gemini_api_key";

export default function CatalogStudioPage() {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [showKeyPanel, setShowKeyPanel] = useState(false);

  const [frontPhoto, setFrontPhoto] = useState<UploadedPhoto | null>(null);
  const [backPhoto, setBackPhoto] = useState<UploadedPhoto | null>(null);
  const [modelRefPhoto, setModelRefPhoto] = useState<UploadedPhoto | null>(null);

  const [skuName, setSkuName] = useState("");
  const [productNotes, setProductNotes] = useState("");
  const [marketplace, setMarketplace] = useState<MarketplaceId>("meesho");
  const [category, setCategory] = useState<GarmentCategory>("kurti");
  const [modelPreset, setModelPreset] = useState<ModelPresetId>("indian_studio");
  const [geminiModel, setGeminiModel] = useState<GeminiImageModel>("gemini-nano-banana-2.1");
  const [imageSize, setImageSize] = useState<"1K" | "2K">("1K");
  const [selectedAngles, setSelectedAngles] = useState<AngleId[]>([
    "front",
    "three_quarter",
    "side_drape",
    "back",
  ]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [shots, setShots] = useState<GeneratedShot[]>([]);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(API_KEY_STORAGE);
    if (saved) {
      setApiKey(saved);
    } else {
      setShowKeyPanel(true);
    }
  }, []);

  const handleSaveApiKey = (val: string) => {
    setApiKey(val);
    if (val.trim()) {
      localStorage.setItem(API_KEY_STORAGE, val.trim());
    } else {
      localStorage.removeItem(API_KEY_STORAGE);
    }
  };

  const handleFileSelect = async (
    file: File | undefined,
    setter: (p: UploadedPhoto | null) => void
  ) => {
    if (!file) return;
    setGlobalError(null);
    try {
      const compressed = await compressImageForAI(file);
      setter({
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
        name: file.name,
      });
    } catch {
      setGlobalError("Photo process karne me error aaya. Please valid JPG/PNG image upload karein.");
    }
  };

  const toggleAngle = (angle: AngleId) => {
    setSelectedAngles((prev) => {
      if (prev.includes(angle)) {
        if (prev.length === 1) return prev;
        return prev.filter((a) => a !== angle);
      }
      const order: AngleId[] = ["front", "three_quarter", "side_drape", "back"];
      return order.filter((a) => prev.includes(a) || a === angle);
    });
  };

  const generateSingleAngle = async (
    angle: AngleId,
    previousInteractionId?: string
  ): Promise<{ imageDataUrl: string; interactionId?: string }> => {
    if (!frontPhoto) throw new Error("Front raw product photo upload karein.");

    const prompt = buildAnglePrompt({
      angle,
      marketplace,
      category,
      modelPreset,
      productNotes,
      hasCustomModelRef: Boolean(modelRefPhoto),
      hasBackPhoto: Boolean(backPhoto),
    });

    const images: { data: string; mimeType: string }[] = [];

    if (!previousInteractionId) {
      images.push({ data: frontPhoto.dataUrl, mimeType: frontPhoto.mimeType });
      if (modelRefPhoto) {
        images.push({ data: modelRefPhoto.dataUrl, mimeType: modelRefPhoto.mimeType });
      }
    } else if (angle === "back" && backPhoto) {
      images.push({ data: backPhoto.dataUrl, mimeType: backPhoto.mimeType });
    }

    const res = await fetch("/api/studio/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: apiKey.trim(),
        model: geminiModel,
        prompt,
        aspectRatio: MARKETPLACE_PRESETS[marketplace].aspectRatio,
        imageSize,
        previousInteractionId,
        images,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Generation failed");
    }

    return {
      imageDataUrl: data.imageDataUrl,
      interactionId: data.interactionId,
    };
  };

  const handleGenerateAll = async () => {
    setGlobalError(null);
    if (!frontPhoto) {
      setGlobalError("Pehle product ki Front raw photo upload karein.");
      return;
    }
    if (!apiKey.trim()) {
      setShowKeyPanel(true);
      setGlobalError("Pehle Gemini API Key enter karein.");
      return;
    }

    setIsGenerating(true);
    const initialShots: GeneratedShot[] = selectedAngles.map((angle) => ({
      angle,
      label: ANGLE_CONFIGS[angle].label,
      status: "pending",
    }));
    setShots(initialShots);

    let chainInteractionId: string | undefined;

    for (let i = 0; i < selectedAngles.length; i++) {
      const angle = selectedAngles[i];
      setShots((prev) =>
        prev.map((s) => (s.angle === angle ? { ...s, status: "generating", error: undefined } : s))
      );

      try {
        const result = await generateSingleAngle(angle, chainInteractionId);
        if (result.interactionId) {
          chainInteractionId = result.interactionId;
        }
        setShots((prev) =>
          prev.map((s) =>
            s.angle === angle
              ? {
                  ...s,
                  status: "done",
                  imageDataUrl: result.imageDataUrl,
                  interactionId: result.interactionId,
                }
              : s
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed";
        setShots((prev) =>
          prev.map((s) => (s.angle === angle ? { ...s, status: "error", error: msg } : s))
        );
        if (i === 0) {
          setGlobalError(msg);
          break;
        }
      }
    }

    setIsGenerating(false);
  };

  const handleRegenerateOne = async (angle: AngleId) => {
    if (isGenerating || !frontPhoto) return;
    setIsGenerating(true);

    const frontShot = shots.find((s) => s.angle === "front" && s.status === "done");
    const prevId = angle === "front" ? undefined : frontShot?.interactionId;

    setShots((prev) =>
      prev.map((s) => (s.angle === angle ? { ...s, status: "generating", error: undefined } : s))
    );

    try {
      const result = await generateSingleAngle(angle, prevId);
      setShots((prev) =>
        prev.map((s) =>
          s.angle === angle
            ? {
                ...s,
                status: "done",
                imageDataUrl: result.imageDataUrl,
                interactionId: result.interactionId,
              }
            : s
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Regenerate failed";
      setShots((prev) =>
        prev.map((s) => (s.angle === angle ? { ...s, status: "error", error: msg } : s))
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadAll = () => {
    const prefix = (skuName.trim() || "rajnandni-sku")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-");
    shots.forEach((shot, idx) => {
      if (shot.status === "done" && shot.imageDataUrl) {
        setTimeout(() => {
          downloadDataUrl(shot.imageDataUrl!, `${prefix}-${idx + 1}-${shot.angle}.jpg`);
        }, idx * 250);
      }
    });
  };

  const handleReset = () => {
    setFrontPhoto(null);
    setBackPhoto(null);
    setSkuName("");
    setProductNotes("");
    setShots([]);
    setGlobalError(null);
  };

  const completedCount = shots.filter((s) => s.status === "done").length;

  return (
    <div className="min-h-screen bg-[#fef8f7] text-[#1d1b1b]">
      {/* TOP BAR */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#d8c1c4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-lg border border-[#d8c1c4] text-[#534345] hover:bg-[#f8f2f2] transition"
              title="Back to Storefront"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg sm:text-xl font-bold tracking-wider text-[#5a1e2d] uppercase">
                  Rajnandni AI Catalog Studio
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#ffd9de] text-[#5a1e2d]">
                  <Sparkles className="w-3 h-3" /> Marketplace Ready
                </span>
              </div>
              <p className="text-xs text-[#534345]">
                Raw product photo se Meesho, Amazon & Instagram model photos generate karein
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowKeyPanel((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                apiKey.trim()
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {apiKey.trim() ? "Gemini Key Connected" : "Set Gemini API Key"}
              </span>
            </button>

            <Link
              href="/pos"
              className="hidden md:inline-flex items-center px-3 py-2 rounded-lg text-xs font-semibold border border-[#d8c1c4] text-[#534345] hover:bg-[#f8f2f2] transition"
            >
              POS Billing
            </Link>
          </div>
        </div>

        {/* COLLAPSIBLE API KEY BAR */}
        {showKeyPanel && (
          <div className="border-t border-[#d8c1c4] bg-[#f8f2f2] px-4 sm:px-6 py-3">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="text-xs text-[#534345]">
                <span className="font-semibold text-[#5a1e2d]">Gemini API Key (BYOK):</span>{" "}
                Client ke Google AI Studio ki key yahan save karein (sirf is browser me local save hoti hai).
              </div>
              <div className="flex items-center gap-2 flex-1 sm:max-w-md">
                <div className="relative flex-1">
                  <input
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => handleSaveApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full pl-3 pr-9 py-1.5 text-xs font-mono bg-white border border-[#d8c1c4] rounded-lg focus:outline-none focus:border-[#5a1e2d]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#857275] hover:text-[#1d1b1b]"
                  >
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowKeyPanel(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#5a1e2d] text-white text-xs font-semibold hover:bg-[#471623] transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: INPUTS & SETTINGS */}
        <section className="lg:col-span-5 space-y-5">
          {/* 1. RAW PHOTOS UPLOAD */}
          <div className="bg-white rounded-2xl border border-[#d8c1c4] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#5a1e2d] flex items-center gap-2">
                <Camera className="w-4 h-4" /> 1. Raw Product Photos
              </h2>
              {(frontPhoto || backPhoto || shots.length > 0) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-medium text-[#857275] hover:text-[#5a1e2d] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> New Product
                </button>
              )}
            </div>

            {/* Front Photo */}
            <div>
              <label className="block text-xs font-semibold text-[#534345] mb-1.5">
                Front Raw Photo <span className="text-[#5a1e2d]">* (Required)</span>
              </label>
              <input
                ref={frontInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0], setFrontPhoto)}
              />
              {frontPhoto ? (
                <div className="relative rounded-xl border border-[#d8c1c4] bg-[#f8f2f2] p-2 flex items-center gap-3">
                  <img
                    src={frontPhoto.dataUrl}
                    alt="Front raw product"
                    className="w-20 h-24 object-cover rounded-lg border border-[#d8c1c4]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{frontPhoto.name}</p>
                    <p className="text-[11px] text-emerald-700 mt-0.5 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Ready for AI try-on
                    </p>
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => frontInputRef.current?.click()}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded bg-white border border-[#d8c1c4] hover:bg-[#f3ecec] cursor-pointer"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => setFrontPhoto(null)}
                        className="text-[11px] font-semibold px-2 py-1 rounded text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => frontInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-[#d8c1c4] hover:border-[#5a1e2d] rounded-xl py-7 px-4 flex flex-col items-center justify-center gap-2 text-center bg-[#fef8f7] hover:bg-[#f8f2f2] transition cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-[#ffd9de] text-[#5a1e2d] flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1d1b1b]">
                      Flat-lay, Hanger ya Mannequin photo upload karein
                    </p>
                    <p className="text-[11px] text-[#857275] mt-0.5">
                      JPG / PNG — Phone camera photo bhi chalegi
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Optional Back + Model Ref */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#534345] mb-1">
                  Back Photo (Optional)
                </label>
                <input
                  ref={backInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0], setBackPhoto)}
                />
                {backPhoto ? (
                  <div className="relative rounded-xl border border-[#d8c1c4] p-1.5 bg-[#f8f2f2] flex items-center gap-2">
                    <img
                      src={backPhoto.dataUrl}
                      alt="Back reference"
                      className="w-10 h-12 object-cover rounded"
                    />
                    <span className="text-[11px] truncate flex-1">{backPhoto.name}</span>
                    <button
                      type="button"
                      onClick={() => setBackPhoto(null)}
                      className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => backInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#d8c1c4] hover:border-[#5a1e2d] text-[11px] font-medium text-[#534345] flex items-center justify-center gap-1.5 hover:bg-[#f8f2f2] cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" /> Add Back View
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#534345] mb-1">
                  Fixed Model Face (Optional)
                </label>
                <input
                  ref={modelInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0], setModelRefPhoto)}
                />
                {modelRefPhoto ? (
                  <div className="relative rounded-xl border border-[#d8c1c4] p-1.5 bg-[#f8f2f2] flex items-center gap-2">
                    <img
                      src={modelRefPhoto.dataUrl}
                      alt="Custom model reference"
                      className="w-10 h-12 object-cover rounded"
                    />
                    <span className="text-[11px] truncate flex-1">{modelRefPhoto.name}</span>
                    <button
                      type="button"
                      onClick={() => setModelRefPhoto(null)}
                      className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => modelInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#d8c1c4] hover:border-[#5a1e2d] text-[11px] font-medium text-[#534345] flex items-center justify-center gap-1.5 hover:bg-[#f8f2f2] cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" /> Custom Model
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 2. MARKETPLACE & GARMENT SETTINGS */}
          <div className="bg-white rounded-2xl border border-[#d8c1c4] p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#5a1e2d] flex items-center gap-2">
              <Wand2 className="w-4 h-4" /> 2. Marketplace & Model Setup
            </h2>

            {/* Marketplace */}
            <div>
              <label className="block text-xs font-semibold text-[#534345] mb-1.5">
                Target Marketplace
              </label>
              <div className="grid grid-cols-3 gap-2">
                {Object.values(MARKETPLACE_PRESETS).map((mp) => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => setMarketplace(mp.id)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      marketplace === mp.id
                        ? "border-[#5a1e2d] bg-[#ffd9de]/40 ring-1 ring-[#5a1e2d]"
                        : "border-[#d8c1c4] hover:bg-[#f8f2f2]"
                    }`}
                  >
                    <div className="text-xs font-bold text-[#1d1b1b]">{mp.label}</div>
                    <div className="text-[10px] text-[#534345] mt-0.5">{mp.badge}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Category & Model Preset */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#534345] mb-1">
                  Product Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GarmentCategory)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#d8c1c4] rounded-xl focus:outline-none focus:border-[#5a1e2d]"
                >
                  {GARMENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#534345] mb-1">
                  Model Style
                </label>
                <select
                  value={modelPreset}
                  onChange={(e) => setModelPreset(e.target.value as ModelPresetId)}
                  disabled={Boolean(modelRefPhoto)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#d8c1c4] rounded-xl focus:outline-none focus:border-[#5a1e2d] disabled:opacity-50"
                >
                  {Object.values(MODEL_PRESETS).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* SKU & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#534345] mb-1">
                  SKU / Filename
                </label>
                <input
                  type="text"
                  value={skuName}
                  onChange={(e) => setSkuName(e.target.value)}
                  placeholder="e.g. RJB-K104"
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#d8c1c4] rounded-xl focus:outline-none focus:border-[#5a1e2d]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#534345] mb-1">
                  Fabric / Design Note (Optional)
                </label>
                <input
                  type="text"
                  value={productNotes}
                  onChange={(e) => setProductNotes(e.target.value)}
                  placeholder="e.g. Wine chanderi kurti, golden zari yoke, organza dupatta"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#d8c1c4] rounded-xl focus:outline-none focus:border-[#5a1e2d]"
                />
              </div>
            </div>

            {/* Angles */}
            <div>
              <label className="block text-xs font-semibold text-[#534345] mb-1.5">
                Angles to Generate ({selectedAngles.length} selected)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(ANGLE_CONFIGS) as AngleId[]).map((angleKey) => {
                  const active = selectedAngles.includes(angleKey);
                  return (
                    <button
                      key={angleKey}
                      type="button"
                      onClick={() => toggleAngle(angleKey)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        active
                          ? "bg-[#5a1e2d] text-white border-[#5a1e2d]"
                          : "bg-white text-[#534345] border-[#d8c1c4] hover:bg-[#f8f2f2]"
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      {ANGLE_CONFIGS[angleKey].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Model & Quality */}
            <div className="pt-2 border-t border-[#ede7e6] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#534345] mb-1">
                  Gemini Model
                </label>
                <select
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value as GeminiImageModel)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#d8c1c4] rounded-xl focus:outline-none focus:border-[#5a1e2d]"
                >
                  {MODEL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — {opt.costHint}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#534345] mb-1">
                  Resolution
                </label>
                <select
                  value={imageSize}
                  onChange={(e) => setImageSize(e.target.value as "1K" | "2K")}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#d8c1c4] rounded-xl focus:outline-none focus:border-[#5a1e2d]"
                >
                  <option value="1K">1K (Standard Fast)</option>
                  <option value="2K">2K (High Zoom)</option>
                </select>
              </div>
            </div>

            {globalError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {globalError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateAll}
              disabled={isGenerating || !frontPhoto}
              className="w-full py-3.5 px-5 rounded-xl bg-[#5a1e2d] hover:bg-[#471623] disabled:opacity-50 text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Catalog Photos...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#d4af37]" />
                  Generate {selectedAngles.length} Marketplace Photos
                </>
              )}
            </button>
          </div>
        </section>

        {/* RIGHT COLUMN: GENERATED GALLERY */}
        <section className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-[#d8c1c4] p-5 shadow-xs min-h-[540px] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ede7e6]">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#5a1e2d]">
                  Generated Catalog Pack
                </h2>
                <p className="text-xs text-[#857275]">
                  {shots.length > 0
                    ? `${completedCount} / ${shots.length} angles ready for ${MARKETPLACE_PRESETS[marketplace].label}`
                    : "Left side me raw product photo upload karke Generate dabayein"}
                </p>
              </div>

              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadAll}
                  className="px-4 py-2 rounded-xl bg-[#d4af37] hover:bg-[#cba72f] text-[#241a00] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download All ({completedCount})
                </button>
              )}
            </div>

            {shots.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6">
                <div className="w-16 h-16 rounded-2xl bg-[#f8f2f2] border border-[#d8c1c4] flex items-center justify-center text-[#5a1e2d] mb-4">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#1d1b1b]">
                  Ready for AI Photoshoot
                </h3>
                <p className="text-xs text-[#534345] max-w-md mt-2 leading-relaxed">
                  Ek hi model par multi-angle photos banengi — Front Hero, 3/4th Pose, Side Drape aur Back View.
                  Har angle me aapke original kapde ka color aur embroidery preserve rakhne ki koshish ki jati hai.
                </p>
                <div className="mt-6 grid grid-cols-3 gap-3 text-[11px] text-[#534345] max-w-md w-full">
                  <div className="p-3 rounded-xl bg-[#fef8f7] border border-[#ede7e6]">
                    <div className="font-bold text-[#5a1e2d]">Step 1</div>
                    Raw photo daalein
                  </div>
                  <div className="p-3 rounded-xl bg-[#fef8f7] border border-[#ede7e6]">
                    <div className="font-bold text-[#5a1e2d]">Step 2</div>
                    Meesho / Amazon chunein
                  </div>
                  <div className="p-3 rounded-xl bg-[#fef8f7] border border-[#ede7e6]">
                    <div className="font-bold text-[#5a1e2d]">Step 3</div>
                    Download & List!
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5">
                {shots.map((shot) => (
                  <div
                    key={shot.angle}
                    className="rounded-xl border border-[#d8c1c4] bg-[#fef8f7] overflow-hidden flex flex-col"
                  >
                    <div className="px-3 py-2 bg-white border-b border-[#ede7e6] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#5a1e2d]">{shot.label}</span>
                      <span className="text-[10px] font-mono text-[#857275]">
                        {MARKETPLACE_PRESETS[marketplace].aspectRatio}
                      </span>
                    </div>

                    <div className="aspect-[3/4] bg-[#f3ecec] relative flex items-center justify-center overflow-hidden">
                      {shot.status === "pending" && (
                        <span className="text-xs text-[#857275]">Waiting in queue...</span>
                      )}
                      {shot.status === "generating" && (
                        <div className="flex flex-col items-center gap-2 text-[#5a1e2d]">
                          <Loader2 className="w-7 h-7 animate-spin" />
                          <span className="text-xs font-semibold">Generating {shot.label}...</span>
                        </div>
                      )}
                      {shot.status === "error" && (
                        <div className="p-4 text-center space-y-2">
                          <p className="text-xs text-red-700 font-medium">{shot.error}</p>
                          <button
                            type="button"
                            onClick={() => handleRegenerateOne(shot.angle)}
                            disabled={isGenerating}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#d8c1c4] text-xs font-semibold hover:bg-[#f8f2f2] cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                      {shot.status === "done" && shot.imageDataUrl && (
                        <img
                          src={shot.imageDataUrl}
                          alt={shot.label}
                          onClick={() => setPreviewUrl(shot.imageDataUrl!)}
                          className="w-full h-full object-cover cursor-zoom-in"
                        />
                      )}
                    </div>

                    {shot.status === "done" && shot.imageDataUrl && (
                      <div className="p-2.5 bg-white border-t border-[#ede7e6] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleRegenerateOne(shot.angle)}
                          disabled={isGenerating}
                          className="flex-1 py-1.5 px-2.5 rounded-lg border border-[#d8c1c4] text-xs font-semibold text-[#534345] hover:bg-[#f8f2f2] disabled:opacity-50 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> Redo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const prefix = (skuName.trim() || "rajnandni-sku")
                              .toLowerCase()
                              .replace(/[^a-z0-9-_]+/g, "-");
                            downloadDataUrl(shot.imageDataUrl!, `${prefix}-${shot.angle}.jpg`);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#5a1e2d] hover:bg-[#471623] text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> Save
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* FULLSCREEN IMAGE PREVIEW MODAL */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewUrl}
            alt="Full preview"
            className="max-h-[90vh] max-w-[90vw] rounded-xl shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
