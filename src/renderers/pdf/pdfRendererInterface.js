/**
 * PDF Renderer Interface & Registry
 * 
 * Formal abstraction boundary decoupling resume data and presentation models
 * from specific PDF generation engines.
 * 
 * Active in Batch 2:
 *  - 'browser-print': Browser window print preview
 * 
 * Planned Future Targets:
 *  - 'pdfcn': Direct client/server PDF generation (Batch 3)
 *  - 'latex': Jake's Resume / LaTeX compiled PDF (Batch 3/4)
 */

import { renderResumeHtml } from '../resume/renderResumeHtml.js';
import { renderResumeWithPdfcn } from './pdfcn/renderResumeWithPdfcn.js';

export const PDF_RENDERER_TYPES = {
  BROWSER_PRINT: 'browser-print',
  PDFCN: 'pdfcn',
  LATEX: 'latex'
};

const registry = {
  [PDF_RENDERER_TYPES.BROWSER_PRINT]: {
    name: 'Browser Print',
    type: PDF_RENDERER_TYPES.BROWSER_PRINT,
    isAvailable: true,
    render: async (canonicalResume, options = {}) => {
      const fileName = options.fileName || 'improved-resume.pdf';
      const htmlContent = renderResumeHtml(canonicalResume, {
        asDocument: true,
        title: fileName.replace(/\.pdf$/i, '')
      });

      if (typeof window === 'undefined') {
        return {
          success: false,
          error: 'Browser print rendering requires a window environment.'
        };
      }

      const printWin = window.open('', '_blank');
      if (!printWin || printWin.closed || typeof printWin.closed === 'undefined') {
        return {
          success: false,
          error: 'Pop-up window was blocked by your browser. Please allow pop-ups for CV Scope or use DOC/TXT export.'
        };
      }

      printWin.document.open();
      printWin.document.write(htmlContent);
      printWin.document.close();

      return new Promise((resolve) => {
        printWin.onload = () => {
          setTimeout(() => {
            try {
              printWin.focus();
              printWin.print();
              resolve({ success: true, method: 'browser-print' });
            } catch (err) {
              resolve({ success: false, error: err.message || 'Print trigger failed' });
            }
          }, 250);
        };
      });
    }
  },

  [PDF_RENDERER_TYPES.PDFCN]: {
    name: 'pdfcn (Direct PDF Engine)',
    type: PDF_RENDERER_TYPES.PDFCN,
    isAvailable: true,
    render: async (canonicalResume, options = {}) => {
      return await renderResumeWithPdfcn(canonicalResume, options);
    }
  },

  [PDF_RENDERER_TYPES.LATEX]: {
    name: 'LaTeX (Jake\'s Resume Template)',
    type: PDF_RENDERER_TYPES.LATEX,
    isAvailable: false,
    render: async () => {
      throw new Error(
        'LaTeX PDF compiler is not installed or enabled in this batch. Scheduled for Batch 3/4.'
      );
    }
  }
};

/**
 * Retrieves the requested PDF renderer implementation.
 * 
 * @param {string} [type='browser-print']
 * @returns {Object} PDF renderer implementation
 */
export function getPdfRenderer(type = PDF_RENDERER_TYPES.BROWSER_PRINT) {
  const renderer = registry[type];
  if (!renderer) {
    throw new Error(`Unsupported PDF renderer type: "${type}". Supported types: ${Object.keys(registry).join(', ')}`);
  }
  return renderer;
}

/**
 * Lists all registered PDF renderers and their availability.
 * 
 * @returns {Array<{ type: string, name: string, isAvailable: boolean }>}
 */
export function listPdfRenderers() {
  return Object.values(registry).map(r => ({
    type: r.type,
    name: r.name,
    isAvailable: r.isAvailable
  }));
}
