"use client";

import { type ReactNode } from "react";

interface HoverCardProps {
  title?: string;
  children?: ReactNode;
  className?: string;
}

export default function HoverCard({
  title = "HOVER ME",
  children,
  className = "",
}: HoverCardProps) {
  return (
    <div
      className={`group w-[190px] h-[120px] p-2 rounded-lg border-b-[3px] border-l-2 border-white/40 border-l-white/50 shadow-[-40px_50px_30px_rgba(0,0,0,0.28)] skew-x-[10deg] transition-all duration-400 overflow-hidden text-white hover:h-[254px] hover:skew-x-0 ${className}`}
      style={{
        background: "rgba(198, 198, 198, 0.34)",
        backdropFilter: "blur(5px)",
      }}
    >
      {/* Traffic light dots */}
      <div className="p-4 flex flex-row gap-[5px] self-start">
        <span className="w-2.5 h-2.5 rounded-full bg-[#ff605c] shadow-[-5px_5px_5px_rgba(0,0,0,0.28)]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd44] shadow-[-5px_5px_5px_rgba(0,0,0,0.28)]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[#00ca4e] shadow-[-5px_5px_5px_rgba(0,0,0,0.28)]" />
      </div>

      <h1 className="text-center my-[1.3rem] text-[rgb(218,244,237)] font-bold text-lg"
        style={{ textShadow: "-10px 5px 10px rgba(0, 0, 0, 0.573)" }}
      >
        {title}
      </h1>

      {children && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          {children}
        </div>
      )}
    </div>
  );
}
