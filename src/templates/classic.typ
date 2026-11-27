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
// particular not `@preview/rendercv` or `@preview/fontawesome`; the Font Awesome
// glyphs are drawn straight from the bundled font files.
//
// The classic look: Source Sans 3 at 10pt, a 30pt bold name and 1.4em bold
// section titles in #004F90, a partial rule beside each title, contact icons,
// and a grey page footer.
//
// SECURITY: the resume arrives as JSON in sys.inputs, never as Typst source, so
// every user value below is a plain string and can never become markup or code.
//
// Fonts (all bundled in public/fonts/, loaded only for this template):
// Source Sans 3 (SIL OFL 1.1) and Font Awesome 7 Free (fonts OFL 1.1, icons
// CC BY 4.0) — see licenses/SOURCESANS3.md and licenses/FONT-AWESOME.md.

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
// The glyphs and the style each one comes from were read out of RenderCV's own
// reference PDF, which embeds exactly these three Font Awesome files.
#let ICONS = (
  location: (font: "Font Awesome 7 Free Solid", glyph: "\u{f3c5}"),
  phone: (font: "Font Awesome 7 Free Solid", glyph: "\u{f095}"),
  envelope: (font: "Font Awesome 7 Free", glyph: "\u{f0e0}"),
  link: (font: "Font Awesome 7 Free Solid", glyph: "\u{f0c1}"),
  linkedin: (font: "Font Awesome 7 Brands", glyph: "\u{f08c}"),
  github: (font: "Font Awesome 7 Brands", glyph: "\u{f09b}"),
  x: (font: "Font Awesome 7 Brands", glyph: "\u{e61b}"),
)

#let icon(name) = {
  let entry = ICONS.at(name, default: ICONS.link)
  text(font: entry.font, size: 0.9em, fill: BLUE, entry.glyph)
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
