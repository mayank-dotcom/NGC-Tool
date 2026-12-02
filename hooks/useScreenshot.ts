"use client";

import { useState, useCallback } from "react";
import type { DesktopSource, ScreenshotResult } from "@/types/electron";

export function useScreenshot() {
  const [isCapturing, setIsCapturing] = useState(false);
  const [sources, setSources] = useState<DesktopSource[]>([]);

  const getAvailableSources = useCallback(async () => {
    try {
      if (window.electron) {
        const available = await window.electron.getScreenshotSources();
        setSources(available);
        return available;
      }
      return [];
    } catch (error) {
      console.error("Failed to get screenshot sources:", error);
      return [];
    }
  }, []);

  const captureScreenshot = useCallback(
    async (sourceId?: string, saveToFile = false): Promise<ScreenshotResult> => {
      setIsCapturing(true);
      try {
        if (window.electron) {
          return await window.electron.captureScreenshot(sourceId, saveToFile);
        }
        return { success: false, error: "Electron API not available" };
      } catch (error: unknown) {
        console.error("Screenshot capture failed:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        };
      } finally {
        setIsCapturing(false);
      }
    },
    []
  );

  const capturePrimaryScreen = useCallback(
    async (saveToFile = false) => captureScreenshot(undefined, saveToFile),
    [captureScreenshot]
  );

  const captureWindowByName = useCallback(
    async (windowName: string, saveToFile = false) => {
      const available = await getAvailableSources();
      const match = available.find(
        (s) => s.type === "window" && s.name.includes(windowName)
      );
      if (match) {
        return captureScreenshot(match.id, saveToFile);
      }
      return { success: false, error: `Window "${windowName}" not found` };
    },
    [getAvailableSources, captureScreenshot]
  );

  return {
    isCapturing,
    sources,
    getAvailableSources,
    captureScreenshot,
    capturePrimaryScreen,
    captureWindowByName,
  };
}
