import { useState } from 'react';
import { Sun, Moon, ArrowRight, Menu, X } from 'lucide-react';

export default function Header({ currentPath, onNavigate, darkMode, setDarkMode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (e, path) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-50 bg-[#ffffff]/90 dark:bg-[#18181b]/90 backdrop-blur-xl border-b border-[#e6e6e6] dark:border-[#27272a] transition-colors duration-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Brand Logo & Title */}
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          className="flex items-center space-x-3 group cursor-pointer"
        >
          <img src="/icon.svg" alt="CV Scope Logo" className="h-8 w-8 object-contain transition-transform group-hover:scale-105" />
          <div className="flex items-center space-x-2">
            <span className="font-bold text-lg text-[#000000] dark:text-[#ffffff] tracking-tight">CV Scope</span>
          </div>
        </a>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center space-x-8 text-sm font-medium">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className={`transition-colors ${
              currentPath === '/'
                ? 'text-[#000000] dark:text-[#ffffff] font-bold underline underline-offset-4 decoration-2'
                : 'text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            Home
          </a>
          <a
            href="/analyze"
            onClick={(e) => handleNavClick(e, '/analyze')}
            className={`transition-colors ${
              currentPath === '/analyze'
                ? 'text-[#000000] dark:text-[#ffffff] font-bold underline underline-offset-4 decoration-2'
                : 'text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            Resume Analyzer
          </a>
          <a
            href="/privacy"
            onClick={(e) => handleNavClick(e, '/privacy')}
            className={`transition-colors ${
              currentPath === '/privacy'
                ? 'text-[#000000] dark:text-[#ffffff] font-bold underline underline-offset-4 decoration-2'
                : 'text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            Privacy Policy
          </a>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center space-x-3">
          {/* Dark Mode Toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-md bg-[#ffffff] dark:bg-[#27272a] border border-[#e6e6e6] dark:border-[#3f3f46] text-[#000000] dark:text-[#ffffff] hover:bg-[#f6f5f4] dark:hover:bg-[#3f3f46] transition-all shadow-notion-soft flex items-center justify-center cursor-pointer"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle Dark Mode"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-[#f59e0b]" />
            ) : (
              <Moon className="w-4 h-4 text-[#31302e]" />
            )}
          </button>

          {/* Primary CTA "Try Now ->" (Pure Black & White) */}
          <a
            href="/analyze"
            onClick={(e) => handleNavClick(e, '/analyze')}
            className="px-4 py-2 rounded-full text-sm font-medium bg-[#000000] hover:bg-[#27272a] dark:bg-[#ffffff] dark:hover:bg-[#e4e4e7] text-[#ffffff] dark:text-[#000000] shadow-notion-soft transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <span>Try Now</span>
            <ArrowRight className="w-4 h-4" />
          </a>

          {/* Mobile Menu Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-md bg-[#ffffff] dark:bg-[#27272a] border border-[#e6e6e6] dark:border-[#3f3f46] text-[#000000] dark:text-[#ffffff] focus:outline-none cursor-pointer"
            aria-label="Toggle Mobile Menu"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#ffffff] dark:bg-[#18181b] border-b border-[#e6e6e6] dark:border-[#27272a] px-4 pt-3 pb-5 space-y-3">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
              currentPath === '/' ? 'bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-bold' : 'text-[#615d59] dark:text-[#a1a1aa]'
            }`}
          >
            Home
          </a>
          <a
            href="/analyze"
            onClick={(e) => handleNavClick(e, '/analyze')}
            className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
              currentPath === '/analyze' ? 'bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-bold' : 'text-[#615d59] dark:text-[#a1a1aa]'
            }`}
          >
            Resume Analyzer
          </a>
          <a
            href="/privacy"
            onClick={(e) => handleNavClick(e, '/privacy')}
            className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
              currentPath === '/privacy' ? 'bg-[#f6f5f4] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-bold' : 'text-[#615d59] dark:text-[#a1a1aa]'
            }`}
          >
            Privacy Policy
          </a>
        </div>
      )}
    </header>
  );
}
