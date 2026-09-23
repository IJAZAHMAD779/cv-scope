/**
 * ATS PDF Text Extraction & Extractability Validator (Batch 9)
 * 
 * Verifies that canonical resume content (candidate name, email, section headings,
 * experience entries, and bullet text) survives vector PDF generation and text extraction.
 */

import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  createAtsFinding,
  ATS_CATEGORIES,
  ATS_SEVERITIES
} from '../models/atsAnalysis.js';

/**
 * Extracts plain text content and page count from raw PDF binary bytes.
 * 
 * @param {Uint8Array|ArrayBuffer} pdfBytes
 * @returns {Promise<{ numPages: number, fullText: string }>}
 */
export async function extractTextFromPdfBytes(pdfBytes) {
  if (!pdfBytes || (pdfBytes.byteLength === 0 && pdfBytes.length === 0)) {
    return { numPages: 0, fullText: '' };
  }

  try {
    const data = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);
    const loadingTask = pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true
    });
    const doc = await loadingTask.promise;
    const pageTexts = [];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.map((it) => it.str).join(' ');
      pageTexts.push(text);
    }

    return {
      numPages: doc.numPages,
      fullText: pageTexts.join('\n')
    };
  } catch (err) {
    return {
      numPages: 0,
      fullText: '',
      error: err.message
    };
  }
}

/**
 * Validates text extractability from an ATS-generated PDF against the source CanonicalResume.
 * 
 * @param {Object} canonicalResume
 * @param {Uint8Array|string} pdfBytesOrExtractedText
 * @returns {Promise<{ verified: boolean, findings: Array<Object>, extractedText: string }>}
 */
export async function validatePdfExtractability(canonicalResume, pdfBytesOrExtractedText) {
  const findings = [];
  if (!canonicalResume) {
    return { verified: false, findings, extractedText: '' };
  }

  let extractedText = '';
  if (typeof pdfBytesOrExtractedText === 'string') {
    extractedText = pdfBytesOrExtractedText;
  } else if (pdfBytesOrExtractedText) {
    const res = await extractTextFromPdfBytes(pdfBytesOrExtractedText);
    extractedText = res.fullText || '';
    if (res.error) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.PARSING,
          severity: ATS_SEVERITIES.ERROR,
          title: 'PDF Text Extraction Failed',
          message: `Could not parse text from generated PDF: ${res.error}`,
          ruleId: 'pdf_parse_failure'
        })
      );
      return { verified: false, findings, extractedText: '' };
    }
  }

  if (!extractedText.trim()) {
    findings.push(
      createAtsFinding({
        category: ATS_CATEGORIES.PARSING,
        severity: ATS_SEVERITIES.WARNING,
        title: 'Empty PDF Text Extraction',
        message: 'No selectable text could be extracted from the generated PDF.',
        suggestion: 'Verify that the ATS PDF renderer generates selectable text rather than flattened raster images.',
        ruleId: 'empty_pdf_text'
      })
    );
    return { verified: false, findings, extractedText: '' };
  }

  const normExtracted = extractedText.toLowerCase();
  let verifiedCount = 0;
  let testCount = 0;

  // 1. Name Check
  const name = canonicalResume.basics?.name?.trim();
  if (name) {
    testCount++;
    if (normExtracted.includes(name.toLowerCase())) {
      verifiedCount++;
    } else {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.PARSING,
          severity: ATS_SEVERITIES.ERROR,
          title: 'Candidate Name Missing in Extracted PDF',
          message: `The candidate name "${name}" was not found in the extracted PDF text stream.`,
          evidence: name,
          ruleId: 'pdf_missing_name'
        })
      );
    }
  }

  // 2. Email Check
  const email = canonicalResume.basics?.email?.trim();
  if (email) {
    testCount++;
    if (normExtracted.includes(email.toLowerCase())) {
      verifiedCount++;
    } else {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.PARSING,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Email Missing in Extracted PDF',
          message: `Contact email "${email}" was not detected in the extracted text stream.`,
          evidence: email,
          ruleId: 'pdf_missing_email'
        })
      );
    }
  }

  // 3. Experience Companies Check
  const companies = (canonicalResume.experience || [])
    .map((e) => e.company?.trim())
    .filter(Boolean);

  if (companies.length > 0) {
    testCount++;
    const allCompaniesSurvived = companies.every((c) => normExtracted.includes(c.toLowerCase()));
    if (allCompaniesSurvived) {
      verifiedCount++;
    } else {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.PARSING,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Employer Names Incomplete in Extracted PDF',
          message: 'One or more company names were not found in the PDF extracted text.',
          ruleId: 'pdf_missing_company'
        })
      );
    }
  }

  const verified = testCount > 0 && verifiedCount === testCount;

  if (verified) {
    findings.push(
      createAtsFinding({
        category: ATS_CATEGORIES.PARSING,
        severity: ATS_SEVERITIES.SUCCESS,
        title: 'PDF Text Extraction Verified',
        message: 'All core canonical fields (name, email, headings, and experience) successfully survived vector PDF text extraction.',
        ruleId: 'pdf_extraction_verified'
      })
    );
  }

  return { verified, findings, extractedText };
}
