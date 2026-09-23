import { useState } from 'react';
import { exportToPdf, exportToDoc, exportToTxt, exportToLatex, exportToLatexPdf } from '../utils/exportResume';
import { parseResumeStructure } from '../utils/resumeParser';
import { canonicalResumeToLegacyStructure, canonicalResumeToText } from '../models/canonicalCompatibility';
import ResumeEditor from './resume-editor/ResumeEditor';
import BorderGlow from './BorderGlow';

/**
 * Live Preview Panel for the Improved Resume Draft.
 * Displays real-time draft progress, formatted draft preview, and export controls.
 */
export default function ImprovedDraftPreview({
  draftText = '',
  canonicalResume = null,
  onUpdateCanonicalResume,
  totalSuggestions = 0,
  appliedCount = 0,
  onResetDraft,
  fileName = ''
}) {
  const [exportError, setExportError] = useState('');
  const [isGeneratingAts, setIsGeneratingAts] = useState(false);
  const [activeTab, setActiveTab] = useState('formatted'); // 'formatted' | 'editor' | 'raw'
  const [copiedAll, setCopiedAll] = useState(false);

  // Derive structured representation directly from canonicalResume if available
  const parsedResume = canonicalResume
    ? canonicalResumeToLegacyStructure(canonicalResume)
    : parseResumeStructure(draftText, fileName);

  const displayPlainText = canonicalResume
    ? canonicalResumeToText(canonicalResume)
    : draftText;

  const handleExportPdf = async () => {
    setExportError('');
    const source = canonicalResume || draftText;
    const res = await exportToPdf(source, 'improved-resume.pdf');
    if (!res || !res.success) {
      setExportError(res?.error || 'Failed to trigger PDF export.');
    }
  };

  const handleExportAtsPdf = async () => {
    if (isGeneratingAts) return;
    setExportError('');
    setIsGeneratingAts(true);
    try {
      const source = canonicalResume || draftText;
      const res = await exportToLatexPdf(source, 'improved-resume-ats.pdf');
      if (!res || !res.success) {
        setExportError(res?.error || 'Failed to generate ATS PDF. Your LaTeX source is still available to download.');
      }
    } catch (err) { // eslint-disable-line no-unused-vars
      setExportError('Failed to generate ATS PDF. Your LaTeX source is still available to download.');
    } finally {
      setIsGeneratingAts(false);
    }
  };

  const handleExportLatex = () => {
    setExportError('');
    const source = canonicalResume || draftText;
    const res = exportToLatex(source, 'improved-resume.tex');
    if (!res.success) {
      setExportError(res.error || 'Failed to download LaTeX file.');
    }
  };

  const handleExportDoc = () => {
    setExportError('');
    const res = exportToDoc(displayPlainText, 'improved-resume.doc');
    if (!res.success) {
      setExportError(res.error || 'Failed to download DOC file.');
    }
  };

  const handleExportTxt = () => {
    setExportError('');
    const res = exportToTxt(displayPlainText, 'improved-resume.txt');
    if (!res.success) {
      setExportError(res.error || 'Failed to download TXT file.');
    }
  };

  const handleCopyAll = () => {
    navigator.clipboard.writeText(displayPlainText);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  return (
    <div className="space-y-6 pt-4" id="improved-draft-preview">
      <BorderGlow borderRadius={16} className="p-6 sm:p-8 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e6e6e6] dark:border-[#27272a] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a] animate-pulse"></span>
              <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">
                Live Improved Resume Draft
              </h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f0fdf4] dark:bg-[#14532d]/30 text-[#166534] dark:text-[#4ade80] font-semibold border border-[#bbf7d0] dark:border-[#15803d]/40">
                Client-Side Only
              </span>
            </div>
            <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
              Real-time interactive preview of your resume with accepted AI bullet rewrites applied.
            </p>
          </div>

          {/* Applied Counter Pill & Reset Button */}
          <div className="flex items-center space-x-3 shrink-0">
            <span className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] bg-[#f6f5f4] dark:bg-[#27272a] px-3.5 py-1.5 rounded-full border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center gap-1.5 shadow-notion-soft">
              <span className="w-2 h-2 rounded-full bg-[#16a34a]"></span>
              <span>
                {appliedCount} of {totalSuggestions} suggestions applied
              </span>
            </span>

            {appliedCount > 0 && (
              <button
                onClick={onResetDraft}
                className="text-xs text-[#615d59] dark:text-[#a1a1aa] hover:text-[#dc2626] dark:hover:text-[#f87171] font-medium transition-colors cursor-pointer"
              >
                Reset Draft
              </button>
            )}
          </div>
        </div>

        {/* View Toggle Tabs & Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center bg-[#f6f5f4] dark:bg-[#09090b] p-1 rounded-lg border border-[#e6e6e6] dark:border-[#27272a]">
            <button
              onClick={() => setActiveTab('formatted')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeTab === 'formatted'
                  ? 'bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] shadow-notion-soft'
                  : 'text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              Formatted Document
            </button>
            {canonicalResume && (
              <button
                onClick={() => setActiveTab('editor')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${
                  activeTab === 'editor'
                    ? 'bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] shadow-notion-soft'
                    : 'text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]"></span>
                <span>Structured Editor</span>
              </button>
            )}
            <button
              onClick={() => setActiveTab('raw')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeTab === 'raw'
                  ? 'bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] shadow-notion-soft'
                  : 'text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              Plain Text
            </button>
          </div>

          <button
            onClick={handleCopyAll}
            className="px-3.5 py-1.5 rounded-md bg-[#f6f5f4] dark:bg-[#27272a] hover:bg-[#e4e4e7] dark:hover:bg-[#3f3f46] text-[#000000] dark:text-[#ffffff] text-xs font-medium border border-[#e6e6e6] dark:border-[#3f3f46] transition-all flex items-center gap-1.5 cursor-pointer"
          >
            {copiedAll ? (
              <>
                <svg className="w-3.5 h-3.5 text-[#16a34a]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <span>Copied Full Draft!</span>
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span>Copy Full Text</span>
              </>
            )}
          </button>
        </div>

        {/* Live Draft Content Container */}
        <div className="bg-[#ffffff] dark:bg-[#09090b] rounded-xl border border-[#e6e6e6] dark:border-[#27272a] p-6 max-h-[600px] overflow-y-auto shadow-notion-soft font-sans text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] leading-relaxed selection:bg-[#e4e4e7] dark:selection:bg-[#27272a]">
          {activeTab === 'editor' ? (
            <ResumeEditor
              canonicalResume={canonicalResume}
              onUpdateResume={onUpdateCanonicalResume}
            />
          ) : activeTab === 'formatted' ? (
            <div className="space-y-6 text-[#31302e] dark:text-[#e4e4e7] p-1">
              {/* Candidate Name Header */}
              <div className="border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#000000] dark:text-[#ffffff] font-heading-2">
                  {parsedResume.name}
                </h2>
                {parsedResume.contactItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-2 text-xs text-[#615d59] dark:text-[#a1a1aa] font-medium leading-normal">
                    {parsedResume.contactItems.map((item, idx) => (
                      <span key={idx} className="inline-flex items-center gap-2">
                        {idx > 0 && <span className="text-[#a1a1aa] dark:text-[#52525b] select-none">•</span>}
                        <span>{item}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Resume Sections */}
              {parsedResume.sections.map((sec, sIdx) => (
                <div key={sIdx} className="space-y-2.5 pt-1">
                  <h3 className="font-heading-3 text-xs sm:text-sm font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider border-b border-[#e6e6e6] dark:border-[#27272a] pb-1.5 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#000000] dark:bg-[#ffffff]"></span>
                    <span>{sec.title}</span>
                  </h3>

                  <div className="space-y-2 pl-1">
                    {sec.items.map((item, iIdx) => {
                      if (item.type === 'subheading') {
                        return (
                          <h4 key={iIdx} className="font-bold text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] mt-3 mb-1">
                            {item.text}
                          </h4>
                        );
                      }

                      if (item.type === 'bullet') {
                        return (
                          <div key={iIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#31302e] dark:text-[#e4e4e7] pl-2 leading-relaxed">
                            <span className="text-[#000000] dark:text-[#ffffff] font-bold select-none mt-0.5">•</span>
                            <span>{item.text}</span>
                          </div>
                        );
                      }

                      return (
                        <p key={iIdx} className="text-xs sm:text-sm text-[#31302e] dark:text-[#e4e4e7] leading-relaxed my-1">
                          {item.text}
                        </p>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="font-mono whitespace-pre-wrap text-xs text-[#31302e] dark:text-[#e4e4e7] leading-relaxed p-1">{displayPlainText}</div>
          )}
        </div>


        {/* Export Exception / Warning Banner */}
        {exportError && (
          <div className="p-4 bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 rounded-xl text-[#991b1b] dark:text-[#f87171] text-xs font-medium flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0 text-[#dc2626]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{exportError}</span>
            </div>
            <button
              onClick={() => setExportError('')}
              className="text-xs text-[#991b1b] dark:text-[#f87171] hover:underline font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Export Buttons Row */}
        <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#27272a] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
                Export Options
              </h4>
              <p className="text-[11px] text-[#615d59] dark:text-[#a1a1aa]">
                Select the format tailored to your target application channel.
              </p>
            </div>
            <div className="text-[11px] text-[#a39e98] dark:text-[#71717a] italic">
              All exports generated client-side from your canonical resume
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Primary CTA: Polished Visual PDF */}
            <button
              onClick={handleExportPdf}
              aria-label="Download polished visual PDF powered by pdfcn"
              title="Polished vector PDF with modern visual typography and balanced hierarchy"
              className="px-4 py-2 rounded-full bg-[#000000] dark:bg-[#ffffff] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-[#ffffff] dark:text-[#000000] font-medium text-xs shadow-notion-soft transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Visual PDF</span>
            </button>

            {/* ATS CTA: Jake ATS-Oriented PDF */}
            <button
              onClick={handleExportAtsPdf}
              disabled={isGeneratingAts}
              aria-label="Download ATS-oriented PDF using Jake Resume layout"
              title="Strict single-column layout optimized for machine parsers and high text extractability"
              className={`px-4 py-2 rounded-full font-medium text-xs border shadow-notion-soft transition-all flex items-center gap-2 ${
                isGeneratingAts
                  ? 'bg-[#f4f4f5] dark:bg-[#27272a] text-[#a1a1aa] border-[#d4d4d8] dark:border-[#3f3f46] cursor-not-allowed'
                  : 'bg-transparent hover:bg-[#f6f5f4] dark:hover:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border-[#e6e6e6] dark:border-[#3f3f46] cursor-pointer'
              }`}
            >
              {isGeneratingAts ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin text-[#16a34a]" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Generating ATS PDF...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-[#16a34a]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>ATS-Oriented PDF</span>
                </>
              )}
            </button>

            {/* LaTeX Source */}
            <button
              onClick={handleExportLatex}
              aria-label="Download ATS-oriented Jake Resume LaTeX source"
              title="Plain LaTeX .tex source code ready for compilation in Overleaf"
              className="px-4 py-2 rounded-full bg-transparent hover:bg-[#f6f5f4] dark:hover:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-medium text-xs border border-[#e6e6e6] dark:border-[#3f3f46] shadow-notion-soft transition-all flex items-center gap-2 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 text-[#6366f1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
              <span>LaTeX Source (.tex)</span>
            </button>

            {/* Word DOC Export */}
            <button
              onClick={handleExportDoc}
              aria-label="Download Microsoft Word DOC format"
              title="Plain Microsoft Word format (.doc)"
              className="px-4 py-2 rounded-full bg-transparent hover:bg-[#f6f5f4] dark:hover:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-medium text-xs border border-[#e6e6e6] dark:border-[#3f3f46] shadow-notion-soft transition-all flex items-center gap-2 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 text-[#2563eb]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Word (.doc)</span>
            </button>

            {/* Plain TXT Export */}
            <button
              onClick={handleExportTxt}
              aria-label="Download plain text TXT format"
              title="Clean UTF-8 plain text file (.txt)"
              className="px-4 py-2 rounded-full bg-transparent hover:bg-[#f6f5f4] dark:hover:bg-[#27272a] text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff] font-medium text-xs border border-[#e6e6e6] dark:border-[#3f3f46] transition-all flex items-center gap-2 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
              </svg>
              <span>Plain Text (.txt)</span>
            </button>
          </div>
        </div>
      </BorderGlow>
    </div>
  );
}
