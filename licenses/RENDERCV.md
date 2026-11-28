# RenderCV "Engineering Resumes" — attribution and changes

The second template in this project re-creates the **engineeringresumes** theme
of [RenderCV](https://github.com/rendercv/rendercv).

| | |
|---|---|
| Theme | `engineeringresumes` |
| Author | Sina Atalay and individual contributors |
| Upstream | <https://github.com/rendercv/rendercv> |
| Version read | commit `1d4b87bc427e4cf61c0ef49623c971b0e2224708` (2026-03-25); Typst package `@preview/rendercv` 0.3.0, which declares Typst compiler 0.14.0 |
| Files consulted | `src/rendercv/schema/models/design/other_themes/engineeringresumes.yaml`, `src/rendercv/renderer/rendercv_typst/lib.typ`, `src/rendercv/renderer/rendercv_typst/examples/engineeringresumes.typ`, `examples/John_Doe_EngineeringresumesTheme_CV.pdf` |
| Licence | **MIT** — see [`RENDERCV-LICENSE.txt`](RENDERCV-LICENSE.txt) |
| Licence checked | 2026-11-27, through the GitHub licence API and the repository's `LICENSE` file |
| Design ancestor | “Engineering Resumes” by Sourabh Bajaj (MIT) — see [`SB2NOV-ENGINEERING-RESUMES.md`](SB2NOV-ENGINEERING-RESUMES.md) |
| Adapted file | `src/templates/engineeringresumes.typ` |

**Reference used: not the Overleaf page.** The page named in the brief
(<https://www.overleaf.com/latex/templates/rendercv-engineeringresumes-theme/shwqvsxdgkjy>)
could not be reached from the build environment, so it was **not** fetched,
opened or compared. The design was taken from the upstream repository above,
and the visual comparison in [`../docs/templates.md`](../docs/templates.md) is
against that repository's own example PDF
(`examples/John_Doe_EngineeringresumesTheme_CV.pdf` at commit `1d4b87b`).

**Whether that PDF is identical to the Overleaf listing is unverified.** They
may differ in theme version, in how the document was generated (the repository
ships both a YAML design config and a hand-written `.typ`, and its example PDF
carries a top note and footer that the YAML config disables), and in the Typst
compiler version used (0.14.0 is what the in-tree package declares). Nothing in
this repository should be read as claiming a match with the Overleaf copy
until that page has been fetched and compared.

The licence we rely on is the upstream **MIT** licence, which is what applies to
the theme's source.

## What we used, and what we did not

**Used:** the theme's *measurements and look*, read from the files above —
0.7in margins, 25pt regular-weight name, 10pt XCharter body with justified text,
bold 1.2em section titles over a 0.5pt full-width rule, a 4.15cm right-aligned
date column, 0.42cm between entries, `|`-separated contact line with 0.5cm of
space around the separators, underlined body links.

**Not used:**

- RenderCV's `lib.typ` (764 lines of machinery for nine entry types and seven
  section-title styles). Our template is written for this app's five standard
  sections plus custom sections, and nothing is imported from it.
- The `@preview/rendercv` Typst package. It is **not** vendored and **not**
  fetched: a Typst package import would mean downloading code from a package
  registry at render time, which this app does not do.
- RenderCV's YAML configuration layer, its Python code, its example content and
  its template gallery.
- The example document's text. `examples/John_Doe_EngineeringresumesTheme_CV.pdf`
  carries a “Last updated in Mar 2026” note, a footer and RenderCV's own
  instructional paragraphs. None of that is reproduced: this app prints only
  what the user typed.

## What we changed

1. **Written for this app's data model.** The Typst program reads the resume
   from `sys.inputs.at("resume")` as JSON, so user text can never become Typst
   markup. RenderCV feeds Typst a generated `.typ` file instead; we cannot, for
   the same reason the first template does not.
2. **Content added that the upstream example does not show.** Education is
   printed as “**Institution**, Degree – Location” with the dates right-aligned;
   experience as “**Position**, Company – Location”; skills as “**Label:** items”;
   projects as a linked name with its URL and description; custom sections as
   bullet lists. These mappings are ours, following the layout conventions of
   RenderCV's entry templates.
3. **Contact line order.** Location, phone, email, then links — the upstream
   example happens to have no phone number. Separator, spacing and styling are
   the theme's own.
4. **No top note, no footer, no page numbers.** All three are optional in
   RenderCV and would mean printing text the user never wrote.
5. **Links.** Black and underlined in body text, black and not underlined in the
   contact line, exactly as the reference PDF shows. Only `http`, `https` and
   `mailto` links ever reach this template (enforced by the shared schema).
6. **Font.** XCharter is bundled with the app instead of being referenced from a
   package or CDN — see [`XCHARTER.md`](XCHARTER.md).

## Licence text

RenderCV is distributed under the MIT licence; the full text, with its copyright
line, is reproduced verbatim in [`RENDERCV-LICENSE.txt`](RENDERCV-LICENSE.txt)
and is therefore kept with the derived work in this repository.
