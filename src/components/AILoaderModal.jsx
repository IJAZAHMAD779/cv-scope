import { useState, useEffect } from 'react';

// Rotating AI Loading Messages for AI Resume Analysis
export const AI_ANALYSIS_MESSAGES = [
  'Parsing document structure and text content...',
  'Auditing action verbs, bullet density, and metrics...',
  'Mapping technical skills and keyword coverage...',
  'Evaluating ATS system readability and clarity...',
  'Formulating tailored bullet rewrites and recommendations...',
  'Synthesizing final qualitative AI career report...'
];

// Rotating Messages for Job Description Matcher
export const JD_MATCH_MESSAGES = [
  'Comparing resume content against job requirements...',
  'Extracting key skills, tools, and experience qualifications...',
  'Calculating keyword overlap and semantic match score...',
  'Identifying critical missing skills and competency gaps...',
  'Generating targeted tailoring tips for maximum recruiter impact...'
];

export default function AILoaderModal({
  isOpen,
  isFinished,
  type = 'ai',
  fileName,
  onViewResults
}) {
  const [progress, setProgress] = useState(0);
  const [messageIndex, setMessageIndex] = useState(0);

  const messages = type === 'ai' ? AI_ANALYSIS_MESSAGES : JD_MATCH_MESSAGES;

  // Rotating messages randomly / sequentially on interval while loading
  useEffect(() => {
    if (!isOpen || isFinished) return;
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % messages.length);
    }, 2000);
    return () => clearInterval(interval);
  }, [isOpen, isFinished, messages.length]);

  // Smooth progressive percentage counter (0% -> 98% -> 100%)
  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      setMessageIndex(0);
      return;
    }

    if (isFinished) {
      setProgress(100);
      return;
    }

    setProgress(5);

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev < 30) return prev + Math.random() * 4 + 2;
        if (prev < 70) return prev + Math.random() * 2 + 1;
        if (prev < 92) return prev + Math.random() * 1 + 0.3;
        if (prev < 98) return prev + 0.1;
        return prev;
      });
    }, 120);

    return () => clearInterval(interval);
  }, [isOpen, isFinished]);

  if (!isOpen) return null;

  const currentProgress = isFinished ? 100 : Math.min(Math.floor(progress), 99);

  // SVG Circular progress ring calculations
  const radius = 42;
  const circumference = 2 * Math.PI * radius; // ~263.89
  const strokeDashoffset = circumference - (circumference * currentProgress) / 100;

  const stage1Done = currentProgress >= 30;
  const stage2Done = currentProgress >= 70;
  const stage3Done = currentProgress >= 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-md p-4 animate-fade-in">
      <div className="relative bg-[#ffffff] dark:bg-[#18181b] border border-[#000000]/20 dark:border-[#ffffff]/20 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-6 transform transition-all scale-100 overflow-hidden text-[#000000] dark:text-[#ffffff]">
        
        {/* High-Contrast Black & White AI Gauge Spinner */}
        <div className="relative w-32 h-32 mx-auto flex items-center justify-center pt-1">
          {/* Outer Rotating Dotted Ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-[#000000]/30 dark:border-[#ffffff]/30 animate-[spin_12s_linear_infinite]" />

          {/* SVG Circular Progress Ring */}
          <svg className="w-28 h-28 transform -rotate-90 relative z-10" viewBox="0 0 100 100">
            {/* Background Track Circle */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#e6e6e6] dark:stroke-[#27272a]"
              strokeWidth="6"
              fill="transparent"
            />

            {/* Dynamic Black/White Progress Circle */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#000000] dark:stroke-[#ffffff] transition-all duration-300 ease-out"
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Orbiting Particle Dot */}
          <div className="absolute inset-1 animate-[spin_4s_linear_infinite_reverse] pointer-events-none">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#000000] dark:bg-[#ffffff] shadow-md" />
          </div>

          {/* Center Percentage Counter */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center z-20 pointer-events-none">
            <div className="flex items-baseline space-x-0.5">
              <span className="text-3xl font-black tracking-tight text-[#000000] dark:text-[#ffffff] font-mono">
                {currentProgress}
              </span>
              <span className="text-xs font-bold text-[#615d59] dark:text-[#a1a1aa]">%</span>
            </div>
            
            <div className="flex items-center space-x-1 mt-0.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isFinished ? 'bg-[#000000] dark:bg-[#ffffff]' : 'bg-[#000000] dark:bg-[#ffffff] animate-ping'}`} />
              <span className="text-[10px] font-bold tracking-wider uppercase text-[#615d59] dark:text-[#a1a1aa]">
                {isFinished ? 'READY' : type === 'ai' ? 'AUDITING' : 'MATCHING'}
              </span>
            </div>
          </div>
        </div>

        {/* Message Header */}
        <div className="space-y-2 relative z-10">
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46]">
            {isFinished ? (
              <span>✓ Analysis Complete</span>
            ) : (
              <span>{type === 'ai' ? 'AI Resume Audit' : 'Job Description Matcher'}</span>
            )}
          </span>

          <h3 className="text-sm sm:text-base font-bold text-[#000000] dark:text-[#ffffff] min-h-[44px] flex items-center justify-center transition-all duration-300 leading-snug px-2">
            {isFinished ? 'Your analysis results are ready!' : messages[messageIndex]}
          </h3>

          <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] truncate max-w-xs mx-auto">
            {fileName ? `File: ${fileName}` : 'Processing career credentials...'}
          </p>
        </div>

        {/* Dynamic Percentage Bar Section */}
        <div className="space-y-2 text-left relative z-10">
          <div className="flex items-center justify-between text-xs font-medium text-[#31302e] dark:text-[#e4e4e7]">
            <span>{isFinished ? 'Completed' : 'Processing Progress'}</span>
            <span className="font-mono font-bold text-[#000000] dark:text-[#ffffff]">
              {currentProgress}%
            </span>
          </div>

          <div className="w-full bg-[#f4f4f5] dark:bg-[#27272a] h-2 rounded-full overflow-hidden border border-[#e6e6e6] dark:border-[#3f3f46]">
            <div
              className="h-full rounded-full bg-[#000000] dark:bg-[#ffffff] transition-all duration-300 ease-out"
              style={{ width: `${currentProgress}%` }}
            />
          </div>
        </div>

        {/* Stages Checklist */}
        <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#27272a] grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className={`p-1.5 rounded-md border ${
            stage1Done
              ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-[#000000] dark:border-[#ffffff] font-bold'
              : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#615d59] dark:text-[#a1a1aa]'
          }`}>
            <div>{stage1Done ? '✓ Parsed' : '1. Parsing'}</div>
          </div>

          <div className={`p-1.5 rounded-md border ${
            stage2Done
              ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-[#000000] dark:border-[#ffffff] font-bold'
              : stage1Done
              ? 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff] font-semibold animate-pulse'
              : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#615d59] dark:text-[#a1a1aa]'
          }`}>
            <div>{stage2Done ? '✓ Audited' : '2. Auditing'}</div>
          </div>

          <div className={`p-1.5 rounded-md border ${
            stage3Done
              ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-[#000000] dark:border-[#ffffff] font-bold'
              : stage2Done
              ? 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff] font-semibold animate-pulse'
              : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#615d59] dark:text-[#a1a1aa]'
          }`}>
            <div>{stage3Done ? '✓ Complete' : '3. Finalizing'}</div>
          </div>
        </div>

        {/* View Results Button when Loading Completes */}
        {isFinished && (
          <div className="pt-2 animate-fade-in">
            <button
              onClick={onViewResults}
              className="w-full py-3 px-6 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold text-sm hover:opacity-90 transition-all shadow-lg active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>View Results</span>
              <svg className="w-4 h-4 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
