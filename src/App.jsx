import { useState, useEffect } from 'react';
import ResumeUpload from './components/ResumeUpload';

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return false;
  });


  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);


  return (
    <div className="min-h-screen bg-[#f6f5f4] dark:bg-[#09090b] text-[#000000] dark:text-[#ffffff] flex flex-col font-sans selection:bg-[#000000] dark:selection:bg-[#ffffff] selection:text-[#ffffff] dark:selection:text-[#000000] transition-colors duration-200">
      {/* Premium Glassmorphic Navigation Bar */}
      <header className="sticky top-0 z-50 bg-[#ffffff]/80 dark:bg-[#09090b]/80 backdrop-blur-xl border-b border-[#e6e6e6] dark:border-[#27272a] transition-all">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img src="/icon.svg" alt="CV SCOPE Logo" className="h-8 w-8 object-contain" />
            <div className="flex items-center space-x-2">
              <span className="font-bold text-lg text-[#000000] dark:text-[#ffffff] tracking-tight">CV SCOPE</span>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center space-x-8 text-[#615d59] dark:text-[#a1a1aa] text-sm">
            <a href="#analyzer" className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors font-medium">Resume Analyzer</a>
            <a href="#jd-matcher" className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors font-medium">Job Description Matcher</a>
            <a href="#ai-insights" className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors font-medium">AI Insights</a>
          </nav>

          <div className="flex items-center space-x-3">
            {/* Dark Mode Toggle Button */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] text-[#000000] dark:text-[#ffffff] hover:bg-[#f4f4f5] dark:hover:bg-[#27272a] transition-all shadow-notion-soft flex items-center justify-center cursor-pointer"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Dark Mode"
            >
              {darkMode ? (
                /* Sun Icon */
                <svg className="w-4 h-4 text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                /* Moon Icon */
                <svg className="w-4 h-4 text-[#31302e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
            </button>

            {/* Status Pill */}
            <a
              href="#analyzer"
              className="hidden sm:flex px-3.5 py-1.5 rounded-md text-sm font-medium bg-[#ffffff] dark:bg-[#18181b] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft hover:bg-[#f6f5f4] dark:hover:bg-[#27272a] transition-all items-center gap-1.5"
            >
              <span className="w-2 h-2 rounded-full bg-[#16a34a] animate-pulse"></span>
              <span>Ready</span>
            </a>

            {/* Mobile Menu Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] text-[#000000] dark:text-[#ffffff] focus:outline-none"
              aria-label="Toggle Mobile Menu"
            >
              {mobileMenuOpen ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#ffffff] dark:bg-[#18181b] border-b border-[#e6e6e6] dark:border-[#27272a] px-4 pt-3 pb-5 space-y-3">
            <a
              href="#analyzer"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-md text-base font-medium text-[#000000] dark:text-[#ffffff] hover:bg-[#f4f4f5] dark:hover:bg-[#27272a]"
            >
              Resume Analyzer
            </a>
            <a
              href="#jd-matcher"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-md text-base font-medium text-[#000000] dark:text-[#ffffff] hover:bg-[#f4f4f5] dark:hover:bg-[#27272a]"
            >
              Job Description Matcher
            </a>
            <a
              href="#ai-insights"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-md text-base font-medium text-[#000000] dark:text-[#ffffff] hover:bg-[#f4f4f5] dark:hover:bg-[#27272a]"
            >
              AI Insights
            </a>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <ResumeUpload />
      </main>

      {/* Footer */}
      <footer className="bg-[#f6f5f4] dark:bg-[#09090b] border-t border-[#e6e6e6] dark:border-[#27272a] py-10 px-4 mt-16 text-center text-xs text-[#615d59] dark:text-[#a1a1aa] space-y-3">
        <div className="flex items-center justify-center space-x-2">
          <img src="/icon.svg" alt="CV SCOPE Logo" className="h-5 w-5 opacity-80" />
          <span className="font-semibold text-[#31302e] dark:text-[#e4e4e7]">CV SCOPE</span>
          <span>—</span>
          <span>Document-Calm AI Resume Analysis & Matching</span>
        </div>
        <p className="text-[#a39e98] dark:text-[#71717a] max-w-md mx-auto">
          Built with Inter typography, warm paper surfaces, and advanced AI for intelligent career feedback.
        </p>
      </footer>
    </div>
  );
}

export default App;

