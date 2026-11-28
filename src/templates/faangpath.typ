// FAANGPath Simple — Typst port.
//
// Original: "FAANGPath Simple Template" by FAANGPath (www.faangpath.com),
// licensed CC BY 4.0. https://www.overleaf.com/latex/templates/faangpath-simple-template/npsfpdqnxmbc
// This port is a re-creation of the layout, not a copy of the LaTeX source.
// Changes: LaTeX -> Typst; JSON-driven content instead of hand-written LaTeX.
// See licenses/FAANGPATH-SIMPLE.md for the full attribution.
//
// SECURITY: the resume arrives as JSON in sys.inputs, never as Typst source.
// Every user value below is a *string*, so it is rendered literally by Typst
// and can never execute markup or code.

#let data = json(bytes(sys.inputs.at("resume")))
#let basics = data.basics

// ---- page & typography -----------------------------------------------------
// Letter paper, 0.4in margins, 11pt body and a bold uppercase name at ~14.4pt
// mirror resume.cls (\LARGE at 11pt) from the LaTeX original.
#set page(paper: "us-letter", margin: 0.4in, numbering: none, fill: white)
#set text(font: "New Computer Modern", size: 11pt, lang: "en", hyphenate: true)
#set par(justify: true, leading: 0.30em, spacing: 0.45em)
// hyperref with colorlinks=true in the original: links are pure blue.
#show link: set text(fill: rgb("#0000ff"))

// The original uses LaTeX's math diamond (\diamond). New Computer Modern has
// no diamond glyph, so this port uses a pipe, which is present in the font and
// survives PDF text extraction. See licenses/FAANGPATH-SIMPLE.md.
#let separator = [ | ]
#let is-empty(value) = value == "" or value == none

// Left/right row used for "Role .......... Dates" and "Company ...... Location".
#let split-row(left-content, right-content) = {
  let cells = if right-content == "" { (left-content,) } else { (left-content, right-content) }
  grid(columns: (1fr, auto), align: (left, right), column-gutter: 12pt, ..cells)
}

#let date-range(entry) = {
  let start = entry.at("startDate", default: "")
  let end = entry.at("endDate", default: "")
  if is-empty(start) and is-empty(end) { "" }
  else if is-empty(end) { start }
  else if is-empty(start) { end }
  else { start + " – " + end }
}

// ---- header ----------------------------------------------------------------
#align(center)[
  #text(upper(basics.name), size: 14.4pt, weight: "bold")
]

// The original prints two address lines: phone + city, then email + links.
#let first-contact-line = {
  let items = ()
  if not is-empty(basics.phone) { items.push(basics.phone) }
  if not is-empty(basics.location) { items.push(basics.location) }
  items
}

#let second-contact-line = {
  let items = ()
  if not is-empty(basics.email) {
    items.push(link("mailto:" + basics.email, basics.email))
  }
  for entry in basics.links {
    items.push(link(entry.url, entry.label))
  }
  items
}

#v(4pt)
#for line-items in (first-contact-line, second-contact-line) {
  if line-items.len() > 0 {
    align(center, line-items.join(separator))
    v(1.5pt)
  }
}
#if not is-empty(basics.headline) {
  align(center)[#text(basics.headline, style: "italic")]
}

// ---- building blocks -------------------------------------------------------
#let section-heading(title) = {
  v(10pt)
  text(upper(title), weight: "bold")
  v(2.5pt)
  line(length: 100%, stroke: 0.45pt)
  v(4pt)
}

// Editors leave blank lines behind while typing; never print those.
#let filled(items) = items.filter(item => item.trim() != "")

#let bullets(items) = {
  let entries = filled(items)
  if entries.len() > 0 {
    set list(marker: [•], indent: 0.12in, body-indent: 0.5em, spacing: 2.4pt)
    list(..entries)
  }
}

// Education: "Degree, Institution" on one line, dates on the right.
#let education-entry(entry) = {
  let dates = date-range(entry)
  let headline = if is-empty(entry.subtitle) {
    text(entry.title, weight: "bold")
  } else {
    text(entry.title, weight: "bold") + ", " + entry.subtitle
  }
  split-row(headline, text(dates))
  for note in filled(entry.bullets) { note }
  v(3pt)
}

// Experience rows: bold role + dates, then company + italic location.
#let timeline-entry(entry) = {
  let dates = date-range(entry)
  split-row(text(entry.title, weight: "bold"), text(dates))
  let subtitle = entry.at("subtitle", default: "")
  let location = entry.at("location", default: "")
  if not is-empty(subtitle) or not is-empty(location) {
    split-row(subtitle, if is-empty(location) { "" } else { text(location, style: "italic") })
  }
  if entry.bullets.len() > 0 { bullets(entry.bullets) }
  v(5pt)
}

#let skills-grid(groups) = {
  grid(
    columns: (auto, 1fr),
    column-gutter: 2.4em,
    row-gutter: 0.35em,
    ..groups.filter(group => filled(group.items).len() > 0).map(group => (
      text(group.label, weight: "bold"),
      filled(group.items).join(", "),
    )).flatten()
  )
}

#let project-item(project) = block(spacing: 0.5em, inset: (left: 0.12in))[
  #if not is-empty(project.at("url", default: "")) {
    link(project.url, text(project.name, weight: "bold"))
  } else {
    text(project.name, weight: "bold")
  }#if not is-empty(project.description) [. #project.description]
]

// ---- sections --------------------------------------------------------------
#let render-summary() = {
  if not is-empty(data.summary) {
    section-heading("Objective")
    data.summary
  }
}

#let render-education() = {
  if data.education.len() > 0 {
    section-heading("Education")
    for entry in data.education { education-entry(entry) }
  }
}

#let render-skills() = {
  if data.skills.len() > 0 {
    section-heading("Skills")
    skills-grid(data.skills)
  }
}

#let render-experience() = {
  if data.experience.len() > 0 {
    section-heading("Experience")
    for entry in data.experience { timeline-entry(entry) }
  }
}

#let render-projects() = {
  if data.projects.len() > 0 {
    section-heading("Projects")
    for project in data.projects { project-item(project) }
  }
}

#let render-custom(section-id) = {
  let id = section-id.slice("custom:".len())
  let matches = data.customSections.filter(section => section.id == id)
  if matches.len() > 0 {
    let section = matches.first()
    if filled(section.items).len() > 0 {
      section-heading(section.title)
      bullets(section.items)
    }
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
