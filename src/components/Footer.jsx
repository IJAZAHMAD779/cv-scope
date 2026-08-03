export default function Footer({ onNavigate }) {
  const handleNavClick = (e, path) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="bg-[#f6f5f4] dark:bg-[#09090b] border-t border-[#e6e6e6] dark:border-[#27272a] py-12 px-4 transition-colors duration-200">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Brand & Tagline */}
        <div className="flex flex-col items-center md:items-start space-y-2">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="flex items-center space-x-2 text-sm font-bold text-[#000000] dark:text-[#ffffff]"
          >
            <img src="/icon.svg" alt="CV Scope Logo" className="h-5 w-5 opacity-90" />
            <span>CV Scope</span>
          </a>
          <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] max-w-sm text-center md:text-left">
            Document-calm AI resume analysis, ATS compatibility scoring, and targeted job description matching.
          </p>
        </div>

        {/* Links */}
        <nav className="flex items-center space-x-6 text-xs text-[#31302e] dark:text-[#e4e4e7] font-medium">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors"
          >
            Home
          </a>
          <a
            href="/analyze"
            onClick={(e) => handleNavClick(e, '/analyze')}
            className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors"
          >
            Resume Analyzer
          </a>
          <a
            href="/privacy"
            onClick={(e) => handleNavClick(e, '/privacy')}
            className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors"
          >
            Privacy Policy
          </a>
        </nav>

        {/* Developer Credit & Support Info */}
        <div className="flex flex-col items-center md:items-end text-xs text-[#615d59] dark:text-[#a1a1aa] space-y-1">
          <div>
            Developed by <span className="font-semibold text-[#000000] dark:text-[#ffffff]">Ijaz Ahmad</span>
          </div>
          <div>
            Support: <a href="mailto:ijaz.meta@gamil.com" className="text-[#000000] dark:text-[#ffffff] underline font-medium hover:opacity-80 transition-opacity">ijaz.meta@gamil.com</a>
          </div>
          <div className="text-[11px] text-[#a39e98] dark:text-[#71717a] pt-1">
            © 2026 CV Scope. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
