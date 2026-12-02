"use client";

import { Camera } from "lucide-react";

interface ScreenshotButtonProps {
  textColor: string;
  onCapture: () => void;
  isReady: boolean;
}

export function ScreenshotButton({
  textColor,
  onCapture,
  isReady,
}: ScreenshotButtonProps) {
  return (
    <button
      onClick={() => {
        console.log("🔘 Screenshot button clicked! isReady:", isReady);
        onCapture();
      }}
      className={`p-2 rounded-full hover:bg-white/10 transition-colors no-drag ${
        isReady ? "animate-pulse ring-2 ring-blue-500" : ""
      }`}
      style={{ color: textColor }}
    >
      <Camera size={18} />
    </button>
  );
}
