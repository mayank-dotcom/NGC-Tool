"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import mermaid from "mermaid";
import { Maximize2, ZoomIn, ZoomOut, RotateCw, X } from "lucide-react";

interface MermaidDiagramProps {
  chart: string;
  textColor: string;
}

export function MermaidDiagram({ chart, textColor }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const modalSvgRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState(1);
  const [svgHtml, setSvgHtml] = useState("");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: true,
      theme: "dark",
      themeVariables: {
        primaryColor: textColor,
        primaryTextColor: "#fff",
        primaryBorderColor: textColor,
        lineColor: textColor,
        secondaryColor: "#1f2937",
        tertiaryColor: "#374151",
      },
      logLevel: "error",
      securityLevel: "loose",
    });

    const id = `mermaid-${Math.random().toString(36).substring(2, 11)}`;
    mermaid
      .render(id, chart)
      .then(({ svg }) => {
        setSvgHtml(svg);
        if (containerRef.current) {
          containerRef.current.innerHTML = svg;
        }
      })
      .catch((err: Error) => {
        console.error("Mermaid rendering error:", err);
        const errorHtml = `<div class="text-red-400 p-4 border border-red-500/50 rounded-lg bg-red-950/20">
          <div class="font-semibold mb-2">⚠️ Diagram Syntax Error</div>
          <div class="text-sm opacity-80">${err.message || "Invalid Mermaid syntax"}</div>
        </div>`;
        setSvgHtml(errorHtml);
        if (containerRef.current) {
          containerRef.current.innerHTML = errorHtml;
        }
      });
  }, [chart, textColor]);

  useEffect(() => {
    if (isFullscreen && modalSvgRef.current && svgHtml) {
      modalSvgRef.current.innerHTML = svgHtml;
    }
  }, [isFullscreen, svgHtml]);

  const zoomIn = () => setScale((s) => Math.min(s + 0.2, 3));
  const zoomOut = () => setScale((s) => Math.max(s - 0.2, 0.5));
  const stopDragging = () => setIsDragging(false);

  const modal = isFullscreen ? (
    <div
      className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center"
      style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <div className="absolute top-4 right-4 flex gap-2 z-[100] pointer-events-auto no-drag">
        <button
          onClick={zoomOut}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors pointer-events-auto"
          title="Zoom Out"
        >
          <ZoomOut size={20} className="text-white" />
        </button>
        <button
          onClick={zoomIn}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors pointer-events-auto"
          title="Zoom In"
        >
          <ZoomIn size={20} className="text-white" />
        </button>
        <button
          onClick={() => setRotation((r) => (r + 90) % 360)}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors pointer-events-auto"
          title="Rotate 90°"
        >
          <RotateCw size={20} className="text-white" />
        </button>
        <button
          onClick={() => {
            setIsFullscreen(false);
            setScale(1);
            setPan({ x: 0, y: 0 });
            setRotation(0);
          }}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors pointer-events-auto"
          title="Close"
        >
          <X size={20} className="text-white" />
        </button>
      </div>
      <div className="absolute top-4 left-4 bg-white/10 px-3 py-1.5 rounded-lg text-white text-sm">
        {Math.round(scale * 100)}% {rotation > 0 && `• ${rotation}°`}{" "}
        {scale > 1 && "(Drag to pan)"}
      </div>
      <div
        className="w-full h-full flex items-center justify-center overflow-hidden"
        onWheel={(e) => {
          e.preventDefault();
          if (e.deltaY < 0) zoomIn();
          else zoomOut();
        }}
        onMouseDown={(e) => {
          if (scale > 1) {
            setIsDragging(true);
            setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
          }
        }}
        onMouseMove={(e) => {
          if (isDragging && scale > 1) {
            setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
          }
        }}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        style={{
          cursor: scale > 1 ? (isDragging ? "grabbing" : "grab") : "default",
        }}
      >
        <div
          ref={modalSvgRef}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale}) rotate(${rotation}deg)`,
            transformOrigin: "center",
            userSelect: "none",
          }}
          className="transition-transform duration-200"
        />
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className="relative group">
        <div
          ref={containerRef}
          className="mermaid-container bg-zinc-900/50 p-4 rounded-lg border border-white/10 overflow-x-auto cursor-pointer hover:border-white/30 transition-colors"
          onClick={() => setIsFullscreen(true)}
        />
        <button
          type="button"
          onClick={() => setIsFullscreen(true)}
          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 p-1.5 rounded pointer-events-none"
        >
          <Maximize2 size={16} className="text-white" />
        </button>
      </div>
      {modal && typeof document !== "undefined"
        ? createPortal(modal, document.body)
        : null}
    </>
  );
}
