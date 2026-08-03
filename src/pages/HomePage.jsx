import { useState, useEffect } from 'react';
import {
  Sparkles,
  ArrowRight,
  Zap,
  Target,
  BarChart3,
  Edit3,
  Upload,
  Cpu,
  CheckCircle2,
  FileCheck,
  Layers,
  Crosshair,
  ChevronDown
} from 'lucide-react';

const TYPING_PHRASES = [
  'before a recruiter opens it.',
  'due to hidden ATS formatting bugs.',
  'because of missing keyword matches.',
  'before you submit your next role.'
];

function TypingEffect() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = TYPING_PHRASES[phraseIndex];
    let typingSpeed = isDeleting ? 35 : 75;

    if (!isDeleting && charIndex === currentPhrase.length) {
      typingSpeed = 2200;
    } else if (isDeleting && charIndex === 0) {
      typingSpeed = 400;
    }

    const timer = setTimeout(() => {
      if (isDeleting) {
        if (charIndex > 0) {
          setCharIndex((prev) => prev - 1);
        } else {
          setIsDeleting(false);
          setPhraseIndex((prev) => (prev + 1) % TYPING_PHRASES.length);
        }
      } else {
        if (charIndex < currentPhrase.length) {
          setCharIndex((prev) => prev + 1);
        } else {
          setIsDeleting(true);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [charIndex, isDeleting, phraseIndex]);

  return (
    <span className="text-[#000000] dark:text-[#ffffff] border-b-2 border-[#000000] dark:border-[#ffffff] pb-0.5 inline-block">
      {TYPING_PHRASES[phraseIndex].substring(0, charIndex)}
      <span className="animate-pulse ml-0.5 font-normal">|</span>
    </span>
  );
}

export default function HomePage({ onNavigate }) {
  const [openFaq, setOpenFaq] = useState(null);

  const handleNavClick = (e, path) => {
    e.preventDefault();
    onNavigate(path);
  };

  const faqs = [
    {
      q: 'What does CV Scope actually check?',
      a: 'CV Scope analyzes ATS formatting compatibility, clarity score, impact vs. duties ratio, tone feedback, top strengths & weaknesses, bullet point rewrites, and keyword overlap against target job descriptions.'
    },
    {
      q: 'Is it free to use?',
      a: 'Yes, CV Scope is 100% free to use. There are no credit cards, paid tiers, or subscription paywalls.'
    },
    {
      q: 'Is my resume data stored or private?',
      a: 'Your document privacy is guaranteed. Resumes are processed ephemerally in server memory during analysis and are never saved to a database, written to disk, or retained.'
    },
    {
      q: 'What file formats are supported?',
      a: 'CV Scope supports PDF (.pdf) and Microsoft Word (.docx) documents.'
    },
    {
      q: 'Do I need to create an account?',
      a: 'No account creation or login is required. You can start analyzing your resume immediately.'
    }
  ];

  return (
    <div className="space-y-16 md:space-y-24 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative pt-8 md:pt-16 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          {/* Eyebrow Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft">
            <Sparkles className="w-3.5 h-3.5 text-[#000000] dark:text-[#ffffff]" />
            <span className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] tracking-wide uppercase">
              AI Resume & Job Matcher
            </span>
          </div>

          {/* Headline with Typing Effect */}
          <h1 className="font-display-1 text-[#000000] dark:text-[#ffffff] tracking-tight max-w-3xl mx-auto min-h-[140px] sm:min-h-[160px] flex flex-col justify-center items-center">
            <span>Know exactly why your resume gets rejected —</span>
            <div className="mt-2 text-3xl sm:text-5xl font-bold">
              <TypingEffect />
            </div>
          </h1>

          {/* Subheadline */}
          <p className="font-body-md text-[#31302e] dark:text-[#a1a1aa] max-w-2xl mx-auto text-base sm:text-lg">
            AI analyzes your resume against real hiring and ATS criteria. Get an instant score, bullet rewrites, and job match feedback in seconds.
          </p>

          {/* Hero CTA Button (Pure Black & White) */}
          <div className="pt-2 flex items-center justify-center gap-4">
            <a
              href="/analyze"
              onClick={(e) => handleNavClick(e, '/analyze')}
              className="px-6 py-3.5 rounded-full text-base font-semibold bg-[#000000] hover:bg-[#27272a] dark:bg-[#ffffff] dark:hover:bg-[#e4e4e7] text-[#ffffff] dark:text-[#000000] shadow-notion-soft hover:shadow-notion-elevated transition-all duration-200 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <span>Try Now</span>
              <ArrowRight className="w-5 h-5" />
            </a>
          </div>

          {/* Realistic App Output Visual Preview Mock */}
          <div className="pt-8 max-w-3xl mx-auto">
            <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-elevated p-6 text-left space-y-6">
              {/* Header Bar */}
              <div className="flex items-center justify-between border-b border-[#e6e6e6] dark:border-[#27272a] pb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 rounded-full bg-[#000000] dark:bg-[#ffffff]"></div>
                  <div className="w-3 h-3 rounded-full bg-[#615d59] dark:text-[#a1a1aa]"></div>
                  <div className="w-3 h-3 rounded-full bg-[#e6e6e6] dark:bg-[#27272a]"></div>
                  <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] pl-2">Sample Analysis Output</span>
                </div>
                <span className="text-xs font-medium text-[#000000] dark:text-[#ffffff] bg-[#f6f5f4] dark:bg-[#27272a] px-3 py-1 rounded-full border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  High ATS Compatibility
                </span>
              </div>

              {/* Sample Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#f6f5f4] dark:bg-[#09090b] p-4 rounded-lg border border-[#e6e6e6] dark:border-[#27272a]">
                  <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">ATS Readability Score</span>
                  <div className="text-2xl font-bold text-[#000000] dark:text-[#ffffff] mt-1">8.5 / 10</div>
                </div>
                <div className="bg-[#f6f5f4] dark:bg-[#09090b] p-4 rounded-lg border border-[#e6e6e6] dark:border-[#27272a]">
                  <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">Clarity & Structure</span>
                  <div className="text-2xl font-bold text-[#000000] dark:text-[#ffffff] mt-1">9.0 / 10</div>
                </div>
                <div className="bg-[#f6f5f4] dark:bg-[#09090b] p-4 rounded-lg border border-[#e6e6e6] dark:border-[#27272a]">
                  <span className="text-xs text-[#615d59] dark:text-[#a1a1aa]">Impact vs. Duties</span>
                  <div className="text-sm font-bold text-[#000000] dark:text-[#ffffff] mt-2">65% Impact / 35% Duties</div>
                </div>
              </div>

              {/* Sample Rewrite Block */}
              <div className="bg-[#f6f5f4] dark:bg-[#09090b] p-4 rounded-lg border border-[#e6e6e6] dark:border-[#27272a] space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa]">
                  <span>AI Bullet Point Rewrite</span>
                  <span className="text-[#000000] dark:text-[#ffffff] font-bold">Metric Optimized</span>
                </div>
                <div className="text-xs text-[#615d59] dark:text-[#71717a] line-through">Before: Managed team software projects and assigned tasks.</div>
                <div className="text-xs font-medium text-[#000000] dark:text-[#ffffff]">After: Spearheaded 5+ cross-functional software initiatives delivering 35% efficiency gains.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TRUST STRIP */}
      <section className="px-4">
        <div className="max-w-4xl mx-auto bg-[#ffffff] dark:bg-[#18181b] rounded-xl border border-[#e6e6e6] dark:border-[#27272a] p-6 shadow-notion-soft text-center space-y-4">
          <p className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] tracking-widest uppercase">
            Built with real hiring and ATS criteria in mind
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#f6f5f4] dark:bg-[#09090b] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#27272a] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#000000] dark:text-[#ffffff]" />
              ATS Readability & Parsing
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#f6f5f4] dark:bg-[#09090b] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#27272a] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#000000] dark:text-[#ffffff]" />
              Keyword & Skill Matcher
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#f6f5f4] dark:bg-[#09090b] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#27272a] flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#000000] dark:text-[#ffffff]" />
              Metric Density Audit
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#f6f5f4] dark:bg-[#09090b] text-[#31302e] dark:text-[#e4e4e7] border border-[#e6e6e6] dark:border-[#27272a] flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5 text-[#000000] dark:text-[#ffffff]" />
              Action Verb Rewrites
            </span>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="px-4 max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="font-heading-1 text-[#000000] dark:text-[#ffffff]">How It Works</h2>
          <p className="font-body-md text-[#615d59] dark:text-[#a1a1aa]">Three simple steps to unlock your resume's full potential.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Step 1 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-4">
            <div className="w-10 h-10 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">1. Upload Your Resume</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              Drag and drop your PDF or DOCX file. Text is extracted safely right in your browser.
            </p>
          </div>

          {/* Step 2 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-4">
            <div className="w-10 h-10 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">2. AI Criteria Audit</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              AI evaluates your formatting readability, skill density, impact metrics, and job match compatibility.
            </p>
          </div>

          {/* Step 3 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-4">
            <div className="w-10 h-10 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">3. Get Score + Fixes</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              Receive your numerical scores, bullet point rewrites, missing skill lists, and actionable career feedback.
            </p>
          </div>
        </div>
      </section>

      {/* 4. FEATURE BREAKDOWN */}
      <section className="px-4 max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="font-heading-1 text-[#000000] dark:text-[#ffffff]">Designed For High-Impact Applications</h2>
          <p className="font-body-md text-[#615d59] dark:text-[#a1a1aa]">Comprehensive tools built directly into CV Scope.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Feature 1 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-3">
            <div className="w-9 h-9 rounded-lg bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center justify-center font-bold">
              <FileCheck className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">ATS Readability & Parsing Audit</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              Verifies that Applicant Tracking System (ATS) parsers can clean and structure your document without dropping key content or experience sections.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-3">
            <div className="w-9 h-9 rounded-lg bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center justify-center font-bold">
              <Layers className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">Keyword & Skill Coverage</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              Analyzes technical tools, hard competencies, and soft skill coverage so recruiters spot your qualifications during candidate screening.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-3">
            <div className="w-9 h-9 rounded-lg bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">Action-Oriented Bullet Rewrites</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              Converts passive task lists into compelling achievement statements driven by strong action verbs and quantified impact metrics.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-3">
            <div className="w-9 h-9 rounded-lg bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#3f3f46] flex items-center justify-center font-bold">
              <Crosshair className="w-5 h-5" />
            </div>
            <h3 className="font-title text-[#000000] dark:text-[#ffffff]">Job Description Matcher</h3>
            <p className="text-sm text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
              Paste target job descriptions to calculate an instant match score percentage, identify missing skill gaps, and receive tailoring tips.
            </p>
          </div>
        </div>
      </section>

      {/* 5. FAQ SECTION */}
      <section className="px-4 max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="font-heading-1 text-[#000000] dark:text-[#ffffff]">Frequently Asked Questions</h2>
          <p className="font-body-md text-[#615d59] dark:text-[#a1a1aa]">Everything you need to know about CV Scope.</p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className="bg-[#ffffff] dark:bg-[#18181b] rounded-xl border border-[#e6e6e6] dark:border-[#27272a] overflow-hidden transition-all"
            >
              <button
                onClick={() => setOpenFaq(openFaq === index ? null : index)}
                className="w-full px-6 py-4 text-left font-semibold text-[#000000] dark:text-[#ffffff] flex items-center justify-between focus:outline-none cursor-pointer"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-[#615d59] dark:text-[#a1a1aa] transition-transform ${
                    openFaq === index ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openFaq === index && (
                <div className="px-6 pb-4 text-sm text-[#31302e] dark:text-[#a1a1aa] border-t border-[#e6e6e6] dark:border-[#27272a] pt-3 leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 6. FINAL CTA (Pure Black & White Monochromatic Band) */}
      <section className="px-4 max-w-4xl mx-auto">
        <div className="bg-[#000000] dark:bg-[#18181b] text-[#ffffff] rounded-2xl p-8 sm:p-12 text-center space-y-6 shadow-notion-elevated border border-[#000000] dark:border-[#27272a]">
          <h2 className="font-display-2 text-[#ffffff] max-w-xl mx-auto">
            Ready to optimize your resume for recruiters?
          </h2>
          <p className="text-sm sm:text-base text-[#ffffff]/80 max-w-lg mx-auto">
            Stop guessing why your application was ignored. Get instant AI resume feedback and job match scoring now.
          </p>
          <div>
            <a
              href="/analyze"
              onClick={(e) => handleNavClick(e, '/analyze')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-base font-semibold bg-[#ffffff] hover:bg-[#f6f5f4] text-[#000000] shadow-notion-soft transition-all duration-200 cursor-pointer active:scale-95"
            >
              <span>Try Now</span>
              <ArrowRight className="w-5 h-5" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
