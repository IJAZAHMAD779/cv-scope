/**
 * Jake LaTeX Compatibility Renderer (ATS PDF Renderer)
 * 
 * IMPORTANT ARCHITECTURAL DISTINCTION:
 * This module is NOT a general-purpose LaTeX or TeX compiler.
 * It is a specialized, client-side compatibility renderer designed specifically
 * for the Jake's Resume LaTeX template subset.
 * 
 * Pipeline:
 *   Jake-style .tex source
 *         ↓
 *   Jake-specific AST parser (parseJakeLatex)
 *         ↓
 *   JakeAtsPdfDocument (Jake-structured single-column ATS layout)
 *         ↓
 *   Takumi (Client-side WASM vector PDF engine)
 *         ↓
 *   ATS-oriented PDF bytes (%PDF-)
 * 
 * Supported Jake LaTeX Constructs:
 * - Document boundaries: \documentclass, \begin{document}, \end{document}
 * - Header & Contact: \begin{center} ... \end{center}, \textbf{<Name>}, \href{url}{label}, $|$ delimiters
 * - Section Headings: \section{...}, \section{\scshape \underline{...}}
 * - Subheading blocks: \resumeSubheading{arg1}{arg2}{arg3}{arg4} (Role, Dates, Company, Location)
 * - Project blocks: \resumeProjectHeading{arg1}{arg2} (Project & Tech, Dates)
 * - Bullet lists: \resumeItemListStart ... \resumeItemListEnd, \resumeItem{...}
 * - Skill groups: \textbf{Category}{: Items...}
 * - Typographic styling: \textbf{...}, \textit{...}, \underline{...}, \emph{...}, \scshape, \small, \large, \Huge
 * - Standard Jake escaped entities: \&, \%, \$, \_, \{, \}, \#, \textasciitilde{}, \textasciicircum{}, \textbackslash{}, --, ---
 * 
 * Behavior on Unsupported / Arbitrary LaTeX:
 * - Unknown inline macros (e.g. \customMacro{content}): Safely unwraps/degrades to inner text 'content'
 *   without executing TeX macro expansion.
 * - Unsupported environments (e.g. \begin{tikzpicture}, \begin{matrix}): Ignored by the Jake layout builder;
 *   not evaluated as vector drawings or math grids.
 * - Unsupported packages (\usepackage{...}): Ignored during parsing; no external TeX packages or .sty files loaded.
 * - Raw math mode ($...$): Treated as plain text without invoking a TeX formula layout engine.
 * - Malformed input: Clear, sanitized semantic errors are returned without crashing or exposing raw stack traces.
 */

import React from 'react';
import { render } from 'takumi-pdf';
import JakeAtsPdfDocument from './JakeAtsPdfDocument.jsx';

/**
 * Unescapes LaTeX special entities back to clean plain-text characters for the PDF text layer.
 * Also safely unwraps unknown/unsupported command wrappers (e.g. \customCommand{text} -> text).
 * 
 * @param {string} str - LaTeX escaped or formatted string
 * @returns {string} Clean plain-text representation
 */
export function unescapeLatexText(str) {
  if (!str) return '';
  let res = String(str);

  // 1. Convert standard macro-terminated symbols first
  res = res
    .replace(/\\textbackslash\{\}/g, '\\')
    .replace(/\\textasciitilde\{\}/g, '~')
    .replace(/\\textasciicircum\{\}/g, '^')
    .replace(/\\textless\{\}/g, '<')
    .replace(/\\textgreater\{\}/g, '>');

  // 2. Strip nested standard typographic wrappers: \underline{...}, \textbf{...}, \textit{...}, \emph{...}
  let prev;
  do {
    prev = res;
    res = res
      .replace(/\\underline\{([^{}]*)\}/g, '$1')
      .replace(/\\textbf\{([^{}]*)\}/g, '$1')
      .replace(/\\textit\{([^{}]*)\}/g, '$1')
      .replace(/\\emph\{([^{}]*)\}/g, '$1');
  } while (res !== prev);

  // 3. Safely unwrap arbitrary unknown command wrappers with content \macroName{inner} -> inner
  do {
    prev = res;
    res = res.replace(/\\[a-zA-Z]+(?:\*|\b)\s*\{([^{}]+)\}/g, '$1');
  } while (res !== prev);

  return res
    // 4. Typographical dashes
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    // 5. Macro wrappers and whitespace commands
    .replace(/\\scshape\s*/g, '')
    .replace(/\\Huge\s*/g, '')
    .replace(/\\large\s*/g, '')
    .replace(/\\small\s*/g, '')
    .replace(/\\vspace\{[^}]+\}/g, '')
    .replace(/\\(?:relax|noindent|centering|raggedright|raggedleft)\s*/g, '')
    // 6. Escaped symbols
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\\\\$/g, '$')
    .replace(/\\\$/g, '$')
    .replace(/\\#/g, '#')
    .replace(/\\_/g, '_')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}')
    .trim();
}

/**
 * Extracts balanced curly brace arguments from a LaTeX string starting at a given index.
 * Example: for "\resumeSubheading{arg1}{arg2}{arg3}{arg4}", returns ['arg1', 'arg2', 'arg3', 'arg4']
 */
function extractBraceArguments(str, startIndex, expectedCount = 1) {
  const args = [];
  let curr = startIndex;
  const len = str.length;

  for (let i = 0; i < expectedCount; i++) {
    // Advance to the opening brace '{'
    while (curr < len && str[curr] !== '{') {
      curr++;
    }
    if (curr >= len) break;

    curr++; // skip '{'
    let depth = 1;
    let argContent = '';

    while (curr < len && depth > 0) {
      if (str[curr] === '{' && (curr === 0 || str[curr - 1] !== '\\')) {
        depth++;
        argContent += str[curr];
      } else if (str[curr] === '}' && (curr === 0 || str[curr - 1] !== '\\')) {
        depth--;
        if (depth > 0) {
          argContent += str[curr];
        }
      } else {
        argContent += str[curr];
      }
      curr++;
    }

    args.push(argContent.trim());
  }

  return { args, nextIndex: curr };
}

/**
 * Parses Jake's Resume LaTeX source code into a structured semantic AST.
 * Specifically targets the Jake resume macro structure.
 * 
 * @param {string} latexSource - Raw LaTeX source code
 * @returns {Object} Parsed Jake resume AST
 */
export function parseJakeLatex(latexSource) {
  if (typeof latexSource !== 'string' || !latexSource.trim()) {
    throw new Error('Jake LaTeX renderer error: Empty or invalid LaTeX source provided.');
  }

  // Validate basic LaTeX document boundaries
  if (!latexSource.includes('\\documentclass')) {
    throw new Error('Jake LaTeX renderer error: Missing \\documentclass declaration.');
  }
  if (!latexSource.includes('\\begin{document}') || !latexSource.includes('\\end{document}')) {
    throw new Error('Jake LaTeX renderer error: Document must contain \\begin{document} and \\end{document}.');
  }

  const docStart = latexSource.indexOf('\\begin{document}');
  const docEnd = latexSource.indexOf('\\end{document}');
  const bodyText = latexSource.substring(docStart + '\\begin{document}'.length, docEnd);

  // 1. Parse Header (\begin{center} ... \end{center})
  let name = '';
  const contactItems = [];

  const centerMatch = bodyText.match(/\\begin\{center\}([\s\S]*?)\\end\{center\}/);
  if (centerMatch) {
    const centerContent = centerMatch[1];

    // Name: \textbf{\Huge \scshape Name} or \textbf{\scshape Name}
    const nameMatch = centerContent.match(/\\textbf\{[^}]*\\scshape\s*([^}]+)\}/i) ||
                      centerContent.match(/\\textbf\{([^}]+)\}/i);
    if (nameMatch) {
      name = unescapeLatexText(nameMatch[1]);
    }

    // Contact line: elements separated by $|$ or ~$|$~
    const lines = centerContent.split('\\\\').map(l => l.trim()).filter(Boolean);
    const contactLineRaw = lines.find(l => l.includes('$|$') || l.includes('\\href') || l.includes('@'));

    if (contactLineRaw) {
      const cleanedLine = contactLineRaw.replace(/^\\small\s*/, '').replace(/\\vspace\{[^}]+\}/g, '');
      const rawParts = cleanedLine.split(/\$\|\$|~\$\|~\s*/);

      rawParts.forEach(part => {
        const trimmed = part.trim();
        if (!trimmed) return;

        // Check if part contains a \href
        const hrefIdx = trimmed.indexOf('\\href');
        if (hrefIdx !== -1) {
          const { args } = extractBraceArguments(trimmed, hrefIdx + '\\href'.length, 2);
          const url = (args[0] || '').replace(/\\/g, '');
          const display = unescapeLatexText(args[1] || args[0]);
          contactItems.push({ text: display, url });
        } else {
          contactItems.push({ text: unescapeLatexText(trimmed) });
        }
      });
    }
  }

  // 2. Parse Sections: Split body by \section{...}
  const sections = [];
  const sectionRegex = /\\section\{([^}]+)\}/g;
  let match;
  const sectionIndices = [];

  while ((match = sectionRegex.exec(bodyText)) !== null) {
    sectionIndices.push({
      title: unescapeLatexText(match[1]),
      startIndex: match.index + match[0].length
    });
  }

  for (let s = 0; s < sectionIndices.length; s++) {
    const currentSec = sectionIndices[s];

    // Slice section content accurately up to the next \section
    const secEndIndex = (s + 1 < sectionIndices.length)
      ? bodyText.indexOf('\\section{', currentSec.startIndex)
      : bodyText.length;

    const secContent = bodyText.substring(currentSec.startIndex, secEndIndex);
    const parsedEntries = parseSectionContent(secContent);

    sections.push({
      title: currentSec.title,
      entries: parsedEntries
    });
  }

  return {
    name: name || 'Candidate',
    contactItems,
    sections
  };
}

/**
 * Parses entries inside a Jake resume section block.
 */
function parseSectionContent(content) {
  const entries = [];
  let index = 0;
  const len = content.length;

  while (index < len) {
    const remaining = content.slice(index);
    const subheadingMatchIndex = remaining.indexOf('\\resumeSubheading');
    const projectMatchIndex = remaining.indexOf('\\resumeProjectHeading');

    // 1. If subheading is next
    if (subheadingMatchIndex !== -1 && (projectMatchIndex === -1 || subheadingMatchIndex < projectMatchIndex)) {
      const absSubheadingIndex = index + subheadingMatchIndex;
      const { args, nextIndex } = extractBraceArguments(content, absSubheadingIndex + '\\resumeSubheading'.length, 4);
      index = nextIndex;

      // Check for attached \resumeItemListStart ... \resumeItemListEnd before next subheading/project
      const bullets = [];
      const itemStart = content.indexOf('\\resumeItemListStart', index);
      const nextSub = content.indexOf('\\resumeSubheading', index);
      const nextProj = content.indexOf('\\resumeProjectHeading', index);

      const boundary = Math.min(
        nextSub === -1 ? Infinity : nextSub,
        nextProj === -1 ? Infinity : nextProj
      );

      if (itemStart !== -1 && itemStart < boundary) {
        const itemEnd = content.indexOf('\\resumeItemListEnd', itemStart);
        if (itemEnd !== -1) {
          const listText = content.substring(itemStart + '\\resumeItemListStart'.length, itemEnd);
          bullets.push(...extractResumeItems(listText));
          index = itemEnd + '\\resumeItemListEnd'.length;
        }
      }

      entries.push({
        type: 'subheading',
        role: unescapeLatexText(args[0]),
        dates: unescapeLatexText(args[1]),
        company: unescapeLatexText(args[2]),
        location: unescapeLatexText(args[3]),
        bullets
      });
      continue;
    }

    // 2. If project heading is next
    if (projectMatchIndex !== -1 && (subheadingMatchIndex === -1 || projectMatchIndex < subheadingMatchIndex)) {
      const absProjIndex = index + projectMatchIndex;
      const { args, nextIndex } = extractBraceArguments(content, absProjIndex + '\\resumeProjectHeading'.length, 2);
      index = nextIndex;

      const rawHeading = args[0] || '';
      const dates = unescapeLatexText(args[1] || '');

      let title;
      let technologies = '';

      if (rawHeading.includes('$|$')) {
        const parts = rawHeading.split('$|$');
        title = unescapeLatexText(parts[0]);
        technologies = unescapeLatexText(parts[1]);
      } else {
        title = unescapeLatexText(rawHeading);
      }

      const bullets = [];
      const itemStart = content.indexOf('\\resumeItemListStart', index);
      const nextSub = content.indexOf('\\resumeSubheading', index);
      const nextProj = content.indexOf('\\resumeProjectHeading', index);

      const boundary = Math.min(
        nextSub === -1 ? Infinity : nextSub,
        nextProj === -1 ? Infinity : nextProj
      );

      if (itemStart !== -1 && itemStart < boundary) {
        const itemEnd = content.indexOf('\\resumeItemListEnd', itemStart);
        if (itemEnd !== -1) {
          const listText = content.substring(itemStart + '\\resumeItemListStart'.length, itemEnd);
          bullets.push(...extractResumeItems(listText));
          index = itemEnd + '\\resumeItemListEnd'.length;
        }
      }

      entries.push({
        type: 'project',
        title,
        technologies,
        dates,
        bullets
      });
      continue;
    }

    // 3. Check for Skills block in remaining slice
    if (remaining.includes('\\textbf{') && remaining.includes('{:')) {
      const skillGroups = [];
      const skillLineRegex = /\\textbf\{([^}]+)\}\{:\s*([^}]+(?:\\\\|\}))/g;
      let skMatch;

      while ((skMatch = skillLineRegex.exec(remaining)) !== null) {
        const category = unescapeLatexText(skMatch[1]);
        const items = unescapeLatexText(skMatch[2].replace(/\\\\$/, '').trim());
        if (category && items) {
          skillGroups.push({ category, items });
        }
      }

      if (skillGroups.length > 0) {
        entries.push({
          type: 'skills',
          groups: skillGroups
        });
        break;
      }
    }

    // 4. Standalone \resumeItem in remaining slice (e.g. Achievements)
    if (remaining.includes('\\resumeItem{')) {
      const bullets = extractResumeItems(remaining);
      if (bullets.length > 0) {
        entries.push({
          type: 'bullets',
          bullets
        });
      }
      break;
    }

    // 5. Standalone \item\small{...} in remaining slice (e.g. Summary)
    const smallMatch = remaining.match(/\\item\\small\{\s*([\s\S]*?)\s*\}/);
    if (smallMatch) {
      entries.push({
        type: 'paragraph',
        text: unescapeLatexText(smallMatch[1])
      });
      break;
    }

    break;
  }

  return entries;
}

/**
 * Extracts text from \resumeItem{...} macros within a block.
 */
function extractResumeItems(text) {
  const items = [];
  let idx = text.indexOf('\\resumeItem{');

  while (idx !== -1) {
    const { args, nextIndex } = extractBraceArguments(text, idx + '\\resumeItem'.length, 1);
    if (args[0]) {
      items.push(unescapeLatexText(args[0]));
    }
    idx = text.indexOf('\\resumeItem{', nextIndex);
  }

  return items;
}

/**
 * Renders Jake's Resume LaTeX source into raw PDF binary bytes (Uint8Array)
 * using client-side Jake compatibility parsing and the Takumi vector engine.
 * 
 * @param {string} latexSource - Raw Jake-style LaTeX source code
 * @param {Object} [options={}] - Render options
 * @returns {Promise<Uint8Array>} Raw PDF binary bytes
 */
export async function renderJakeLatexToPdfBytes(latexSource, options = {}) {
  const ast = parseJakeLatex(latexSource);
  const documentElement = React.createElement(JakeAtsPdfDocument, { ast });

  // Jake's Resume geometry uses 0.5 in margins (36pt)
  const renderOptions = {
    size: options.size || 'letter',
    margin: options.margin || {
      top: 36,
      bottom: 36,
      left: 36,
      right: 36
    },
    uncoveredText: 'placeholder',
    ...options
  };

  return await render(documentElement, renderOptions);
}

/**
 * Renders Jake's Resume LaTeX source into an ATS-oriented PDF and initiates download (in browser)
 * or returns bytes (in headless/test environments).
 * 
 * @param {string} latexSource - Raw Jake LaTeX document string
 * @param {Object} [options={}] - Options (e.g. fileName)
 * @returns {Promise<{ success: boolean, method: string, bytes?: Uint8Array, error?: string }>}
 */
export async function renderJakeLatexToPdf(latexSource, options = {}) {
  try {
    const fileName = options.fileName || 'improved-resume-ats.pdf';
    const pdfBytes = await renderJakeLatexToPdfBytes(latexSource, options);

    // If running in headless / test environment, return bytes without DOM download trigger
    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return {
        success: true,
        method: 'jake-latex',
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
      method: 'jake-latex',
      bytes: pdfBytes
    };
  } catch (err) {
    // Sanitize error: never log or expose raw candidate resume text
    const cleanError = err.message || 'ATS PDF generation failed.';
    return {
      success: false,
      method: 'jake-latex',
      error: `The ATS PDF could not be generated. Your LaTeX source is still available to download. (${cleanError})`
    };
  }
}

/**
 * @deprecated Use renderJakeLatexToPdf. Retained for backward compatibility.
 */
export const compileLatexToPdf = renderJakeLatexToPdf;

/**
 * @deprecated Use renderJakeLatexToPdfBytes. Retained for backward compatibility.
 */
export const compileLatexToPdfBytes = renderJakeLatexToPdfBytes;
