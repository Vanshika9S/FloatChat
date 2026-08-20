import React, { useState, useEffect, useRef } from "react";
import {
  Waves, Send, Mic, MessageSquare, LayoutDashboard, Home, Menu, X,
  Sparkles, Database, Globe2, Compass, Anchor, ChevronRight,
  Thermometer, Droplets, MapPin, Filter, Search, Activity, Code2, Loader2,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { sendChatMessage, listFloats, getFloatProfile } from "./api/client";

/* ---------------------------------------------------------------
   DESIGN TOKENS — bathymetric chart palette
------------------------------------------------------------------*/
const C = {
  abyss: "#040b14",
  deep: "#0a2036",
  trench: "#0d3b52",
  current: "#175a73",
  surface: "#4fc8d1",
  foam: "#eef7f6",
  ink: "#0a1f2e",
  slate: "#5c7c88",
  sounding: "#ff7a45",
};

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');`;

/* ---------------------------------------------------------------
   SHARED BITS
------------------------------------------------------------------*/
function Eyebrow({ children }) {
  return (
    <div
      className="inline-flex items-center gap-2 text-xs font-semibold uppercase mb-4"
      style={{ color: C.sounding, letterSpacing: "0.16em", fontFamily: "'Space Grotesk', sans-serif" }}
    >
      <span style={{ width: 20, height: 1, background: C.sounding, display: "inline-block" }} />
      {children}
    </div>
  );
}

function NavBar({ page, setPage, menuOpen, setMenuOpen }) {
  const links = [
    { id: "landing", label: "Overview", icon: Home },
    { id: "chat", label: "FloatChat", icon: MessageSquare },
    { id: "explore", label: "Explore", icon: LayoutDashboard },
  ];
  return (
    <div
      className="sticky top-0 z-50 border-b"
      style={{ background: "rgba(4,11,20,0.88)", backdropFilter: "blur(10px)", borderColor: C.current }}
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between">
        <button onClick={() => setPage("landing")} className="flex items-center gap-2">
          <Waves size={22} color={C.surface} strokeWidth={2.2} />
          <span className="text-lg font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.foam }}>
            FloatChat
          </span>
          <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded ml-1 font-medium" style={{ background: C.trench, color: C.surface, fontFamily: "'JetBrains Mono', monospace" }}>
            SIH 2025
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-1">
          {links.map((l) => {
            const active = page === l.id;
            return (
              <button
                key={l.id}
                onClick={() => setPage(l.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-medium transition-colors"
                style={{ color: active ? C.abyss : C.foam, background: active ? C.surface : "transparent", fontFamily: "'Space Grotesk', sans-serif" }}
              >
                <l.icon size={15} />
                {l.label}
              </button>
            );
          })}
        </nav>

        <button className="md:hidden" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X color={C.foam} /> : <Menu color={C.foam} />}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden flex flex-col px-5 pb-4 gap-1">
          {links.map((l) => (
            <button
              key={l.id}
              onClick={() => { setPage(l.id); setMenuOpen(false); }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-medium text-left"
              style={{ color: page === l.id ? C.abyss : C.foam, background: page === l.id ? C.surface : C.trench, fontFamily: "'Space Grotesk', sans-serif" }}
            >
              <l.icon size={15} />
              {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Isobaths() {
  const paths = [
    "M-50,120 C150,80 300,160 500,110 C650,75 800,140 950,95",
    "M-50,220 C180,170 340,260 520,210 C680,165 820,240 950,195",
    "M-50,330 C160,290 360,370 540,320 C700,280 830,350 950,300",
    "M-50,440 C200,400 380,470 560,430 C710,395 840,455 950,410",
    "M-50,550 C170,520 390,580 570,540 C720,505 850,565 950,525",
  ];
  return (
    <svg viewBox="0 0 900 620" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" style={{ opacity: 0.5 }}>
      {paths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={C.surface} strokeWidth="1" opacity={0.25 + i * 0.06} />
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------
   LANDING PAGE (marketing — unchanged from design, static copy)
------------------------------------------------------------------*/
function LandingPage({ setPage }) {
  const floatPins = [
    { top: "22%", left: "18%", id: "2902264" },
    { top: "38%", left: "62%", id: "2901845" },
    { top: "58%", left: "34%", id: "2901902" },
    { top: "68%", left: "78%", id: "2900531" },
  ];
  const steps = [
    { n: "01", title: "Ingest", desc: "Raw NetCDF profiles are pulled from the Argo GDAC and INCOIS mirrors — temperature, salinity, and BGC parameters by depth and cycle.", icon: Database },
    { n: "02", title: "Index", desc: "Clean readings land in a structured store; float metadata and schema context are embedded for retrieval.", icon: Compass },
    { n: "03", title: "Ask", desc: "A question in plain language is grounded against real schema and turned into a validated, read-only query.", icon: MessageSquare },
    { n: "04", title: "Visualize", desc: "Results return as a written answer, a depth profile, and a trajectory map you can keep questioning.", icon: Activity },
  ];
  const usps = [
    { icon: Sparkles, title: "Anomaly narration", desc: "Surfaces shifts on its own — this region warmed 0.5°C over three years — instead of waiting to be asked." },
    { icon: Globe2, title: "Multilingual queries", desc: "Ask in Hindi or a regional language, not just English — built for the audience this data actually serves." },
    { icon: Compass, title: "Trajectory forecasting", desc: "A lightweight model estimates where a drifting float will likely surface next." },
    { icon: Mic, title: "Voice input", desc: "Spoken queries for researchers and educators working away from a keyboard." },
    { icon: Code2, title: "Explainability panel", desc: "Every answer ships with the generated query beside it, so a scientist can verify it, not just trust it." },
    { icon: Droplets, title: "BGC-Argo integration", desc: "Oxygen, chlorophyll, and pH from biogeochemical floats — depth beyond temperature and salinity." },
  ];

  return (
    <div style={{ background: C.foam }}>
      <div className="relative overflow-hidden" style={{ background: `linear-gradient(180deg, ${C.deep} 0%, ${C.trench} 45%, ${C.abyss} 100%)` }}>
        <Isobaths />
        {floatPins.map((p, i) => (
          <div key={i} className="absolute hidden sm:flex flex-col items-center gap-1" style={{ top: p.top, left: p.left }}>
            <span className="float-pin" style={{ width: 8, height: 8, borderRadius: "50%", background: C.sounding, boxShadow: `0 0 0 4px rgba(255,122,69,0.18)` }} />
            <span className="text-[10px]" style={{ fontFamily: "'JetBrains Mono', monospace", color: "rgba(238,247,246,0.55)" }}>{p.id}</span>
          </div>
        ))}
        <div className="relative max-w-5xl mx-auto px-6 md:px-8 pt-24 pb-20 text-center">
          <Eyebrow>Smart India Hackathon · Ocean Informatics</Eyebrow>
          <h1 className="text-4xl sm:text-6xl font-semibold leading-[1.05] mb-6" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.foam }}>
            Ask the ocean<br /><span style={{ color: C.surface }}>anything.</span>
          </h1>
          <p className="max-w-xl mx-auto text-base sm:text-lg mb-9" style={{ color: "rgba(238,247,246,0.7)" }}>
            FloatChat turns nearly four thousand drifting Argo floats and their millions of depth
            profiles into a conversation — no query language required.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button onClick={() => setPage("chat")} className="flex items-center gap-2 px-6 py-3 rounded-md font-semibold text-sm" style={{ background: C.sounding, color: C.abyss, fontFamily: "'Space Grotesk', sans-serif" }}>
              Try the chat <ChevronRight size={16} />
            </button>
            <button onClick={() => setPage("explore")} className="flex items-center gap-2 px-6 py-3 rounded-md font-semibold text-sm border" style={{ borderColor: C.current, color: C.foam, fontFamily: "'Space Grotesk', sans-serif" }}>
              Explore the fleet
            </button>
          </div>
        </div>
      </div>

      <div className="border-b" style={{ borderColor: "#dce9e8" }}>
        <div className="max-w-6xl mx-auto px-6 md:px-8 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[["~3,900", "active floats worldwide"], ["2M+", "depth profiles archived"], ["10 day", "typical surfacing cycle"], ["2,000m", "standard dive depth"]].map(([num, label], i) => (
            <div key={i}>
              <div className="text-3xl font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.ink }}>{num}</div>
              <div className="text-sm mt-1" style={{ color: C.slate }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 md:px-8 py-20">
        <Eyebrow>How it works</Eyebrow>
        <h2 className="text-2xl sm:text-3xl font-semibold mb-12 max-w-lg" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.ink }}>
          From raw NetCDF on a GDAC server to an answer you can question further.
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((s, i) => (
            <div key={i}>
              <div className="flex items-center gap-3 mb-3">
                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: C.sounding, fontSize: 13 }}>{s.n}</span>
                <div style={{ flex: 1, height: 1, background: "#dce9e8" }} />
                <s.icon size={16} color={C.current} />
              </div>
              <h3 className="font-semibold mb-1.5" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.ink }}>{s.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: C.slate }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div style={{ background: C.deep }}>
        <div className="max-w-6xl mx-auto px-6 md:px-8 py-20">
          <Eyebrow>What sets this apart</Eyebrow>
          <h2 className="text-2xl sm:text-3xl font-semibold mb-12 max-w-lg" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.foam }}>
            Most prototypes stop at temperature and salinity. This one goes deeper.
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {usps.map((u, i) => (
              <div key={i} className="p-5 rounded-lg border" style={{ borderColor: C.current, background: "rgba(23,90,115,0.15)" }}>
                <u.icon size={18} color={C.surface} className="mb-3" />
                <h3 className="font-semibold mb-1.5 text-sm" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.foam }}>{u.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(238,247,246,0.6)" }}>{u.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 md:px-8 py-20 text-center">
        <Anchor size={26} color={C.current} className="mx-auto mb-5" />
        <h2 className="text-2xl sm:text-3xl font-semibold mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.ink }}>
          Built for the researcher who wants an answer, not a query editor.
        </h2>
        <button onClick={() => setPage("chat")} className="inline-flex items-center gap-2 px-6 py-3 rounded-md font-semibold text-sm mt-4" style={{ background: C.ink, color: C.foam, fontFamily: "'Space Grotesk', sans-serif" }}>
          Open FloatChat <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   CHAT PAGE — wired to POST /api/chat
------------------------------------------------------------------*/
function ChatPage() {
  const [messages, setMessages] = useState([]); // {role, content, sql?, profile?, floats?}
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [openQueryIdx, setOpenQueryIdx] = useState(null);
  const scrollRef = useRef(null);

  const suggestions = [
    "Salinity near the equator, March 2023",
    "Compare floats 2902264 and 2902271",
    "BGC floats with chlorophyll above average",
    "Warming trend, Arabian Sea, last 3 years",
  ];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function handleSend() {
    const question = input.trim();
    if (!question || loading) return;
    setInput("");
    setError(null);
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setLoading(true);
    try {
      const res = await sendChatMessage(question, history);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, sql: res.sql, profile: res.profile, floats: res.floats, rowCount: res.row_count },
      ]);
    } catch (e) {
      setError(e.message || "Something went wrong talking to FloatChat.");
    } finally {
      setLoading(false);
    }
  }

  const lastProfile = [...messages].reverse().find((m) => m.profile && m.profile.length)?.profile || [];
  const lastFloats = [...messages].reverse().find((m) => m.floats && m.floats.length)?.floats || [];

  return (
    <div className="flex flex-col lg:flex-row" style={{ minHeight: "78vh", background: C.foam }}>
      {/* sidebar */}
      <div className="lg:w-64 border-b lg:border-b-0 lg:border-r px-5 py-6" style={{ borderColor: "#dce9e8" }}>
        <div className="text-xs font-semibold uppercase mb-3" style={{ color: C.slate, letterSpacing: "0.1em", fontFamily: "'Space Grotesk', sans-serif" }}>
          Suggested queries
        </div>
        <div className="flex flex-col gap-2">
          {suggestions.map((s, i) => (
            <button key={i} onClick={() => setInput(s)} className="text-left text-sm px-3 py-2.5 rounded-md border" style={{ borderColor: "#dce9e8", color: C.ink, background: "white" }}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* thread */}
      <div className="flex-1 flex flex-col">
        <div ref={scrollRef} className="flex-1 px-5 md:px-8 py-8 flex flex-col gap-6 max-w-2xl overflow-y-auto" style={{ maxHeight: "62vh" }}>
          {messages.length === 0 && (
            <p className="text-sm" style={{ color: C.slate }}>
              Ask about temperature, salinity, BGC parameters, or float trajectories in plain language.
            </p>
          )}
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="self-end max-w-md px-4 py-3 rounded-xl rounded-br-sm text-sm" style={{ background: C.ink, color: C.foam }}>
                {m.content}
              </div>
            ) : (
              <div key={i} className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: C.current, fontFamily: "'Space Grotesk', sans-serif" }}>
                  <Waves size={14} /> FLOATCHAT
                </div>
                <div className="max-w-lg px-4 py-3 rounded-xl rounded-bl-sm text-sm leading-relaxed" style={{ background: "white", border: "1px solid #dce9e8", color: C.ink }}>
                  {m.content}
                  {typeof m.rowCount === "number" && (
                    <div className="mt-2 text-xs" style={{ color: C.slate }}>{m.rowCount} rows matched.</div>
                  )}
                </div>
                {m.sql && (
                  <button onClick={() => setOpenQueryIdx(openQueryIdx === i ? null : i)} className="self-start flex items-center gap-1.5 text-xs font-medium" style={{ color: C.slate }}>
                    <Code2 size={13} /> {openQueryIdx === i ? "Hide" : "Show"} generated query
                  </button>
                )}
                {m.sql && openQueryIdx === i && (
                  <pre className="text-xs p-3.5 rounded-md overflow-x-auto" style={{ background: C.abyss, color: C.surface, fontFamily: "'JetBrains Mono', monospace" }}>
                    {m.sql}
                  </pre>
                )}
              </div>
            )
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs" style={{ color: C.slate }}>
              <Loader2 size={14} className="animate-spin" /> Querying the fleet…
            </div>
          )}
          {error && (
            <div className="text-xs px-3 py-2 rounded-md" style={{ background: "rgba(255,122,69,0.1)", color: C.sounding }}>
              {error}
            </div>
          )}
        </div>

        {/* input bar */}
        <div className="border-t px-5 md:px-8 py-4" style={{ borderColor: "#dce9e8" }}>
          <div className="max-w-2xl flex items-center gap-2 rounded-full border px-4 py-2.5" style={{ borderColor: "#dce9e8", background: "white" }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask about temperature, salinity, or float trajectories…"
              className="flex-1 text-sm outline-none bg-transparent"
              style={{ color: C.ink }}
            />
            <Mic size={17} color={C.slate} />
            <button onClick={handleSend} disabled={loading} className="p-2 rounded-full disabled:opacity-50" style={{ background: C.sounding }}>
              {loading ? <Loader2 size={14} color={C.abyss} className="animate-spin" /> : <Send size={14} color={C.abyss} />}
            </button>
          </div>
        </div>
      </div>

      {/* side panel — reflects the latest response with map data / depth profile */}
      <div className="lg:w-80 border-t lg:border-t-0 lg:border-l px-5 py-6 flex flex-col gap-6" style={{ borderColor: "#dce9e8" }}>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase mb-3" style={{ color: C.slate, letterSpacing: "0.08em" }}>
            <MapPin size={13} /> Matching floats
          </div>
          <div className="h-36 rounded-lg relative overflow-hidden" style={{ background: `linear-gradient(160deg, ${C.trench}, ${C.deep})` }}>
            <Isobaths />
            {lastFloats.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs" style={{ color: "rgba(238,247,246,0.4)" }}>
                No floats yet — ask a question
              </div>
            ) : (
              lastFloats.slice(0, 12).map((f, i) => {
                const top = `${10 + ((f.lat + 40) / 80) * 80}%`;
                const left = `${10 + ((f.lon + 40) / 160) * 80}%`;
                return <span key={f.float_id} title={f.float_id} className="absolute" style={{ top, left, width: 7, height: 7, borderRadius: "50%", background: C.sounding }} />;
              })
            )}
          </div>
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase mb-3" style={{ color: C.slate, letterSpacing: "0.08em" }}>
            <Thermometer size={13} /> Depth profile
          </div>
          {lastProfile.length === 0 ? (
            <p className="text-xs" style={{ color: C.slate }}>No profile data in the latest answer.</p>
          ) : (
            <ResponsiveContainer width="100%" height={190}>
              <LineChart data={lastProfile} layout="vertical" margin={{ left: -14, right: 12 }}>
                <CartesianGrid stroke="#dce9e8" horizontal={false} />
                <XAxis type="number" dataKey="temperature" tick={{ fontSize: 10, fill: C.slate }} />
                <YAxis type="number" dataKey="depth" reversed tick={{ fontSize: 10, fill: C.slate }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#dce9e8" }} />
                <Line type="monotone" dataKey="temperature" stroke={C.current} strokeWidth={2} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   EXPLORE PAGE — wired to GET /api/floats and /api/floats/{id}/profile
------------------------------------------------------------------*/
function ExplorePage() {
  const [floats, setFloats] = useState([]);
  const [selected, setSelected] = useState(null);
  const [profile, setProfile] = useState([]);
  const [regionFilter, setRegionFilter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    listFloats({ region: regionFilter })
      .then((data) => {
        setFloats(data);
        if (data.length) setSelected(data[0].float_id);
        setError(null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [regionFilter]);

  useEffect(() => {
    if (!selected) return;
    getFloatProfile(selected).then(setProfile).catch(() => setProfile([]));
  }, [selected]);

  const regions = ["Arabian Sea", "Bay of Bengal", "Equatorial Indian Ocean", "Indian Ocean"];

  return (
    <div style={{ background: C.foam, minHeight: "78vh" }}>
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: C.ink }}>Fleet explorer</h1>
            <p className="text-sm mt-1" style={{ color: C.slate }}>Browse floats by region, status, and last report.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setRegionFilter(null)}
              className="flex items-center gap-2 px-3 py-2 rounded-md border text-sm"
              style={{ borderColor: "#dce9e8", background: !regionFilter ? C.ink : "white", color: !regionFilter ? "white" : C.ink }}
            >
              <Filter size={14} /> All regions
            </button>
            {regions.map((r) => (
              <button
                key={r}
                onClick={() => setRegionFilter(r)}
                className="px-3 py-2 rounded-md border text-sm"
                style={{ borderColor: "#dce9e8", background: regionFilter === r ? C.ink : "white", color: regionFilter === r ? "white" : C.ink }}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-4 text-xs px-3 py-2 rounded-md" style={{ background: "rgba(255,122,69,0.1)", color: C.sounding }}>
            {error} — is the backend running on :8000?
          </div>
        )}

        <div className="grid lg:grid-cols-5 gap-6">
          {/* map */}
          <div className="lg:col-span-3">
            <div className="rounded-xl overflow-hidden relative" style={{ height: 380, background: `linear-gradient(160deg, ${C.trench}, ${C.abyss})` }}>
              <Isobaths />
              {floats.map((f, i) => {
                if (f.lat == null || f.lon == null) return null;
                const top = `${10 + ((f.lat + 40) / 80) * 80}%`;
                const left = `${10 + ((f.lon + 40) / 160) * 80}%`;
                return (
                  <button
                    key={f.float_id}
                    onClick={() => setSelected(f.float_id)}
                    className="absolute flex flex-col items-center"
                    style={{ top, left, transform: "translate(-50%,-50%)" }}
                  >
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: f.float_id === selected ? C.sounding : C.slate, boxShadow: f.float_id === selected ? "0 0 0 4px rgba(255,122,69,0.15)" : "none" }} />
                    <span className="text-[10px] mt-1" style={{ fontFamily: "'JetBrains Mono', monospace", color: "rgba(238,247,246,0.6)" }}>{f.float_id}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* profile chart */}
          <div className="lg:col-span-2 rounded-xl border p-5" style={{ borderColor: "#dce9e8", background: "white" }}>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase mb-3" style={{ color: C.slate, letterSpacing: "0.08em" }}>
              <Droplets size={13} /> Salinity vs depth — float {selected || "—"}
            </div>
            {profile.length === 0 ? (
              <p className="text-xs" style={{ color: C.slate }}>Select a float to see its latest profile.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={profile} layout="vertical" margin={{ left: -14, right: 12 }}>
                  <CartesianGrid stroke="#eef2f2" horizontal={false} />
                  <XAxis type="number" dataKey="salinity" tick={{ fontSize: 10, fill: C.slate }} />
                  <YAxis type="number" dataKey="depth" reversed tick={{ fontSize: 10, fill: C.slate }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#dce9e8" }} />
                  <Line type="monotone" dataKey="salinity" stroke={C.sounding} strokeWidth={2} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* table */}
        <div className="mt-8 rounded-xl border overflow-hidden" style={{ borderColor: "#dce9e8" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: C.deep }}>
                {["WMO ID", "Latitude", "Longitude", "Region", "Last report", "Status"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 font-medium" style={{ color: C.foam, fontFamily: "'Space Grotesk', sans-serif", fontSize: 12, letterSpacing: "0.04em" }}>
                    {h.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-sm" style={{ color: C.slate }}>Loading fleet…</td></tr>
              ) : floats.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-sm" style={{ color: C.slate }}>No floats match this filter.</td></tr>
              ) : (
                floats.map((f, i) => (
                  <tr key={f.float_id} onClick={() => setSelected(f.float_id)} className="cursor-pointer" style={{ background: i % 2 ? "#f6faf9" : "white" }}>
                    <td className="px-4 py-3" style={{ fontFamily: "'JetBrains Mono', monospace", color: C.ink }}>{f.float_id}</td>
                    <td className="px-4 py-3" style={{ color: C.ink }}>{f.lat?.toFixed(2)}</td>
                    <td className="px-4 py-3" style={{ color: C.ink }}>{f.lon?.toFixed(2)}</td>
                    <td className="px-4 py-3" style={{ color: C.ink }}>{f.region || "—"}</td>
                    <td className="px-4 py-3" style={{ color: C.slate }}>{f.last_report ? new Date(f.last_report).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: f.status === "active" ? "rgba(79,200,209,0.15)" : "rgba(92,124,136,0.12)", color: f.status === "active" ? C.current : C.slate }}>
                        {f.status || "unknown"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   ROOT APP
------------------------------------------------------------------*/
export default function App() {
  const [page, setPage] = useState("landing");
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        ${FONT_IMPORT}
        .float-pin { animation: pulse-pin 2.4s ease-in-out infinite; }
        @keyframes pulse-pin { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
        @media (prefers-reduced-motion: reduce) { .float-pin { animation: none !important; } }
      `}</style>
      <NavBar page={page} setPage={setPage} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
      {page === "landing" && <LandingPage setPage={setPage} />}
      {page === "chat" && <ChatPage />}
      {page === "explore" && <ExplorePage />}
    </div>
  );
}