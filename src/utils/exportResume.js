/**
 * Export utilities for downloading the Improved Resume Draft.
 * Supports PDF (via styled print window), DOC (.doc format), and TXT formats.
 */

/**
 * Cleanly formats plain text resume into HTML paragraphs and lists for document export.
 */
function buildFormattedHtml(resumeText, title = 'Improved Resume') {
  const lines = resumeText.split('\n');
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
      const isBullet = /^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/.test(trimmed);
      if (isBullet) {
        const bulletContent = trimmed.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/, '');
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
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Triggers PDF export via styled browser print dialog.
 * Includes pop-up blocker check and return status.
 */
export function exportToPdf(draftText, fileName = 'improved-resume.pdf') {
  try {
    const printWin = window.open('', '_blank');
    if (!printWin || printWin.closed || typeof printWin.closed === 'undefined') {
      return {
        success: false,
        error: 'Pop-up window was blocked by your browser. Please allow pop-ups for CV Scope or use the DOC / TXT download option.'
      };
    }

    const htmlContent = buildFormattedHtml(draftText, fileName.replace(/\.pdf$/i, ''));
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

    return { success: true };
  } catch (err) {
    console.error('PDF export error:', err);
    return {
      success: false,
      error: 'Could not open print window. Please try downloading as DOC or TXT instead.'
    };
  }
}

/**
 * Triggers DOC export (.doc format with Word HTML/XML mime type).
 * Saved as .doc to prevent MS Word format mismatch warning on open.
 */
export function exportToDoc(draftText, fileName = 'improved-resume.doc') {
  try {
    const htmlContent = buildFormattedHtml(draftText, fileName.replace(/\.doc$/i, ''));
    const docFile = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><title>Resume</title></head>
      <body>${htmlContent}</body>
      </html>
    `;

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
 */
export function exportToTxt(draftText, fileName = 'improved-resume.txt') {
  try {
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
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
