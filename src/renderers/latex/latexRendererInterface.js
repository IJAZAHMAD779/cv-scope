/**
 * LaTeX Renderer Interface & Architecture Boundary
 * 
 * Formal integration boundary for Jake's Resume LaTeX generation and
 * ATS PDF rendering.
 * 
 * Enforces that LaTeX templates and compatibility renderers consume the
 * canonical resume / render model without leaking LaTeX syntax, backslashes,
 * or TeX macros into canonicalResume.js.
 * 
 * Architecture:
 * - Source Generation: Authentic Jake's Resume LaTeX (.tex) generation via jakesResumeRenderer.js.
 * - Compatibility PDF Rendering: Client-side Jake-source ATS rendering via jakeLatexPdfRenderer.js.
 * - True TeX Compilation: Interface preserved for future real TeX engines (e.g. WASM TeXLive / Web2C).
 */

import { generateJakeLatex } from './jakesResumeRenderer.js';
import {
  renderJakeLatexToPdf,
  renderJakeLatexToPdfBytes,
  compileLatexToPdf,
  compileLatexToPdfBytes
} from './jakeLatexPdfRenderer.js';

export const LATEX_TEMPLATES = {
  JAKES_RESUME: 'jakes-resume'
};

/**
 * Interface contract specification for future/base LaTeX renderers (preserved from Batch 2).
 */
export const latexRendererContract = {
  templateName: LATEX_TEMPLATES.JAKES_RESUME,
  isAvailable: false,

  /**
   * Generates raw .tex source code from a canonical resume or render model.
   * 
   * @param {Object} canonicalResume - Canonical resume model
   * @param {Object} [options={}] - Template options
   * @returns {string} Raw LaTeX document string
   */
  generateSource: (canonicalResume, options = {}) => { // eslint-disable-line no-unused-vars
    throw new Error(
      'LaTeX generation is not implemented in Batch 2. Scheduled for Batch 3/4.'
    );
  },

  /**
   * Compiles LaTeX source into PDF buffer/blob.
   * 
   * @param {string} latexSource - Raw LaTeX string
   * @returns {Promise<Blob>} Compiled PDF blob
   */
  compilePdf: async (latexSource) => { // eslint-disable-line no-unused-vars
    throw new Error(
      'LaTeX compilation is not implemented in Batch 2. Scheduled for Batch 3/4.'
    );
  }
};

/**
 * Concrete Jake's Resume ATS LaTeX Renderer.
 * Capability-based interface:
 * - canGenerateSource: true (.tex generation supported)
 * - canRenderPdf: true (client-side Jake compatibility rendering supported)
 * - canCompile: false (full TeX engine compilation is not bundled)
 */
export const jakesLatexRenderer = {
  templateName: LATEX_TEMPLATES.JAKES_RESUME,
  isAvailable: true,
  canGenerateSource: true,
  canRenderPdf: true,
  canCompile: false,

  /**
   * Generates raw .tex source code from a canonical resume or render model.
   * 
   * @param {Object} canonicalResume - Canonical resume model or ResumeRenderModel
   * @param {Object} [options={}] - Template options
   * @returns {string} Raw LaTeX document string
   */
  generateSource: (canonicalResume, options = {}) => {
    return generateJakeLatex(canonicalResume, options);
  },

  /**
   * Client-side Jake LaTeX compatibility renderer (Jake .tex -> JakeAtsPdfDocument -> Takumi vector PDF).
   * 
   * @param {string} latexSource - Raw Jake LaTeX string
   * @param {Object} [options={}] - Render options
   * @returns {Promise<{success: boolean, method: string, bytes?: Uint8Array, error?: string}>}
   */
  renderPdf: async (latexSource, options = {}) => {
    return await renderJakeLatexToPdf(latexSource, options);
  },

  /**
   * Reserved interface for future true TeX compilation engines.
   * A full TeX engine is not bundled; returns deferred status with actionable explanation.
   * 
   * @param {string} latexSource - Raw LaTeX string
   * @param {Object} [options={}] - Compilation options
   * @returns {Promise<{success: boolean, deferred: boolean, error: string}>}
   */
  compilePdf: async (latexSource, options = {}) => { // eslint-disable-line no-unused-vars
    return {
      success: false,
      deferred: true,
      error: 'True TeX engine compilation is not bundled. Use renderPdf for client-side Jake compatibility rendering or open the .tex file in Overleaf/TeX Live.'
    };
  }
};

/**
 * Direct LaTeX source generation helper.
 */
export function generateLatexSource(canonicalResume, options = {}) {
  return generateJakeLatex(canonicalResume, options);
}

export {
  renderJakeLatexToPdf,
  renderJakeLatexToPdfBytes,
  compileLatexToPdf,
  compileLatexToPdfBytes
};
