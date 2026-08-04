import { Sun, Moon, ArrowUpRight } from 'lucide-react';
import PillNav from './PillNav';
import SpecularButton from './SpecularButton';

export default function Header({ currentPath, onNavigate, darkMode, setDarkMode }) {
  const handleItemClick = (e, href) => {
    e?.preventDefault();
    onNavigate(href);
  };

  const navItems = [
    { label: 'Home', href: '/' },
    { label: 'Resume Analyzer', href: '/analyze' },
    { label: 'Privacy Policy', href: '/privacy' }
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#ffffff]/90 dark:bg-[#18181b]/90 backdrop-blur-xl border-b border-[#e6e6e6] dark:border-[#27272a] transition-colors duration-200 py-3">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <PillNav
          logo="/icon.svg"
          logoAlt="CV Scope Logo"
          brandText="CV Scope"
          items={navItems}
          activeHref={currentPath}
          onItemClick={handleItemClick}
          ease="power3.easeOut"
          baseColor={darkMode ? '#ffffff' : '#000000'}
          pillColor={darkMode ? '#27272a' : '#ffffff'}
          pillTextColor={darkMode ? '#ffffff' : '#000000'}
          hoveredPillTextColor={darkMode ? '#000000' : '#ffffff'}
          initialLoadAnimation={true}
        >
          {/* Dark Mode Toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2.5 rounded-full bg-[#ffffff] dark:bg-[#27272a] border border-[#e6e6e6] dark:border-[#3f3f46] text-[#000000] dark:text-[#ffffff] hover:bg-[#f6f5f4] dark:hover:bg-[#3f3f46] transition-all shadow-notion-soft flex items-center justify-center cursor-pointer"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle Dark Mode"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-[#f59e0b]" />
            ) : (
              <Moon className="w-4 h-4 text-[#31302e]" />
            )}
          </button>

          {/* Shiny Black Specular Button "Try Now" */}
          <SpecularButton
            size="sm"
            radius={9999}
            tint="#000000"
            tintOpacity={1}
            lineColor="#ffffff"
            baseColor="#525252"
            textColor="#ffffff"
            intensity={1.4}
            shineSize={12}
            shineFade={35}
            thickness={1.2}
            followMouse={true}
            proximity={250}
            onClick={() => onNavigate('/analyze')}
          >
            <span>Try Now</span>
            <ArrowUpRight className="w-4 h-4 text-[#ffffff]" />
          </SpecularButton>
        </PillNav>
      </div>
    </header>
  );
}
