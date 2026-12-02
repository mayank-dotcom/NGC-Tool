"use client";

import { useState, useEffect } from "react";

interface NgcLogoProps {
  textColor: string;
  className?: string;
}

export function NgcLogo({ textColor, className }: NgcLogoProps) {
  const [svgContent, setSvgContent] = useState("");

  useEffect(() => {
    fetch("./NGC.svg")
      .then((res) => res.text())
      .then((text) => {
        setSvgContent(
          text.replace(
            "<svg",
            '<svg style="width:100%;height:100%;display:block;" preserveAspectRatio="xMidYMid meet"'
          )
        );
      })
      .catch((err) => {
        console.error("Failed to load SVG:", err);
      });
  }, []);

  if (svgContent) {
    return (
      <div
        className={className}
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: textColor,
        }}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    );
  }

  return (
    <div
      className={className}
      style={{
        color: textColor,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span style={{ fontSize: "48px", fontWeight: "bold" }}>NGC</span>
    </div>
  );
}
