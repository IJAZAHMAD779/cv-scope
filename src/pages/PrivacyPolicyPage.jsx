import { ArrowLeft, ShieldCheck, Lock, FileText, Cpu, Server, Mail } from 'lucide-react';

export default function PrivacyPolicyPage({ onNavigate }) {
  const handleNavClick = (e, path) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 md:py-16 space-y-8">
      {/* Page Header */}
      <div className="space-y-3 text-center md:text-left">
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          className="inline-flex items-center text-xs font-semibold text-[#000000] dark:text-[#ffffff] hover:underline gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </a>

        <h1 className="font-heading-1 text-[#000000] dark:text-[#ffffff]">Privacy Policy</h1>
        <p className="text-sm text-[#615d59] dark:text-[#a1a1aa]">
          Last updated: August 4, 2026. Learn how CV Scope handles your document data with full privacy and zero retention.
        </p>
      </div>

      {/* Policy Card Container */}
      <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-2xl border border-[#e6e6e6] dark:border-[#27272a] p-6 sm:p-10 shadow-notion-soft space-y-8 text-[#31302e] dark:text-[#a1a1aa] leading-relaxed text-sm">
        
        {/* Section 1 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#000000] dark:text-[#ffffff]" />
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">1. Overview & Commitment to Privacy</h2>
          </div>
          <p>
            At CV Scope, document privacy is our highest priority. CV Scope is an AI-powered resume analysis and job description matching tool designed to help job seekers optimize their applications. We operate on a strict <strong>zero-data-persistence</strong> policy.
          </p>
        </section>

        {/* Section 2 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#000000] dark:text-[#ffffff]" />
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">2. Information We Collect</h2>
          </div>
          <p>
            When you use CV Scope, we process only the information you explicitly provide:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#615d59] dark:text-[#a1a1aa]">
            <li><strong>Resume Documents:</strong> Text extracted from uploaded PDF (.pdf) or Microsoft Word (.docx) files.</li>
            <li><strong>Job Description Text:</strong> Optional job posting text pasted into the Job Description Matcher.</li>
            <li><strong>Improved Draft State:</strong> Accepted bullet rewrites and live draft previews remain strictly in browser React state.</li>
          </ul>
          <p>
            We do <strong>not</strong> collect personal identifying information (PII), require user accounts, track user profiles, or store cookie credentials.
          </p>
        </section>

        {/* Section 3 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#000000] dark:text-[#ffffff]" />
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">3. How Your Document Data Is Processed</h2>
          </div>
          <p>
            Document text extraction occurs directly inside your web browser using client-side WebAssembly and JavaScript libraries (<code className="bg-[#f6f5f4] dark:bg-[#09090b] px-1.5 py-0.5 rounded text-xs border border-[#e6e6e6] dark:border-[#27272a]">pdfjs-dist</code> for PDFs and <code className="bg-[#f6f5f4] dark:bg-[#09090b] px-1.5 py-0.5 rounded text-xs border border-[#e6e6e6] dark:border-[#27272a]">mammoth</code> for Word documents).
          </p>
          <p>
            Once extracted, the plain resume text and optional job description are transmitted securely over TLS/HTTPS to our backend serverless function (<code className="bg-[#f6f5f4] dark:bg-[#09090b] px-1.5 py-0.5 rounded text-xs border border-[#e6e6e6] dark:border-[#27272a]">/api/analyze</code>) solely for the duration of the analysis request.
          </p>
          <p>
            <strong>Improved Resume Drafts & File Exports:</strong> All bullet rewrite applications, live preview rendering, and document downloads (PDF, DOC, TXT) execute 100% locally in your web browser memory. Your edited resume is never sent back to any server or external service.
          </p>
        </section>

        {/* Section 4 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#000000] dark:text-[#ffffff]" />
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">4. Data Retention & Storage Policy</h2>
          </div>
          <div className="bg-[#f6f5f4] dark:bg-[#09090b] p-4 rounded-xl border border-[#e6e6e6] dark:border-[#27272a] space-y-2">
            <h3 className="font-semibold text-[#000000] dark:text-[#ffffff] text-sm flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#000000] dark:text-[#ffffff]" />
              Zero Persistence Guarantee
            </h3>
            <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
              CV Scope does <strong>not</strong> maintain a database, file server, or persistent storage layer. Your uploaded files and extracted resume text are held transiently in server memory while generating your evaluation. Once the response is delivered back to your browser, the server memory is immediately freed and destroyed.
            </p>
          </div>
        </section>

        {/* Section 5 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-[#000000] dark:text-[#ffffff]" />
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">5. Third-Party AI Services</h2>
          </div>
          <p>
            To generate qualitative feedback, scoring metrics, and bullet rewrites, CV Scope integrates securely with Google Gemini API models via backend serverless calls. Prompt payloads contain only the resume and job description text required to synthesize feedback. The API key is stored securely in environment variables on the server side and is never exposed to client browsers.
          </p>
        </section>

        {/* Section 6 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#000000] dark:text-[#ffffff]" />
            <h2 className="font-heading-3 text-[#000000] dark:text-[#ffffff]">6. Contact & Developer Support</h2>
          </div>
          <p>
            CV Scope is developed and maintained by <strong>Ijaz Ahmad</strong>. If you have any questions, feedback, or support inquiries regarding this tool, please contact us directly at <a href="mailto:ijaz.meta@gamil.com" className="text-[#000000] dark:text-[#ffffff] underline font-medium">ijaz.meta@gamil.com</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
