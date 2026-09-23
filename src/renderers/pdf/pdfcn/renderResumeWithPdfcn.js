/**
 * pdfcn PDF Rendering Engine Utility
 * 
 * Invokes the Takumi WebAssembly rendering engine to transform a
 * PdfcnResumeDocument JSX element into vector PDF bytes and triggers
 * direct client-side download without headless browser dependencies.
 */

import React from 'react';
import { render } from 'takumi-pdf';
import PdfcnResumeDocument from './PdfcnResumeDocument.jsx';

/**
 * Compiles a CanonicalResume or ResumeRenderModel into raw PDF binary bytes (Uint8Array).
 * 
 * @param {Object} resumeOrModel - CanonicalResume or ResumeRenderModel
 * @param {Object} [options={}] - takumi-pdf rendering options
 * @returns {Promise<Uint8Array>} PDF binary bytes
 */
export async function renderResumeToPdfBytes(resumeOrModel, options = {}) {
  const documentElement = React.createElement(PdfcnResumeDocument, { resumeOrModel });

  const renderOptions = {
    size: options.size || 'letter',
    margin: options.margin || {
      top: 36,
      bottom: 36,
      left: 40,
      right: 40
    },
    uncoveredText: options.uncoveredText || 'placeholder',
    ...options
  };

  return await render(documentElement, renderOptions);
}

/**
 * Renders a canonical resume using pdfcn and initiates client-side file download.
 * 
 * @param {Object} resumeOrModel - CanonicalResume or ResumeRenderModel
 * @param {Object} [options={}]
 * @param {string} [options.fileName='improved-resume.pdf']
 * @returns {Promise<{ success: boolean, method: string, bytes?: Uint8Array, error?: string }>}
 */
export async function renderResumeWithPdfcn(resumeOrModel, options = {}) {
  try {
    const fileName = options.fileName || 'improved-resume.pdf';
    const pdfBytes = await renderResumeToPdfBytes(resumeOrModel, options);

    // If running in headless / test environment, return bytes without DOM download trigger
    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return {
        success: true,
        method: 'pdfcn',
        bytes: pdfBytes,
        simulated: true
      };
    }

    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return {
      success: true,
      method: 'pdfcn',
      bytes: pdfBytes
    };
  } catch (err) {
    return {
      success: false,
      method: 'pdfcn',
      error: err.message || 'Failed to render PDF using pdfcn.'
    };
  }
}
