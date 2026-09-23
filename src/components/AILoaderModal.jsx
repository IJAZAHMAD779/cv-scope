import { useState, useEffect } from 'react';

// Contextual status messages for Resume Analysis
const AI_ANALYSIS_MESSAGES = [
  'Extracting resume text and document structure...',
  'Auditing action verbs, bullet density, and measurable metrics...',
  'Evaluating ATS readability, section headings, and contact info...',
  'Formulating targeted recommendations and precision bullet rewrites...',
  'Synthesizing final analysis report...'
];

// Contextual status messages for Job Description Matcher
const JD_MATCH_MESSAGES = [
  'Parsing job description requirements and qualifications...',
  'Extracting required technical skills and tools...',
  'Calculating deterministic keyword overlap and coverage...',
  'Identifying skill gaps and experience alignment...',
  'Synthesizing targeted tailoring recommendations...'
];

/**
 * AILoaderModal Component
 * 
 * Truthful, calm modal displaying active processing state with rotating
 * contextual status messages without fabricated percentage progress.
 */
export default function AILoaderModal({
  isOpen,
  isFinished,
  type = 'ai',
  fileName,
  onViewResults
}) {
  const [messageIndex, setMessageIndex] = useState(0);

  const messages = type === 'ai' ? AI_ANALYSIS_MESSAGES : JD_MATCH_MESSAGES;

  // Rotate contextual status message calmly every 2.4 seconds
  useEffect(() => {
    if (!isOpen || isFinished) return;

    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % messages.length);
    }, 2400);

    return () => clearInterval(interval);
  }, [isOpen, isFinished, messages.length]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="loader-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/75 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div className="relative bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-6 transform transition-all scale-100 overflow-hidden text-[#000000] dark:text-[#ffffff]">
        
        {/* Subtle decorative gradient glow */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 bg-[#000000]/5 dark:bg-[#ffffff]/5 rounded-full blur-2xl pointer-events-none" />

        {/* Calm High-Contrast Loading Spinner / Indicator */}
        <div className="relative w-24 h-24 mx-auto flex items-center justify-center pt-2">
          {/* Subtle Outer Ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-[#d4d4d8] dark:border-[#3f3f46] animate-[spin_16s_linear_infinite]" />

          {/* High-Contrast SVG Spinner */}
          <svg className="w-20 h-20 transform -rotate-90 relative z-10" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="40"
              className="stroke-[#f4f4f5] dark:stroke-[#27272a]"
              strokeWidth="5"
              fill="transparent"
            />
            {isFinished ? (
              <circle
                cx="50"
                cy="50"
                r="40"
                className="stroke-[#16a34a] dark:stroke-[#4ade80] transition-all duration-500 ease-out"
                strokeWidth="5"
                strokeDasharray="251.32"
                strokeDashoffset="0"
                strokeLinecap="round"
                fill="transparent"
              />
            ) : (
              <circle
                cx="50"
                cy="50"
                r="40"
                className="stroke-[#000000] dark:stroke-[#ffffff] animate-[spin_1.5s_ease-in-out_infinite]"
                strokeWidth="5"
                strokeDasharray="251.32"
                strokeDashoffset="180"
                strokeLinecap="round"
                fill="transparent"
              />
            )}
          </svg>

          {/* Center Status Icon */}
          <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
            {isFinished ? (
              <div className="w-9 h-9 rounded-full bg-[#16a34a] text-[#ffffff] flex items-center justify-center shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center space-y-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#000000] dark:bg-[#ffffff] animate-ping" />
              </div>
            )}
          </div>
        </div>

        {/* Title and Contextual Message */}
        <div className="space-y-2.5 relative z-10">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46]">
            {isFinished ? (
              <span className="text-[#16a34a] dark:text-[#4ade80] flex items-center gap-1.5">
                <span>✓</span>
                <span>Analysis Complete</span>
              </span>
            ) : (
              <span>{type === 'ai' ? 'Resume Analysis' : 'Job Match Analysis'}</span>
            )}
          </div>

          <h3
            id="loader-title"
            aria-live="polite"
            className="text-sm sm:text-base font-bold text-[#000000] dark:text-[#ffffff] min-h-[44px] flex items-center justify-center transition-all duration-300 leading-snug px-3"
          >
            {isFinished ? 'Your analysis results are ready to review' : messages[messageIndex]}
          </h3>

          <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] truncate max-w-xs mx-auto">
            {fileName ? `Source: ${fileName}` : 'Processing career credentials...'}
          </p>
        </div>

        {/* Three Honest Process Stages */}
        <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#27272a] grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className={`p-2 rounded-lg border transition-all ${
            isFinished
              ? 'bg-[#f0fdf4] dark:bg-[#14532d]/20 border-[#bbf7d0] dark:border-[#15803d]/40 text-[#166534] dark:text-[#4ade80] font-medium'
              : 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-[#000000] dark:border-[#ffffff] font-semibold'
          }`}>
            <div>1. Extract</div>
          </div>

          <div className={`p-2 rounded-lg border transition-all ${
            isFinished
              ? 'bg-[#f0fdf4] dark:bg-[#14532d]/20 border-[#bbf7d0] dark:border-[#15803d]/40 text-[#166534] dark:text-[#4ade80] font-medium'
              : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#d4d4d8] dark:border-[#3f3f46] text-[#000000] dark:text-[#ffffff] font-medium'
          }`}>
            <div>2. Evaluate</div>
          </div>

          <div className={`p-2 rounded-lg border transition-all ${
            isFinished
              ? 'bg-[#16a34a] text-[#ffffff] border-[#16a34a] font-bold'
              : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#71717a] dark:text-[#a1a1aa]'
          }`}>
            <div>{isFinished ? '✓ Ready' : '3. Ready'}</div>
          </div>
        </div>

        {/* View Results Action Button */}
        {isFinished && (
          <div className="pt-2 animate-fade-in">
            <button
              onClick={onViewResults}
              className="w-full py-3 px-6 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold text-sm hover:opacity-90 transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>View Results</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
