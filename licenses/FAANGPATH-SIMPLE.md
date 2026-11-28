# FAANGPath Simple Template — attribution and changes

The first template in this project is a port of **FAANGPath Simple Template**.

| | |
|---|---|
| Original title | FAANGPath Simple Template |
| Author | FAANGPath (<https://www.faangpath.com>) |
| Original source | <https://www.overleaf.com/latex/templates/faangpath-simple-template/npsfpdqnxmbc> |
| Original files | `resume_faangpath.tex`, `source.tex`, `resume.cls` |
| License | **Creative Commons Attribution 4.0 International (CC BY 4.0)** |
| License text | <https://creativecommons.org/licenses/by/4.0/legalcode> |
| Adapted file | `src/templates/faangpath.typ` |
| Reference rendering | <https://github.com/Elijas/latex-resume-template> (mirror used only to compare layout) |

The Overleaf page states the template is licensed CC BY 4.0. The licence was
checked on 2026-11-27; the mirror repository's README records the same
("Source: overleaf … FAANGPath, License CC BY 4.0").

## What we changed

This is a re-creation of the layout as a Typst program, not a copy of the LaTeX
source. Concretely:

1. **Language and structure.** The LaTeX class and macros were rewritten as a
   single Typst file. The template receives its content as JSON through
   `sys.inputs` instead of LaTeX macros, so the same data can drive other
   templates.
2. **Fonts.** The original loads no fonts and therefore uses LaTeX's Computer
   Modern. This port ships New Computer Modern (see
   `NEW-COMPUTER-MODERN.md`), the same design with an OpenType release.
3. **Contact separator.** The original separates contact items with LaTeX's
   `$\diamond$`. New Computer Modern has no diamond glyph, so a pipe (`|`) is
   used instead. This is a visible difference from the original.
4. **Date ranges.** Written with an en dash (`2016 – 2020`) rather than a plain
   hyphen.
5. **Project entries.** The project name is the clickable link when a URL is
   present, instead of a separate "link" label.
6. **Content model.** Sections can be reordered and custom sections can be added;
   the original has a fixed order.
7. **Education entries.** Degree and institution are joined with a comma when
   both are present, matching the original's one-line style.

Nothing here is endorsed by FAANGPath; this is an independent port under the
terms of CC BY 4.0.
