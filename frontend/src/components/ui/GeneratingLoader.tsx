"use client";

const defaultDelays = [
  "0.1s", "0.205s", "0.31s", "0.415s", "0.521s",
  "0.626s", "0.731s", "0.837s", "0.942s", "1.047s",
  "1.152s", "1.257s", "1.362s", "1.467s", "1.572s",
];

function buildDelays(text: string) {
  return text.split("").map((_, i) => defaultDelays[i % defaultDelays.length]);
}

interface GeneratingLoaderProps {
  text?: string;
  className?: string;
}

export default function GeneratingLoader({ text = "Loading", className = "" }: GeneratingLoaderProps) {
  const letters = text.split("");
  const delays = buildDelays(text);

  return (
    <div
      className={`relative flex items-center justify-center h-[120px] w-auto m-8 font-[Poppins] text-[1.6em] font-semibold select-none text-white ${className}`}
      style={{ scale: "2" }}
    >
      <div className="relative flex items-center justify-center">
        {letters.map((letter, i) => (
          <span
            key={i}
            className="inline-block opacity-0"
            style={{
              animation: `generating-letter 4s infinite linear`,
              animationDelay: delays[i],
            }}
          >
            {letter}
          </span>
        ))}

        {/* Animated color mask overlay */}
        <div
          className="absolute top-0 left-0 h-full w-full z-[1] bg-transparent"
          style={{
            maskImage:
              "repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)",
            WebkitMaskImage:
              "repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)",
          }}
        >
          <div
            className="absolute top-0 left-0 w-full h-full"
            style={{
              backgroundImage:
                "radial-gradient(circle at 50% 50%, #ff0 0%, transparent 50%), radial-gradient(circle at 45% 45%, #f00 0%, transparent 45%), radial-gradient(circle at 55% 55%, #0ff 0%, transparent 45%), radial-gradient(circle at 45% 55%, #0f0 0%, transparent 45%), radial-gradient(circle at 55% 45%, #00f 0%, transparent 45%)",
              maskImage:
                "radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)",
              WebkitMaskImage:
                "radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)",
              animation:
                "generating-transform 2s infinite alternate, generating-opacity 4s infinite",
              animationTimingFunction: "cubic-bezier(0.6, 0.8, 0.5, 1)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
