import { Link } from "../router";

/**
 * Terms of service.
 *
 * Plain terms for a free, account-less browser tool: what it is, what it does
 * not promise, who owns what, and which law applies. Nothing here claims a
 * feature the app does not have.
 */
const CONTACT = "https://github.com/IJAZAHMAD779";
const UPDATED = "28 November 2026";

export function Terms() {
  return (
    <div className="site-container py-12 lg:py-16">
      <p className="folio">Legal</p>
      <h1 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.75rem)] leading-tight">Terms of service</h1>
      <p className="mt-3 text-sm text-ink-soft">
        CV Scope · last updated {UPDATED} · contact:{" "}
        <a className="link" href={CONTACT} rel="noreferrer">
          github.com/IJAZAHMAD779
        </a>
      </p>

      <div className="legal mt-10">
        <h2>1. Using CV Scope</h2>
        <p>
          CV Scope is a free, browser-based resume typesetter operated by <strong>IJAZ AHMAD</strong> and served at{" "}
          <strong>cvscope.vercel.app</strong>. By using the site you agree to these terms. If you do not agree, please
          do not use it.
        </p>
        <p>
          There is no account and no payment. The tool is offered as it is, for your own use in preparing a resume.
        </p>

        <h2>2. What the service does</h2>
        <p>
          You type a resume, the app sets it with the Typst typesetting engine in your browser, and you can download a
          PDF, a DOCX file or a JSON backup of the draft. The draft is stored in your browser, not on a server (see the{" "}
          <Link href="/privacy" className="link">
            privacy policy
          </Link>
          ).
        </p>

        <h2>3. No guarantee of ATS results, employment or file fidelity</h2>
        <p>
          The templates are typeset for reading. <strong>No tool can guarantee that an applicant tracking system will
          parse any resume correctly</strong>, and these terms do not promise it. Export files may look different in
          different PDF readers or word processors. You are responsible for checking a file before you send it, and for
          the accuracy and lawfulness of what you write.
        </p>

        <h2>4. Your content</h2>
        <p>
          The resume content is yours. You keep all rights to it, and nothing in these terms gives the operator a
          licence to it — the operator never receives a copy. You are responsible for having the right to use
          everything you include, including any reference to past employers.
        </p>

        <h2>5. Acceptance of the tool and acceptable use</h2>
        <p>You agree not to use the site to break the law, to attempt to disrupt or overload it, or to interfere with other visitors. Automated access that degrades the service is not permitted.</p>

        <h2>6. Intellectual property</h2>
        <p>
          The application’s own source code is released under the MIT licence in the project’s repository. The PDF
          templates and the bundled fonts keep their own licences and authors, which are credited in the editor, in the
          project’s third-party notices and on the <Link href="/" className="link">overview page</Link>. The CV Scope
          name and the site’s design remain with the operator; these terms do not grant rights to them.
        </p>

        <h2>7. Third-party services</h2>
        <p>
          The site is hosted by Vercel, and the contact route is GitHub. Your use of those services is also subject to
          their terms and privacy policies. The app itself does not call other services at runtime.
        </p>

        <h2>8. Availability and changes</h2>
        <p>
          The site is provided free of charge and may change, be unavailable, or be discontinued at any time. Features
          may be altered or removed. Because your draft lives in your browser, keeping a JSON backup is the reliable
          way to keep a copy.
        </p>

        <h2>9. Disclaimers</h2>
        <p>
          To the extent permitted by law, the site is provided “as is” and “as available”, without warranties of any
          kind, express or implied, including fitness for a particular purpose, accuracy or non-infringement.
        </p>

        <h2>10. Limitation of liability</h2>
        <p>
          To the extent permitted by law, the operator is not liable for indirect, incidental or consequential loss, or
          for lost data, lost opportunities or lost employment arising from use of the site. Nothing in these terms
          excludes liability that cannot lawfully be excluded, or your rights as a consumer under applicable law.
        </p>

        <h2>11. Governing law</h2>
        <p>
          These terms are governed by the laws of <strong>Pakistan</strong>. Disputes are subject to the jurisdiction of
          the courts of <strong>Punjab, Pakistan</strong>, without prejudice to any mandatory consumer protection rules
          that apply where you live.
        </p>

        <h2>12. Changes to these terms</h2>
        <p>
          These terms may be updated; the date at the top of the page records the current version. Continuing to use
          the site after a change means accepting the updated terms.
        </p>

        <h2>13. Contact</h2>
        <p>
          Questions about these terms:{" "}
          <a className="link" href={CONTACT} rel="noreferrer">
            github.com/IJAZAHMAD779
          </a>
          .
        </p>
      </div>
    </div>
  );
}
