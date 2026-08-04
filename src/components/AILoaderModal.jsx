import { useState, useEffect } from 'react';

// Rotating AI Loading Messages for AI Resume Analysis
export const AI_ANALYSIS_MESSAGES = [
  'Parsing document structure and raw text content...',
  'Auditing action verbs, bullet density, and metrics...',
  'Mapping technical skills and keyword coverage...',
  'Evaluating ATS system readability and formatting clarity...',
  'Formulating tailored bullet rewrites and recommendations...',
  'Synthesizing final qualitative AI career report...'
];

// Rotating Messages for Job Description Matcher
export const JD_MATCH_MESSAGES = [
  'Parsing target job description requirements...',
  'Extracting required skills, tools, and qualifications...',
  'Calculating keyword overlap and semantic match score...',
  'Identifying critical missing skills and competency gaps...',
  'Generating targeted tailoring tips for recruiter impact...'
];

export default function AILoaderModal({ isOpen, type = 'ai', fileName, customMessages }) {
  const [progress, setProgress] = useState(0);

  const messages = customMessages || (type === 'ai' ? AI_ANALYSIS_MESSAGES : JD_MATCH_MESSAGES);

  // Progressive timer logic: dynamically advances progress from 0% towards 98%
  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      return;
    }

    setProgress(5);

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev < 30) {
          // Fast initial phase (0-30%)
          return prev + Math.random() * 4 + 2;
        } else if (prev < 70) {
          // Steady middle phase (30-70%)
          return prev + Math.random() * 2 + 1;
        } else if (prev < 90) {
          // Careful synthesis phase (70-90%)
          return prev + Math.random() * 1 + 0.4;
        } else if (prev < 97) {
          // Holding phase near completion while waiting for network response (90-97%)
          return prev + 0.15;
        }
        return prev;
      });
    }, 120);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  // Calculate current message index based on current progress percentage
  const currentProgress = Math.min(Math.floor(progress), 99);
  const messageIndex = Math.min(
    Math.floor((currentProgress / 100) * messages.length),
    messages.length - 1
  );

  // SVG Circular progress ring calculations
  const radius = 42;
  const circumference = 2 * Math.PI * radius; // ~263.89
  const strokeDashoffset = circumference - (circumference * currentProgress) / 100;

  // Stages checklist calculations
  const stage1Done = currentProgress >= 30;
  const stage2Done = currentProgress >= 70;
  const stage3Done = currentProgress >= 95;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/75 backdrop-blur-md p-4 animate-fade-in">
      <div className="relative bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-6 transform transition-all scale-100 overflow-hidden">
        
        {/* Subtle Ambient Top Glow */}
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-24 bg-gradient-to-b from-blue-500/20 via-purple-500/10 to-transparent blur-xl pointer-events-none rounded-full" />

        {/* Unique Futuristic AI Radar / Gauge Spinner */}
        <div className="relative w-32 h-32 mx-auto flex items-center justify-center pt-1">
          {/* Outer Rotating Dotted Orbit Ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-[#d4d4d8] dark:border-[#3f3f46] animate-[spin_12s_linear_infinite]" />
          
          {/* Outer Pulsing Glow Circle */}
          <div className="absolute inset-2 rounded-full bg-gradient-to-tr from-blue-500/10 via-purple-500/10 to-emerald-500/10 animate-pulse blur-sm" />

          {/* SVG Circular Progress Gauge */}
          <svg className="w-28 h-28 transform -rotate-90 relative z-10" viewBox="0 0 100 100">
            <defs>
              <linearGradient id="aiProgressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="50%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>

            {/* Background Track Circle */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#f4f4f5] dark:stroke-[#27272a]"
              strokeWidth="7"
              fill="transparent"
            />

            {/* Dynamic Progress Circle */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="url(#aiProgressGradient)"
              strokeWidth="7"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-300 ease-out"
            />
          </svg>

          {/* Counter-rotating Orbiting Particle Dot */}
          <div className="absolute inset-1 animate-[spin_4s_linear_infinite_reverse] pointer-events-none">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#000000] dark:bg-[#ffffff] shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
          </div>

          {/* Inner Content: Center Percentage Counter */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center z-20 pointer-events-none">
            <div className="flex items-baseline space-x-0.5">
              <span className="text-2xl font-black tracking-tight text-[#000000] dark:text-[#ffffff] font-mono">
                {currentProgress}
              </span>
              <span className="text-xs font-bold text-[#615d59] dark:text-[#a1a1aa]">%</span>
            </div>
            
            {/* Live Indicator Icon */}
            <div className="flex items-center space-x-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span className="text-[10px] font-semibold tracking-wider uppercase text-[#615d59] dark:text-[#a1a1aa]">
                {type === 'ai' ? 'AUDITING' : 'MATCHING'}
              </span>
            </div>
          </div>
        </div>

        {/* Status Header & Rotating Message */}
        <div className="space-y-2 relative z-10">
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46] shadow-sm">
            <svg className="w-3.5 h-3.5 text-blue-500 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>{type === 'ai' ? 'AI Resume Audit' : 'Job Description Matcher'}</span>
          </span>

          <h3 className="text-sm sm:text-base font-bold text-[#000000] dark:text-[#ffffff] min-h-[44px] flex items-center justify-center transition-all duration-300 leading-snug px-2">
            {messages[messageIndex]}
          </h3>

          <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] truncate max-w-xs mx-auto">
            {fileName ? `File: ${fileName}` : 'Processing career credentials...'}
          </p>
        </div>

        {/* Dynamic Percentage Bar Section */}
        <div className="space-y-2 pt-1 text-left relative z-10">
          <div className="flex items-center justify-between text-xs font-medium text-[#31302e] dark:text-[#e4e4e7]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              Processing Progress
            </span>
            <span className="font-mono font-bold text-[#000000] dark:text-[#ffffff]">
              {currentProgress}%
            </span>
          </div>

          <div className="w-full bg-[#f4f4f5] dark:bg-[#27272a] h-2.5 rounded-full overflow-hidden p-0.5 border border-[#e6e6e6] dark:border-[#3f3f46]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 via-purple-600 to-emerald-500 dark:from-blue-400 dark:via-purple-400 dark:to-emerald-400 transition-all duration-300 ease-out relative shadow-sm"
              style={{ width: `${currentProgress}%` }}
            >
              {/* Glowing tip accent on progress bar */}
              <div className="absolute right-0 top-0 bottom-0 w-2 bg-white rounded-full shadow-[0_0_8px_#ffffff] opacity-80" />
            </div>
          </div>
        </div>

        {/* Live Step Checklist */}
        <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#27272a] grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className={`p-1.5 rounded-lg border transition-all ${
            stage1Done
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400'
              : 'bg-[#f6f5f4] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#615d59] dark:text-[#a1a1aa]'
          }`}>
            <div className="font-semibold">{stage1Done ? '✓ Text Parsed' : '1. Parsing'}</div>
          </div>

          <div className={`p-1.5 rounded-lg border transition-all ${
            stage2Done
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400'
              : stage1Done
              ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/40 text-blue-700 dark:text-blue-400 font-bold animate-pulse'
              : 'bg-[#f6f5f4] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#615d59] dark:text-[#a1a1aa]'
          }`}>
            <div className="font-semibold">{stage2Done ? '✓ AI Evaluated' : '2. Auditing'}</div>
          </div>

          <div className={`p-1.5 rounded-lg border transition-all ${
            stage3Done
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400'
              : stage2Done
              ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800/40 text-purple-700 dark:text-purple-400 font-bold animate-pulse'
              : 'bg-[#f6f5f4] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#615d59] dark:text-[#a1a1aa]'
          }`}>
            <div className="font-semibold">{stage3Done ? '✓ Ready' : '3. Synthesizing'}</div>
          </div>
        </div>

      </div>
    </div>
  );
}
