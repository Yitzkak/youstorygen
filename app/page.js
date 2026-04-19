"use client";

import { useState, useEffect } from "react";
import { auth, googleProvider, db } from "../firebaseClient";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, query, where, getDocs, orderBy } from "firebase/firestore";

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        } catch (err) {
          console.error("Failed to copy", err);
        }
      }}
      className="ml-2 px-3 py-1 rounded bg-zinc-200 text-zinc-700 text-xs font-medium hover:bg-blue-500 hover:text-white transition"
      aria-label="Copy to clipboard"
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

export default function Home() {
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);
  const [stories, setStories] = useState([]);

  // Auth state listener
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
    setData(null);
    setStories([]);
  }

  async function generate() {
    if (!topic.trim() || !user) return;
    setLoading(true);
    setData(null);
    setError("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const result = await res.json();
      setData(result);
      // Save story to Firestore
      await addDoc(collection(db, "stories"), {
        uid: user.uid,
        topic,
        script: result.script,
        scenes: result.scenes,
        prompts: result.prompts,
        created: new Date().toISOString(),
        userName: user.displayName || "Anonymous",
      });
      fetchStories(user.uid);
    } catch (err) {
      setError(err.message || "Failed to generate story. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchStories(uid) {
    const q = query(collection(db, "stories"), where("uid", "==", uid), orderBy("created", "desc"));
    const querySnapshot = await getDocs(q);
    setStories(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-100 via-zinc-50 to-white flex flex-col">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 bg-white shadow-md z-20 w-full">
        <div className="flex items-center gap-3">
          <button
            className="md:hidden text-zinc-700 hover:text-blue-600 focus:outline-none"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle sidebar"
          >
            <svg width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
          <span className="text-2xl font-bold tracking-tight text-blue-600">YouStoryGen</span>
          {user ? (
            <>
              <span className="ml-4 text-zinc-700 text-sm">Hi, {user.displayName || user.email}</span>
              <button onClick={handleLogout} className="ml-2 px-3 py-1 rounded bg-zinc-200 text-zinc-700 text-xs font-medium hover:bg-red-500 hover:text-white transition">Logout</button>
            </>
          ) : (
            <button onClick={handleLogin} className="ml-4 px-3 py-1 rounded bg-blue-500 text-white text-xs font-medium hover:bg-blue-700 transition">Login with Google</button>
          )}
        </div>
        <div className="hidden md:flex gap-6 text-zinc-700 font-medium">
          <a href="#" className="hover:text-blue-600 transition">Generator</a>
          <a href="#" className="hover:text-blue-600 transition">Projects</a>
          <a href="#" className="hover:text-blue-600 transition">Docs</a>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-zinc-500 text-sm">v1.0</span>
        </div>
      </nav>

      <div className="flex flex-1 relative">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out z-30 md:static md:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
          aria-label="Sidebar"
        >
          <div className="flex flex-col h-full p-6 gap-4">
            <span className="text-xl font-bold text-blue-600 mb-8">Menu</span>
            <a href="#" className="text-zinc-700 hover:text-blue-600 font-medium transition">Generator</a>
            <a href="#" className="text-zinc-700 hover:text-blue-600 font-medium transition">Projects</a>
            <a href="#" className="text-zinc-700 hover:text-blue-600 font-medium transition">Docs</a>
            <div className="flex-1" />
            <span className="text-zinc-400 text-xs">&copy; 2026 Scriptorfi</span>
          </div>
        </aside>

        {/* Overlay for mobile sidebar */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/20 z-20 md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Main Content */}
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl p-8 flex flex-col items-center">
            <h1 className="text-3xl md:text-4xl font-bold text-zinc-900 mb-6 text-center tracking-tight">
              AI YouTube Story Generator
            </h1>
            {user ? (
              <>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && generate()}
                  placeholder="Enter a story topic..."
                  className="w-full px-4 py-3 rounded-lg border border-zinc-300 bg-zinc-100 text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500 transition mb-4"
                />
                <button
                  onClick={generate}
                  disabled={loading || !topic.trim()}
                  className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-lg shadow transition disabled:opacity-60 disabled:cursor-not-allowed mb-4"
                >
                  {loading ? "Generating..." : "Generate"}
                </button>
              </>
            ) : (
              <p className="text-zinc-500 mb-4">Please log in to generate and view your stories.</p>
            )}

            {loading && (
              <p className="text-blue-600 font-medium animate-pulse mb-4">Generating... please wait</p>
            )}

            {error && (
              <p className="text-red-500 font-medium mb-4 text-center">{error}</p>
            )}

            {user && data && (
              <div className="w-full mt-6 space-y-6">
                <div>
                  <div className="flex items-center mb-2">
                    <h2 className="text-xl font-semibold text-zinc-800">Script</h2>
                    <CopyButton text={data.script} />
                  </div>
                  <pre className="whitespace-pre-wrap bg-zinc-100 rounded-lg p-4 text-zinc-900 overflow-x-auto text-sm">
                    {data.script}
                  </pre>
                </div>
                <div>
                  <div className="flex items-center mb-2">
                    <h2 className="text-xl font-semibold text-zinc-800">Scenes</h2>
                    <CopyButton text={data.scenes} />
                  </div>
                  <pre className="whitespace-pre-wrap bg-zinc-100 rounded-lg p-4 text-zinc-900 overflow-x-auto text-sm">
                    {data.scenes}
                  </pre>
                </div>
                <div>
                  <div className="flex items-center mb-2">
                    <h2 className="text-xl font-semibold text-zinc-800">Image Prompts</h2>
                    <CopyButton text={data.prompts} />
                  </div>
                  <pre className="whitespace-pre-wrap bg-zinc-100 rounded-lg p-4 text-zinc-900 overflow-x-auto text-sm">
                    {data.prompts}
                  </pre>
                </div>
              </div>
            )}
          </div>
          {/* User's Stories */}
          {user && stories.length > 0 && (
            <div className="w-full mt-10">
              <h2 className="text-lg font-bold mb-2 text-blue-700">Your Stories</h2>
              <ul className="space-y-4">
                {stories.map(story => (
                  <li key={story.id} className="border border-zinc-200 rounded-lg p-4 bg-zinc-50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-zinc-800">{story.topic}</span>
                      <span className="text-xs text-zinc-400">{new Date(story.created).toLocaleString()}</span>
                    </div>
                    <div className="mb-2">
                      <strong>Script:</strong>
                      <pre className="whitespace-pre-wrap bg-zinc-100 rounded p-2 text-zinc-900 text-xs">{story.script}</pre>
                    </div>
                    <div className="mb-2">
                      <strong>Scenes:</strong>
                      <pre className="whitespace-pre-wrap bg-zinc-100 rounded p-2 text-zinc-900 text-xs">{story.scenes}</pre>
                    </div>
                    <div>
                      <strong>Image Prompts:</strong>
                      <pre className="whitespace-pre-wrap bg-zinc-100 rounded p-2 text-zinc-900 text-xs">{story.prompts}</pre>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
