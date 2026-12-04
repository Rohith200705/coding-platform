"use client";

interface ArrowButtonProps {
  onClick?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export default function ArrowButton({
  onClick,
  className = "",
  children = "Get started",
}: ArrowButtonProps) {
  return (
    <button
      className={`group relative flex items-center bg-[#a370f0] text-white font-[inherit] py-[0.35em] pl-[1.2em] pr-[3.3em] text-[17px] font-medium rounded-[0.9em] border-none tracking-[0.05em] h-[2.8em] overflow-hidden cursor-pointer shadow-[inset_0_0_1.6em_-0.6em_#714da6] transition-all duration-300 ${className}`}
      onClick={onClick}
    >
      {children}
      <div className="bg-white ml-4 absolute flex items-center justify-center h-[2.2em] w-[2.2em] rounded-[0.7em] shadow-[0.1em_0.1em_0.6em_0.2em_#7b52b9] right-[0.3em] transition-all duration-300 group-hover:w-[calc(100%-0.6em)]">
        <svg
          height={24}
          width={24}
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
          className="w-[1.1em] transition-transform duration-300 text-[#7b52b9] group-hover:translate-x-[0.1em]"
        >
          <path d="M0 0h24v24H0z" fill="none" />
          <path
            d="M16.172 11l-5.364-5.364 1.414-1.414L20 12l-7.778 7.778-1.414-1.414L16.172 13H4v-2z"
            fill="currentColor"
          />
        </svg>
      </div>
    </button>
  );
}
