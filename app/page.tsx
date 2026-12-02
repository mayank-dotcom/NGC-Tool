"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  CircleHelp,
  Keyboard,
  Palette,
  Power,
  FileText,
  Bot,
  Camera,
} from "lucide-react";
import { ModeSwitcher } from "@/components/ModeSwitcher";
import { NgcLogo } from "@/components/NgcLogo";
import { ScreenshotButton } from "@/components/ScreenshotButton";
import { NotesEditor } from "@/components/NotesEditor";
import { Chatbot, type ChatbotHandle } from "@/components/Chatbot";

const THEME_COLORS = [
  { name: "White", value: "#ffffff" },
  { name: "Emerald", value: "#10b981" },
  { name: "Sky", value: "#0ea5e9" },
  { name: "Gold", value: "#ffd700" },
  { name: "Rose", value: "#dc143c" },
  { name: "Violet", value: "#8b5cf6" },
];

export default function Home() {
  const [mode, setMode] = useState<"notes" | "chatbot">("notes");
  const [textColor, setTextColor] = useState("#ffffff");
  const [blur, setBlur] = useState(10);
  const [screenshotReady, setScreenshotReady] = useState(false);
  const [, setScreenshotActive] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [countdown, setCountdown] = useState(4);
  const [showCountdownPopup, setShowCountdownPopup] = useState(false);
  const [hideCountdownPopup, setHideCountdownPopup] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const chatbotRef = useRef<ChatbotHandle>(null);

  useEffect(() => {
    setHideCountdownPopup(
      localStorage.getItem("hide-countdown-popup") === "true"
    );
  }, []);

  const setClickThrough = useCallback(async (ignore: boolean) => {
    if (window.electron?.setIgnoreMouseEvents) {
      await window.electron.setIgnoreMouseEvents(ignore, { forward: true });
    }
  }, []);

  useEffect(() => {
    if (screenshotReady) {
      console.log("👻 Enabling click-through (Ghost Mode)");
      setClickThrough(true);
    } else {
      console.log("👻 Disabling click-through (Solid Mode)");
      setClickThrough(false);
    }
  }, [screenshotReady, setClickThrough]);

  const handleScreenshotClick = useCallback(async () => {
    console.log("🔘 handleScreenshotClick called, screenshotReady:", screenshotReady);
    if (screenshotReady) {
      if (window.electron?.setFocusable) {
        await window.electron.setFocusable(false);
      }
      setMode("chatbot");
      chatbotRef.current?.triggerScreenshot();
      setTimeout(() => {
        setScreenshotActive(false);
        setScreenshotReady(false);
      }, 100);
    } else {
      setScreenshotActive(true);
      setScreenshotReady(true);
      setCountdown(4);
      if (focusMode && !hideCountdownPopup) {
        setShowCountdownPopup(true);
      }
    }
  }, [screenshotReady, focusMode, hideCountdownPopup]);

  const cancelScreenshot = useCallback(() => {
    setScreenshotActive(false);
    setScreenshotReady(false);
  }, []);

  useEffect(() => {
    if (!screenshotReady) return;

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const timer = setTimeout(async () => {
      if (window.electron?.setFocusable) {
        await window.electron.setFocusable(false);
      }
      setMode("chatbot");
      chatbotRef.current?.triggerScreenshot();
      setTimeout(() => {
        setScreenshotActive(false);
        setScreenshotReady(false);
      }, 100);
    }, 4000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      setShowCountdownPopup(false);
    };
  }, [screenshotReady]);

  useEffect(() => {
    if (!screenshotReady) return;

    const handleBlur = () => {
      handleScreenshotClick();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cancelScreenshot();
      }
    };

    window.addEventListener("blur", handleBlur);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [screenshotReady, handleScreenshotClick, cancelScreenshot]);

  useEffect(() => {
    if (window.electron?.onGlobalScreenshotTrigger) {
      return window.electron.onGlobalScreenshotTrigger(() => {
        if (screenshotReady) {
          handleScreenshotClick();
        }
      });
    }
  }, [screenshotReady, handleScreenshotClick]);

  const toggleFocusMode = async () => {
    const next = !focusMode;
    setFocusMode(next);
    if (window.electron?.setFocusMode) {
      await window.electron.setFocusMode(next);
    }
  };

  return (
    <main
      className={`flex h-screen flex-col items-center p-2 selection:bg-zinc-200 dark:selection:bg-zinc-800 border-6 overflow-hidden draggable relative transition-all duration-300 ${
        screenshotReady ? "pointer-events-none" : ""
      }`}
      style={{
        borderRadius: "40px",
        backgroundColor: `rgba(0, 0, 0, ${blur / 40})`,
        backdropFilter: `blur(${blur}px)`,
        borderColor: focusMode ? "#f97316" : textColor,
        boxShadow: `0 0 ${focusMode ? "30px" : "20px"} ${
          focusMode ? "#f97316" : textColor
        }40`,
      }}
    >
      {/* Assessment Mode Screenshot Countdown Popup */}
      {showCountdownPopup && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center pointer-events-none">
          <div className="bg-black border-2 border-orange-500 rounded-2xl p-6 shadow-2xl pointer-events-auto no-drag">
            <div className="flex flex-col items-center gap-4">
              <div className="text-6xl font-bold text-orange-500 tabular-nums">
                {countdown}
              </div>
              <p className="text-orange-500 text-center font-medium text-lg">
                Click outside the app
                <br />
                as soon as possible!
              </p>
              <label className="flex items-center gap-2 cursor-pointer mt-2">
                <input
                  type="checkbox"
                  checked={hideCountdownPopup}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHideCountdownPopup(checked);
                    localStorage.setItem(
                      "hide-countdown-popup",
                      checked.toString()
                    );
                    if (checked) setShowCountdownPopup(false);
                  }}
                  className="w-4 h-4 accent-orange-500"
                />
                <span className="text-orange-500 text-sm">
                  Don&apos;t show again
                </span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Help Guide Modal */}
      {showHelpModal && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-md pointer-events-auto"
            onClick={() => setShowHelpModal(false)}
          />
          <div className="relative bg-black/90 backdrop-blur-xl rounded-2xl border border-white/10 p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-2xl pointer-events-auto no-drag">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold" style={{ color: textColor }}>
                NGC.svg v2.1 Guide
              </h2>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1.5 rounded-full hover:bg-white/10 transition-colors text-white/60 hover:text-white"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="space-y-6 text-white/80">
              <div>
                <h3
                  className="text-lg font-semibold mb-3 flex items-center gap-2"
                  style={{ color: textColor }}
                >
                  <Keyboard size={20} style={{ color: textColor }} />
                  Keyboard Controls
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between p-2 bg-white/5 rounded">
                    <span className="font-mono">Ctrl + Alt + Arrow Keys</span>
                    <span>Resize window</span>
                  </div>
                  <div className="flex justify-between p-2 bg-white/5 rounded">
                    <span className="font-mono">
                      Ctrl + Shift + Alt + Arrow Keys
                    </span>
                    <span>Move window</span>
                  </div>
                  <div className="flex justify-between p-2 bg-white/5 rounded">
                    <span className="font-mono">Escape</span>
                    <span>Cancel screenshot mode</span>
                  </div>
                </div>
              </div>

              <div>
                <h3
                  className="text-lg font-semibold mb-3 flex items-center gap-2"
                  style={{ color: textColor }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ color: textColor }}
                  >
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  Assessment Mode
                </h3>
                <p className="text-sm leading-relaxed">
                  Assessment Mode (Focus Mode) makes the app transparent and
                  click-through, perfect for exams and tests. When enabled, you
                  can see and interact with content behind the app while taking
                  notes or using the chatbot. The app border glows{" "}
                  <span className="text-orange-500 font-semibold">orange</span>{" "}
                  when active.
                </p>
              </div>

              <div>
                <h3
                  className="text-lg font-semibold mb-3 flex items-center gap-2"
                  style={{ color: textColor }}
                >
                  <Palette size={20} style={{ color: textColor }} />
                  Themes
                </h3>
                <p className="text-sm leading-relaxed mb-2">
                  Click the colored circles at the top-left to change the
                  app&apos;s theme color. Available colors:
                </p>
                <div className="flex gap-2 flex-wrap">
                  {THEME_COLORS.map((c) => (
                    <div
                      key={c.value}
                      className="flex items-center gap-1 text-xs"
                    >
                      <div
                        className="size-3 rounded-full"
                        style={{ backgroundColor: c.value }}
                      />
                      <span>{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3
                  className="text-lg font-semibold mb-3 flex items-center gap-2"
                  style={{ color: textColor }}
                >
                  <FileText size={20} style={{ color: textColor }} />
                  Notes Features
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Blur Slider:</span> Adjust
                    background blur intensity (0-40px)
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Text Formatting:</span>{" "}
                    Bold, Italic, Underline, Strikethrough available in toolbar
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Lists:</span> Create bullet
                    lists and numbered lists
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Headings:</span> Use H1, H2,
                    H3 for organizing content
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Insert Table:</span> Create
                    and customize tables with rows and columns
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Upload Images:</span> Insert
                    images (JPG, PNG, GIF, SVG) directly into notes
                  </div>
                </div>
              </div>

              <div>
                <h3
                  className="text-lg font-semibold mb-3 flex items-center gap-2"
                  style={{ color: textColor }}
                >
                  <Bot size={20} style={{ color: textColor }} />
                  Chatbot Features
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">GitHub URL Context:</span>{" "}
                    Provide a GitHub repository URL to give the AI context about
                    your codebase
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Text Context:</span> Upload
                    or paste text content to provide additional context for AI
                    responses
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Voice Capture:</span> Record
                    audio from any window/application and transcribe it to text
                  </div>
                  <div className="p-2 bg-white/5 rounded">
                    <span className="font-semibold">Diagram Generation:</span>{" "}
                    Create Mermaid diagrams and flowcharts using markdown code
                    blocks
                  </div>
                </div>
              </div>

              <div>
                <h3
                  className="text-lg font-semibold mb-3 flex items-center gap-2"
                  style={{ color: textColor }}
                >
                  <Camera size={20} style={{ color: textColor }} />
                  Screenshot Feature
                </h3>
                <p className="text-sm leading-relaxed">
                  Click the camera icon to activate screenshot mode. The button
                  will pulsate, and after 4 seconds, a screenshot will be
                  automatically captured and sent to the AI chatbot for
                  analysis. In Assessment Mode, a countdown popup helps you
                  prepare.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="z-10 w-full max-w-5xl flex flex-col items-center flex-1 font-mono text-sm relative overflow-hidden">
        {/* Top-Left Theme & Blur Controls */}
        <div
          className="absolute left-0 top-[3%] flex flex-row items-start gap-4 p-2 no-drag pointer-events-auto z-[60]"
          onMouseEnter={() => {
            if (screenshotReady) setClickThrough(false);
          }}
          onMouseLeave={() => {
            if (screenshotReady) setClickThrough(true);
          }}
        >
          <div className="flex flex-col gap-3">
            {THEME_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setTextColor(c.value)}
                className={`size-5 rounded-full border-2 transition-transform hover:scale-125 ${
                  textColor === c.value ? "ring-2 scale-110" : ""
                }`}
                style={{
                  backgroundColor: c.value,
                  borderColor: textColor + "40",
                }}
                title={c.name}
              />
            ))}
          </div>

          <div className="flex flex-row items-center gap-2 h-full py-1">
            <input
              type="range"
              min="0"
              max="40"
              value={blur}
              onChange={(e) => setBlur(parseInt(e.target.value))}
              className="w-1.5 h-44 bg-white/10 rounded-lg appearance-none cursor-pointer hover:bg-white/20 transition-all"
              style={{
                accentColor: textColor,
                writingMode: "vertical-rl",
              }}
            />
            <span
              className="text-[10px] uppercase tracking-widest font-bold"
              style={{
                color: textColor + "66",
                writingMode: "vertical-rl",
                textOrientation: "mixed",
              }}
            >
              Blur
            </span>
          </div>
        </div>

        {/* Top-Right Action Controls */}
        <div
          className="absolute right-0 top-1 flex flex-col gap-2 p-2 no-drag pointer-events-auto z-[60]"
          onMouseEnter={() => {
            if (screenshotReady) setClickThrough(false);
          }}
          onMouseLeave={() => {
            if (screenshotReady) setClickThrough(true);
          }}
        >
          <ScreenshotButton
            textColor={textColor}
            onCapture={handleScreenshotClick}
            isReady={screenshotReady}
          />

          <button
            type="button"
            onClick={toggleFocusMode}
            className={`p-2 rounded-lg transition-all ${
              focusMode
                ? "bg-orange-500 text-white"
                : "bg-white/10 hover:bg-white/20"
            }`}
            style={{ color: focusMode ? "#fff" : textColor }}
            title="Assessment / Focus Mode"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-all"
            style={{ color: textColor }}
            title="Help Guide"
          >
            <CircleHelp size={20} />
          </button>

          <button
            type="button"
            onClick={() => {
              window.electron?.quitApp?.();
            }}
            className="p-2 rounded-lg transition-all hover:opacity-80"
            style={{ backgroundColor: textColor, color: "#000" }}
            title="Close App"
          >
            <Power size={18} />
          </button>
        </div>

        {/* Header Logo */}
        <div
          className="w-full flex justify-center items-start px-8 mt-1 shrink-0 pointer-events-auto"
          onMouseEnter={() => {
            if (screenshotReady) setClickThrough(false);
          }}
          onMouseLeave={() => {
            if (screenshotReady) setClickThrough(true);
          }}
        >
          <div className="flex items-center gap-3 no-drag">
            <div style={{ width: "170px", height: "170px", flexShrink: 0 }}>
              <NgcLogo textColor={textColor} className="w-full h-full" />
            </div>
            <span
              style={{
                color: textColor,
                fontSize: "20px",
                fontStyle: "italic",
                opacity: 0.55,
                alignSelf: "flex-end",
                marginBottom: "42px",
              }}
            >
              v2.1
            </span>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="no-drag shrink-0 mt-1">
          <ModeSwitcher currentMode={mode} onModeChange={setMode} />
        </div>

        {/* Active View Container */}
        <div className="w-full max-w-5xl flex-[1.05] no-drag overflow-hidden mb-4 mt-2">
          <div className={`w-full h-full ${mode === "notes" ? "block" : "hidden"}`}>
            <NotesEditor textColor={textColor} focusMode={focusMode} />
          </div>
          <div
            className={`w-full h-full ${mode === "chatbot" ? "block" : "hidden"}`}
          >
            <Chatbot
              ref={chatbotRef}
              textColor={textColor}
              focusMode={focusMode}
              isActive={mode === "chatbot"}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
