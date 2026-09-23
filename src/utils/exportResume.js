/**
 * Export utilities for downloading the Improved Resume Draft.
 * Supports PDF (via styled print window), DOC (.doc format), and TXT formats.
 * 
 * Supports both CanonicalResume objects and legacy raw draft strings.
 */

import { renderResumeHtml } from '../renderers/resume/renderResumeHtml.js';
import { renderResumePlainText } from '../renderers/resume/renderResumePlainText.js';
import { renderResumeWithPdfcn } from '../renderers/pdf/pdfcn/renderResumeWithPdfcn.js';
import { generateJakeLatex } from '../renderers/latex/jakesResumeRenderer.js';
import { renderJakeLatexToPdf } from '../renderers/latex/jakeLatexPdfRenderer.js';
import { parseToCanonicalResume } from './resumeParser.js';


/**
 * Checks whether the input is a CanonicalResume object.
 */
function isCanonicalResume(input) {
  return Boolean(
    input &&
    typeof input === 'object' &&
    (input.basics !== undefined || input.version !== undefined)
  );
}

/**
 * Cleanly formats plain text resume into HTML paragraphs and lists for document export.
 * Preserved for legacy string-based export compatibility.
 */
function buildFormattedHtmlFromText(resumeText, title = 'Improved Resume') {
  const lines = (resumeText || '').split('\n');
  const bodyHtml = lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '<div style="height: 12px;"></div>';

      // Check if line looks like a header (all caps or short section header)
      const isHeader =
        /^(summary|experience|education|skills|projects|achievements|certifications|work history|professional experience)$/i.test(
          trimmed
        ) ||
        (trimmed.length < 35 && trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed));

      if (isHeader) {
        return `<h2 style="font-size: 14pt; font-weight: bold; text-transform: uppercase; border-bottom: 1px solid #111; padding-bottom: 3px; margin-top: 18px; margin-bottom: 8px; font-family: Arial, sans-serif; color: #111;">${escapeHtml(
          trimmed
        )}</h2>`;
      }

      // Check if bullet point
      const isBullet = /^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219*-]\s*/.test(trimmed);
      if (isBullet) {
        const bulletContent = trimmed.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219*-]\s*/, '');
        return `<li style="margin-bottom: 4px; line-height: 1.45; font-family: Arial, sans-serif; font-size: 10.5pt; color: #222;">${escapeHtml(
          bulletContent
        )}</li>`;
      }

      return `<p style="margin: 4px 0; line-height: 1.45; font-family: Arial, sans-serif; font-size: 10.5pt; color: #222;">${escapeHtml(
        trimmed
      )}</p>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: letter; margin: 0.75in; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; line-height: 1.45; margin: 0; padding: 20px; }
    h1, h2, h3 { color: #000; }
    ul { margin: 4px 0 8px 20px; padding: 0; }
    @media print {
      body { padding: 0; }
      @page { margin: 0.6in; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

function escapeHtml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Triggers browser print PDF dialog.
 * Preserved as robust fallback and for legacy raw draft strings.
 */
export function exportToPdfBrowserPrint(source, fileName = 'improved-resume.pdf') {
  try {
    if (typeof window === 'undefined') {
      return {
        success: false,
        error: 'Browser print window requires a window environment.'
      };
    }

    const printWin = window.open('', '_blank');
    if (!printWin || printWin.closed || typeof printWin.closed === 'undefined') {
      return {
        success: false,
        error: 'Pop-up window was blocked by your browser. Please allow pop-ups for CV Scope or use the DOC / TXT download option.'
      };
    }

    const title = fileName.replace(/\.pdf$/i, '');
    const htmlContent = isCanonicalResume(source)
      ? renderResumeHtml(source, { asDocument: true, title })
      : buildFormattedHtmlFromText(source, title);

    printWin.document.open();
    printWin.document.write(htmlContent);
    printWin.document.close();

    // Trigger print after resources load
    printWin.onload = () => {
      setTimeout(() => {
        try {
          printWin.focus();
          printWin.print();
        } catch (err) {
          console.error('Print trigger error:', err);
        }
      }, 250);
    };

    return { success: true, method: 'browser-print' };
  } catch (err) {
    console.error('PDF export error:', err);
    return {
      success: false,
      error: 'Could not open print window. Please try downloading as DOC or TXT instead.'
    };
  }
}

/**
 * Triggers PDF export.
 * Uses pdfcn as the primary engine for CanonicalResume models with automatic
 * graceful fallback to browser-print on error. Raw draft strings use browser-print.
 */
export async function exportToPdf(source, fileName = 'improved-resume.pdf', options = {}) {
  // If caller specifically requested browser-print or source is string
  if (options.engine === 'browser-print' || !isCanonicalResume(source)) {
    return exportToPdfBrowserPrint(source, fileName);
  }

  // Primary: Attempt high-fidelity pdfcn generation
  try {
    const res = await renderResumeWithPdfcn(source, { fileName, ...options });
    if (res && res.success) {
      return res;
    }
    console.warn('pdfcn PDF export unavailable, falling back to browser-print');
    return exportToPdfBrowserPrint(source, fileName);
  } catch (err) { // eslint-disable-line no-unused-vars
    console.warn('pdfcn PDF export error, falling back to browser-print');
    return exportToPdfBrowserPrint(source, fileName);
  }
}

/**
 * Triggers DOC export (.doc format with Word HTML/XML mime type).
 * Accepts either a CanonicalResume object or raw draft text.
 */
export function exportToDoc(source, fileName = 'improved-resume.doc') {
  try {
    const title = fileName.replace(/\.doc$/i, '');
    const htmlContent = isCanonicalResume(source)
      ? renderResumeHtml(source, { asDocument: false, title })
      : buildFormattedHtmlFromText(source, title);

    const docFile = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><title>${escapeHtml(title)}</title></head>
      <body>${htmlContent}</body>
      </html>
    `;

    // Handle non-browser / headless environments (e.g., automated tests or SSR)
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return { success: true, simulated: true };
    }

    const blob = new Blob(['\ufeff', docFile], {
      type: 'application/msword;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.doc') ? fileName : `${fileName}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { success: true };
  } catch (err) {
    console.error('DOC export error:', err);
    return {
      success: false,
      error: err.message || 'Failed to download DOC file.'
    };
  }
}

/**
 * Direct plain text file download (.txt format).
 * Accepts either a CanonicalResume object or raw draft text.
 */
export function exportToTxt(source, fileName = 'improved-resume.txt') {
  try {
    const textContent = isCanonicalResume(source)
      ? renderResumePlainText(source)
      : (typeof source === 'string' ? source : '');

    // Handle non-browser / headless environments (e.g., automated tests or SSR)
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return { success: true, simulated: true };
    }

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.txt') ? fileName : `${fileName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { success: true };
  } catch (err) {
    console.error('TXT export error:', err);
    return {
      success: false,
      error: err.message || 'Failed to download TXT file.'
    };
  }
}

/**
 * Direct Jake's Resume LaTeX source file download (.tex format).
 * Accepts either a CanonicalResume object or raw draft text.
 */
export function exportToLatex(source, fileName = 'improved-resume.tex', options = {}) {
  try {
    const canonical = isCanonicalResume(source)
      ? source
      : parseToCanonicalResume(typeof source === 'string' ? source : '');

    const latexSource = generateJakeLatex(canonical, options);

    // Handle non-browser / headless environments (e.g., automated tests or SSR)
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return { success: true, simulated: true, latexSource };
    }

    const blob = new Blob([latexSource], { type: 'text/x-tex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.tex') ? fileName : `${fileName}.tex`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { success: true, latexSource };
  } catch (err) {
    console.error('LaTeX export error:', err);
    return {
      success: false,
      error: err.message || 'Failed to download LaTeX file.'
    };
  }
}

/**
 * Renders Jake's Resume LaTeX source into an ATS-oriented PDF and triggers download
 * via the client-side Jake LaTeX compatibility renderer.
 * Accepts either a CanonicalResume object or raw draft text.
 * 
 * @param {Object|string} source - CanonicalResume or raw text
 * @param {string} [fileName='improved-resume-ats.pdf']
 * @param {Object} [options={}]
 * @returns {Promise<{ success: boolean, method: string, bytes?: Uint8Array, error?: string }>}
 */
export async function exportToAtsPdf(source, fileName = 'improved-resume-ats.pdf', options = {}) {
  try {
    const canonical = isCanonicalResume(source)
      ? source
      : parseToCanonicalResume(typeof source === 'string' ? source : '');

    const latexSource = generateJakeLatex(canonical, options);
    return await renderJakeLatexToPdf(latexSource, { fileName, ...options });
  } catch (err) {
    const cleanError = err.message || 'ATS PDF generation failed.';
    return {
      success: false,
      method: 'jake-latex',
      error: `The ATS PDF could not be generated. Your LaTeX source is still available to download. (${cleanError})`
    };
  }
}

/**
 * @deprecated Use exportToAtsPdf. Retained for backward compatibility.
 */
export const exportToLatexPdf = exportToAtsPdf;


