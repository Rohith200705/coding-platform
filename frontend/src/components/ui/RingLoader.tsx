"use client";

export default function RingLoader({ className = "" }: { className?: string }) {
  return (
    <svg className={`w-24 h-24 ${className}`} viewBox="0 0 240 240">
      <circle
        className="stroke-[#f42f25]"
        cx={120}
        cy={120}
        r={105}
        fill="none"
        strokeWidth={20}
        strokeDasharray="0 660"
        strokeDashoffset={-330}
        strokeLinecap="round"
        style={{ animation: "ring-a 2s linear infinite" }}
      />
      <circle
        className="stroke-[#f49725]"
        cx={120}
        cy={120}
        r={35}
        fill="none"
        strokeWidth={20}
        strokeDasharray="0 220"
        strokeDashoffset={-110}
        strokeLinecap="round"
        style={{ animation: "ring-b 2s linear infinite" }}
      />
      <circle
        className="stroke-[#255ff4]"
        cx={85}
        cy={120}
        r={70}
        fill="none"
        strokeWidth={20}
        strokeDasharray="0 440"
        strokeLinecap="round"
        style={{ animation: "ring-c 2s linear infinite" }}
      />
      <circle
        className="stroke-[#f42582]"
        cx={155}
        cy={120}
        r={70}
        fill="none"
        strokeWidth={20}
        strokeDasharray="0 440"
        strokeLinecap="round"
        style={{ animation: "ring-d 2s linear infinite" }}
      />
    </svg>
  );
}
