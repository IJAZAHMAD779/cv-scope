// RenderCV "Engineering Resumes" — Typst re-creation.
//
// Design: RenderCV's engineeringresumes theme (https://github.com/rendercv/rendercv,
// MIT, Copyright (c) 2023 to present Sina Atalay and individual contributors),
// which in turn re-creates "Engineering Resumes" by Sourabh Bajaj
// (https://github.com/sb2nov/resume, MIT).
//
// This file is a re-creation of the *layout* for this app's data model. It is
// not a copy of RenderCV's lib.typ and it does not import the
// `@preview/rendercv` Typst package, or anything else, at build or run time.
// The measurements are the theme's own: 0.7in margins, XCharter 10pt body,
// 25pt name, bold 1.2em section titles over a 0.5pt full-width rule, a 4.15cm
// right-aligned date column and 0.42cm between entries.
//
// SECURITY: the resume arrives as JSON in sys.inputs, never as Typst source, so
// every user value below is a plain string and can never become markup or code.
//
// Font: XCharter (Bitstream Charter free licence). The files live in
// public/fonts/xcharter/ and are loaded only for this template — see
// licenses/XCHARTER.md.

#let data = json(bytes(sys.inputs.at("resume")))
#let basics = data.basics

// ---- page & typography -----------------------------------------------------
#set page(paper: "us-letter", margin: 0.7in, numbering: none, fill: white)
#set text(font: "XCharter", size: 10pt, lang: "en", hyphenate: true)
#set par(leading: 0.6em, spacing: 0.6em, justify: true)

// Links are black rather than the usual blue. The theme underlines links in
// body text but not in the contact line, so the underline is applied by hand.
#show link: set text(fill: rgb("#000000"))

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

// ---- header ----------------------------------------------------------------
// 25pt, regular weight, centred: the theme sets bold-name to false.
#block(above: 0pt, below: 0pt, width: 100%)[
  #set par(leading: 0pt, spacing: 0pt)
  #align(center)[#text(size: 25pt, weight: 400, basics.name)]
]
#v(0.7cm)

// One centred line of contacts, " | " separated with 0.5cm of air around it.
// Location and phone first (as in the PDF), then email and links.
#let contacts = {
  let parts = ()
  if not is-empty(basics.location) { parts.push(basics.location) }
  if not is-empty(basics.phone) { parts.push(basics.phone) }
  if not is-empty(basics.email) { parts.push(link("mailto:" + basics.email, basics.email)) }
  for entry in basics.links { parts.push(link(entry.url, entry.label)) }
  parts.join([ #h(0.25cm) | #h(0.25cm) ])
}

#block(above: 0pt, below: 0pt, width: 100%)[
  #set par(leading: 0.6em, spacing: 0pt)
  #align(center, contacts)
]
#v(0.2cm)

#if not is-empty(basics.headline) [
  #align(center)[#basics.headline]
  #v(0.2cm)
]

// ---- building blocks -------------------------------------------------------
// Bold title, a 3pt gap, then a 0.5pt rule across the full text width.
#let section-heading(title) = [
  #v(0.5cm, weak: true)
  #block(
    width: 100%,
    breakable: false,
    inset: (bottom: 0.12cm),
    stroke: (bottom: 0.5pt + rgb("#000000")),
    below: 0.38cm,
  )[#text(size: 1.2em, weight: 700, title)]
]

#let bullet-marker = text(size: 13pt, [•], baseline: -0.6pt)

// Left content with an optional right-aligned date column.
#let entry-row(left-content, right-content) = {
  if is-empty(right-content) {
    left-content
  } else {
    grid(
      columns: (1fr, 4.15cm),
      column-gutter: 0.1cm,
      align: (start, end),
      left-content,
      right-content,
    )
  }
}

#let bullets(items) = {
  let entries = filled(items)
  if entries.len() > 0 {
    set list(
      marker: bullet-marker,
      indent: 0cm,
      body-indent: 0.3em,
      spacing: 0.08cm + 0.6em,
    )
    // 0.08cm in the theme; the list's own line box is tighter than a normal
    // paragraph, so the gap is calibrated to the reference PDF (16.4pt from the
    // entry's baseline to the first bullet's).
    block(above: 0.29cm, list(..entries))
  }
}

// "**Institution**, Degree – Location", dates on the right.
#let education-entry(entry) = [
  #let institution = entry.at("subtitle", default: "")
  #let degree = entry.at("title", default: "")
  #let location = entry.at("location", default: "")
  #let head = {
    let parts = ()
    if not is-empty(institution) { parts.push(strong(institution)) }
    if not is-empty(institution) and not is-empty(degree) { parts.push(", " + degree) }
    if is-empty(institution) and not is-empty(degree) { parts.push(strong(degree)) }
    if not is-empty(location) { parts.push(" – " + location) }
    parts.join("")
  }
  #block(breakable: false, below: 0.42cm + 0.6em)[
    #entry-row(head, date-range(entry))
    #for note in filled(entry.bullets) [
      #par(spacing: 0.08cm)[#note]
    ]
  ]
]

// "**Position**, Company – Location", then the highlights as a bullet list.
#let experience-entry(entry) = [
  #let role = entry.at("title", default: "")
  #let company = entry.at("subtitle", default: "")
  #let location = entry.at("location", default: "")
  #let head = {
    let parts = ()
    if not is-empty(role) { parts.push(strong(role)) }
    if not is-empty(role) and not is-empty(company) { parts.push(", " + company) }
    if is-empty(role) and not is-empty(company) { parts.push(company) }
    if not is-empty(location) { parts.push(" – " + location) }
    parts.join("")
  }
  #block(breakable: false, below: 0.42cm + 0.6em)[
    #entry-row(head, date-range(entry))
    #bullets(entry.bullets)
  ]
]

// ---- sections --------------------------------------------------------------
#let render-summary() = [
  #if not is-empty(data.summary) [
    #section-heading("Summary")
    #data.summary
  ]
]

#let render-education() = [
  #if data.education.len() > 0 [
    #section-heading("Education")
    #for entry in data.education [#education-entry(entry)]
  ]
]

#let render-skills() = {
  let groups = data.skills.filter(group => filled(group.items).len() > 0)
  if groups.len() > 0 [
    #section-heading("Skills")
    #for group in groups [
      #par(spacing: 0.15cm + 0.6em, leading: 0.6em)[
        #if not is-empty(group.label) [#strong[#group.label]: ]
        #filled(group.items).join(", ")
      ]
    ]
  ]
}

#let render-experience() = [
  #if data.experience.len() > 0 [
    #section-heading("Experience")
    #for entry in data.experience [#experience-entry(entry)]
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
      #block(breakable: false, below: 0.42cm + 0.6em)[
        #if not is-empty(url) [
          #entry-row([#strong[#link(url, name)] – #link(url, underline(url))], none)
        ] else [
          #entry-row([#strong[#name]], none)
        ]
        #if not is-empty(description) [
          #v(0.08cm)
          #par(spacing: 0.08cm)[#description]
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
      #bullets(section.items)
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
