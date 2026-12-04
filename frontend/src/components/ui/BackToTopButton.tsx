"use client";

interface BackToTopButtonProps {
  onClick?: () => void;
  className?: string;
}

export default function BackToTopButton({
  onClick,
  className = "",
}: BackToTopButtonProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    onClick?.();
  };

  return (
    <button
      className={`group w-[50px] h-[50px] rounded-full bg-[rgb(20,20,20)] border-none font-semibold flex items-center justify-center shadow-[0px_0px_0px_4px_rgba(180,160,255,0.253)] cursor-pointer transition-all duration-300 overflow-hidden relative hover:w-[140px] hover:rounded-[50px] hover:bg-[rgb(181,160,255)] hover:items-center ${className}`}
      onClick={scrollToTop}
    >
      <svg
        className="w-3 transition-transform duration-300 group-hover:-translate-y-[200%]"
        viewBox="0 0 384 512"
      >
        <path
          fill="white"
          d="M214.6 41.4c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L160 141.2V448c0 17.7 14.3 32 32 32s32-14.3 32-32V141.2L329.4 246.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-160-160z"
        />
      </svg>
      <span className="absolute bottom-[-20px] text-white text-[0px] opacity-0 group-hover:text-[13px] group-hover:opacity-100 group-hover:bottom-0 transition-all duration-300">
        Back to Top
      </span>
    </button>
  );
}
