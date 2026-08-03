import { FileX, ArrowLeft } from 'lucide-react';

export default function NotFound({ onNavigate }) {
  const handleNavClick = (e, path) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-16 md:py-24 text-center space-y-8 flex flex-col items-center justify-center min-h-[60vh]">
      {/* Eyebrow Pill */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft">
        <span className="w-2 h-2 rounded-full bg-[#000000] dark:bg-[#ffffff]"></span>
        <span className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] tracking-wide uppercase">404 — Not Found</span>
      </div>

      {/* Main Icon Frame */}
      <div className="w-20 h-20 rounded-2xl bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft flex items-center justify-center text-[#000000] dark:text-[#ffffff]">
        <FileX className="w-10 h-10" />
      </div>

      {/* Headline & Body */}
      <div className="space-y-3 max-w-md mx-auto">
        <h1 className="font-heading-1 text-[#000000] dark:text-[#ffffff]">
          Page Not Found
        </h1>
        <p className="font-body-md text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
          This page doesn't exist or may have been moved. Let's get you back on track.
        </p>
      </div>

      {/* Secondary Button CTA */}
      <div className="pt-2">
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft hover:bg-[#f6f5f4] dark:hover:bg-[#27272a] transition-all duration-200 cursor-pointer active:scale-95"
        >
          <ArrowLeft className="w-4 h-4 text-[#000000] dark:text-[#ffffff]" />
          <span>Back to Home</span>
        </a>
      </div>
    </div>
  );
}
