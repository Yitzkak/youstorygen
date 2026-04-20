"use client";

import { useState, useEffect, useCallback } from "react";

// Mock Data Generator
const MOCK_SCRIPTS = [
  "Once upon a time in a digital realm...",
  "In the depths of the server farms...",
  "The algorithm predicted a storm...",
];

const MOCK_SCENES_DATA = [
  {
    id: 1,
    description: "Wide shot of a glowing cyberpunk city at night. Rain is falling, reflecting neon lights on the wet pavement.",
    prompt: "Cyberpunk city street, neon signs, rain, wet pavement, cinematic lighting, 8k"
  },
  {
    id: 2,
    description: "Close up of the protagonist, a cyborg detective, looking determined. Smoke rises in the background.",
    prompt: "Cyborg detective face, intense gaze, smoke background, macro lens, realistic texture"
  },
  {
    id: 3,
    description: "Action sequence: A high-speed chase between two hover-cars through a narrow alleyway.",
    prompt: "Hover-car chase, motion blur, dynamic angle, narrow alley, sci-fi, high energy"
  }
];

const MOCK_AUDIO = [
  "Music: Epic orchestral build-up, strings and brass, 120 BPM.\nSFX: Soft wind howling, metallic clanking in distance.",
  "Music: Lo-fi beat, relaxed tempo, vinyl crackle.\nSFX: Keyboard typing, coffee machine hiss, rain against window.",
  "Music: Intense synthwave, driving bassline.\nSFX: Laser blasts, engine roar, heavy breathing.",
];

function generateMockResponse(topic) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        script: `**Title: The Legend of ${topic}**\n\n${MOCK_SCRIPTS[Math.floor(Math.random() * MOCK_SCRIPTS.length)]}\n\nHere is the full story about ${topic}. It involves a journey, a conflict, and a resolution.\n\nEnd of script.`,
        scenes: MOCK_SCENES_DATA.map(s => ({...s})), // Clone for independent editing
        audioPrompts: MOCK_AUDIO.join("\n\n---\n\n"),
        timestamp: new Date().toISOString(),
      });
    }, 1500);
  });
}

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

function CopyButton({ text, onToast }) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      onToast("Copied to clipboard!");
    } catch (err) {
      onToast("Failed to copy", "error");
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="p-2 rounded-md bg-zinc-100 hover:bg-blue-100 text-zinc-600 hover:text-blue-600 transition-colors"
      aria-label="Copy content"
    >
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    </button>
  );
}

function RefreshButton({ onRefresh }) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!onRefresh) return;
    setIsRefreshing(true);
    await onRefresh();
    setIsRefreshing(false);
  };

  return (
    <button
      onClick={handleRefresh}
      disabled={isRefreshing}
      className="p-2 rounded-md bg-zinc-100 hover:bg-blue-100 text-zinc-600 hover:text-blue-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
      aria-label="Refresh content"
    >
      <svg
        className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
    </button>
  );
}

function ResultCard({ title, content, onToast, onRefresh }) {
  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden transition-all hover:shadow-md animate-fade-in">
      <div className="flex items-center justify-between px-5 py-3 bg-zinc-50 border-b border-zinc-100">
        <h3 className="font-semibold text-zinc-800 text-sm uppercase tracking-wide">{title}</h3>
        <div className="flex items-center gap-2">
          {onRefresh && <RefreshButton onRefresh={onRefresh} />}
          <CopyButton text={content} onToast={onToast} />
        </div>
      </div>
      <div className="p-5">
        <pre className="whitespace-pre-wrap font-sans text-sm text-zinc-600 leading-relaxed max-h-[60vh] overflow-y-auto custom-scrollbar">
          {content}
        </pre>
      </div>
    </div>
  );
}

// New Component: Scene Generator Card
function SceneGeneratorCard({ sceneData, index, onToast }) {
  const [prompt, setPrompt] = useState(sceneData.prompt);
  const [imageUrl, setImageUrl] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      onToast("Prompt cannot be empty", "error");
      return;
    }
    setIsGenerating(true);
    setImageUrl(null); // Clear previous image

    // Simulate API call to image generation service
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Use Picsum for placeholder images based on prompt length to simulate different results
    const seed = Math.abs(prompt.length + index);
    setImageUrl(`https://picsum.photos/seed/${seed}/600/400`);
    setIsGenerating(false);
    onToast("Image generated successfully!");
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
            onChange={(e) => setPrompt(e.target.value)}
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

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden p-5 animate-pulse h-[300px]">
      <div className="flex justify-between mb-4">
        <div className="h-5 w-24 bg-zinc-200 rounded" />
        <div className="flex gap-2">
          <div className="h-8 w-8 bg-zinc-200 rounded" />
          <div className="h-8 w-8 bg-zinc-200 rounded" />
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-3 w-full bg-zinc-200 rounded" />
        <div className="h-3 w-5/6 bg-zinc-200 rounded" />
        <div className="h-3 w-4/6 bg-zinc-200 rounded" />
      </div>
    </div>
  );
}

export default function Home() {
  const [topic, setTopic] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);
  const [activeTab, setActiveTab] = useState("generator");
  const [activeResultTab, setActiveResultTab] = useState("script");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("storyHistory");
      if (saved) setHistory(JSON.parse(saved));
    } catch (e) {
      console.error("Failed to load history", e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("storyHistory", JSON.stringify(history));
    } catch (e) {
      console.error("Failed to save history", e);
    }
  }, [history]);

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
    setActiveResultTab("script");

    try {
      const data = await generateMockResponse(topic);
      setResult(data);
      setHistory((prev) => [{ topic, timestamp: new Date().toISOString(), ...data }, ...prev].slice(0, 50));
      showToast("Story generated successfully!");
    } catch (error) {
      showToast("Generation failed. Try again.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !isGenerating) handleGenerate();
  };

  const clearHistory = () => {
    setHistory([]);
    showToast("History cleared");
  };

  const handleRefreshSection = (section) => {
    showToast(`Regenerating ${section}...`);
  };

  const loadHistoryItem = (item) => {
    setResult(item);
    setTopic(item.topic);
    setIsSidebarOpen(false);
    setActiveTab("generator");
    setActiveResultTab("script");
  };

  const resultTabs = [
    { id: 'script', label: 'Script' },
    { id: 'scenes', label: 'Scenes & Images' },
    { id: 'audio', label: 'Audio Prompts' },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col font-sans text-zinc-900">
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
            History ({history.length})
          </button>
        </div>
      </nav>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Overlay */}
        {isSidebarOpen && (
          <div className="fixed inset-0 bg-black/20 z-30 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
        )}

        {/* Sidebar Content */}
        <aside className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-zinc-200 transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} flex flex-col`}>
          <div className="p-6 flex flex-col h-full">
            <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">Recent Generations</h2>
            {history.length === 0 ? (
              <p className="text-sm text-zinc-400 italic">No history yet.</p>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                {history.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => loadHistoryItem(item)}
                    className="w-full text-left p-3 rounded-lg hover:bg-zinc-50 border border-transparent hover:border-zinc-200 transition-all group"
                  >
                    <div className="text-sm font-medium text-zinc-800 truncate group-hover:text-blue-600">{item.topic}</div>
                    <div className="text-xs text-zinc-400 mt-1">{new Date(item.timestamp).toLocaleDateString()}</div>
                  </button>
                ))}
              </div>
            )}
            {history.length > 0 && (
              <button onClick={clearHistory} className="mt-4 w-full py-2 text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                Clear History
              </button>
            )}
          </div>
        </aside>

        {/* Main Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-4xl mx-auto">
            {activeTab === "generator" ? (
              <div className="space-y-8 animate-fade-in">
                {/* Input Section */}
                <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-zinc-200">
                  <h1 className="text-2xl md:text-3xl font-bold text-zinc-900 mb-2">Create your story</h1>
                  <p className="text-zinc-500 mb-6">Enter a topic below to generate a script, scenes, image prompts, and audio cues.</p>
                  
                  <div className="flex flex-col sm:flex-row gap-3">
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
                      className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-lg shadow-blue-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 sm:w-auto w-full"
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

                {/* Results Section - Tabs */}
                <div className="min-h-[200px]">
                  {isGenerating && (
                    <div className="animate-fade-in">
                      <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3 mb-6">
                        {resultTabs.map((tab) => (
                          <div key={tab.id} className="h-9 w-28 bg-zinc-200 rounded-lg animate-pulse" />
                        ))}
                      </div>
                      <SkeletonCard />
                    </div>
                  )}

                  {!isGenerating && result && (
                    <div className="animate-fade-in">
                      {/* Tab Navigation */}
                      <div className="flex flex-wrap gap-2 mb-6 w-full max-w-lg">
                        {resultTabs.map((tab) => (
                          <button
                            key={tab.id}
                            onClick={() => setActiveResultTab(tab.id)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 sm:flex-none ${
                              activeResultTab === tab.id 
                                ? "bg-blue-600 text-white shadow-md" 
                                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      {/* Tab Content */}
                      <div className="animate-slide-up space-y-6">
                        {activeResultTab === 'script' && (
                          <ResultCard 
                            title="Script" 
                            content={result.script} 
                            onToast={showToast} 
                            onRefresh={() => handleRefreshSection("Script")} 
                          />
                        )}
                        
                        {activeResultTab === 'scenes' && (
                          <div className="space-y-6">
                            {result.scenes.map((scene, idx) => (
                              <SceneGeneratorCard 
                                key={scene.id || idx}
                                index={idx}
                                sceneData={scene}
                                onToast={showToast}
                              />
                            ))}
                          </div>
                        )}
                        
                        {activeResultTab === 'audio' && (
                          <ResultCard 
                            title="Audio Prompts" 
                            content={result.audioPrompts} 
                            onToast={showToast} 
                            onRefresh={() => handleRefreshSection("Audio Prompts")} 
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {!isGenerating && !result && (
                    <div className="text-center py-16 text-zinc-400 animate-fade-in">
                      <svg className="mx-auto h-12 w-12 opacity-50 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                      <p>Your generated content will appear here.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-6">
                  <h1 className="text-2xl font-bold">History</h1>
                  {history.length > 0 && (
                    <button onClick={clearHistory} className="text-red-500 hover:text-red-600 text-sm font-medium">
                      Clear All
                    </button>
                  )}
                </div>
                {history.length === 0 ? (
                  <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-zinc-300">
                    <p className="text-zinc-500">No history yet. Generate your first story!</p>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {history.map((item, idx) => (
                      <div key={idx} className="bg-white p-5 rounded-xl border border-zinc-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer" onClick={() => loadHistoryItem(item)}>
                        <div className="flex justify-between items-start">
                          <h3 className="font-semibold text-lg text-zinc-800">{item.topic}</h3>
                          <span className="text-xs text-zinc-400">{new Date(item.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-zinc-500 text-sm mt-2 line-clamp-2">{item.script.substring(0, 150)}...</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Global Styles */}
      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.3s ease-out; }
        .animate-slide-up { animation: slide-up 0.3s ease-out; }
        
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #e4e4e7;
          border-radius: 20px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #d4d4d8;
        }
      `}</style>
    </div>
  );
}
