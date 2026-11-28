# The DOCX export

**Download DOCX** writes an editable Word document from the same data as the
PDF preview. It is built in the browser, from the same-origin bundle, and the
resume is never uploaded — the `docx` library is imported as a separate chunk
only when the button is pressed, so nothing about a draft leaves the tab.

## What is in the file

| Part | How it is written |
|---|---|
| Layout | One column, US Letter, 0.6in margins. No tables, no text boxes, no images, no columns |
| Name | Bold, centred, uppercase — matching the PDF header |
| Contact lines | Phone and location on one centred line, email and links on the next; the email is a `mailto:` link |
| Section headings | Word's **Heading 1** style (outline level 0), so the navigation pane and an outline both work. Text is uppercase, as in the PDF |
| Summary | Heading "Objective" plus a paragraph (the PDF uses the same label) |
| Education | One line per entry: bold degree, institution, dates right-aligned with a tab stop. Notes are plain paragraphs, as in the PDF |
| Experience | Bold role with dates right-aligned, then company and location, then a **real bullet list** |
| Skills | One paragraph per group: bold label, then the items joined with commas |
| Projects | Bold (linked) name, then the description |
| Custom sections | Their own Heading 1 and a bullet list, in the position chosen in the editor |
| Links | Word hyperlinks with an `External` relationship, pointing at the same `http`, `https` and `mailto` URLs the PDF uses |

Order is the editor's order: sections follow `sectionOrder`, entries keep their
position inside a section. Blank fields never produce an empty line, and a
section with nothing to show is left out entirely — including an entry that has
no title, subtitle, dates or bullets.

Differences from the PDF, all deliberate: empty entries are skipped instead of
printed as blank rows, and the document uses Calibri 11pt (the PDF uses New
Computer Modern, which Word and LibreOffice may not have installed).

## What is checked by the tests

The tests unzip the generated file and read its Office Open XML, rather than
trusting the code that produced it:

- the package is a zip with `word/document.xml`, `word/styles.xml` and
  `word/numbering.xml`, and every part parses as well-formed XML;
- each section is `<w:pStyle w:val="Heading1"/>`, with `outlineLvl` defined, in
  the stored order;
- bullets are `<w:numPr>` paragraphs backed by a `bullet` numbering definition,
  not "•" characters typed into text;
- links exist as relationships with `TargetMode="External"`, and every target
  is `http:`, `https:` or `mailto:` — a `javascript:` or `data:` URL never
  reaches the file, even when the field holds one;
- control characters that would corrupt the document are removed, so a resume
  pasted from another program stays openable;
- non-English text, emoji and XML-special characters (`&`, `<`, `>`) survive;
- a 20-entry resume keeps every entry, in order;
- no `<w:tbl>`, `<w:txbxContent>`, `<w:drawing>` or `word/media/` part exists.

## What was not verified

- **Opening the file in Microsoft Word, Google Docs or LibreOffice.** No
  word processor is available in this development environment, and the
  Playwright job only downloads the file and inspects its XML. The structure is
  the one those programs document, but "it opens without a repair prompt" is a
  claim that needs a human with Word, Docs and LibreOffice.
- **How the file looks after pagination.** Page breaks, widow/orphan handling and
  the exact position of right-aligned dates are the word processor's decision.
- **Round-tripping.** Editing the DOCX and re-importing it is not supported; the
  app exports only. Import still uses the JSON backup.
- **ATS behaviour.** Real headings, plain bullets and text runs (no tables, no
  images) are the features such systems look for, but **no ATS is guaranteed to
  parse any resume perfectly**, in DOCX or in PDF.

## Retrying a failed export

The writer is fetched on first use. If that fetch fails — offline, a proxy
hiccup, a stale chunk after a redeploy — the app shows what happened and offers
**Try again**, which clears the cached module promise so the chunk is really
requested again rather than replaying the same failure. The resume itself is
untouched either way.
