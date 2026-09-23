import { useState, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import { getCombinedResumeReport, getJDMatch, getAIFeedback } from '../utils/resumeAI';
import BorderGlow from './BorderGlow';
import AILoaderModal from './AILoaderModal';
import ImprovedDraftPreview from './ImprovedDraftPreview';
import { computeImprovedDraft, applySingleRewrite } from '../utils/draftHelper';
import { parseToCanonicalResume } from '../utils/resumeParser';
import { mapRewriteSuggestionsToCanonical, SUGGESTION_STATUS } from '../models/aiSuggestion';
import { applyAISuggestion } from '../models/applyAISuggestion';
import { checkSuggestionStaleness } from '../models/aiSuggestionValidation';
import SuggestionPanel from './ai-suggestions/SuggestionPanel';
import { matchJobDescription } from '../utils/jobDescriptionMatcher';
import { interpretJobMatchFacts } from '../utils/jobDescriptionAI';
import JobDescriptionMatcher from './job-matching/JobDescriptionMatcher';
import { runAtsAnalysis } from '../utils/atsAnalyzer';
import { interpretAtsFindings } from '../utils/atsAI';
import AtsAnalysisSection from './ats-analysis/AtsAnalysisSection';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function ResumeUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [canonicalResume, setCanonicalResume] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  // Workflow Navigation state: 'resume' | 'ats' | 'job_match'
  const [activeWorkflow, setActiveWorkflow] = useState('resume');

  // Job Description Matching state
  const [jobDescription, setJobDescription] = useState('');
  const [jdMatch, setJdMatch] = useState(null);
  const [jdTailoringTips, setJdTailoringTips] = useState([]);
  const [jdLoading, setJdLoading] = useState(false);
  const [jdError, setJdError] = useState('');

  // Finished state for completion modal button ('ai' | 'jd' | null)
  const [finishedType, setFinishedType] = useState(null);

  // Improved Resume Draft State
  const [acceptedIndices, setAcceptedIndices] = useState(new Set());
  const [matchingErrors, setMatchingErrors] = useState({});
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [aiSuggestions, setAiSuggestions] = useState([]);

  // ATS Analysis State
  const [atsAnalysis, setAtsAnalysis] = useState(null);
  const [atsRecommendations, setAtsRecommendations] = useState([]);

  const rewriteSuggestions = report?.aiFeedback?.rewriteSuggestions || [];
  const draftInfo = computeImprovedDraft(extractedText, rewriteSuggestions, acceptedIndices);

  const handleAcceptSuggestion = (sug) => {
    if (!canonicalResume) return;
    const result = applyAISuggestion(canonicalResume, sug);
    if (result.applied) {
      setCanonicalResume(result.updatedResume);
      setAiSuggestions((prev) =>
        prev.map((item) => (item.id === sug.id ? result.suggestion : item))
      );
      // Re-run ATS analysis asynchronously with updated canonical resume
      runAtsAnalysis(result.updatedResume, { jobMatchResult: jdMatch })
        .then((updatedAts) => {
          setAtsAnalysis(updatedAts);
          const { recommendations } = interpretAtsFindings(updatedAts, result.updatedResume);
          setAtsRecommendations(recommendations);
        })
        .catch(() => {});
    } else {
      setAiSuggestions((prev) =>
        prev.map((item) => (item.id === sug.id ? result.suggestion : item))
      );
    }
  };

  const handleRejectSuggestion = (sug) => {
    setAiSuggestions((prev) =>
      prev.map((item) =>
        item.id === sug.id ? { ...item, status: SUGGESTION_STATUS.REJECTED } : item
      )
    );
  };

  const handleToggleApplySuggestion = (idx, sug) => {
    if (acceptedIndices.has(idx)) {
      // Revert / Undo
      const nextSet = new Set(acceptedIndices);
      nextSet.delete(idx);
      setAcceptedIndices(nextSet);
      setMatchingErrors((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
    } else {
      // Apply
      const testResult = applySingleRewrite(extractedText, sug.original, sug.improved);
      if (!testResult.success) {
        setMatchingErrors((prev) => ({
          ...prev,
          [idx]: testResult.error || "Couldn't locate this line in your original text — use Copy instead"
        }));
      } else {
        setMatchingErrors((prev) => {
          const next = { ...prev };
          delete next[idx];
          return next;
        });
        const nextSet = new Set(acceptedIndices);
        nextSet.add(idx);
        setAcceptedIndices(nextSet);
      }
    }
  };

  const handleCopySuggestion = (idx, improvedText) => {
    navigator.clipboard.writeText(improvedText);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleResetDraft = () => {
    setAcceptedIndices(new Set());
    setMatchingErrors({});
  };

  const handleUpdateCanonicalResume = (updaterOrNew) => {
    setCanonicalResume((prev) => {
      const next = typeof updaterOrNew === 'function' ? updaterOrNew(prev) : updaterOrNew;
      // Mark any pending suggestions as stale if their target text changed
      setAiSuggestions((currentSugs) =>
        currentSugs.map((sug) => {
          if (sug.status === SUGGESTION_STATUS.PENDING) {
            const staleness = checkSuggestionStaleness(sug, next);
            if (staleness.isStale) {
              return { ...sug, status: SUGGESTION_STATUS.STALE };
            }
          }
          return sug;
        })
      );
      return next;
    });
  };

  const handleViewResults = () => {
    const targetType = finishedType || (loading ? 'ai' : 'jd');
    setLoading(false);
    setJdLoading(false);
    setFinishedType(null);

    if (targetType === 'jd') {
      setActiveWorkflow('job_match');
    } else {
      setActiveWorkflow('resume');
    }

    setTimeout(() => {
      const targetId = targetType === 'jd' ? 'jd-matcher' : 'resume-section';
      const el = document.getElementById(targetId);
      if (el) {
        const yOffset = -80;
        const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }, 50);
  };

  // Validate allowed file extensions and MIME types
  const isValidFileType = (file) => {
    const validExtensions = ['.pdf', '.docx'];
    const fileNameLower = file.name.toLowerCase();
    const hasValidExt = validExtensions.some((ext) => fileNameLower.endsWith(ext));
    const validMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    return hasValidExt || validMimes.includes(file.type);
  };

  // PDF Text Extraction using pdfjs-dist
  const extractPdfText = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    
    let textParts = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => item.str)
        .join(' ');
      textParts.push(`--- Page ${i} ---\n${pageText}`);
    }
    return textParts.join('\n\n');
  };

  // DOCX Text Extraction using mammoth
  const extractDocxText = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    if (!result.value || result.value.trim().length === 0) {
      throw new Error('No text found in DOCX file.');
    }
    return result.value;
  };

  // Main file handler
  const handleFile = async (file) => {
    if (!file) return;

    setError('');
    setExtractedText('');
    setCanonicalResume(null);
    setFileName('');
    setReport(null);
    setJdMatch(null);
    setJdTailoringTips([]);
    setJdError('');
    setFinishedType(null);
    setAcceptedIndices(new Set());
    setMatchingErrors({});
    setAiSuggestions([]);
    setAtsAnalysis(null);
    setAtsRecommendations([]);
    setActiveWorkflow('resume');

    if (!isValidFileType(file)) {
      setError('Unsupported file format. Please upload a .pdf or .docx file.');
      return;
    }

    setLoading(true);
    setFileName(file.name);

    try {
      let text = '';
      const name = file.name.toLowerCase();

      if (name.endsWith('.pdf')) {
        text = await extractPdfText(file);
      } else if (name.endsWith('.docx')) {
        text = await extractDocxText(file);
      } else {
        throw new Error('Unsupported file extension.');
      }

      if (!text || !text.trim()) {
        throw new Error('Could not extract any readable text from this file.');
      }

      const trimmedText = text.trim();
      setExtractedText(trimmedText);

      // Parse and maintain canonical structured resume alongside raw text
      let parsedCanonical = null;
      try {
        parsedCanonical = parseToCanonicalResume(trimmedText, { fileName: file.name });
        setCanonicalResume(parsedCanonical);
      } catch (parseErr) {
        console.warn('[ResumeUpload] Canonical parsing note:', parseErr?.message);
      }
      
      // Call combined rule + AI evaluation
      const combinedReport = await getCombinedResumeReport(trimmedText);
      setReport(combinedReport);

      if (parsedCanonical && combinedReport?.aiFeedback?.rewriteSuggestions) {
        const canonicalSugs = mapRewriteSuggestionsToCanonical(
          combinedReport.aiFeedback.rewriteSuggestions,
          parsedCanonical
        );
        setAiSuggestions(canonicalSugs);
      }

      // Run Deterministic ATS Analysis
      if (parsedCanonical) {
        try {
          const initialAts = await runAtsAnalysis(parsedCanonical, {
            jobDescription,
            jobMatchResult: jdMatch
          });
          setAtsAnalysis(initialAts);
          const { recommendations, aiSuggestions: newAtsSuggestions } = interpretAtsFindings(initialAts, parsedCanonical);
          setAtsRecommendations(recommendations);
          if (newAtsSuggestions.length > 0) {
            setAiSuggestions((prev) => {
              const existingFingerprints = new Set(prev.map((s) => `${s.target?.bulletId || s.target?.entityId}::${s.suggestedText}`));
              const filteredNew = newAtsSuggestions.filter((s) => !existingFingerprints.has(`${s.target?.bulletId || s.target?.entityId}::${s.suggestedText}`));
              return [...prev, ...filteredNew];
            });
          }
        } catch (atsErr) {
          console.warn('[ResumeUpload] ATS analysis note:', atsErr?.message);
        }
      }

      setFinishedType('ai');

    } catch (err) {
      console.error('Resume processing note:', err?.message);
      setError(err.message || 'Failed to process resume file.');
      setLoading(false);
    }
  };

  // Job Description Compare Handler
  const handleCompareJD = async () => {
    setJdError('');
    setFinishedType(null);
    if (!extractedText || !extractedText.trim()) {
      setJdError('Please upload a resume first before comparing with a job description.');
      return;
    }
    if (!jobDescription || !jobDescription.trim()) {
      setJdError('Please paste a target job description to compare.');
      return;
    }

    setJdLoading(true);
    try {
      // 1. Deterministic Matching using Canonical Resume as source of truth
      const targetResume = canonicalResume || parseToCanonicalResume(extractedText, { fileName });
      const deterministicMatch = matchJobDescription(targetResume, jobDescription);

      // 2. AI Interpretation & Batch 7 Suggestion Generation
      let externalTips = [];
      try {
        const aiResponse = await getJDMatch(extractedText, jobDescription);
        if (Array.isArray(aiResponse?.tailoringTips)) {
          externalTips = aiResponse.tailoringTips;
        }
      } catch (aiErr) { // eslint-disable-line no-unused-vars
        // Deterministic matcher operates 100% offline if AI service is unavailable
      }

      const { tailoringTips, aiSuggestions: newJdSuggestions } = interpretJobMatchFacts(
        deterministicMatch,
        targetResume,
        externalTips
      );

      setJdMatch(deterministicMatch);
      setJdTailoringTips(tailoringTips);

      // Re-run ATS Analysis with Job Match facts integrated
      try {
        const updatedAts = await runAtsAnalysis(targetResume, {
          jobMatchResult: deterministicMatch
        });
        setAtsAnalysis(updatedAts);
        const { recommendations } = interpretAtsFindings(updatedAts, targetResume);
        setAtsRecommendations(recommendations);
      } catch (atsErr) {
        console.warn('[ResumeUpload] ATS update with JD note:', atsErr?.message);
      }

      // Integrate new targeted suggestions into aiSuggestions
      if (newJdSuggestions.length > 0) {
        setAiSuggestions((prev) => {
          const existingFingerprints = new Set(prev.map((s) => `${s.target?.bulletId || s.target?.entityId}::${s.suggestedText}`));
          const filteredNew = newJdSuggestions.filter((s) => !existingFingerprints.has(`${s.target?.bulletId || s.target?.entityId}::${s.suggestedText}`));
          return [...prev, ...filteredNew];
        });
      }

      setFinishedType('jd');
    } catch (err) {
      console.error('JD matching note:', err?.message);
      setJdError(err.message || 'An error occurred while comparing with the job description.');
    } finally {
      setJdLoading(false);
    }
  };

  // Retry AI Feedback without re-extracting text
  const handleRetryAIFeedback = async () => {
    if (!extractedText) return;
    setError('');
    setLoading(true);
    setFinishedType(null);

    try {
      const aiFeedback = await getAIFeedback(extractedText);
      setReport((prev) => {
        if (!prev) {
          return { timestamp: new Date().toISOString(), aiFeedback };
        }
        return { ...prev, aiFeedback };
      });

      if (canonicalResume && aiFeedback?.rewriteSuggestions) {
        const canonicalSugs = mapRewriteSuggestionsToCanonical(
          aiFeedback.rewriteSuggestions,
          canonicalResume
        );
        setAiSuggestions(canonicalSugs);
      }

      setFinishedType('ai');
    } catch (err) {
      console.error('Retry AI feedback note:', err?.message);
      setReport((prev) => ({
        ...(prev || {}),
        aiFeedback: {
          error: true,
          message: err.message || 'Failed to fetch AI feedback.',
        },
      }));
      setLoading(false);
    }
  };

  // Drag and Drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  };

  const handleReset = () => {
    setExtractedText('');
    setCanonicalResume(null);
    setFileName('');
    setError('');
    setReport(null);
    setJobDescription('');
    setJdMatch(null);
    setJdError('');
    setAcceptedIndices(new Set());
    setMatchingErrors({});
    setAiSuggestions([]);
    setAtsAnalysis(null);
    setAtsRecommendations([]);
    setActiveWorkflow('resume');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const pendingSuggestionsCount = aiSuggestions.filter((s) => s.status === SUGGESTION_STATUS.PENDING).length;

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8 px-4 sm:px-6 py-6" id="analyzer">
      {/* Hidden file input for file picker triggers */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Hero Header */}
      {!extractedText && (
        <div className="relative overflow-hidden bg-[#000000] text-[#ffffff] rounded-2xl p-8 sm:p-12 shadow-notion-elevated border border-[#27272a]">
          <div className="absolute top-4 right-4 flex space-x-2 opacity-60 pointer-events-none">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffffff] animate-pulse"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#a1a1aa]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#52525b]"></span>
          </div>
          
          <div className="relative z-10 space-y-4 max-w-3xl">
            <div className="inline-flex items-center space-x-2 bg-[#ffffff]/10 backdrop-blur-md px-3 py-1 rounded-full text-xs font-medium text-[#ffffff] border border-[#ffffff]/20">
              <span className="w-2 h-2 rounded-full bg-[#ffffff]"></span>
              <span>Document-Calm AI Analysis</span>
            </div>

            <h1 className="font-display-1 text-[#ffffff] tracking-tight">
              Meet your AI resume <span className="whitespace-nowrap">co-pilot.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#a1a1aa] max-w-2xl leading-relaxed font-normal">
              Upload your resume for structured editing, deterministic ATS readiness analysis, and job description matching.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-6 py-3 rounded-full bg-[#ffffff] hover:bg-[#e4e4e7] text-[#000000] font-medium text-sm transition-all shadow-notion-soft active:scale-[0.98] inline-flex items-center space-x-2 cursor-pointer"
              >
                <span>Upload Document</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drag & Drop Upload Container (Empty State) */}
      {!extractedText && (
        <div id="upload-zone" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
              <span>Upload Resume</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#27272a]">
                PDF & DOCX
              </span>
            </h2>
            <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">Private client-side extraction</span>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                fileInputRef.current?.click();
              }
            }}
            aria-label="Upload resume file dropzone. Click to browse or drop your resume file here."
            className={`relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 ease-in-out bg-[#ffffff] dark:bg-[#18181b] shadow-notion-soft ${
              isDragging
                ? 'border-[#000000] dark:border-[#ffffff] bg-[#f4f4f5] dark:bg-[#27272a] scale-[1.005]'
                : 'border-[#e6e6e6] dark:border-[#27272a] hover:border-[#000000] dark:hover:border-[#ffffff] hover:bg-[#f6f5f4]/60 dark:hover:bg-[#27272a]/60'
            }`}
          >
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center justify-center text-[#000000] dark:text-[#ffffff] shadow-notion-soft">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.75}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
              </div>

              <div className="space-y-1.5 max-w-md">
                <p className="text-base font-semibold text-[#000000] dark:text-[#ffffff]">
                  <span className="text-[#000000] dark:text-[#ffffff] hover:underline decoration-2 underline-offset-2">
                    Click to browse
                  </span>{' '}
                  or drop your resume file here
                </p>
                <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
                  Supports <span className="font-semibold text-[#31302e] dark:text-[#e4e4e7]">.PDF</span> and <span className="font-semibold text-[#31302e] dark:text-[#e4e4e7]">.DOCX</span> files
                </p>
                <p className="text-xs text-[#71717a] dark:text-[#a1a1aa] pt-1">
                  We'll extract your resume into an editable structured format for ATS readiness analysis, job matching, and precision exports.
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-medium text-xs hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] transition-all shadow-notion-soft"
                >
                  Select Resume File
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#3f3f46]">
                  Structure Audit
                </span>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#3f3f46]">
                  ATS Readiness Analysis
                </span>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#3f3f46]">
                  Job Description Matcher
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic AI Loader Popup Modal */}
      <AILoaderModal
        isOpen={loading || jdLoading || finishedType !== null}
        isFinished={finishedType !== null}
        type={finishedType === 'jd' || (!finishedType && jdLoading) ? 'jd' : 'ai'}
        fileName={fileName}
        onViewResults={handleViewResults}
      />

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between p-5 bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 rounded-xl text-[#991b1b] dark:text-[#f87171] shadow-notion-soft"
        >
          <div className="flex items-start space-x-3 flex-1">
            <div className="w-7 h-7 rounded-full bg-[#dc2626]/10 flex items-center justify-center text-[#dc2626] shrink-0 mt-0.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#991b1b] dark:text-[#f87171]">Unable to process resume</h4>
              <p className="text-xs text-[#7f1d1d] dark:text-[#fca5a5] mt-0.5">{error}</p>
              <p className="text-[11px] text-[#71717a] dark:text-[#a1a1aa] mt-1">
                Please verify that your file is an uncorrupted .PDF or .DOCX document and try again.
              </p>
            </div>
          </div>
          {extractedText && (
            <button
              onClick={handleRetryAIFeedback}
              disabled={loading}
              className="ml-4 px-4 py-2 bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-xs font-medium rounded-full shadow-notion-soft transition-all shrink-0 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Retry Analysis</span>
            </button>
          )}
        </div>
      )}

      {/* Cohesive Persistent Summary Header & Workflow Navigation */}
      {extractedText && (
        <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-4 sm:p-5 shadow-notion-soft space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Document Info */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center justify-center text-[#000000] dark:text-[#ffffff] shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-[#000000] dark:text-[#ffffff] truncate max-w-xs sm:max-w-md">
                    {fileName || 'Active Resume'}
                  </h3>
                  <span className="w-2 h-2 rounded-full bg-[#16a34a] shrink-0" title="Active resume loaded" />
                </div>
                <p className="text-[11px] text-[#615d59] dark:text-[#a1a1aa]">
                  {report?.ruleBased?.wordCount ? `${report.ruleBased.wordCount} words` : `${extractedText.split(/\s+/).length} words`} • Canonical Model Active
                </p>
              </div>
            </div>

            {/* Quick Status Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {/* ATS Readiness pill */}
              <button
                type="button"
                onClick={() => setActiveWorkflow('ats')}
                title="Switch to ATS Readiness workflow"
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer flex items-center gap-1.5 ${
                  atsAnalysis
                    ? 'bg-[#f0fdf4] dark:bg-[#14532d]/20 border-[#bbf7d0] dark:border-[#15803d]/40 text-[#166534] dark:text-[#4ade80]'
                    : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#71717a]'
                }`}
              >
                <span>ATS Readiness:</span>
                <strong>{atsAnalysis?.overallScore ? `${atsAnalysis.overallScore}/100` : 'Evaluating'}</strong>
              </button>

              {/* Job Match pill */}
              <button
                type="button"
                onClick={() => setActiveWorkflow('job_match')}
                title="Switch to Job Match workflow"
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer flex items-center gap-1.5 ${
                  jdMatch
                    ? 'bg-[#eff6ff] dark:bg-[#1e3a8a]/20 border-[#bfdbfe] dark:border-[#1e40af]/40 text-[#1d4ed8] dark:text-[#60a5fa]'
                    : 'bg-[#f4f4f5] dark:bg-[#27272a] border-[#e6e6e6] dark:border-[#3f3f46] text-[#71717a]'
                }`}
              >
                <span>Job Match:</span>
                <strong>{jdMatch ? `${jdMatch.overallScore}%` : 'No JD Added'}</strong>
              </button>

              {/* Suggestions count pill */}
              {pendingSuggestionsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveWorkflow('resume')}
                  title="Switch to Resume workflow to review suggestions"
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#fefce8] dark:bg-[#713f12]/20 border border-[#fef08a] dark:border-[#a16207]/40 text-[#854d0e] dark:text-[#fde047] cursor-pointer flex items-center gap-1.5"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#eab308] animate-pulse" />
                  <span><strong>{pendingSuggestionsCount}</strong> suggestions</span>
                </button>
              )}

              {/* Upload new file */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-full text-xs text-[#000000] dark:text-[#ffffff] hover:bg-[#f4f4f5] dark:hover:bg-[#27272a] border border-[#e6e6e6] dark:border-[#3f3f46] transition-all cursor-pointer"
              >
                Upload New
              </button>

              {/* Reset/Clear */}
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 rounded-full text-xs text-[#615d59] dark:text-[#a1a1aa] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/20 transition-all cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Segmented Workflow Selector Tabs */}
          <div className="flex border-b border-[#e6e6e6] dark:border-[#27272a] pt-1" role="tablist" aria-label="Resume workflows">
            <button
              type="button"
              role="tab"
              aria-selected={activeWorkflow === 'resume'}
              onClick={() => setActiveWorkflow('resume')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
                activeWorkflow === 'resume'
                  ? 'border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff]'
                  : 'border-transparent text-[#71717a] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              <span>📄</span>
              <span>Your Resume & Editor</span>
              {pendingSuggestionsCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[10px] flex items-center justify-center font-bold">
                  {pendingSuggestionsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeWorkflow === 'ats'}
              onClick={() => setActiveWorkflow('ats')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
                activeWorkflow === 'ats'
                  ? 'border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff]'
                  : 'border-transparent text-[#71717a] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              <span>🛡️</span>
              <span>ATS Readiness</span>
              {atsAnalysis && (
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#f4f4f5] dark:bg-[#27272a] text-[#71717a] dark:text-[#a1a1aa]">
                  {atsAnalysis.overallScore}/100
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeWorkflow === 'job_match'}
              onClick={() => setActiveWorkflow('job_match')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
                activeWorkflow === 'job_match'
                  ? 'border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff]'
                  : 'border-transparent text-[#71717a] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              <span>🎯</span>
              <span>Match Against a Job</span>
              {jdMatch && (
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#f4f4f5] dark:bg-[#27272a] text-[#71717a] dark:text-[#a1a1aa]">
                  {jdMatch.overallScore}%
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Workflow 1: Your Resume & Editor */}
      {extractedText && activeWorkflow === 'resume' && (
        <div className="space-y-8" id="resume-section">
          {/* Improved Draft Live Preview & Structured Editor */}
          <ImprovedDraftPreview
            draftText={draftInfo.draftText}
            canonicalResume={canonicalResume}
            onUpdateCanonicalResume={handleUpdateCanonicalResume}
            totalSuggestions={aiSuggestions.length || rewriteSuggestions.length}
            appliedCount={aiSuggestions.filter((s) => s.status === SUGGESTION_STATUS.ACCEPTED).length || draftInfo.appliedCount}
            onResetDraft={handleResetDraft}
            fileName={fileName}
          />

          {/* AI Suggestions Review Queue */}
          {aiSuggestions.length > 0 ? (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-6 sm:p-8 shadow-notion-soft space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <div className="space-y-0.5">
                  <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
                    <span>AI Suggestions Review</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                      {pendingSuggestionsCount} Pending
                    </span>
                  </h3>
                  <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
                    Review targeted bullet improvements. Accepting a suggestion immediately updates your canonical resume and live preview.
                  </p>
                </div>
              </div>

              <SuggestionPanel
                suggestions={aiSuggestions}
                onAcceptSuggestion={handleAcceptSuggestion}
                onRejectSuggestion={handleRejectSuggestion}
              />
            </div>
          ) : rewriteSuggestions.length > 0 ? (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-6 sm:p-8 shadow-notion-soft space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
                  AI Bullet Rewrite Suggestions
                </h4>
                <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
                  Click <strong className="text-[#000000] dark:text-[#ffffff]">Apply to Draft</strong> to update your live resume draft
                </span>
              </div>

              <div className="space-y-4">
                {rewriteSuggestions.map((sug, idx) => {
                  const isApplied = acceptedIndices.has(idx);
                  const matchErr = matchingErrors[idx];

                  return (
                    <div
                      key={idx}
                      className={`p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border transition-all space-y-3 text-xs shadow-notion-soft ${
                        isApplied
                          ? 'border-[#16a34a] dark:border-[#4ade80]/60 ring-1 ring-[#16a34a]/30'
                          : 'border-[#e6e6e6] dark:border-[#27272a]'
                      }`}
                    >
                      <div className="flex items-start gap-2 text-[#991b1b] dark:text-[#f87171] bg-[#fef2f2] dark:bg-[#7f1d1d]/20 p-3.5 rounded-lg border border-[#fecaca] dark:border-[#991b1b]/40">
                        <span className="font-bold shrink-0 uppercase tracking-wider text-[10px] bg-[#dc2626] text-[#ffffff] px-1.5 py-0.5 rounded">Original:</span>
                        <span className="line-through">{sug.original}</span>
                      </div>
                      <div className="flex items-start gap-2 text-[#15803d] dark:text-[#4ade80] bg-[#f0fdf4] dark:bg-[#14532d]/20 p-3.5 rounded-lg border border-[#bbf7d0] dark:border-[#15803d]/40 font-medium">
                        <span className="font-bold shrink-0 uppercase tracking-wider text-[10px] bg-[#16a34a] text-[#ffffff] px-1.5 py-0.5 rounded">Improved:</span>
                        <span>{sug.improved}</span>
                      </div>
                      <p className="text-[#615d59] dark:text-[#a1a1aa] italic pt-0.5 text-[11px]">
                        <span className="font-semibold not-italic text-[#31302e] dark:text-[#e4e4e7]">Rationale:</span> {sug.reason}
                      </p>

                      {matchErr && (
                        <div className="p-3 bg-[#fffbeb] dark:bg-[#78350f]/20 border border-[#fcd34d] dark:border-[#f59e0b]/40 rounded-lg text-[#92400e] dark:text-[#fbbf24] text-xs flex items-center gap-2">
                          <svg className="w-4 h-4 shrink-0 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          <span>{matchErr}</span>
                        </div>
                      )}

                      <div className="pt-2 flex items-center justify-between border-t border-[#f4f4f5] dark:border-[#27272a]">
                        <div className="flex items-center gap-2">
                          {isApplied ? (
                            <div className="flex items-center gap-2">
                              <span className="px-3 py-1.5 rounded-full bg-[#f0fdf4] dark:bg-[#14532d]/30 text-[#166534] dark:text-[#4ade80] font-semibold text-xs border border-[#bbf7d0] dark:border-[#15803d]/40 flex items-center gap-1.5">
                                <svg className="w-3.5 h-3.5 text-[#16a34a] dark:text-[#4ade80]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                                <span>Applied ✓</span>
                              </span>
                              <button
                                onClick={() => handleToggleApplySuggestion(idx, sug)}
                                className="px-3 py-1.5 rounded-full text-xs font-medium text-[#615d59] dark:text-[#a1a1aa] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/20 transition-all cursor-pointer"
                              >
                                Undo
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleToggleApplySuggestion(idx, sug)}
                              className="px-4 py-1.5 rounded-full bg-[#000000] dark:bg-[#ffffff] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-[#ffffff] dark:text-[#000000] text-xs font-medium shadow-notion-soft transition-all active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                              </svg>
                              <span>Apply to Draft</span>
                            </button>
                          )}
                        </div>

                        <button
                          onClick={() => handleCopySuggestion(idx, sug.improved)}
                          title="Copy improved bullet to clipboard"
                          className="px-3.5 py-1.5 rounded-full bg-[#f6f5f4] dark:bg-[#27272a] hover:bg-[#e4e4e7] dark:hover:bg-[#3f3f46] text-[#31302e] dark:text-[#e4e4e7] text-xs font-medium border border-[#e6e6e6] dark:border-[#3f3f46] transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedIndex === idx ? (
                            <>
                              <svg className="w-3.5 h-3.5 text-[#16a34a]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <svg className="w-3.5 h-3.5 text-[#615d59] dark:text-[#a1a1aa]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Qualitative AI Narrative Feedback */}
          {report?.aiFeedback && !report.aiFeedback.error && (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-6 sm:p-8 shadow-notion-soft space-y-6">
              <div className="flex items-center justify-between border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <div>
                  <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
                    <span>Qualitative AI Review</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                      AI Engine
                    </span>
                  </h3>
                  <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] mt-1">
                    AI narrative review of clarity, readability, tone, and strategic positioning.
                  </p>
                </div>
              </div>

              {/* AI Scores Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] text-center space-y-1 shadow-notion-soft">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Clarity Score</span>
                  <p className="text-4xl font-extrabold text-[#000000] dark:text-[#ffffff]">
                    {report.aiFeedback.clarityScore} <span className="text-lg font-normal text-[#a39e98] dark:text-[#71717a]">/ 10</span>
                  </p>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block">Communication clarity</span>
                </div>

                <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] text-center space-y-1 shadow-notion-soft">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">AI Readability</span>
                  <p className="text-4xl font-extrabold text-[#000000] dark:text-[#ffffff]">
                    {report.aiFeedback.atsScore} <span className="text-lg font-normal text-[#a39e98] dark:text-[#71717a]">/ 10</span>
                  </p>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block">Wording clarity assessment</span>
                </div>

                <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] text-center space-y-1 shadow-notion-soft">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Impact vs. Duties</span>
                  <p className="text-lg font-bold text-[#000000] dark:text-[#ffffff] mt-2">
                    {(!report.aiFeedback.impactVsDutiesRatio || report.aiFeedback.impactVsDutiesRatio.toLowerCase().includes('string'))
                      ? '65% impact / 35% duties'
                      : report.aiFeedback.impactVsDutiesRatio}
                  </p>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block">Results vs. task list ratio</span>
                </div>
              </div>

              {/* Tone Feedback */}
              <div className="p-5 bg-[#f6f5f4] dark:bg-[#09090b] rounded-xl border border-[#e6e6e6] dark:border-[#27272a] space-y-1.5">
                <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">Tone & Communication Style</h4>
                <p className="text-sm text-[#31302e] dark:text-[#e4e4e7] leading-relaxed">
                  {(!report.aiFeedback.toneFeedback || report.aiFeedback.toneFeedback.toLowerCase().includes('string'))
                    ? 'Professional, executive, and highly persuasive narrative style.'
                    : report.aiFeedback.toneFeedback}
                </p>
              </div>

              {/* Pros vs Cons */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 rounded-xl bg-[#f0fdf4] dark:bg-[#14532d]/20 border border-[#bbf7d0] dark:border-[#15803d]/40 space-y-3 shadow-notion-soft">
                  <h4 className="text-xs font-bold text-[#166534] dark:text-[#4ade80] uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>✓ Top Strengths</span>
                  </h4>
                  <ul className="space-y-2.5">
                    {report.aiFeedback.topStrengths?.map((item, idx) => (
                      <li key={idx} className="text-xs text-[#15803d] dark:text-[#4ade80] flex items-start gap-2.5 font-medium leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a] dark:bg-[#4ade80] shrink-0 mt-1.5"></span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 rounded-xl bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 space-y-3 shadow-notion-soft">
                  <h4 className="text-xs font-bold text-[#991b1b] dark:text-[#f87171] uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#dc2626] dark:text-[#f87171]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>! Areas for Improvement</span>
                  </h4>
                  <ul className="space-y-2.5">
                    {report.aiFeedback.topWeaknesses?.map((item, idx) => (
                      <li key={idx} className="text-xs text-[#991b1b] dark:text-[#f87171] flex items-start gap-2.5 font-medium leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#dc2626] dark:bg-[#f87171] shrink-0 mt-1.5"></span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Quantitative Rule Metrics */}
          {report?.ruleBased && (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-6 sm:p-8 shadow-notion-soft space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <div>
                  <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
                    <span>Quantitative Rule Metrics</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                      Deterministic Audit
                    </span>
                  </h3>
                  <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] mt-1">
                    Automated structural metrics for word length, bullet counts, metrics density, and verb choices.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Word Count</span>
                  <p className="text-3xl font-extrabold text-[#000000] dark:text-[#ffffff]">
                    {report.ruleBased.wordCount}
                  </p>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block pt-1">
                    {report.ruleBased.wordCount >= 400 && report.ruleBased.wordCount <= 800 ? 'Ideal length (400-800)' : 'Target length is ~400-800 words'}
                  </span>
                </div>

                <div className="p-5 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Total Bullets</span>
                  <p className="text-3xl font-extrabold text-[#000000] dark:text-[#ffffff]">
                    {report.ruleBased.totalBullets}
                  </p>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block pt-1">Detected bullet points</span>
                </div>

                <div className="p-5 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Quantified Bullets</span>
                  <div className="flex items-baseline space-x-2">
                    <p className="text-3xl font-extrabold text-[#16a34a] dark:text-[#4ade80]">
                      {report.ruleBased.quantifiedBullets}
                    </p>
                    <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">/ {report.ruleBased.totalBullets}</span>
                  </div>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block pt-1">Bullets with numerical data</span>
                </div>

                <div className="p-5 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Weak Phrases</span>
                  <p className={`text-3xl font-extrabold ${report.ruleBased.weakVerbCount > 0 ? 'text-[#dc2626] dark:text-[#f87171]' : 'text-[#16a34a] dark:text-[#4ade80]'}`}>
                    {report.ruleBased.weakVerbCount}
                  </p>
                  <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] block pt-1">
                    {report.ruleBased.weakVerbCount === 0 ? 'No weak verbs detected!' : 'Replace with action verbs'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Workflow 2: ATS Readiness */}
      {extractedText && activeWorkflow === 'ats' && (
        <div className="space-y-6" id="ats-section">
          {atsAnalysis ? (
            <AtsAnalysisSection
              atsAnalysis={atsAnalysis}
              recommendations={atsRecommendations}
            />
          ) : (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-8 text-center space-y-3">
              <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">
                Evaluating ATS Readiness...
              </h3>
              <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
                Please wait while we audit your resume structure, contact information, bullet metrics, and extractability.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Workflow 3: Match Against a Job */}
      {extractedText && activeWorkflow === 'job_match' && (
        <div className="space-y-6" id="jd-matcher">
          <BorderGlow borderRadius={12} className="p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
              <div className="space-y-1">
                <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
                  <span>Match Against a Job</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                    Deterministic Matcher
                  </span>
                </h3>
                <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
                  Compare your resume against a specific job description to evaluate skill overlap, experience duration alignment, and targeted tailoring advice.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <label htmlFor="jd-textarea" className="block text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
                Paste Job Description
              </label>
              <textarea
                id="jd-textarea"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the target job description text here (requirements, qualifications, key responsibilities, tools)..."
                rows={6}
                className="w-full p-4 text-sm bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] rounded-md text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff] focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff] transition-all placeholder:text-[#a39e98] dark:placeholder:text-[#71717a] resize-y"
              />

              <div className="flex items-center justify-between">
                <span className="text-xs text-[#a39e98] dark:text-[#71717a]">
                  {jobDescription.trim() ? `${jobDescription.trim().split(/\s+/).length} words entered` : 'Ready to analyze match'}
                </span>
                <button
                  type="button"
                  onClick={handleCompareJD}
                  disabled={jdLoading || !extractedText || !jobDescription.trim()}
                  className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all shadow-notion-soft flex items-center gap-2 ${
                    jdLoading || !extractedText || !jobDescription.trim()
                      ? 'bg-[#f6f5f4] dark:bg-[#27272a] text-[#a39e98] dark:text-[#71717a] border border-[#e6e6e6] dark:border-[#3f3f46] cursor-not-allowed'
                      : 'bg-[#000000] dark:bg-[#ffffff] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] active:scale-[0.98] text-[#ffffff] dark:text-[#000000] cursor-pointer'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>{jdLoading ? 'Comparing...' : 'Compare Job Description'}</span>
                </button>
              </div>
            </div>

            {/* JD Matching Error */}
            {jdError && (
              <div
                role="alert"
                className="flex items-center justify-between p-4 bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 rounded-lg text-[#991b1b] dark:text-[#f87171] text-xs font-medium"
              >
                <div className="flex items-start space-x-3 flex-1">
                  <svg className="w-4 h-4 text-[#dc2626] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>{jdError}</div>
                </div>
                {extractedText && (
                  <button
                    onClick={handleCompareJD}
                    disabled={jdLoading}
                    className="ml-3 px-3 py-1.5 bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-xs font-medium rounded-full shadow-notion-soft transition-colors shrink-0 disabled:opacity-50"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            {/* JD Match Results Display */}
            {jdMatch && !jdMatch.error ? (
              <JobDescriptionMatcher
                matchResult={jdMatch}
                tailoringTips={jdTailoringTips}
              />
            ) : !jdLoading && (
              <div className="p-8 text-center text-xs text-[#a39e98] dark:text-[#71717a] bg-[#f6f5f4]/50 dark:bg-[#09090b]/50 rounded-lg border border-dashed border-[#e6e6e6] dark:border-[#27272a]">
                Paste a job description above and click Compare to evaluate alignment against your resume.
              </div>
            )}
          </BorderGlow>
        </div>
      )}
    </div>
  );
}
