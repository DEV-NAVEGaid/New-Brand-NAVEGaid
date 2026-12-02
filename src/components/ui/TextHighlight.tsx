"use client";

import { ReactNode } from "react";

interface TextHighlightProps {
  children: ReactNode;
  className?: string;
  color?: string;
  bold?: boolean;
}

export default function TextHighlight({
  children,
  className = "",
  color = "#EECE4A",
  bold = false,
}: TextHighlightProps) {
  return (
    <mark
      className={`text-highlight ${className}`}
      style={{
        all: "unset",
        backgroundRepeat: "no-repeat",
        backgroundSize: "0% 100%",
        backgroundImage: `linear-gradient(${color}, ${color})`,
        transition:
          "color 0.375s cubic-bezier(0.25, 1, 0.5, 1), background-color 0.375s cubic-bezier(0.25, 1, 0.5, 1), background-size 1.5s cubic-bezier(0.25, 1, 0.5, 1)",
        position: "relative",
        fontWeight: bold ? 700 : undefined,
      }}
    >
      <span
        style={{
          position: "absolute",
          clipPath: "inset(100%)",
          clip: "rect(1px, 1px, 1px, 1px)",
          width: "1px",
          height: "1px",
          overflow: "hidden",
          whiteSpace: "nowrap",
          userSelect: "none",
        }}
      >
        {" "}
        [highlight start]{" "}
      </span>
      {children}
      <span
        style={{
          position: "absolute",
          clipPath: "inset(100%)",
          clip: "rect(1px, 1px, 1px, 1px)",
          width: "1px",
          height: "1px",
          overflow: "hidden",
          whiteSpace: "nowrap",
          userSelect: "none",
        }}
      >
        {" "}
        [highlight end]{" "}
      </span>
    </mark>
  );
}
