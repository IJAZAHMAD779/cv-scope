/**
 * The landing page.
 *
 * Copy rule for this page: only what the app actually does. No user counts,
 * no logos, no review quotes, no ATS promises. The demo is an authored
 * illustration of the editor (Stageshow), not a live screenshot.
 */
import { Link } from "../router";
import { CropMarks } from "../site/Layout";
import { EditorDemo } from "../site/EditorDemo";

const TEMPLATES = [
  {
    name: "FAANGPath Simple",
    typeface: "New Computer Modern",
    licence: "CC BY 4.0",
    note: "Single column, name in small caps, a rule under each heading.",
  },
  {
    name: "Engineering Resumes",
    typeface: "XCharter",
    licence: "MIT",
    note: "Bold headings with a full-width rule, dates set to the right.",
  },
  {
    name: "Classic",
    typeface: "Source Sans 3",
    licence: "MIT",
    note: "Contact icons, a rule beside each heading, a quiet footer.",
  },
] as const;

export function Landing() {
  return (
    <>
      <section className="site-container pb-14 pt-10 sm:pt-14 lg:pb-20 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-14">
          <div>
            <p className="folio rise">Typeset in the browser</p>

            <h1 className="rise rise-2 mt-3 font-display text-[clamp(2.35rem,4.4vw,3.5rem)] leading-[1.04] tracking-[-0.01em]">
              Write your resume.
              <br />
              Watch it set.
            </h1>

            <p className="rise rise-2 mt-5 max-w-[46ch] text-[1.0625rem] leading-relaxed text-ink-soft">
              CV Scope is a resume typesetter for the browser: three print layouts, a live proof, and PDF or DOCX when
              you are done. Your draft stays on this device.
            </p>

            <div className="rise rise-3 mt-7 flex flex-wrap items-center gap-3">
              <Link href="/app" className="btn btn-primary">
                Open the editor
              </Link>
              <a href="#templates" className="btn btn-secondary">
                See the templates
              </a>
            </div>

            <p className="rise rise-3 folio mt-6">No account · No upload · Draft saved in this browser</p>
          </div>

          <figure className="m-0">
            <div className="relative rounded-[16px] border border-rule bg-card p-2">
              <CropMarks />
              <EditorDemo />
            </div>
            <figcaption className="folio mt-3 text-center">
              An illustration of one loop: type a name, choose a template, export a PDF
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="set" className="border-t border-rule bg-card">
        <div className="site-container py-14 lg:py-20">
          <p className="folio">01 — The work</p>
          <h2 className="mt-2 max-w-[24ch] font-display text-[clamp(1.7rem,2.6vw,2.25rem)] leading-tight">
            Compose, set, export
          </h2>

          <ol className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-10">
            {[
              {
                step: "01",
                title: "Compose",
                body: "Structured fields for basics, experience, projects, skills and any section you add. Nothing is parsed from an uploaded file.",
              },
              {
                step: "02",
                title: "Set",
                body: "The live proof is compiled by Typst in this tab, so the page you read is the page that prints.",
              },
              {
                step: "03",
                title: "Export",
                body: "PDF in the template you chose, DOCX in one fixed layout, plus a JSON backup of the draft.",
              },
            ].map((item) => (
              <li key={item.step} className="border-t border-rule-strong pt-4">
                <p className="folio">{item.step}</p>
                <h3 className="mt-2 font-display text-xl">{item.title}</h3>
                <p className="mt-2 max-w-[38ch] text-sm leading-relaxed text-ink-soft">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="templates" className="site-container py-14 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="folio">02 — Specimen index</p>
            <h2 className="mt-2 font-display text-[clamp(1.7rem,2.6vw,2.25rem)] leading-tight">Three templates</h2>
          </div>
          <p className="max-w-[46ch] text-sm leading-relaxed text-ink-soft">
            Changing the template changes the PDF only. The DOCX keeps one simple layout, and every template has its
            own licence.
          </p>
        </div>

        <table className="mt-8 w-full border-collapse text-left">
          <caption className="sr-only">The three PDF templates, their typefaces and licences</caption>
          <thead>
            <tr className="border-y border-rule-strong">
              <th scope="col" className="folio py-2 pr-4 font-normal">
                Template
              </th>
              <th scope="col" className="folio hidden py-2 pr-4 font-normal sm:table-cell">
                Typeface
              </th>
              <th scope="col" className="folio py-2 pr-4 font-normal">
                Licence
              </th>
              <th scope="col" className="folio hidden py-2 font-normal md:table-cell">
                Character
              </th>
            </tr>
          </thead>
          <tbody>
            {TEMPLATES.map((template) => (
              <tr key={template.name} className="border-b border-rule align-top">
                <th scope="row" className="py-4 pr-4 font-display text-base font-normal">
                  {template.name}
                </th>
                <td className="hidden py-4 pr-4 text-sm text-ink-soft sm:table-cell">{template.typeface}</td>
                <td className="folio py-4 pr-4">{template.licence}</td>
                <td className="hidden max-w-[42ch] py-4 text-sm leading-relaxed text-ink-soft md:table-cell">
                  {template.note}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="folio mt-4">
          Full licence texts and changes are listed in the repository’s third-party notices. No template guarantees
          that an ATS will parse a resume perfectly.
        </p>
      </section>

      <section className="border-t border-rule bg-card">
        <div className="site-container grid gap-10 py-14 lg:grid-cols-[1fr_1fr] lg:py-20">
          <div>
            <p className="folio">03 — Where your words go</p>
            <h2 className="mt-2 max-w-[22ch] font-display text-[clamp(1.7rem,2.6vw,2.25rem)] leading-tight">
              Kept in this browser, not on our server
            </h2>
            <p className="mt-4 max-w-[52ch] text-sm leading-relaxed text-ink-soft">
              The draft is stored in this browser’s local storage. There is no account and no server-side copy, so
              nothing you type is uploaded. Deleting site data or using “Clear all data” removes it.
            </p>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <Link href="/privacy" className="link">
                Privacy policy
              </Link>
              <Link href="/terms" className="link">
                Terms of service
              </Link>
            </p>
          </div>

          <dl className="grid gap-6 sm:grid-cols-2">
            {[
              {
                term: "Stored here",
                detail: "One localStorage entry, on this device. Download a JSON backup if you want a second copy.",
              },
              {
                term: "Downloaded once",
                detail: "The typesetting engine (about 28 MB) comes from this site on first preview and is cached.",
              },
              {
                term: "No accounts",
                detail: "No sign-up, no cookies set by the app, no analytics or tracking scripts.",
              },
              {
                term: "No ATS promise",
                detail: "Templates are typeset for reading. No tool can guarantee how a parser will treat a resume.",
              },
            ].map((item) => (
              <div key={item.term} className="border-t border-rule-strong pt-3">
                <dt className="text-sm font-semibold">{item.term}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink-soft">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="site-container py-14 text-center lg:py-20">
        <h2 className="mx-auto max-w-[26ch] font-display text-[clamp(1.7rem,2.6vw,2.25rem)] leading-tight">
          Start with the sample, or start blank
        </h2>
        <p className="mx-auto mt-3 max-w-[52ch] text-sm leading-relaxed text-ink-soft">
          The editor opens with fictional sample data so you can see the typesetting. One click clears it.
        </p>
        <p className="mt-6">
          <Link href="/app" className="btn btn-primary">
            Open the editor
          </Link>
        </p>
      </section>
    </>
  );
}
