import { useState, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import { getCombinedResumeReport, getJDMatch, getAIFeedback } from '../utils/resumeAI';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function ResumeUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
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

    if (!isValidFileType(file)) {
      setError('Unsupported file format. Please upload a .pdf or .docx file.');
      return;
    }

    setLoading(true);
    setFileName(file.name);
    setLoadingMessage('Extracting document text...');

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

      setLoadingMessage('Generating combined Rule-Based & Gemini AI Report...');
      
      // Call combined rule + AI evaluation
      const combinedReport = await getCombinedResumeReport(trimmedText);
      console.log('[ResumeUpload] Raw parsed JSON response from Gemini:', combinedReport.aiFeedback);
      setReport(combinedReport);

    } catch (err) {
      console.error('Resume processing error:', err);
      setError(err.message || 'Failed to process resume file.');
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  };

  // Job Description Compare Handler
  const handleCompareJD = async () => {
    setJdError('');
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
      console.log('[ResumeUpload] Raw parsed JD match JSON response from Gemini:', matchResult);
      if (matchResult?.error) {
        setJdError(matchResult.message || 'Failed to compare job description.');
      } else {
        setJdMatch(matchResult);
      }
    } catch (err) {
      console.error('JD matching error:', err);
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
    setLoadingMessage('Retrying Gemini AI Analysis...');

    try {
      const aiFeedback = await getAIFeedback(extractedText);
      console.log('[ResumeUpload] Raw parsed JSON response from Gemini (retry):', aiFeedback);
      setReport((prev) => {
        if (!prev) {
          return { timestamp: new Date().toISOString(), aiFeedback };
        }
        return { ...prev, aiFeedback };
      });
    } catch (err) {
      console.error('Retry AI feedback error:', err);
      setReport((prev) => ({
        ...(prev || {}),
        aiFeedback: {
          error: true,
          message: err.message || 'Failed to fetch AI feedback.',
        },
      }));
    } finally {
      setLoading(false);
      setLoadingMessage('');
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
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
          AI-Powered Resume Analyzer
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload your resume to receive instant rule-based metrics, qualitative Gemini AI feedback, and job description matching.
        </p>
      </div>

      {/* Drag & Drop Upload Container */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ease-in-out ${
          isDragging
            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:border-blue-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          {/* Upload Icon */}
          <div className="p-4 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-full">
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>

          <div className="space-y-1">
            <p className="text-base font-semibold text-slate-700 dark:text-slate-200">
              <span className="text-blue-600 dark:text-blue-400 underline decoration-2 underline-offset-2">
                Click to browse
              </span>{' '}
              or drag and drop your file here
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Supported formats: <span className="font-medium text-slate-600 dark:text-slate-400">PDF, DOCX</span>
            </p>
          </div>
        </div>
      </div>

      {/* Loading Spinner */}
      {loading && (
        <div className="flex items-center justify-center space-x-3 p-5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50 rounded-xl text-blue-700 dark:text-blue-300 shadow-sm animate-pulse">
          <svg
            className="animate-spin h-6 w-6 text-blue-600 dark:text-blue-400"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">{loadingMessage || 'Analyzing resume...'}</span>
            <span className="text-xs text-blue-500 dark:text-blue-400">Processing <span className="font-medium">{fileName}</span></span>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="flex items-center justify-between p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 rounded-lg text-red-700 dark:text-red-300">
          <div className="flex items-start space-x-3 flex-1">
            <svg
              className="w-5 h-5 text-red-500 shrink-0 mt-0.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <div className="flex-1 text-sm font-medium">{error}</div>
          </div>
          {extractedText && (
            <button
              onClick={handleRetryAIFeedback}
              disabled={loading}
              className="ml-3 px-3 py-1.5 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {/* Extracted Text Output Area */}
      {extractedText && (
        <div className="space-y-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Extracted Content: <span className="font-normal text-slate-500">{fileName}</span>
              </h3>
            </div>
            <button
              onClick={handleReset}
              className="text-xs text-slate-500 hover:text-red-600 dark:hover:text-red-400 font-medium transition-colors"
            >
              Clear
            </button>
          </div>

          <pre className="max-h-60 overflow-y-auto p-4 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed rounded-lg whitespace-pre-wrap break-words">
            {extractedText}
          </pre>
        </div>
      )}

      {/* Job Description Matcher Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>Job Description Matcher</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 font-medium">
              Gemini AI
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Paste a target job description below to compare with your uploaded resume for match score, skill coverage, and tailoring advice.
          </p>
        </div>

        <div className="space-y-3">
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the target job description here (e.g. key responsibilities, required skills, tools, qualifications)..."
            rows={5}
            className="w-full p-3.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-600 resize-y"
          />

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {jobDescription.trim() ? `${jobDescription.trim().split(/\s+/).length} words entered` : 'Ready to compare'}
            </span>
            <button
              onClick={handleCompareJD}
              disabled={jdLoading || !extractedText}
              className={`px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 transition-all shadow-sm ${
                jdLoading || !extractedText
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white cursor-pointer shadow-blue-500/20'
              }`}
            >
              {jdLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Analyzing Match...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>Compare</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* JD Matching Error */}
        {jdError && (
          <div className="flex items-center justify-between p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 rounded-lg text-red-700 dark:text-red-300 text-xs font-medium">
            <div className="flex items-start space-x-3 flex-1">
              <svg className="w-4 h-4 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>{jdError}</div>
            </div>
            {extractedText && (
              <button
                onClick={handleCompareJD}
                disabled={jdLoading}
                className="ml-3 px-3 py-1.5 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* JD Match Results Display */}
        {jdMatch && !jdMatch.error && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-6">
            {/* Match Score Display */}
            <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex flex-col items-center justify-center shrink-0">
                <div
                  className={`w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center shadow-inner ${
                    (jdMatch.matchScore || 0) >= 75
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : (jdMatch.matchScore || 0) >= 50
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                      : 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                  }`}
                >
                  <span className="text-3xl font-black">{jdMatch.matchScore ?? 0}%</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider">Match</span>
                </div>
              </div>

              <div className="space-y-1 text-center sm:text-left">
                <h4 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  {(jdMatch.matchScore || 0) >= 75
                    ? 'Strong Match!'
                    : (jdMatch.matchScore || 0) >= 50
                    ? 'Moderate Match'
                    : 'Low Match - Action Needed'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Your resume has a match score of <span className="font-bold">{jdMatch.matchScore}%</span> against the provided job description requirements and key skills.
                </p>
              </div>
            </div>

            {/* Skills Comparison: Matched vs Missing Tags */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Matched Skills Tags */}
              <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 space-y-3">
                <h4 className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center justify-between">
                  <span>✓ Matched Skills</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-bold">
                    {jdMatch.matchedSkills?.length || 0}
                  </span>
                </h4>
                {jdMatch.matchedSkills && jdMatch.matchedSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {jdMatch.matchedSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300/60 dark:border-emerald-700/60"
                      >
                        <svg className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{skill}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No matched skills identified.</p>
                )}
              </div>

              {/* Missing Skills Tags */}
              <div className="p-4 rounded-xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/40 space-y-3">
                <h4 className="text-xs font-semibold text-rose-800 dark:text-rose-300 uppercase tracking-wider flex items-center justify-between">
                  <span>! Missing Skills</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 font-bold">
                    {jdMatch.missingSkills?.length || 0}
                  </span>
                </h4>
                {jdMatch.missingSkills && jdMatch.missingSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {jdMatch.missingSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 border border-rose-300/60 dark:border-rose-700/60"
                      >
                        <svg className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <span>{skill}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No critical missing skills detected!</p>
                )}
              </div>
            </div>

            {/* Tailoring Tips List */}
            {jdMatch.tailoringTips && jdMatch.tailoringTips.length > 0 && (
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 space-y-3">
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <span>💡 Tailoring Tips</span>
                </h4>
                <ul className="space-y-2.5">
                  {jdMatch.tailoringTips.map((tip, idx) => (
                    <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed">
                      <span className="p-1 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-bold shrink-0 text-[10px]">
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
      </div>

      {/* Combined Analysis Report Card */}
      {report && (
        <div className="space-y-6">
          {/* Rule-Based Results Section */}
          {report.ruleBased && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <span>Quantitative Rule Metrics</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-medium">
                      Rule-Based
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Automated structural evaluation of word counts, bullets, contact info, and sections.
                  </p>
                </div>
              </div>

              {/* Quick Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Word Count</span>
                  <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
                    {report.ruleBased.wordCount}
                  </p>
                  <span className="text-[11px] text-slate-400">
                    {report.ruleBased.wordCount >= 400 && report.ruleBased.wordCount <= 800 ? 'Good length (400-800 words)' : 'Ideal length is ~400-800 words'}
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Bullets</span>
                  <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
                    {report.ruleBased.totalBullets}
                  </p>
                  <span className="text-[11px] text-slate-400">Detected bullet symbols</span>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Quantified Bullets</span>
                  <div className="flex items-baseline space-x-2">
                    <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      {report.ruleBased.quantifiedBullets}
                    </p>
                    <span className="text-xs text-slate-500">/ {report.ruleBased.totalBullets}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">Bullets with metrics/numbers</span>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Weak Phrases</span>
                  <p className={`text-2xl font-extrabold ${report.ruleBased.weakVerbCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {report.ruleBased.weakVerbCount}
                  </p>
                  <span className="text-[11px] text-slate-400">
                    {report.ruleBased.weakVerbCount === 0 ? 'No weak phrases found!' : 'Replace with action verbs'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Gemini AI Qualitative Section */}
          {report.aiFeedback && !report.aiFeedback.error && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <span>Gemini AI Qualitative Analysis</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 font-medium">
                      Gemini API
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    AI evaluation of clarity, ATS compatibility, tone, and bullet rewrites.
                  </p>
                </div>
              </div>

              {/* AI Scores Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-800/40 text-center space-y-1">
                  <span className="text-xs font-medium text-purple-700 dark:text-purple-300">Clarity Score</span>
                  <p className="text-3xl font-black text-purple-800 dark:text-purple-200">
                    {report.aiFeedback.clarityScore} <span className="text-lg font-normal text-purple-500">/ 10</span>
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/40 text-center space-y-1">
                  <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">ATS Score</span>
                  <p className="text-3xl font-black text-indigo-800 dark:text-indigo-200">
                    {report.aiFeedback.atsScore} <span className="text-lg font-normal text-indigo-500">/ 10</span>
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 text-center space-y-1">
                  <span className="text-xs font-medium text-blue-700 dark:text-blue-300">Impact vs. Duties</span>
                  <p className="text-base font-bold text-blue-800 dark:text-blue-200 mt-2">
                    {report.aiFeedback.impactVsDutiesRatio}
                  </p>
                </div>
              </div>

              {/* Tone Feedback */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60 space-y-1">
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Tone & Style Feedback</h4>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{report.aiFeedback.toneFeedback}</p>
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Strengths */}
                <div className="p-4 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 space-y-3">
                  <h4 className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span>✓ Top Strengths</span>
                  </h4>
                  <ul className="space-y-2">
                    {report.aiFeedback.topStrengths?.map((item, idx) => (
                      <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                        <span className="text-emerald-500 shrink-0">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Weaknesses */}
                <div className="p-4 rounded-lg bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 space-y-3">
                  <h4 className="text-xs font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span>! Top Areas for Improvement</span>
                  </h4>
                  <ul className="space-y-2">
                    {report.aiFeedback.topWeaknesses?.map((item, idx) => (
                      <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                        <span className="text-amber-500 shrink-0">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Rewrite Suggestions */}
              {report.aiFeedback.rewriteSuggestions?.length > 0 && (
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    AI Bullet Rewrite Suggestions
                  </h4>
                  <div className="space-y-3">
                    {report.aiFeedback.rewriteSuggestions.map((sug, idx) => (
                      <div key={idx} className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                        <div className="flex items-start gap-2 text-red-600 dark:text-red-400">
                          <span className="font-semibold shrink-0">Original:</span>
                          <span className="line-through">{sug.original}</span>
                        </div>
                        <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-400 font-medium">
                          <span className="font-semibold shrink-0">Improved:</span>
                          <span>{sug.improved}</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 italic pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                          <span className="font-semibold not-italic">Reason:</span> {sug.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AI Error Fallback if AI call failed */}
          {report.aiFeedback?.error && (
            <div className="flex items-center justify-between p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl text-amber-800 dark:text-amber-200 text-xs">
              <div className="flex-1">
                <span className="font-bold block mb-1">AI Evaluation Note:</span>
                {report.aiFeedback.message || 'Could not fetch AI feedback.'}
              </div>
              {extractedText && (
                <button
                  onClick={handleRetryAIFeedback}
                  disabled={loading}
                  className="ml-4 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-semibold rounded-lg shadow-sm transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>Retry AI Analysis</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

