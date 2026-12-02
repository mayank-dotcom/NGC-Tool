"use client";

import { cn } from "@/lib/utils";

interface ModeSwitcherProps {
  currentMode: "notes" | "chatbot";
  onModeChange: (mode: "notes" | "chatbot") => void;
}

export function ModeSwitcher({ currentMode, onModeChange }: ModeSwitcherProps) {
  return (
    <div className="flex p-1 bg-white/5 rounded-full border border-white/10 shadow-sm w-fit mx-auto mb-8">
      <button
        onClick={() => onModeChange("notes")}
        className={cn(
          "px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 ease-in-out",
          currentMode === "notes"
            ? "bg-white text-black shadow-md transform scale-105"
            : "text-white/60 hover:text-white"
        )}
      >
        Notes
      </button>
      <button
        onClick={() => onModeChange("chatbot")}
        className={cn(
          "px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 ease-in-out",
          currentMode === "chatbot"
            ? "bg-white text-black shadow-md transform scale-105"
            : "text-white/60 hover:text-white"
        )}
      >
        Chatbot
      </button>
    </div>
  );
}
