import React from 'react';
import { motion } from 'motion/react';

interface LogoProps {
  theme?: 'light' | 'dark';
  className?: string;
}

export default function Logo({ theme = 'light', className = '' }: LogoProps) {
  const isLight = theme === 'light';

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={`flex flex-col items-center select-none ${className}`}
    >
      {/* Brand Header Group: Gold Square + LUXLISS */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Gold Square with Crown */}
        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-[#c08d3e] flex-shrink-0 flex items-center justify-center shadow-md relative">
          <svg
            width="26"
            height="26"
            className="sm:w-[32px] sm:h-[32px] text-white"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Elegant luxury crown matching the uploaded shape */}
            {/* central ornament (fleur-de-lis style) */}
            <path
              d="M50 15 C52 25, 54 32, 57 37 C54 42, 46 42, 43 37 C46 32, 48 25, 50 15 Z"
              fill="currentColor"
            />
            {/* left wing of crown */}
            <path
              d="M40 35 C30 25, 20 30, 15 42 C22 45, 32 45, 38 42 C32 47, 30 52, 32 58 C37 54, 43 48, 43 42 Z"
              fill="currentColor"
            />
            {/* right wing of crown */}
            <path
              d="M60 35 C70 25, 80 30, 85 42 C78 45, 68 45, 62 42 C68 47, 70 52, 68 58 C63 54, 57 48, 57 42 Z"
              fill="currentColor"
            />
            {/* tiny diamonds and accents */}
            <circle cx="50" cy="11" r="2.5" fill="currentColor" />
            <circle cx="13" cy="42" r="2.5" fill="currentColor" />
            <circle cx="87" cy="42" r="2.5" fill="currentColor" />
            
            {/* base scroll / banner at the bottom */}
            <path
              d="M18 64 C25 60, 35 58, 50 58 C65 58, 75 60, 82 64 C82 64, 85 71, 78 73 C70 71, 60 69, 50 69 C40 69, 30 71, 22 73 C15 71, 18 64, 18 64 Z"
              fill="currentColor"
            />
            {/* bottom support plate */}
            <path
              d="M26 77 C34 75, 42 74, 50 74 C58 74, 66 75, 74 77 L71 81 C64 80, 57 79, 50 79 C43 79, 36 80, 29 81 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* LUXLISS Main Bold Text */}
        <h1 
          className={`text-2xl sm:text-4xl font-black tracking-[0.02em] leading-none select-none ${
            isLight ? 'text-black' : 'text-white'
          }`}
          style={{ fontFamily: "'Inter', sans-serif", fontWeight: 900 }}
        >
          LUXLISS
        </h1>
      </div>

      {/* Underline Split with PROFESSIONAL */}
      <div className={`w-full max-w-[180px] sm:max-w-[240px] flex items-center gap-1.5 mt-1 sm:mt-1.5 select-none ${
        isLight ? 'text-black' : 'text-neutral-400'
      }`}>
        <div className={`h-[1px] flex-1 ${isLight ? 'bg-black' : 'bg-neutral-700'}`} />
        <span 
          className={`text-[7px] sm:text-[9px] tracking-[0.35em] font-medium leading-none uppercase pr-[0.35em] ${
            isLight ? 'text-black font-bold' : 'text-neutral-300'
          }`}
          style={{ fontFamily: "'Inter', sans-serif" }}
        >
          PROFESSIONAL
        </span>
        <div className={`h-[1px] flex-1 ${isLight ? 'bg-black' : 'bg-neutral-700'}`} />
      </div>
    </motion.div>
  );
}
