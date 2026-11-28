// RenderCV "classic" — Typst re-creation.
//
// Design: RenderCV's built-in classic theme (https://github.com/rendercv/rendercv,
// MIT, Copyright (c) 2023 to present Sina Atalay and individual contributors),
// commit 1d4b87bc427e4cf61c0ef49623c971b0e2224708. Measurements were read from
// src/rendercv/schema/models/design/classic_theme.py, examples/John_Doe_ClassicTheme_CV.yaml
// and src/rendercv/renderer/rendercv_typst/examples/classic.typ, and checked
// against examples/John_Doe_ClassicTheme_CV.pdf.
//
// This file is a re-creation of the *layout* for this app's data model. It is
// not a copy of RenderCV's lib.typ and it imports no Typst package — in
// particular not `@preview/rendercv` or `@preview/fontawesome`. The contact
// icons are Font Awesome's own SVGs, inlined below and drawn as vector artwork,
// so nothing in the PDF's text layer comes from an icon font.
//
// The classic look: Source Sans 3 at 10pt, a 30pt bold name and 1.4em bold
// section titles in #004F90, a partial rule beside each title, contact icons,
// and a grey page footer.
//
// SECURITY: the resume arrives as JSON in sys.inputs, never as Typst source, so
// every user value below is a plain string and can never become markup or code.
//
// Fonts (bundled in public/fonts/, loaded only for this template): Source Sans 3
// (SIL OFL 1.1) — see licenses/SOURCESANS3.md. Icons (SVG, not a font): Font
// Awesome Free 7.3.1, icons CC BY 4.0 — see licenses/FONT-AWESOME.md.

#let data = json(bytes(sys.inputs.at("resume")))
#let basics = data.basics

// ---- palette ---------------------------------------------------------------
#let BLUE = rgb("#004F90")
#let GREY = rgb("#808080")

// ---- page & typography -----------------------------------------------------
// The footer appears only when the document really spans pages: a one-page
// resume gets no generated footer at all.
#set page(
  paper: "us-letter",
  margin: 0.7in,
  numbering: none,
  fill: white,
  footer: context {
    let total-pages = counter(page).final().first()
    if total-pages > 1 [
      #align(center)[
        #text(size: 9pt, style: "italic", fill: GREY)[
          #basics.name – #counter(page).display()/#total-pages
        ]
      ]
    ]
  },
)
#set text(font: "Source Sans 3", size: 10pt, lang: "en", hyphenate: true)
#set par(leading: 0.6em, spacing: 0.6em, justify: true)

// The classic theme keeps links in the same blue as the rest of the header and
// does not underline them.
#show link: set text(fill: BLUE)

#let is-empty(value) = value == "" or value == none
#let filled(items) = items.filter(item => item.trim() != "")

#let date-range(entry) = {
  let start = entry.at("startDate", default: "")
  let end = entry.at("endDate", default: "")
  if is-empty(start) and is-empty(end) { "" }
  else if is-empty(end) { start }
  else if is-empty(start) { end }
  else { start + " – " + end }
}

// ---- contact icons ---------------------------------------------------------
// Vector artwork, not text: each icon is the Font Awesome Free 7.3.1 SVG for
// that icon (Solid, Regular or Brands), inlined here byte for byte from
// src/templates/icons/fontawesome7/ and drawn as an image, so the PDF's text
// layer holds only what the user typed — no private-use glyphs at all.
// Icons: Font Awesome Free 7.3.1 by Fonticons, Inc. — https://fontawesome.com —
// licensed CC BY 4.0. See licenses/FONT-AWESOME.md.
// `width` is the SVG's viewBox width; every viewBox is 512 units high.
#let ICONS = (
  location: (
    width: 384,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 384 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M0 188.6C0 84.4 86 0 192 0S384 84.4 384 188.6c0 119.3-120.2 262.3-170.4 316.8-11.8 12.8-31.5 12.8-43.3 0-50.2-54.5-170.4-197.5-170.4-316.8zM192 256a64 64 0 1 0 0-128 64 64 0 1 0 0 128z\"/></svg>",
  ),
  phone: (
    width: 512,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M160.2 25C152.3 6.1 131.7-3.9 112.1 1.4l-5.5 1.5c-64.6 17.6-119.8 80.2-103.7 156.4 37.1 175 174.8 312.7 349.8 349.8 76.3 16.2 138.8-39.1 156.4-103.7l1.5-5.5c5.4-19.7-4.7-40.3-23.5-48.1l-97.3-40.5c-16.5-6.9-35.6-2.1-47 11.8l-38.6 47.2C233.9 335.4 177.3 277 144.8 205.3L189 169.3c13.9-11.3 18.6-30.4 11.8-47L160.2 25z\"/></svg>",
  ),
  envelope: (
    width: 512,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M61.4 64C27.5 64 0 91.5 0 125.4 0 126.3 0 127.1 .1 128L0 128 0 384c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-256-.1 0c0-.9 .1-1.7 .1-2.6 0-33.9-27.5-61.4-61.4-61.4L61.4 64zM464 192.3L464 384c0 8.8-7.2 16-16 16L64 400c-8.8 0-16-7.2-16-16l0-191.7 154.8 117.4c31.4 23.9 74.9 23.9 106.4 0L464 192.3zM48 125.4C48 118 54 112 61.4 112l389.2 0c7.4 0 13.4 6 13.4 13.4 0 4.2-2 8.2-5.3 10.7L280.2 271.5c-14.3 10.8-34.1 10.8-48.4 0L53.3 136.1c-3.3-2.5-5.3-6.5-5.3-10.7z\"/></svg>",
  ),
  link: (
    width: 576,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 576 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M419.5 96c-16.6 0-32.7 4.5-46.8 12.7-15.8-16-34.2-29.4-54.5-39.5 28.2-24 64.1-37.2 101.3-37.2 86.4 0 156.5 70 156.5 156.5 0 41.5-16.5 81.3-45.8 110.6l-71.1 71.1c-29.3 29.3-69.1 45.8-110.6 45.8-86.4 0-156.5-70-156.5-156.5 0-1.5 0-3 .1-4.5 .5-17.7 15.2-31.6 32.9-31.1s31.6 15.2 31.1 32.9c0 .9 0 1.8 0 2.6 0 51.1 41.4 92.5 92.5 92.5 24.5 0 48-9.7 65.4-27.1l71.1-71.1c17.3-17.3 27.1-40.9 27.1-65.4 0-51.1-41.4-92.5-92.5-92.5zM275.2 173.3c-1.9-.8-3.8-1.9-5.5-3.1-12.6-6.5-27-10.2-42.1-10.2-24.5 0-48 9.7-65.4 27.1L91.1 258.2c-17.3 17.3-27.1 40.9-27.1 65.4 0 51.1 41.4 92.5 92.5 92.5 16.5 0 32.6-4.4 46.7-12.6 15.8 16 34.2 29.4 54.6 39.5-28.2 23.9-64 37.2-101.3 37.2-86.4 0-156.5-70-156.5-156.5 0-41.5 16.5-81.3 45.8-110.6l71.1-71.1c29.3-29.3 69.1-45.8 110.6-45.8 86.6 0 156.5 70.6 156.5 156.9 0 1.3 0 2.6 0 3.9-.4 17.7-15.1 31.6-32.8 31.2s-31.6-15.1-31.2-32.8c0-.8 0-1.5 0-2.3 0-33.7-18-63.3-44.8-79.6z\"/></svg>",
  ),
  linkedin: (
    width: 448,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 448 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M416 32L31.9 32C14.3 32 0 46.5 0 64.3L0 447.7C0 465.5 14.3 480 31.9 480L416 480c17.6 0 32-14.5 32-32.3l0-383.4C448 46.5 433.6 32 416 32zM135.4 416l-66.4 0 0-213.8 66.5 0 0 213.8-.1 0zM102.2 96a38.5 38.5 0 1 1 0 77 38.5 38.5 0 1 1 0-77zM384.3 416l-66.4 0 0-104c0-24.8-.5-56.7-34.5-56.7-34.6 0-39.9 27-39.9 54.9l0 105.8-66.4 0 0-213.8 63.7 0 0 29.2 .9 0c8.9-16.8 30.6-34.5 62.9-34.5 67.2 0 79.7 44.3 79.7 101.9l0 117.2z\"/></svg>",
  ),
  github: (
    width: 512,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M216.5 362.5c-66-8-112.5-55.5-112.5-117 0-25 9-52 24-70-6.5-16.5-5.5-51.5 2-66 20-2.5 47 8 63 22.5 19-6 39-9 63.5-9s44.5 3 62.5 8.5c15.5-14 43-24.5 63-22 7 13.5 8 48.5 1.5 65.5 16 19 24.5 44.5 24.5 70.5 0 61.5-46.5 108-113.5 116.5 17 11 28.5 35 28.5 62.5l0 52C323 491.5 335.5 500 350.5 494 441 459.5 512 369 512 257 512 115.5 397 0 255.5 0S0 115.5 0 257c0 111 70.5 203 165.5 237.5 13.5 5 26.5-4 26.5-17.5l0-40c-7 3-16 5-24 5-33 0-52.5-18-66.5-51.5-5.5-13.5-11.5-21.5-23-23-6-.5-8-3-8-6 0-6 10-10.5 20-10.5 14.5 0 27 9 40 27.5 10 14.5 20.5 21 33 21s20.5-4.5 32-16c8.5-8.5 15-16 21-21z\"/></svg>",
  ),
  x: (
    width: 448,
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 448 512\"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill=\"currentColor\" d=\"M357.2 48L427.8 48 273.6 224.2 455 464 313 464 201.7 318.6 74.5 464 3.8 464 168.7 275.5-5.2 48 140.4 48 240.9 180.9 357.2 48zM332.4 421.8l39.1 0-252.4-333.8-42 0 255.3 333.8z\"/></svg>",
  ),
)

// The artwork paints with `currentColor`, so the theme's blue is substituted at
// render time and the bundled files stay unmodified. The baseline offset keeps
// the icons exactly where the glyphs used to sit (0.108em below the baseline).
#let icon(name, size: 0.9em) = {
  let entry = ICONS.at(name, default: ICONS.link)
  // Font Awesome's em box: 512 units per em, 448 above the baseline and 64
  // below, which is exactly how tall the SVGs' viewBox is. Sizing the box that
  // way reproduces the metrics of the glyphs this replaced, so line heights,
  // and therefore the whole page, stay where they were.
  box(
    width: size * entry.width / 512,
    height: 0.875 * size,
    baseline: -0.125 * size,
    // The box only supplies the line metrics; the artwork is nudged down so its
    // ink lands exactly where the glyph's ink used to be.
    place(top + left, dy: 0.125 * size, image(
      bytes(entry.svg.replace("currentColor", "#004F90")),
      format: "svg",
      height: size,
    )),
  )
}

// A link's icon follows its host; anything else gets the chain-link icon, as in
// the reference PDF, where a personal site is shown with it.
#let icon-for-url(url) = {
  let lowered = lower(url)
  if lowered.contains("linkedin.com") { "linkedin" }
  else if lowered.contains("github.com") { "github" }
  else if lowered.contains("twitter.com") or lowered.contains("//x.com/") { "x" }
  else { "link" }
}

// One connection is one unbreakable unit, as in RenderCV's `connection-with-icon`
// (which also boxes the body): a contact detail must never be split over two
// lines, so `github.com/arivera` cannot become `github.com/` + `arivera`. The gap
// between units stays a real space, so the row breaks *between* connections; the
// wide spacing is set on the contacts block below.
#let connection(icon-name, body) = box[
  #set text(spacing: 0.2em)
  #icon(icon-name) #h(0.05cm) #box[#body]
]

// ---- header ----------------------------------------------------------------
#block(above: 0pt, below: 0pt, width: 100%)[
  #set par(leading: 0pt, spacing: 0pt)
  #align(center)[#text(size: 30pt, weight: 700, fill: BLUE, basics.name)]
]
#v(0.7cm)

#let contacts = {
  let parts = ()
  if not is-empty(basics.location) { parts.push(connection("location", basics.location)) }
  if not is-empty(basics.phone) { parts.push(connection("phone", basics.phone)) }
  if not is-empty(basics.email) {
    parts.push(connection("envelope", link("mailto:" + basics.email, basics.email)))
  }
  for entry in basics.links {
    parts.push(connection(icon-for-url(entry.url), link(entry.url, entry.label)))
  }
  parts.join(" ")
}

#block(above: 0pt, below: 0pt, width: 100%)[
  // Not justified: a contact line that has to wrap must stay centred. The space
  // between connections is the theme's 0.5cm, and it is the only place the row
  // may break.
  #set par(leading: 1.02em, spacing: 0pt, justify: false)
  #set text(spacing: 0.5cm)
  #align(center)[#text(fill: BLUE, contacts)]
]
#v(0.2cm)

#if not is-empty(basics.headline) [
  #align(center)[#text(fill: BLUE, basics.headline)]
  #v(0.2cm)
]

// ---- building blocks -------------------------------------------------------
// Bold title, then a 0.5pt rule that fills the rest of the line ("partial
// line"), both in the theme's blue.
#let section-heading(title) = [
  #v(0.5cm, weak: true)
  #par(leading: 0pt, spacing: 0pt)[
    #text(size: 1.4em, weight: 700, fill: BLUE, title)
    #h(0.1cm)
    #box(width: 1fr, height: 0.5pt, fill: BLUE)
  ]
  #v(0.3cm - 0.5em)
]

// Entries are inset by the theme's 0.2cm side space; section titles are not.
#let entry-inset = (left: 0.2cm, right: 0.2cm)

// "Location" above the dates in the right-hand column, both right-aligned.
#let right-column(entry) = {
  let location = entry.at("location", default: "")
  let dates = date-range(entry)
  let rows = ()
  if not is-empty(location) { rows.push(location) }
  if not is-empty(dates) { rows.push(dates) }
  rows.join(linebreak())
}

// The entry line and its highlights live in the left cell, the location and
// dates in the right one, so the first bullet and the date share a baseline —
// exactly as the reference PDF does.
#let entry-row(left-content, right-content) = {
  if is-empty(right-content) {
    left-content
  } else {
    grid(
      columns: (1fr, 4.15cm),
      column-gutter: 0.1cm,
      align: (start + top, end + top),
      left-content,
      right-content,
    )
  }
}

#let bullets(items) = {
  let entries = filled(items)
  if entries.len() > 0 {
    set list(
      marker: text(size: 10pt, [•], fill: rgb("#000000")),
      indent: 0.15cm,
      body-indent: 0.5em,
      spacing: 0.6em,
    )
    // The theme puts the first bullet one line under the entry line (13pt in
    // the reference PDF); Typst adds no line height of its own before a list, so
    // the gap is made explicit.
    block(above: 0.23cm, list(..entries))
  }
}

// ---- sections --------------------------------------------------------------
#let render-summary() = [
  #if not is-empty(data.summary) [
    #section-heading("Summary")
    #block(inset: entry-inset)[#data.summary]
  ]
]

#let render-education() = [
  #if data.education.len() > 0 [
    #section-heading("Education")
    #for entry in data.education [
      #let institution = entry.at("subtitle", default: "")
      #let degree = entry.at("title", default: "")
      #let head = {
        let parts = ()
        if not is-empty(institution) { parts.push(strong(institution)) }
        if not is-empty(institution) and not is-empty(degree) { parts.push(", " + degree) }
        if is-empty(institution) and not is-empty(degree) { parts.push(strong(degree)) }
        parts.join("")
      }
      #let main = [
        #head
        #bullets(entry.bullets)
      ]
      #block(breakable: false, inset: entry-inset, below: 1.2em + 0.6em)[
        #entry-row(main, right-column(entry))
      ]
    ]
  ]
]

#let render-skills() = {
  let groups = data.skills.filter(group => filled(group.items).len() > 0)
  if groups.len() > 0 [
    #section-heading("Skills")
    #for group in groups [
      #block(inset: entry-inset)[
        #par(spacing: 0.3em + 0.6em, leading: 0.6em)[
          #if not is-empty(group.label) [#strong[#group.label]: ]
          #filled(group.items).join(", ")
        ]
      ]
    ]
  ]
}

#let render-experience() = [
  #if data.experience.len() > 0 [
    #section-heading("Experience")
    #for entry in data.experience [
      #let company = entry.at("subtitle", default: "")
      #let position = entry.at("title", default: "")
      #let head = {
        let parts = ()
        if not is-empty(company) { parts.push(strong(company)) }
        if not is-empty(company) and not is-empty(position) { parts.push(", " + position) }
        if is-empty(company) and not is-empty(position) { parts.push(strong(position)) }
        parts.join("")
      }
      #let main = [
        #head
        #bullets(entry.bullets)
      ]
      #block(breakable: false, inset: entry-inset, below: 1.2em + 0.6em)[
        #entry-row(main, right-column(entry))
      ]
    ]
  ]
]

#let render-projects() = {
  let entries = data.projects.filter(project =>
    not is-empty(project.name) or not is-empty(project.description)
  )
  if entries.len() > 0 [
    #section-heading("Projects")
    #for project in entries [
      #let name = project.at("name", default: "")
      #let url = project.at("url", default: "")
      #let description = project.at("description", default: "")
      #block(breakable: false, inset: entry-inset, below: 1.2em + 0.6em)[
        #if not is-empty(url) [
          #strong[#link(url, name)]
        ] else [
          #strong[#name]
        ]
        #if not is-empty(description) [
          #par(spacing: 0.6em, leading: 0.6em)[#description]
        ]
      ]
    ]
  ]
}

#let render-custom(section-id) = {
  let id = section-id.slice("custom:".len())
  let matches = data.customSections.filter(section => section.id == id)
  if matches.len() > 0 {
    let section = matches.first()
    if filled(section.items).len() > 0 [
      #section-heading(section.title)
      #block(inset: entry-inset)[#bullets(section.items)]
    ]
  }
}

// ---- document --------------------------------------------------------------
#let render(section-id) = {
  if section-id == "summary" { render-summary() }
  else if section-id == "education" { render-education() }
  else if section-id == "skills" { render-skills() }
  else if section-id == "experience" { render-experience() }
  else if section-id == "projects" { render-projects() }
  else if section-id.starts-with("custom:") { render-custom(section-id) }
}

#for section-id in data.sectionOrder {
  render(section-id)
}
