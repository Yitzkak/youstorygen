"use client";



// --- AudioPromptsWithFreesound component ---
function AudioPromptsWithFreesound({ audioPrompts, onToast, storyId = null, user = null }) {
    // Favorite (kept) effects state: { [sceneNumber]: { [effectId]: effectObject } }
    const [keptEffects, setKeptEffects] = useState({});

    // Load kept effects from Firestore if present
    useEffect(() => {
      if (user && storyId) {
        import("firebase/firestore").then(({ doc, getDoc }) => {
          getDoc(doc(db, "stories", storyId)).then((docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              if (data.keptEffects) setKeptEffects(data.keptEffects);
            }
          });
        });
      }
    }, [storyId, user]);

    // Toggle keep/unkeep for an effect
    const toggleKeepEffect = (sceneNum, effect) => {
      setKeptEffects(prev => {
        const sceneKept = prev[sceneNum] || {};
        const alreadyKept = !!sceneKept[effect.id];
        const updatedSceneKept = { ...sceneKept };
        if (alreadyKept) {
          delete updatedSceneKept[effect.id];
        } else {
          updatedSceneKept[effect.id] = effect;
        }
        const updated = { ...prev, [sceneNum]: updatedSceneKept };
        // Persist to Firestore if logged in and storyId present
        if (user && storyId) {
          import("firebase/firestore").then(({ doc, updateDoc }) => {
            updateDoc(doc(db, "stories", storyId), { keptEffects: updated });
          });
        }
        return updated;
      });
    };
  const [freesoundResults, setFreesoundResults] = useState({});

  // Load persisted Freesound results if present
  useEffect(() => {
    if (user && storyId) {
      // Fetch from Firestore
      import("firebase/firestore").then(({ doc, getDoc }) => {
        getDoc(doc(db, "stories", storyId)).then((docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.freesoundResults) setFreesoundResults(data.freesoundResults);
          }
        });
      });
    }
  }, [storyId, user]);
  const [loadingScene, setLoadingScene] = useState(null);

  // Parse audio prompts into scenes
  const scenes = (audioPrompts || "")
    .split(/\n(?=Scene \d+ — )/g)
    .map((block) => {
      const sceneMatch = block.match(/^Scene (\d+) — (.+?)\n/);
      if (!sceneMatch) return null;
      const sceneNumber = Number(sceneMatch[1]);
      const sceneTitle = sceneMatch[2];
      const soundSection = block.match(/🔊 Sound:\n([\s\S]*?)\n\n🎯 Emotion:/);
      const emotionMatch = block.match(/🎯 Emotion:([\s\S]*)/);
      let soundLines = [];
      if (soundSection && soundSection[1]) {
        soundLines = soundSection[1].split(/\n/).map(l => l.trim()).filter(Boolean);
      }
      let emotion = emotionMatch ? emotionMatch[1].trim() : "";
      return { scene: sceneNumber, title: sceneTitle, sounds: soundLines, emotion, raw: block.trim() };
    })
    .filter(Boolean);

  const fetchFreesound = async (sceneIdx) => {
    const scene = scenes[sceneIdx];
    if (!scene) return;
    setLoadingScene(scene.scene);
    try {
      // Only regenerate for non-kept keywords
      const kept = keptEffects[scene.scene] || {};
      const keywordsToFetch = scene.sounds.filter(keyword => {
        // If any kept effect for this scene matches this keyword, skip fetching
        return !Object.values(kept).some(eff => eff.keyword === keyword);
      });
      let newResults = [];
      if (keywordsToFetch.length > 0) {
        const res = await fetch("/api/audioSearch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ soundKeywords: keywordsToFetch }),
        });
        const data = await res.json();
        newResults = data.results;
      }
      setFreesoundResults((prev) => {
        // Merge kept effects with new results
        const prevResults = prev[scene.scene] || [];
        // Remove old non-kept results for keywords being regenerated
        const keywordsRegenerated = new Set(keywordsToFetch);
        let merged = prevResults.filter(r => !keywordsRegenerated.has(r.keyword));
        // Add new results
        merged = merged.concat(newResults);
        // Add back kept effects as results for their keywords
        Object.values(kept).forEach(eff => {
          // Only add if not already present
          if (!merged.some(r => r.keyword === eff.keyword && r.results.some(s => s.id === eff.id))) {
            merged.push({ keyword: eff.keyword, results: [eff] });
          }
        });
        const updated = { ...prev, [scene.scene]: merged };
        // Persist to Firestore if logged in and storyId present
        if (user && storyId) {
          import("firebase/firestore").then(({ doc, updateDoc }) => {
            updateDoc(doc(db, "stories", storyId), { freesoundResults: updated });
          });
        }
        return updated;
      });
      onToast && onToast("Fetched Freesound audio for Scene " + scene.scene);
    } catch (e) {
      console.log("Error fetching Freesound effects:", e);
      onToast && onToast("Failed to fetch Freesound: " + e.message, "error");
    } finally {
      setLoadingScene(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {scenes.map((scene, idx) => (
          <div key={scene.scene} className="border rounded-lg p-4 bg-zinc-50">
            <div className="font-semibold text-blue-700 mb-1">Scene {scene.scene} — {scene.title}</div>
            <div className="mb-2 whitespace-pre-line text-sm text-zinc-700">{scene.raw}</div>
            <div className="flex gap-2 mb-2">
              <button
                className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors"
                onClick={() => fetchFreesound(idx)}
                disabled={loadingScene === scene.scene}
              >
                {loadingScene === scene.scene ? "Loading..." : (freesoundResults[scene.scene] ? "Regenerate Effects" : "Get Audio Effects")}
              </button>
            </div>
            {Array.isArray(freesoundResults[scene.scene]) && (
              <div className="mt-2">
                <div className="font-medium text-zinc-600 mb-1">Sound Effects:</div>
                <ul className="space-y-2">
                  {scene.sounds.map((keyword, i) => {
                    const sound = freesoundResults[scene.scene].find((s) => s.keyword === keyword);
                    return (
                      <li key={i}>
                        <span className="font-semibold text-zinc-800">{keyword}:</span>
                        {sound && sound.results && sound.results.length > 0 ? (
                          <ul className="ml-4 list-disc">
                            {sound.results.map((s) => (
                              <li key={s.id} className="flex items-center gap-2">
                                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{s.name}</a>
                                {s.preview && (
                                  <audio src={s.preview} controls className="ml-2 align-middle" style={{ display: 'inline-block', verticalAlign: 'middle', height: 24 }} />
                                )}
                                <button
                                  className={`ml-2 text-yellow-500 hover:text-yellow-600 ${keptEffects[scene.scene]?.[s.id] ? "font-bold" : "opacity-60"}`}
                                  title={keptEffects[scene.scene]?.[s.id] ? "Unkeep this effect" : "Keep this effect"}
                                  onClick={() => toggleKeepEffect(scene.scene, { ...s, keyword })}
                                >
                                  {keptEffects[scene.scene]?.[s.id] ? "★" : "☆"}
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-zinc-400 ml-2">No results</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <div className="mt-2 text-sm text-zinc-500"><span className="font-medium">Emotion:</span> {scene.emotion}</div>
          </div>
        ))}
      </div>
    </div>
  );
}


import { useState, useEffect, useCallback } from "react";
import JSZip from "jszip";
import { auth, googleProvider, db } from "../firebaseClient";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, query, where, getDocs, orderBy, deleteDoc, doc, updateDoc } from "firebase/firestore";

// Toast Notification Component
function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);
  const bg = type === "error" ? "bg-red-500" : "bg-green-500";
  return (
    <div className={`fixed bottom-6 right-6 ${bg} text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-slide-up z-50 transition-all`}>
      <span className="text-sm font-medium">{message}</span>
      <button onClick={onClose} className="hover:text-zinc-200">×</button>
    </div>
  );
}

function ConfirmModal({ isOpen, title, message, onCancel, onConfirm, confirmLabel = "Delete" }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-md rounded-xl bg-white border border-zinc-200 shadow-xl p-6">
        <h3 className="text-lg font-semibold text-zinc-900">{title}</h3>
        <p className="mt-2 text-sm text-zinc-600">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 text-white transition-colors"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function CopyButton({ text, onToast }) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      onToast && onToast("Copied to clipboard!");
    } catch (err) {
      onToast && onToast("Failed to copy", "error");
    }
  };
  return (
    <button
      onClick={handleCopy}
      className="ml-2 p-2 rounded-md bg-zinc-100 hover:bg-blue-100 text-zinc-600 hover:text-blue-600 transition-colors"
      aria-label="Copy content"
    >
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          "use client";
      </svg>
    </button>
  );
}

function extractNarrationOnlyText(rawText) {
  if (!rawText) return "";

  const cleanedLines = rawText
    .split("\n")
    .map((line) => line.trim())
    .map((line) => line.replace(/\*\*/g, ""))
    .map((line) => line.replace(/^\*|\*$/g, ""))
    .map((line) => {
      if (/^\[.*\]$/.test(line)) return "";
      if (/^(Visual|Cut to|Scene|Opening Scene)\s*:/i.test(line)) return "";
      return line;
    })
    .map((line) =>
      line.replace(
        /^Narrator(?:\s*\([^)]*\))?\s*:\s*/i,
        ""
      )
    )
    .filter((line, idx, arr) => line || (arr[idx - 1] && arr[idx - 1] !== ""));

  return cleanedLines.join("\n").trim();
}

function parseScenes(rawScenes) {
  if (Array.isArray(rawScenes)) return rawScenes;
  if (typeof rawScenes === "string") {
    const trimmed = rawScenes.trim();
    try {
      return JSON.parse(trimmed);
    } catch {
      const codeBlockMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
      if (codeBlockMatch) {
        try {
          return JSON.parse(codeBlockMatch[1]);
        } catch {
          return [];
        }
      }
    }
  }
  return [];
}

function slugify(value) {
  return (value || "story")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "story";
}

function getSceneLabel(index) {
  return `scene-${String(index + 1).padStart(2, "0")}`;
}

function NarrationOnlyCopyButton({ text, onToast }) {
  const handleCopyNarration = async () => {
    const narrationOnly = extractNarrationOnlyText(text);
    if (!narrationOnly) {
      onToast && onToast("No narration text found", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(narrationOnly);
      onToast && onToast("Narration-only script copied!");
    } catch {
      onToast && onToast("Failed to copy narration text", "error");
    }
  };

  return (
    <button
      onClick={handleCopyNarration}
      className="ml-2 p-2 rounded-md bg-zinc-100 hover:bg-purple-100 text-zinc-600 hover:text-purple-600 transition-colors"
      aria-label="Copy narration-only script"
      title="Copy narration-only script"
    >
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h10M4 18h8" />
      </svg>
    </button>
  );
}

function GenerateButton({ onClick, loading, label }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="ml-2 p-2 rounded-md bg-zinc-100 hover:bg-green-100 text-zinc-600 hover:text-blue-600 transition-colors"
      aria-label={`Regenerate ${label}`}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : (
        // Refresh icon styled like the copy icon
        <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      )}
    </button>
  );
}

function ResultCard({ title, content, onToast, onRegenerate, loading, showNarrationOnlyCopy = false }) {
  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden transition-all hover:shadow-md">
      <div className="flex items-center justify-between px-5 py-4 bg-zinc-50 border-b border-zinc-100">
        <h3 className="font-semibold text-zinc-800">{title}</h3>
        <div className="flex items-center">
          <CopyButton text={content} onToast={onToast} />
          {showNarrationOnlyCopy && <NarrationOnlyCopyButton text={content} onToast={onToast} />}
          {onRegenerate && <GenerateButton onClick={onRegenerate} loading={loading} label={title} />}
        </div>
      </div>
      <div className="p-5">
        <pre className="whitespace-pre-wrap font-sans text-sm text-zinc-600 leading-relaxed">
          {content}
        </pre>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden p-5 animate-pulse">
      <div className="flex justify-between mb-4">
        <div className="h-6 w-32 bg-zinc-200 rounded" />
        <div className="h-8 w-8 bg-zinc-200 rounded" />
      </div>
      <div className="space-y-3">
        <div className="h-4 w-full bg-zinc-200 rounded" />
        <div className="h-4 w-5/6 bg-zinc-200 rounded" />
        <div className="h-4 w-4/6 bg-zinc-200 rounded" />
      </div>
    </div>
  );
}

async function generateStory(topic) {
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic }),
  });
  if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
  return await res.json();
}

function parseImagePrompts(rawPrompts) {
  const byScene = {};
  const ordered = [];

  const addPrompt = (prompt, sceneNumber) => {
    const cleanPrompt = (prompt || "").trim();
    if (!cleanPrompt) return;
    if (typeof sceneNumber === "number" && Number.isFinite(sceneNumber)) {
      byScene[sceneNumber] = cleanPrompt;
      return;
    }
    ordered.push(cleanPrompt);
  };

  const parseArray = (arr) => {
    arr.forEach((item, idx) => {
      if (typeof item === "string") {
        addPrompt(item);
        return;
      }
      if (item && typeof item === "object") {
        const sceneNumber = Number(item.scene ?? item.sceneNumber ?? item.index ?? idx + 1);
        addPrompt(item.prompt || item.imagePrompt || item.text || "", sceneNumber);
      }
    });
  };

  if (!rawPrompts) return { byScene, ordered };

  if (Array.isArray(rawPrompts)) {
    parseArray(rawPrompts);
    return { byScene, ordered };
  }

  if (typeof rawPrompts === "string") {
    const cleaned = rawPrompts.replace(/^```json[\r\n]*/i, "").replace(/```$/, "").trim();

    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        parseArray(parsed);
        return { byScene, ordered };
      }
    } catch {
      // Fallback below for non-JSON text.
    }

    // Extract lines that actually look like numbered prompts, ignoring preamble text.
    const numberedPromptMatches = [...cleaned.matchAll(/(?:^|\n)\s*(\d+)[\).:\-\s]*\*{0,2}\s*(?:prompt)?\*{0,2}[:\-]?\s*["']?(.+?)["']?\s*(?=\n|$)/gim)];
    if (numberedPromptMatches.length > 0) {
      numberedPromptMatches.forEach((match) => {
        const sceneNumber = Number(match[1]);
        const promptText = match[2]?.trim();
        addPrompt(promptText, sceneNumber);
      });
      return { byScene, ordered };
    }

    cleaned
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => addPrompt(line));
  }

  return { byScene, ordered };
}

// Scene Generator Card (adapted from sample.js)
function SceneGeneratorCard({
  sceneData,
  index,
  onToast,
  promptOverride,
  onPromptChange,
  imageProvider,
  imageOverride,
  onImageChange,
}) {
  const [prompt, setPrompt] = useState(sceneData.prompt || "");
  const [imageUrl, setImageUrl] = useState(sceneData.imageUrl || "");
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    setPrompt((promptOverride ?? sceneData.prompt) || "");
    setImageUrl((imageOverride ?? sceneData.imageUrl) || "");
    setIsGenerating(false);
  }, [sceneData.prompt, sceneData.imageUrl, sceneData.description, promptOverride, imageOverride]);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      onToast("Prompt cannot be empty", "error");
      return;
    }
    setIsGenerating(true);
    setImageUrl("");
    try {
      const res = await fetch("/api/imageGen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, provider: imageProvider }),
      });
      const data = await res.json();
      if (data.url) {
        setImageUrl(data.url);
        onImageChange?.(data.url);
        onToast("Image generated successfully!");
      } else {
        onToast("Image generation failed", "error");
      }
    } catch {
      onToast("Image generation failed", "error");
    }
    setIsGenerating(false);
  };

  const handleDownloadImage = async () => {
    if (!imageUrl) {
      onToast("No image to download", "error");
      return;
    }

    const filename = `scene-${index + 1}-${Date.now()}.png`;

    try {
      if (imageUrl.startsWith("data:image")) {
        const link = document.createElement("a");
        link.href = imageUrl;
        link.download = filename;
        link.click();
        onToast("Image download started!");
        return;
      }

      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error("Failed to fetch image");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(objectUrl);
      onToast("Image download started!");
    } catch {
      onToast("Failed to download image", "error");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden animate-fade-in flex flex-col md:flex-row gap-6 p-6">
      {/* Left: Scene Info & Prompt */}
      <div className="flex-1 flex flex-col gap-4">
        <div>
          <h3 className="font-bold text-lg text-zinc-800 flex items-center gap-2">
            <span className="bg-blue-100 text-blue-600 px-2 py-1 rounded text-sm">Scene {index + 1}</span>
          </h3>
          <p className="text-zinc-600 mt-2 text-sm leading-relaxed">{sceneData.description}</p>
        </div>
        <div className="flex-1 flex flex-col">
          <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">Image Prompt</label>
          <textarea
            value={prompt}
            onChange={(e) => {
              const nextPrompt = e.target.value;
              setPrompt(nextPrompt);
              onPromptChange?.(nextPrompt);
            }}
            className="flex-1 w-full min-h-[120px] p-3 rounded-lg bg-zinc-50 border border-zinc-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none text-sm font-mono text-zinc-700"
          />
        </div>
        <div className="flex gap-3 mt-auto">
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className={`flex-1 py-2.5 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-sm
              ${imageUrl ? "bg-zinc-800 hover:bg-zinc-900 text-white" : "bg-blue-600 hover:bg-blue-700 text-white"}
              disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isGenerating ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                Generating...
              </>
            ) : imageUrl ? (
              <>
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                Regenerate Image
              </>
            ) : (
              <>
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                Generate Image
              </>
            )}
          </button>
          {imageUrl && (
            <button
              onClick={handleDownloadImage}
              className="px-4 py-2.5 rounded-lg font-medium text-sm bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-all shadow-sm"
            >
              Download
            </button>
          )}
        </div>
      </div>
      {/* Right: Image Preview */}
      <div className="w-full md:w-80 h-64 bg-zinc-100 rounded-lg border border-zinc-200 flex items-center justify-center overflow-hidden relative group">
        {isGenerating ? (
          <div className="absolute inset-0 bg-zinc-900/10 flex flex-col items-center justify-center gap-3">
            <svg className="animate-spin h-8 w-8 text-blue-600" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            <span className="text-sm font-medium text-zinc-600">Creating Art...</span>
          </div>
        ) : imageUrl ? (
          <img src={imageUrl} alt="Generated Scene" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="text-center p-6 text-zinc-400">
            <svg className="mx-auto h-12 w-12 mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            <p className="text-sm">Image preview will appear here</p>
          </div>
        )}
      </div>
    </div>
  );
}

const IMAGE_PROVIDER_OPTIONS = [
  { value: "nano-banana", label: "Google Nano Banana" },
  { value: "openai", label: "OpenAI" },
  { value: "qwen", label: "Qwen Image" },
];

export default function Home() {
  const SCENE_PROMPT_OVERRIDES_KEY = "scenePromptOverrides";
  const SCENE_IMAGE_OVERRIDES_KEY = "sceneImageOverrides";
  const [topic, setTopic] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);
  const [activeTab, setActiveTab] = useState("generator");
  const [resultTab, setResultTab] = useState("script"); // tab state
  const [user, setUser] = useState(null);
  const [stories, setStories] = useState([]);
  const [regenLoading, setRegenLoading] = useState({ script: false, scenes: false, imagePrompts: false, audioPrompts: false });
  const [scenePromptOverrides, setScenePromptOverrides] = useState({});
  const [sceneImageOverrides, setSceneImageOverrides] = useState({});
  const [imageProvider, setImageProvider] = useState("openai");
  const [pendingDelete, setPendingDelete] = useState(null);

  // State for per-scene image prompts and images
  const [sceneImagePrompts, setSceneImagePrompts] = useState([]); // [{prompt, imageUrl, loading}]

  useEffect(() => {
    try {
      const saved = localStorage.getItem("storyHistory");
      if (saved) setHistory(JSON.parse(saved));
      const savedOverrides = localStorage.getItem(SCENE_PROMPT_OVERRIDES_KEY);
      if (savedOverrides) setScenePromptOverrides(JSON.parse(savedOverrides));
      const savedImageOverrides = localStorage.getItem(SCENE_IMAGE_OVERRIDES_KEY);
      if (savedImageOverrides) setSceneImageOverrides(JSON.parse(savedImageOverrides));
    } catch (e) {
      console.error("Failed to load local data", e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("storyHistory", JSON.stringify(history));
    } catch (e) {
      console.error("Failed to save history", e);
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(SCENE_PROMPT_OVERRIDES_KEY, JSON.stringify(scenePromptOverrides));
    } catch (e) {
      console.error("Failed to save prompt overrides", e);
    }
  }, [scenePromptOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(SCENE_IMAGE_OVERRIDES_KEY, JSON.stringify(sceneImageOverrides));
    } catch (e) {
      console.error("Failed to save image overrides", e);
    }
  }, [sceneImageOverrides]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) fetchStories(firebaseUser.uid);
      else setStories([]);
    });
    return () => unsub();
  }, []);

  async function handleLogin() {
    await signInWithPopup(auth, googleProvider);
  }

  async function handleLogout() {
    await signOut(auth);
    setStories([]);
  }

  async function fetchStories(uid) {
    const q = query(collection(db, "stories"), where("uid", "==", uid), orderBy("created", "desc"));
    const querySnapshot = await getDocs(q);
    setStories(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  }

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
  }, []);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      showToast("Please enter a topic first.", "error");
      return;
    }
    setIsGenerating(true);
    setResult(null);
    setIsSidebarOpen(false);
    try {
      const data = await generateStory(topic);
      if (user) {
        const created = new Date().toISOString();
        const docRef = await addDoc(collection(db, "stories"), {
          uid: user.uid,
          topic,
          script: data.script,
          scenes: data.scenes,
          prompts: data.prompts,
          audioPrompts: data.audioPrompts,
          created,
          userName: user.displayName || "Anonymous",
        });
        setResult({ id: docRef.id, ...data, topic, created, sceneImages: {}, scenePromptOverrides: {} });
        fetchStories(user.uid);
      } else {
        setResult(data);
      }
      setHistory((prev) => [{ topic, timestamp: new Date().toISOString(), ...data }, ...prev].slice(0, 50));
      showToast("Story generated successfully!");
    } catch (error) {
      showToast("Generation failed. Try again.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async (type) => {
    if (!topic.trim()) {
      showToast("Please enter a topic first.", "error");
      return;
    }
    setRegenLoading((prev) => ({ ...prev, [type]: true }));
    try {
      let data;
      if (type === "script") {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic }),
        });
        data = await res.json();
        setResult((prev) => ({ ...prev, script: data.script }));
        showToast("Script regenerated!");
      } else if (type === "scenes") {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic }),
        });
        data = await res.json();
        setResult((prev) => ({ ...prev, scenes: data.scenes }));
        showToast("Scenes regenerated!");
      } else if (type === "imagePrompts") {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic }),
        });
        data = await res.json();
        setResult((prev) => ({ ...prev, prompts: data.prompts }));
        showToast("Image prompts regenerated!");
      } else if (type === "audioPrompts") {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic }),
        });
        data = await res.json();
        setResult((prev) => ({ ...prev, audioPrompts: data.audioPrompts }));
        showToast("Audio prompts regenerated!");
      }
    } catch (error) {
      showToast("Regeneration failed.", "error");
    } finally {
      setRegenLoading((prev) => ({ ...prev, [type]: false }));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !isGenerating) handleGenerate();
  };

  const clearHistory = () => {
    setHistory([]);
    showToast("History cleared");
  };

  const handleDeleteCloudStory = async (storyId) => {
    try {
      await deleteDoc(doc(db, "stories", storyId));
      setStories((prev) => prev.filter((story) => story.id !== storyId));
      setResult((prev) => (prev?.id === storyId ? null : prev));
      showToast("Story deleted");
    } catch (error) {
      showToast("Failed to delete story", "error");
    }
  };

  const handleDeleteLocalStory = (indexToDelete) => {
    setHistory((prev) => {
      const storyToDelete = prev[indexToDelete];
      setResult((current) => {
        if (!current || !storyToDelete) return current;
        const isSameStory =
          current.topic === storyToDelete.topic &&
          current.timestamp === storyToDelete.timestamp;
        return isSameStory ? null : current;
      });
      return prev.filter((_, index) => index !== indexToDelete);
    });
    showToast("Story deleted");
  };

  const requestDeleteCloudStory = (storyId, topic) => {
    setPendingDelete({ type: "cloud", storyId, topic: topic || "this story" });
  };

  const requestDeleteLocalStory = (index, topic) => {
    setPendingDelete({ type: "local", index, topic: topic || "this story" });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === "cloud") {
      await handleDeleteCloudStory(pendingDelete.storyId);
    } else {
      handleDeleteLocalStory(pendingDelete.index);
    }
    setPendingDelete(null);
  };

  const handleCopyNarrationOnly = async (scriptText) => {
    const narrationOnly = extractNarrationOnlyText(scriptText);
    if (!narrationOnly) {
      showToast("No narration text found", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(narrationOnly);
      showToast("Narration-only script copied!");
    } catch {
      showToast("Failed to copy narration text", "error");
    }
  };

  const handleExportStory = async (story) => {
    try {
      showToast("Preparing story export...");
      const zip = new JSZip();
      const storyTitle = story?.topic || "untitled-story";
      const storyFolder = zip.folder(`${slugify(storyTitle)}-${Date.now()}`);
      const scriptFolder = storyFolder.folder("script");
      const promptsFolder = storyFolder.folder("prompts");
      const scenesFolder = storyFolder.folder("scenes");
      const imagesFolder = storyFolder.folder("images");

      const scenes = parseScenes(story?.scenes);
      const storyIdentity =
        story?.id ||
        story?.created ||
        story?.timestamp ||
        story?.topic ||
        "story";
      const parsedImagePrompts = parseImagePrompts(story?.prompts);

      scriptFolder.file("full-script.txt", story?.script || "");
      scriptFolder.file("narration-only.txt", extractNarrationOnlyText(story?.script || ""));

      // Audio prompts (raw)
      promptsFolder.file("audio-prompts.txt", typeof story?.audioPrompts === "string" ? story.audioPrompts : JSON.stringify(story?.audioPrompts || {}, null, 2));
      // Audio prompts (per scene, one file per scene)
      if (typeof story?.audioPrompts === "string") {
        const audioScenes = story.audioPrompts.split(/\n(?=Scene \d+ — )/g);
        audioScenes.forEach((block, idx) => {
          const match = block.match(/^Scene (\d+) — (.+?)\n/);
          if (match) {
            const sceneNum = match[1];
            const sceneTitle = match[2];
            promptsFolder.file(`audio-prompt-scene-${sceneNum}.txt`, block.trim());
          }
        });
      }
      promptsFolder.file("image-prompts.json", JSON.stringify(story?.prompts || [], null, 2));

      // Starred/kept audio effects (snippets)
      if (story?.keptEffects && typeof story.keptEffects === "object") {
        const keptSummary = [];
        // Create a folder for audio files
        const audioFolder = storyFolder.folder("audio-effects");
        Object.entries(story.keptEffects).forEach(([sceneNum, effects]) => {
          Object.values(effects).forEach(async effect => {
            keptSummary.push({
              scene: sceneNum,
              keyword: effect.keyword,
              id: effect.id,
              name: effect.name,
              url: effect.url,
              preview: effect.preview
            });
            // Improved file naming: effect type, scene, keyword, and effect name
            const safeKeyword = (effect.keyword || "effect").replace(/[^a-z0-9-_]+/gi, "_");
            const safeName = (effect.name || "").replace(/[^a-z0-9-_]+/gi, "_");
            const fileName = `starred-effect_scene${sceneNum}_${safeKeyword}_${safeName}_${effect.id}.txt`;
            promptsFolder.file(fileName,
              `Starred Effect\nScene: ${sceneNum}\nKeyword: ${effect.keyword}\nName: ${effect.name}\nEffect ID: ${effect.id}\nURL: ${effect.url}\nPreview: ${effect.preview || ""}`);

            // Download and add the audio file (preview) if available
            if (effect.preview) {
              try {
                const audioRes = await fetch(effect.preview);
                if (audioRes.ok) {
                  const audioBlob = await audioRes.blob();
                  // Try to get extension from mime type
                  let ext = "mp3";
                  if (audioBlob.type.includes("ogg")) ext = "ogg";
                  else if (audioBlob.type.includes("wav")) ext = "wav";
                  else if (audioBlob.type.includes("flac")) ext = "flac";
                  else if (audioBlob.type.includes("aiff")) ext = "aiff";
                  audioFolder.file(`scene${sceneNum}_${safeKeyword}_${safeName}_${effect.id}.${ext}`, audioBlob);
                }
              } catch (err) {
                // Skip failed downloads
              }
            }
          });
        });
        promptsFolder.file("starred-effects.json", JSON.stringify(keptSummary, null, 2));
      }

      scenesFolder.file("scenes.json", JSON.stringify(scenes, null, 2));

      const sceneDetails = [];
      for (let idx = 0; idx < scenes.length; idx++) {
        const scene = scenes[idx];
        const sceneKey = String(scene.id || scene.scene || idx);
        const sceneLabel = getSceneLabel(idx);
        const promptCacheKey = `${storyIdentity}-${sceneKey}`;

        const scenePrompt =
          scenePromptOverrides[promptCacheKey] ||
          story?.scenePromptOverrides?.[sceneKey] ||
          scene?.prompt ||
          scene?.imagePrompt ||
          parsedImagePrompts.byScene[Number(scene.scene || idx + 1)] ||
          parsedImagePrompts.ordered[idx] ||
          scene?.visual ||
          "";

        sceneDetails.push({
          sceneNumber: idx + 1,
          id: scene.id || scene.scene || null,
          narration: scene.narration || "",
          visual: scene.visual || scene.description || "",
          mood: scene.mood || "",
          duration: scene.duration || "",
          prompt: scenePrompt,
        });

        scenesFolder.file(
          `${sceneLabel}.txt`,
          [
            `Scene ${idx + 1}`,
            "",
            `Narration: ${scene.narration || ""}`,
            "",
            `Visual: ${scene.visual || scene.description || ""}`,
            "",
            `Mood: ${scene.mood || ""}`,
            `Duration: ${scene.duration || ""}`,
            "",
            `Image Prompt: ${scenePrompt || ""}`,
          ].join("\n")
        );

        const imageUrl =
          sceneImageOverrides[promptCacheKey] ||
          story?.sceneImages?.[sceneKey] ||
          scene?.imageUrl ||
          "";
        if (!imageUrl) continue;

        try {
          const imageResponse = await fetch(imageUrl);
          if (!imageResponse.ok) continue;
          const imageBlob = await imageResponse.blob();
          const mimeType = imageBlob.type || "";
          const ext = mimeType.includes("jpeg")
            ? "jpg"
            : mimeType.includes("webp")
              ? "webp"
              : mimeType.includes("gif")
                ? "gif"
                : "png";
          imagesFolder.file(`${sceneLabel}.${ext}`, imageBlob);
        } catch {
          // Skip any image that fails download; keep export flowing.
        }
      }

      scenesFolder.file("scene-index.json", JSON.stringify(sceneDetails, null, 2));

      storyFolder.file(
        "metadata.json",
        JSON.stringify(
          {
            topic: story?.topic || "",
            created: story?.created || story?.timestamp || "",
            exportedAt: new Date().toISOString(),
            sceneCount: scenes.length,
          },
          null,
          2
        )
      );

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const exportName = `${slugify(storyTitle)}.zip`;
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = exportName;
      link.click();
      URL.revokeObjectURL(url);
      showToast("Story export downloaded!");
    } catch {
      showToast("Failed to export story", "error");
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-zinc-50 flex flex-col font-sans text-zinc-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-zinc-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            className="lg:hidden p-2 hover:bg-zinc-100 rounded-md transition-colors"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">Y</div>
            <span className="text-xl font-bold tracking-tight">YouStoryGen</span>
          </div>
        </div>
        <div className="hidden lg:flex gap-1 bg-zinc-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab("generator")}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "generator" ? "bg-white text-blue-600 shadow-sm" : "text-zinc-600 hover:text-zinc-900"}`}
          >
            Generator
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "history" ? "bg-white text-blue-600 shadow-sm" : "text-zinc-600 hover:text-zinc-900"}`}
          >
            History ({user ? stories.length : history.length})
          </button>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="text-zinc-700 text-sm">Hi, {user.displayName || user.email}</span>
              <button onClick={handleLogout} className="ml-2 px-3 py-1 rounded bg-zinc-200 text-zinc-700 text-xs font-medium hover:bg-red-500 hover:text-white transition">Logout</button>
            </>
          ) : (
            <button onClick={handleLogin} className="ml-4 px-3 py-1 rounded bg-blue-500 text-white text-xs font-medium hover:bg-blue-700 transition">Login with Google</button>
          )}
        </div>
      </nav>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar Overlay */}
        {isSidebarOpen && (
          <div className="fixed inset-0 bg-black/20 z-30 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
        )}

        {/* Sidebar Content */}
        <aside className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-zinc-200 transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} flex flex-col overflow-hidden`}>
          <div className="p-6 flex flex-col h-full min-h-0">
            <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">Recent Generations</h2>
            {user ? (
              stories.length === 0 ? (
                <p className="text-sm text-zinc-400 italic">No stories yet.</p>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-2">
                  {stories.map((item, idx) => (
                    <div key={item.id} className="w-full p-3 rounded-lg hover:bg-zinc-50 border border-transparent hover:border-zinc-200 transition-all group">
                      <button
                        onClick={() => {
                          setResult(item);
                          setTopic(item.topic);
                          setIsSidebarOpen(false);
                          setActiveTab("generator");
                        }}
                        className="w-full text-left"
                      >
                        <div className="text-sm font-medium text-zinc-800 truncate group-hover:text-blue-600">{item.topic}</div>
                        <div className="text-xs text-zinc-400 mt-1">{new Date(item.created).toLocaleDateString()}</div>
                      </button>
                      <button
                        onClick={() => requestDeleteCloudStory(item.id, item.topic)}
                        className="mt-2 text-xs text-red-500 hover:text-red-600 font-medium cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => handleExportStory(item)}
                        className="mt-2 ml-3 text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
                      >
                        Export
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : (
              history.length === 0 ? (
                <p className="text-sm text-zinc-400 italic">No history yet.</p>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-2">
                  {history.map((item, idx) => (
                    <div key={idx} className="w-full p-3 rounded-lg hover:bg-zinc-50 border border-transparent hover:border-zinc-200 transition-all group">
                      <button
                        onClick={() => {
                          setResult(item);
                          setTopic(item.topic);
                          setIsSidebarOpen(false);
                          setActiveTab("generator");
                        }}
                        className="w-full text-left"
                      >
                        <div className="text-sm font-medium text-zinc-800 truncate group-hover:text-blue-600">{item.topic}</div>
                        <div className="text-xs text-zinc-400 mt-1">{new Date(item.timestamp).toLocaleDateString()}</div>
                      </button>
                      <button
                        onClick={() => requestDeleteLocalStory(idx, item.topic)}
                        className="mt-2 text-xs text-red-500 hover:text-red-600 font-medium cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => handleExportStory(item)}
                        className="mt-2 ml-3 text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
                      >
                        Export
                      </button>
                    </div>
                  ))}
                </div>
              )
            )}
            {(user ? stories.length : history.length) > 0 && (
              <button onClick={user ? () => setStories([]) : clearHistory} className="mt-4 w-full py-2 text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                Clear History
              </button>
            )}
          </div>
        </aside>

        {/* Main Area */}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 md:p-8">
          <div className="max-w-4xl mx-auto">
            {activeTab === "generator" ? (
              <div className="space-y-8 animate-fade-in">
                {/* Input Section */}
                <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-zinc-200">
                  <h1 className="text-2xl md:text-3xl font-bold text-zinc-900 mb-2">Create your story</h1>
                  <p className="text-zinc-500 mb-6">Enter a topic below to generate a script, scenes, and image prompts.</p>
                  <div className="flex gap-3">
                    <input
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="e.g. The history of coffee, A day in the life of a cat..."
                      className="flex-1 px-4 py-3 rounded-xl bg-zinc-50 border border-zinc-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-zinc-900 placeholder:text-zinc-400"
                    />
                    <button
                      onClick={handleGenerate}
                      disabled={isGenerating || !topic.trim()}
                      className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-lg shadow-blue-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {isGenerating ? (
                        <>
                          <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span>Generating</span>
                        </>
                      ) : (
                        "Generate"
                      )}
                    </button>
                  </div>
                </div>
                {/* Results Section */}
                {isGenerating && (
                  <div className="space-y-6">
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                  </div>
                )}
                {!isGenerating && result && (
                  <div className="space-y-6 animate-slide-up">
                    {/* Tabbed Results */}
                    <div className="mb-4 flex gap-2">
                      <button
                        className={`px-4 py-2 rounded-t-lg font-medium transition-colors ${resultTab === "script" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-blue-100"}`}
                        onClick={() => setResultTab("script")}
                      >
                        Script
                      </button>
                      <button
                        className={`px-4 py-2 rounded-t-lg font-medium transition-colors ${resultTab === "scenes" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-blue-100"}`}
                        onClick={() => setResultTab("scenes")}
                      >
                        Scenes
                      </button>
                      <button
                        className={`px-4 py-2 rounded-t-lg font-medium transition-colors ${resultTab === "audioPrompts" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-blue-100"}`}
                        onClick={() => setResultTab("audioPrompts")}
                      >
                        Audio Prompts
                      </button>
                    </div>
                    {resultTab === "scenes" ? (
                      <div className="animate-slide-up space-y-6">
                        <div className="bg-white rounded-xl border border-zinc-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-zinc-800">Image Generation Provider</p>
                            <p className="text-xs text-zinc-500">Default is OpenAI. Choose provider for all scene image generations.</p>
                          </div>
                          <select
                            value={imageProvider}
                            onChange={(e) => setImageProvider(e.target.value)}
                            className="px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-sm text-zinc-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                          >
                            {IMAGE_PROVIDER_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        {(() => {
                          let scenes = [];
                          let raw = result && result.scenes ? result.scenes : null;
                          const imagePrompts = parseImagePrompts(result?.prompts);
                          if (result && result.scenes) {
                            if (Array.isArray(result.scenes)) {
                              scenes = result.scenes;
                            } else if (typeof result.scenes === "string") {
                              let str = result.scenes.trim();
                              // Try parsing directly
                              try {
                                scenes = JSON.parse(str);
                              } catch {
                                // Try stripping Markdown code block markers
                                const codeBlockMatch = str.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
                                if (codeBlockMatch) {
                                  try {
                                    scenes = JSON.parse(codeBlockMatch[1]);
                                  } catch {
                                    scenes = [];
                                  }
                                } else {
                                  scenes = [];
                                }
                              }
                            }
                          }
                          if (scenes.length === 0) {
                            console.warn("Raw scenes data:", raw);
                            return <div className="text-zinc-400 italic">No scenes found.<br/>Raw scenes:<br/><pre className="text-xs text-zinc-500">{JSON.stringify(raw, null, 2)}</pre></div>;
                          }
                          return scenes.map((scene, idx) => {
                            const sceneNumber = Number(scene.scene || idx + 1);
                            const storyIdentity =
                              result?.id ||
                              result?.created ||
                              result?.timestamp ||
                              result?.topic ||
                              "current-story";
                            const normalizedScene = {
                              ...scene,
                              description:
                                scene.description ||
                                `${scene.narration ? `Narration: ${scene.narration}\n\n` : ""}${scene.visual ? `Visual: ${scene.visual}` : ""}` ||
                                scene.visual ||
                                scene.narration ||
                                scene.summary ||
                                `Scene ${idx + 1}`,
                              prompt:
                                scene.prompt ||
                                scene.imagePrompt ||
                                imagePrompts.byScene[sceneNumber] ||
                                imagePrompts.ordered[idx] ||
                                scene.visual ||
                                "",
                            };
                            const sceneKey = String(scene.id || scene.scene || idx);
                            const promptCacheKey = `${storyIdentity}-${sceneKey}`;

                            return (
                              <SceneGeneratorCard
                                key={promptCacheKey}
                                index={idx}
                                sceneData={normalizedScene}
                                onToast={showToast}
                                promptOverride={scenePromptOverrides[promptCacheKey] || result?.scenePromptOverrides?.[sceneKey]}
                                onPromptChange={(updatedPrompt) => {
                                  setScenePromptOverrides((prev) => ({
                                    ...prev,
                                    [promptCacheKey]: updatedPrompt,
                                  }));
                                  if (user && result?.id) {
                                    updateDoc(doc(db, "stories", result.id), {
                                      [`scenePromptOverrides.${sceneKey}`]: updatedPrompt,
                                    }).catch(() => {
                                      showToast("Failed to sync prompt to cloud", "error");
                                    });
                                    setStories((prev) =>
                                      prev.map((story) =>
                                        story.id === result.id
                                          ? {
                                              ...story,
                                              scenePromptOverrides: {
                                                ...(story.scenePromptOverrides || {}),
                                                [sceneKey]: updatedPrompt,
                                              },
                                            }
                                          : story
                                      )
                                    );
                                    setResult((prev) =>
                                      prev?.id === result.id
                                        ? {
                                            ...prev,
                                            scenePromptOverrides: {
                                              ...(prev.scenePromptOverrides || {}),
                                              [sceneKey]: updatedPrompt,
                                            },
                                          }
                                        : prev
                                    );
                                  }
                                }}
                                imageProvider={imageProvider}
                                imageOverride={sceneImageOverrides[promptCacheKey] || result?.sceneImages?.[sceneKey]}
                                onImageChange={(updatedImageUrl) => {
                                  setSceneImageOverrides((prev) => ({
                                    ...prev,
                                    [promptCacheKey]: updatedImageUrl,
                                  }));
                                  if (user && result?.id) {
                                    updateDoc(doc(db, "stories", result.id), {
                                      [`sceneImages.${sceneKey}`]: updatedImageUrl,
                                    }).catch(() => {
                                      showToast("Failed to sync image to cloud", "error");
                                    });
                                    setStories((prev) =>
                                      prev.map((story) =>
                                        story.id === result.id
                                          ? {
                                              ...story,
                                              sceneImages: {
                                                ...(story.sceneImages || {}),
                                                [sceneKey]: updatedImageUrl,
                                              },
                                            }
                                          : story
                                      )
                                    );
                                    setResult((prev) =>
                                      prev?.id === result.id
                                        ? {
                                            ...prev,
                                            sceneImages: {
                                              ...(prev.sceneImages || {}),
                                              [sceneKey]: updatedImageUrl,
                                            },
                                          }
                                        : prev
                                    );
                                  }
                                }}
                              />
                            );
                          });
                        })()}
                      </div>
                    ) : (
                      <div className="bg-white rounded-b-xl border border-zinc-200 shadow-sm overflow-hidden">
                        {resultTab === "script" && (
                          <ResultCard
                            title="Script"
                            content={result.script}
                            onToast={showToast}
                            onRegenerate={() => handleRegenerate("script")}
                            loading={regenLoading.script}
                            showNarrationOnlyCopy
                          />
                        )}
                        {resultTab === "audioPrompts" && (
                          <AudioPromptsWithFreesound
                            audioPrompts={result.audioPrompts}
                            onToast={showToast}
                            storyId={result?.id}
                            user={user}
                          />
                        )}

                      </div>
                    )}
                  </div>
                )}
                {!isGenerating && !result && (
                  <div className="text-center py-16 text-zinc-400">
                    <svg className="mx-auto h-12 w-12 opacity-50 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                    <p>Your generated content will appear here.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-6">
                  <h1 className="text-2xl font-bold">History</h1>
                  {user && stories.length > 0 && (
                    <button onClick={() => { setStories([]); }} className="text-red-500 hover:text-red-600 text-sm font-medium">
                      Clear All
                    </button>
                  )}
                </div>
                {user ? (
                  stories.length === 0 ? (
                    <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-zinc-300">
                      <p className="text-zinc-500">No stories found. Generate your first story!</p>
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {stories.map((item, idx) => (
                        <div key={item.id} className="bg-white p-5 rounded-xl border border-zinc-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer" onClick={() => {
                          setResult(item);
                          setTopic(item.topic);
                          setActiveTab("generator");
                        }}>
                          <div className="flex justify-between items-start">
                            <h3 className="font-semibold text-lg text-zinc-800">{item.topic}</h3>
                            <div className="flex items-center gap-3">
                              <span className="text-xs text-zinc-400">{new Date(item.created).toLocaleString()}</span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExportStory(item);
                                }}
                                className="text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
                              >
                                Export
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyNarrationOnly(item.script || "");
                                }}
                                className="text-xs text-purple-600 hover:text-purple-700 font-medium cursor-pointer"
                              >
                                Copy Narration
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestDeleteCloudStory(item.id, item.topic);
                                }}
                                className="text-xs text-red-500 hover:text-red-600 font-medium cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                          <p className="text-zinc-500 text-sm mt-2 line-clamp-2">{item.script?.substring(0, 150)}...</p>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  history.length === 0 ? (
                    <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-zinc-300">
                      <p className="text-zinc-500">No history yet. Generate your first story!</p>
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {history.map((item, idx) => (
                        <div key={idx} className="bg-white p-5 rounded-xl border border-zinc-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer" onClick={() => {
                          setResult(item);
                          setTopic(item.topic);
                          setActiveTab("generator");
                        }}>
                          <div className="flex justify-between items-start">
                            <h3 className="font-semibold text-lg text-zinc-800">{item.topic}</h3>
                            <div className="flex items-center gap-3">
                              <span className="text-xs text-zinc-400">{new Date(item.timestamp).toLocaleString()}</span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExportStory(item);
                                }}
                                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                              >
                                Export
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyNarrationOnly(item.script || "");
                                }}
                                className="text-xs text-purple-600 hover:text-purple-700 font-medium"
                              >
                                Copy Narration
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestDeleteLocalStory(idx, item.topic);
                                }}
                                className="text-xs text-red-500 hover:text-red-600 font-medium"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                          <p className="text-zinc-500 text-sm mt-2 line-clamp-2">{item.script?.substring(0, 150)}...</p>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </main>
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title="Delete story?"
        message={pendingDelete ? `Are you sure you want to delete "${pendingDelete.topic}"? This action cannot be undone.` : ""}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.3s ease-out; }
        .animate-slide-up { animation: slide-up 0.4s ease-out; }
      `}</style>
    </div>
  );
}
