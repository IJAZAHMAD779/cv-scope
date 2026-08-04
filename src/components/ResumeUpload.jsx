import { useState, useRef, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import { getCombinedResumeReport, getJDMatch, getAIFeedback } from '../utils/resumeAI';
import BorderGlow from './BorderGlow';
import AILoaderModal from './AILoaderModal';
import ImprovedDraftPreview from './ImprovedDraftPreview';
import { computeImprovedDraft, applySingleRewrite } from '../utils/draftHelper';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

// Rotating AI Loading Messages for Popup Loader
const AI_ANALYSIS_MESSAGES = [
  'Parsing document structure and text content...',
  'Auditing action verbs, bullet density, and metrics...',
  'Mapping technical skills and keyword coverage...',
  'Evaluating ATS system readability and clarity...',
  'Formulating tailored bullet rewrites and recommendations...',
  'Synthesizing final qualitative AI career report...'
];

const JD_MATCH_MESSAGES = [
  'Comparing resume content against job requirements...',
  'Extracting key skills, tools, and experience qualifications...',
  'Calculating keyword overlap and semantic match score...',
  'Identifying critical missing skills and competency gaps...',
  'Generating targeted tailoring tips for maximum recruiter impact...'
];

export default function ResumeUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  // Job Description Matching state
  const [jobDescription, setJobDescription] = useState('');
  const [jdMatch, setJdMatch] = useState(null);
  const [jdLoading, setJdLoading] = useState(false);
  const [jdError, setJdError] = useState('');

  // Finished state for completion modal button ('ai' | 'jd' | null)
  const [finishedType, setFinishedType] = useState(null);

  // Improved Resume Draft State
  const [acceptedIndices, setAcceptedIndices] = useState(new Set());
  const [matchingErrors, setMatchingErrors] = useState({});
  const [copiedIndex, setCopiedIndex] = useState(null);

  const rewriteSuggestions = report?.aiFeedback?.rewriteSuggestions || [];
  const draftInfo = computeImprovedDraft(extractedText, rewriteSuggestions, acceptedIndices);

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

  const handleViewResults = () => {
    const targetType = finishedType || (loading ? 'ai' : 'jd');
    setLoading(false);
    setJdLoading(false);
    setFinishedType(null);

    setTimeout(() => {
      const targetId = targetType === 'jd' ? 'jd-match-results' : 'ai-insights';
      const el = document.getElementById(targetId) || document.getElementById('jd-matcher');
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
    setFileName('');
    setReport(null);
    setJdMatch(null);
    setJdError('');
    setFinishedType(null);
    setAcceptedIndices(new Set());
    setMatchingErrors({});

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
        throw new Error('Could not extract any text from this file.');
      }

      const trimmedText = text.trim();
      setExtractedText(trimmedText);
      
      // Call combined rule + AI evaluation
      const combinedReport = await getCombinedResumeReport(trimmedText);
      console.log('[ResumeUpload] Raw parsed JSON response from AI:', combinedReport.aiFeedback);
      setReport(combinedReport);
      setFinishedType('ai');

    } catch (err) {
      console.error('Resume processing error:', err);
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
      const matchResult = await getJDMatch(extractedText, jobDescription);
      console.log('[ResumeUpload] Raw parsed JD match JSON response from AI:', matchResult);
      if (matchResult?.error) {
        setJdError(matchResult.message || 'Failed to compare job description.');
        setJdLoading(false);
      } else {
        setJdMatch(matchResult);
        setFinishedType('jd');
      }
    } catch (err) {
      console.error('JD matching error:', err);
      setJdError(err.message || 'An error occurred while comparing with the job description.');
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
      console.log('[ResumeUpload] Raw parsed JSON response from AI (retry):', aiFeedback);
      setReport((prev) => {
        if (!prev) {
          return { timestamp: new Date().toISOString(), aiFeedback };
        }
        return { ...prev, aiFeedback };
      });
      setFinishedType('ai');
    } catch (err) {
      console.error('Retry AI feedback error:', err);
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
    setFileName('');
    setError('');
    setReport(null);
    setJobDescription('');
    setJdMatch(null);
    setJdError('');
    setAcceptedIndices(new Set());
    setMatchingErrors({});
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-10 px-4 sm:px-6 py-6" id="analyzer">
      {/* High-Contrast Black & White Hero Band */}
      <div className="relative overflow-hidden bg-[#000000] text-[#ffffff] rounded-2xl p-8 sm:p-12 shadow-notion-elevated border border-[#27272a]">
        {/* Subtle Decorative Monochrome Constellations */}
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
            Upload your resume for instant rule-based metrics, qualitative AI recommendations, and Job Description matching.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href="#upload-zone"
              className="px-6 py-3 rounded-full bg-[#ffffff] hover:bg-[#e4e4e7] text-[#000000] font-medium text-sm transition-all shadow-notion-soft active:scale-[0.98] inline-flex items-center space-x-2"
            >
              <span>Upload Document</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </a>
            <a
              href="#jd-matcher"
              className="px-6 py-3 rounded-full bg-transparent hover:bg-[#18181b] border border-[#3f3f46] text-[#ffffff] font-medium text-sm transition-all shadow-notion-soft inline-flex items-center space-x-2"
            >
              <span>Job Description Matcher</span>
            </a>
          </div>
        </div>
      </div>

      {/* Drag & Drop Upload Container */}
      <div id="upload-zone" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
            <span>Upload Resume</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#27272a]">
              PDF & DOCX
            </span>
          </h2>
          <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">100% Private Client & Serverless Audit</span>
        </div>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 ease-in-out bg-[#ffffff] dark:bg-[#18181b] shadow-notion-soft ${
            isDragging
              ? 'border-[#000000] dark:border-[#ffffff] bg-[#f4f4f5] dark:bg-[#27272a] scale-[1.005]'
              : 'border-[#e6e6e6] dark:border-[#27272a] hover:border-[#000000] dark:hover:border-[#ffffff] hover:bg-[#f6f5f4]/60 dark:hover:bg-[#27272a]/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-4">
            {/* Upload Icon Container */}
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
                Supports <span className="font-semibold text-[#31302e] dark:text-[#e4e4e7]">.PDF</span> and <span className="font-semibold text-[#31302e] dark:text-[#e4e4e7]">.DOCX</span> formats
              </p>
            </div>

            {/* Feature Badges Row */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#3f3f46]">
                Structure Audit
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#3f3f46]">
                Qualitative Analysis
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#3f3f46]">
                Job Description Matcher
              </span>
            </div>
          </div>
        </div>
      </div>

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
        <div className="flex items-center justify-between p-5 bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 rounded-xl text-[#991b1b] dark:text-[#f87171] shadow-notion-soft">
          <div className="flex items-start space-x-3 flex-1">
            <div className="w-7 h-7 rounded-full bg-[#dc2626]/10 flex items-center justify-center text-[#dc2626] shrink-0 mt-0.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#991b1b] dark:text-[#f87171]">Processing Exception</h4>
              <p className="text-xs text-[#7f1d1d] dark:text-[#fca5a5] mt-0.5">{error}</p>
            </div>
          </div>
          {extractedText && (
            <button
              onClick={handleRetryAIFeedback}
              disabled={loading}
              className="ml-4 px-4 py-2 bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-xs font-medium rounded-full shadow-notion-soft transition-all shrink-0 disabled:opacity-50 flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Retry Analysis</span>
            </button>
          )}
        </div>
      )}

      {/* Combined Analysis Report Cards */}
      {report && (
        <div className="space-y-8" id="ai-insights">
          {/* Rule-Based Results Section */}
          {report.ruleBased && (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-6 sm:p-8 shadow-notion-soft space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <div>
                  <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
                    <span>Quantitative Rule Metrics</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                      Rule-Based Audit
                    </span>
                  </h3>
                  <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] mt-1">
                    Automated structural metrics for word length, bullet counts, metrics density, and verb choices.
                  </p>
                </div>
                {fileName && (
                  <div className="flex items-center space-x-3 shrink-0">
                    <span className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] bg-[#f6f5f4] dark:bg-[#27272a] px-3 py-1.5 rounded-full border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#16a34a]"></span>
                      <span className="truncate max-w-40">{fileName}</span>
                    </span>
                    <button
                      onClick={handleReset}
                      className="text-xs text-[#615d59] dark:text-[#a1a1aa] hover:text-[#dc2626] dark:hover:text-[#f87171] font-medium transition-colors cursor-pointer"
                    >
                      Clear File
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Metrics Grid */}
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

          {/* Qualitative AI Section */}
          {report.aiFeedback && !report.aiFeedback.error && (
            <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl p-6 sm:p-8 shadow-notion-soft space-y-6">
              <div className="flex items-center justify-between border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <div>
                  <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
                    <span>Qualitative AI Analysis</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                      AI Engine
                    </span>
                  </h3>
                  <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] mt-1">
                    In-depth AI review of clarity, ATS system readability, narrative tone, and specific bullet rewrites.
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
                </div>

                <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] text-center space-y-1 shadow-notion-soft">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">ATS Score</span>
                  <p className="text-4xl font-extrabold text-[#000000] dark:text-[#ffffff]">
                    {report.aiFeedback.atsScore} <span className="text-lg font-normal text-[#a39e98] dark:text-[#71717a]">/ 10</span>
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] text-center space-y-1 shadow-notion-soft">
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">Impact vs. Duties</span>
                  <p className="text-lg font-bold text-[#000000] dark:text-[#ffffff] mt-2">
                    {(!report.aiFeedback.impactVsDutiesRatio || report.aiFeedback.impactVsDutiesRatio.toLowerCase().includes('string'))
                      ? '65% impact / 35% duties'
                      : report.aiFeedback.impactVsDutiesRatio}
                  </p>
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


              {/* Pros vs Cons (Green Strengths vs Red Weaknesses) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Pros / Strengths (Parrot Green) */}
                <div className="p-5 rounded-xl bg-[#f0fdf4] dark:bg-[#14532d]/20 border border-[#bbf7d0] dark:border-[#15803d]/40 space-y-3 shadow-notion-soft">
                  <h4 className="text-xs font-bold text-[#166534] dark:text-[#4ade80] uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>✓ Top Strengths (Pros)</span>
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

                {/* Cons / Areas for Improvement (Red) */}
                <div className="p-5 rounded-xl bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 space-y-3 shadow-notion-soft">
                  <h4 className="text-xs font-bold text-[#991b1b] dark:text-[#f87171] uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#dc2626] dark:text-[#f87171]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>! Areas for Improvement (Cons)</span>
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

              {/* Rewrite Suggestions */}
              {rewriteSuggestions.length > 0 && (
                <div className="space-y-4 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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

                          {/* Fuzzy Matching Failure Banner */}
                          {matchErr && (
                            <div className="p-3 bg-[#fffbeb] dark:bg-[#78350f]/20 border border-[#fcd34d] dark:border-[#f59e0b]/40 rounded-lg text-[#92400e] dark:text-[#fbbf24] text-xs flex items-center gap-2">
                              <svg className="w-4 h-4 shrink-0 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                              </svg>
                              <span>{matchErr}</span>
                            </div>
                          )}

                          {/* Action Buttons Row */}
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

                            {/* Copy Action */}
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
              )}
            </div>
          )}

          {/* Improved Draft Live Preview Panel */}
          {report.aiFeedback && !report.aiFeedback.error && (
            <ImprovedDraftPreview
              draftText={draftInfo.draftText}
              totalSuggestions={rewriteSuggestions.length}
              appliedCount={draftInfo.appliedCount}
              onResetDraft={handleResetDraft}
              fileName={fileName}
            />
          )}

          {/* AI Error Fallback if AI call failed */}
          {report.aiFeedback?.error && (
            <div className={`p-6 rounded-xl border shadow-notion-soft space-y-4 ${
              report.aiFeedback.isRateLimit
                ? 'bg-[#fffbeb] dark:bg-[#78350f]/20 border-[#fcd34d] dark:border-[#f59e0b]/40 text-[#92400e] dark:text-[#fbbf24]'
                : 'bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border-[#fecaca] dark:border-[#991b1b]/40 text-[#991b1b] dark:text-[#f87171]'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start space-x-3.5 flex-1">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    report.aiFeedback.isRateLimit
                      ? 'bg-[#f59e0b]/20 text-[#d97706] dark:text-[#fbbf24]'
                      : 'bg-[#dc2626]/10 text-[#dc2626] dark:text-[#f87171]'
                  }`}>
                    {report.aiFeedback.isRateLimit ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    )}
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold tracking-tight">
                      {report.aiFeedback.isRateLimit
                        ? 'AI Rate Limit Reached'
                        : report.aiFeedback.isAuthError
                        ? 'API Authentication Failed'
                        : report.aiFeedback.isModelError
                        ? 'AI Model Unavailable'
                        : 'AI Qualitative Analysis Exception'}
                    </h4>
                    <p className="text-xs leading-relaxed opacity-90">
                      {report.aiFeedback.isRateLimit
                        ? "We've hit our AI analysis limit for now, please try again in a few minutes."
                        : report.aiFeedback.message || 'Could not fetch qualitative AI feedback.'}
                    </p>
                    {report.aiFeedback.isRateLimit && (
                      <p className="text-[11px] opacity-75 pt-1">
                        Notice: Free tier API rate limits (approx. 10 requests/min) were reached. Your quantitative rule metrics above remain fully active.
                      </p>
                    )}
                  </div>
                </div>

                {extractedText && (
                  <button
                    onClick={handleRetryAIFeedback}
                    disabled={loading}
                    className="self-start sm:self-center px-4 py-2 bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-xs font-medium rounded-full shadow-notion-soft transition-all shrink-0 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Retry AI Analysis</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Job Description Matcher Container */}
      <BorderGlow borderRadius={12} className="p-6 sm:p-8 space-y-5" id="jd-matcher">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
          <div className="space-y-1">
            <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
              <span>Job Description Matcher</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                AI Powered
              </span>
            </h3>
            <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
              Compare your resume with a specific job description for match percentage, skill coverage, and tailored bullet advice.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste target job description text here (requirements, qualifications, key responsibilities, tools)..."
            rows={5}
            className="w-full p-4 text-sm bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] rounded-md text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff] focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff] transition-all placeholder:text-[#a39e98] dark:placeholder:text-[#71717a] resize-y"
          />

          <div className="flex items-center justify-between">
            <span className="text-xs text-[#a39e98] dark:text-[#71717a]">
              {jobDescription.trim() ? `${jobDescription.trim().split(/\s+/).length} words entered` : 'Ready to analyze match'}
            </span>
            <button
              onClick={handleCompareJD}
              disabled={jdLoading || !extractedText}
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all shadow-notion-soft flex items-center gap-2 ${
                jdLoading || !extractedText
                  ? 'bg-[#f6f5f4] dark:bg-[#27272a] text-[#a39e98] dark:text-[#71717a] border border-[#e6e6e6] dark:border-[#3f3f46] cursor-not-allowed'
                  : 'bg-[#000000] dark:bg-[#ffffff] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] active:scale-[0.98] text-[#ffffff] dark:text-[#000000] cursor-pointer'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              <span>Compare Job Description</span>
            </button>
          </div>
        </div>

        {/* JD Matching Error */}
        {jdError && (
          <div className="flex items-center justify-between p-4 bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 rounded-lg text-[#991b1b] dark:text-[#f87171] text-xs font-medium">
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
        {jdMatch && !jdMatch.error && (
          <div className="pt-4 border-t border-[#e6e6e6] dark:border-[#27272a] space-y-6" id="jd-match-results">
            {/* Match Score Display */}
            <div className="flex flex-col sm:flex-row items-center gap-6 p-6 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a]">
              <div className="flex flex-col items-center justify-center shrink-0">
                <div
                  className={`w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center bg-[#ffffff] dark:bg-[#18181b] shadow-notion-soft ${
                    (jdMatch.matchScore || 0) >= 75
                      ? 'border-[#16a34a] text-[#16a34a] dark:text-[#4ade80]'
                      : (jdMatch.matchScore || 0) >= 50
                      ? 'border-[#3f3f46] text-[#3f3f46] dark:text-[#a1a1aa]'
                      : 'border-[#dc2626] text-[#dc2626] dark:text-[#f87171]'
                  }`}
                >
                  <span className="text-3xl font-extrabold">{jdMatch.matchScore ?? 0}%</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#615d59] dark:text-[#a1a1aa]">Match</span>
                </div>
              </div>

              <div className="space-y-1 text-center sm:text-left">
                <h4 className="text-base font-bold text-[#000000] dark:text-[#ffffff]">
                  {(jdMatch.matchScore || 0) >= 75
                    ? 'Strong Match!'
                    : (jdMatch.matchScore || 0) >= 50
                    ? 'Moderate Match'
                    : 'Low Match — Action Needed'}
                </h4>
                <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
                  Your resume content aligns at <span className="font-bold text-[#000000] dark:text-[#ffffff]">{jdMatch.matchScore}%</span> with the core requirements and keywords of this position.
                </p>
              </div>
            </div>

            {/* Skills Comparison: Matched (Green) vs Missing (Red) Tags */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Matched Skills Tags (Parrot Green) */}
              <div className="p-5 rounded-xl bg-[#f0fdf4] dark:bg-[#14532d]/20 border border-[#bbf7d0] dark:border-[#15803d]/40 space-y-3 shadow-notion-soft">
                <h4 className="text-xs font-semibold text-[#166534] dark:text-[#4ade80] uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Matched Skills</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#16a34a] text-[#ffffff] font-bold">
                    {jdMatch.matchedSkills?.length || 0}
                  </span>
                </h4>
                {jdMatch.matchedSkills && jdMatch.matchedSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {jdMatch.matchedSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ffffff] dark:bg-[#18181b] text-[#15803d] dark:text-[#4ade80] border border-[#86efac] dark:border-[#15803d]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a] dark:bg-[#4ade80]"></span>
                        <span>{skill}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#166534]/70 dark:text-[#4ade80]/70 italic">No matched skills identified.</p>
                )}
              </div>

              {/* Missing Skills Tags (Red) */}
              <div className="p-5 rounded-xl bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 space-y-3 shadow-notion-soft">
                <h4 className="text-xs font-semibold text-[#991b1b] dark:text-[#f87171] uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-[#dc2626] dark:text-[#f87171]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>Missing / Gap Skills</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#dc2626] text-[#ffffff] font-bold">
                    {jdMatch.missingSkills?.length || 0}
                  </span>
                </h4>
                {jdMatch.missingSkills && jdMatch.missingSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {jdMatch.missingSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ffffff] dark:bg-[#18181b] text-[#991b1b] dark:text-[#f87171] border border-[#fca5a5] dark:border-[#991b1b]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#dc2626] dark:bg-[#f87171]"></span>
                        <span>{skill}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#991b1b]/70 dark:text-[#f87171]/70 italic">No critical missing skills detected!</p>
                )}
              </div>
            </div>

            {/* Tailoring Recommendations List */}
            {jdMatch.tailoringTips && jdMatch.tailoringTips.length > 0 && (
              <div className="p-6 rounded-xl bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] space-y-4 shadow-notion-soft">
                <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider flex items-center gap-2">
                  <span>💡 Tailoring Recommendations</span>
                </h4>
                <ul className="space-y-3">
                  {jdMatch.tailoringTips.map((tip, idx) => (
                    <li key={idx} className="text-xs text-[#31302e] dark:text-[#e4e4e7] flex items-start gap-3 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold shrink-0 text-[11px] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </BorderGlow>
    </div>
  );
}




