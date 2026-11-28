import { Link } from "../router";

/**
 * Privacy policy.
 *
 * Every statement here describes the code in this repository and its hosting
 * on Vercel. Facts that live outside the repository (Vercel's own retention,
 * the operator's identity) are attributed rather than asserted.
 */
const CONTACT = "https://github.com/IJAZAHMAD779";
const UPDATED = "28 November 2026";

export function Privacy() {
  return (
    <div className="site-container py-12 lg:py-16">
      <p className="folio">Legal</p>
      <h1 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.75rem)] leading-tight">Privacy policy</h1>
      <p className="mt-3 text-sm text-ink-soft">
        CV Scope · last updated {UPDATED} · contact:{" "}
        <a className="link" href={CONTACT} rel="noreferrer">
          github.com/IJAZAHMAD779
        </a>
      </p>

      <div className="legal mt-10">
        <h2>Who runs this site</h2>
        <p>
          CV Scope is an independent project run by <strong>IJAZ AHMAD</strong>. It is served at{" "}
          <strong>cvscope.vercel.app</strong>. There is no company, no account system and no support desk; the contact
          route is the GitHub profile linked above.
        </p>

        <h2>What the app stores on your device</h2>
        <p>
          Your resume is kept in this browser’s local storage under one key,
          <code className="mx-1 rounded bg-ink/5 px-1 py-0.5 text-[0.85em]">resume-generator/draft</code>. It holds the
          content you typed, the template you chose and any sections you added. It is written by your browser when you
          edit, and it stays on that device.
        </p>
        <ul>
          <li>
            <strong>Nothing is uploaded.</strong> The app has no server-side database and no API that receives resume
            content. Typing, previewing and exporting happen in the tab.
          </li>
          <li>
            <strong>No account.</strong> There is no sign-up, no login and no profile.
          </li>
          <li>
            <strong>You can delete it.</strong> “Clear all data” in the editor removes the entry; clearing this site’s
            data in the browser does the same. Download a JSON backup first if you want a copy.
          </li>
        </ul>

        <h2>What the site downloads</h2>
        <p>
          Pages, styles, scripts, the typesetting engine and the fonts for the selected template are all served from
          this site’s own domain. The engine is roughly 28 MB and is cached by your browser after the first preview.
          The app makes no requests to analytics services, advertising networks, font CDNs or AI services.
        </p>
        <p>
          The app sets no cookies of its own. It does not use tracking pixels, fingerprinting or session recordings.
        </p>

        <h2>Hosting and server logs</h2>
        <p>
          The site is hosted by <strong>Vercel</strong>. Like any web host, Vercel processes the technical data needed
          to deliver a request — typically the IP address, user agent, requested URL and time — and may keep request
          logs for security, abuse prevention and operations. That processing is carried out by Vercel under its own
          privacy terms; the operator of this site does not use those logs to identify visitors and cannot see resume
          content in them, because resume content is never sent to the server.
        </p>
        <p>
          Vercel may process requests in the regions where it operates. If you need the details of Vercel’s retention
          and sub-processors, they are published in Vercel’s privacy policy and data processing addendum.
        </p>

        <h2>Exports and backups</h2>
        <p>
          PDF, DOCX and JSON files are generated in the browser and saved through your normal download flow. Once a
          file is on your disk it is yours to manage; this site has no copy and cannot retrieve or delete it.
        </p>

        <h2>Your choices and rights</h2>
        <p>
          Because the resume never leaves your device, the operator holds no resume data to export, correct or erase.
          You control the draft directly: edit it, download it, or delete it from the editor or your browser settings.
          For request logs held by the host, the route is Vercel’s own privacy process; the contact link above is the
          route for questions about this policy.
        </p>

        <h2>Children</h2>
        <p>CV Scope is a tool for job applications and is not directed at children under 13.</p>

        <h2>Changes to this policy</h2>
        <p>
          If the app starts doing something materially different — for example storing drafts on a server — this page
          will be updated and the date at the top changed before that change takes effect.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about this policy:{" "}
          <a className="link" href={CONTACT} rel="noreferrer">
            github.com/IJAZAHMAD779
          </a>
          .
        </p>

        <p className="mt-8 text-sm">
          See also the <Link href="/terms" className="link">terms of service</Link>.
        </p>
      </div>
    </div>
  );
}
