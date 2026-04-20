"use client";

import { useState, useEffect, useCallback } from "react";
import { auth, googleProvider, db } from "../firebaseClient";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, query, where, getDocs, orderBy } from "firebase/firestore";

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

function ResultCard({ title, content, onToast, onRegenerate, loading }) {
  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden transition-all hover:shadow-md">
      <div className="flex items-center justify-between px-5 py-4 bg-zinc-50 border-b border-zinc-100">
        <h3 className="font-semibold text-zinc-800">{title}</h3>
        <div className="flex items-center">
          <CopyButton text={content} onToast={onToast} />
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

export default function Home() {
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
      setResult(data);
      if (user) {
        await addDoc(collection(db, "stories"), {
          uid: user.uid,
          topic,
          script: data.script,
          scenes: data.scenes,
          prompts: data.prompts,
          created: new Date().toISOString(),
          userName: user.displayName || "Anonymous",
        });
        fetchStories(user.uid);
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

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Overlay */}
        {isSidebarOpen && (
          <div className="fixed inset-0 bg-black/20 z-30 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
        )}

        {/* Sidebar Content */}
        <aside className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-zinc-200 transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} flex flex-col`}>
          <div className="p-6 flex flex-col h-full">
            <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">Recent Generations</h2>
            {user ? (
              stories.length === 0 ? (
                <p className="text-sm text-zinc-400 italic">No stories yet.</p>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                  {stories.map((item, idx) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setResult(item);
                        setTopic(item.topic);
                        setIsSidebarOpen(false);
                        setActiveTab("generator");
                      }}
                      className="w-full text-left p-3 rounded-lg hover:bg-zinc-50 border border-transparent hover:border-zinc-200 transition-all group"
                    >
                      <div className="text-sm font-medium text-zinc-800 truncate group-hover:text-blue-600">{item.topic}</div>
                      <div className="text-xs text-zinc-400 mt-1">{new Date(item.created).toLocaleDateString()}</div>
                    </button>
                  ))}
                </div>
              )
            ) : (
              history.length === 0 ? (
                <p className="text-sm text-zinc-400 italic">No history yet.</p>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                  {history.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setResult(item);
                        setTopic(item.topic);
                        setIsSidebarOpen(false);
                        setActiveTab("generator");
                      }}
                      className="w-full text-left p-3 rounded-lg hover:bg-zinc-50 border border-transparent hover:border-zinc-200 transition-all group"
                    >
                      <div className="text-sm font-medium text-zinc-800 truncate group-hover:text-blue-600">{item.topic}</div>
                      <div className="text-xs text-zinc-400 mt-1">{new Date(item.timestamp).toLocaleDateString()}</div>
                    </button>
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
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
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
                        className={`px-4 py-2 rounded-t-lg font-medium transition-colors ${resultTab === "imagePrompts" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-blue-100"}`}
                        onClick={() => setResultTab("imagePrompts")}
                      >
                        Image Prompts
                      </button>
                      <button
                        className={`px-4 py-2 rounded-t-lg font-medium transition-colors ${resultTab === "audioPrompts" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-blue-100"}`}
                        onClick={() => setResultTab("audioPrompts")}
                      >
                        Audio Prompts
                      </button>
                    </div>
                    <div className="bg-white rounded-b-xl border border-zinc-200 shadow-sm overflow-hidden">
                      {resultTab === "script" && (
                        <ResultCard title="Script" content={result.script} onToast={showToast} onRegenerate={() => handleRegenerate("script")} loading={regenLoading.script} />
                      )}
                      {resultTab === "scenes" && (
                        <ResultCard title="Scenes" content={result.scenes} onToast={showToast} onRegenerate={() => handleRegenerate("scenes")} loading={regenLoading.scenes} />
                      )}
                      {resultTab === "imagePrompts" && (
                        <ResultCard title="Image Prompts" content={result.prompts} onToast={showToast} onRegenerate={() => handleRegenerate("imagePrompts")} loading={regenLoading.imagePrompts} />
                      )}
                      {resultTab === "audioPrompts" && (
                        <ResultCard title="Audio Prompts" content={result.audioPrompts || "No audio prompts available."} onToast={showToast} onRegenerate={() => handleRegenerate("audioPrompts")} loading={regenLoading.audioPrompts} />
                      )}
                    </div>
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
                            <span className="text-xs text-zinc-400">{new Date(item.created).toLocaleString()}</span>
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
                            <span className="text-xs text-zinc-400">{new Date(item.timestamp).toLocaleString()}</span>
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
      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.3s ease-out; }
        .animate-slide-up { animation: slide-up 0.4s ease-out; }
      `}</style>
    </div>
  );
}
