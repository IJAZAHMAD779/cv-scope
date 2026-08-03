import { useState, useEffect } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import NotFound from './pages/NotFound';
import ResumeUpload from './components/ResumeUpload';

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return false;
  });

  const [currentPath, setCurrentPath] = useState(() => {
    return window.location.pathname || '/';
  });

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

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path) => {
    if (path !== currentPath) {
      window.history.pushState(null, '', path);
      setCurrentPath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const renderCurrentPage = () => {
    if (currentPath === '/') {
      return <HomePage onNavigate={navigate} />;
    }
    if (currentPath === '/analyze' || currentPath === '/app') {
      return <ResumeUpload />;
    }
    if (currentPath === '/privacy') {
      return <PrivacyPolicyPage onNavigate={navigate} />;
    }
    return <NotFound onNavigate={navigate} />;
  };

  return (
    <div className="min-h-screen bg-[#f6f5f4] dark:bg-[#09090b] text-[#000000] dark:text-[#ffffff] flex flex-col font-sans selection:bg-[#000000] dark:selection:bg-[#ffffff] selection:text-[#ffffff] dark:selection:text-[#000000] transition-colors duration-200">
      {/* Site Header */}
      <Header
        currentPath={currentPath}
        onNavigate={navigate}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />

      {/* Main Page Body */}
      <main className="flex-1">
        {renderCurrentPage()}
      </main>

      {/* Site Footer */}
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default App;
