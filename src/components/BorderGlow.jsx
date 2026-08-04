import { useRef, useCallback, useState, useEffect } from 'react';

function parseHSL(hslStr) {
  const match = hslStr.match(/([\d.]+)\s*([\d.]+)%?\s*([\d.]+)%?/);
  if (!match) return { h: 43, s: 96, l: 56 };
  return { h: parseFloat(match[1]), s: parseFloat(match[2]), l: parseFloat(match[3]) };
}

function buildBoxShadow(glowColor, intensity) {
  const { h, s, l } = parseHSL(glowColor);
  const base = `${h}deg ${s}% ${l}%`;
  const layers = [
    [0, 0, 0, 1, 100, true], [0, 0, 1, 0, 60, true], [0, 0, 3, 0, 50, true],
    [0, 0, 6, 0, 40, true], [0, 0, 15, 0, 30, true], [0, 0, 25, 2, 20, true],
    [0, 0, 50, 2, 10, true],
    [0, 0, 1, 0, 60, false], [0, 0, 3, 0, 50, false], [0, 0, 6, 0, 40, false],
    [0, 0, 15, 0, 30, false], [0, 0, 25, 2, 20, false], [0, 0, 50, 2, 10, false],
  ];
  return layers.map(([x, y, blur, spread, alpha, inset]) => {
    const a = Math.min(alpha * intensity, 100);
    return `${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px hsl(${base} / ${a}%)`;
  }).join(', ');
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInCubic(x) { return x * x * x; }

function animateValue({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd }) {
  const t0 = performance.now() + delay;
  function tick() {
    const elapsed = performance.now() - t0;
    const t = Math.min(elapsed / duration, 1);
    onUpdate(start + (end - start) * ease(t));
    if (t < 1) requestAnimationFrame(tick);
    else if (onEnd) onEnd();
  }
  setTimeout(() => requestAnimationFrame(tick), delay);
}

const GRADIENT_POSITIONS = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
const COLOR_MAP = [0, 1, 2, 0, 1, 2, 1];

function buildMeshGradients(colors) {
  const gradients = [];
  for (let i = 0; i < 7; i++) {
    const c = colors[Math.min(COLOR_MAP[i], colors.length - 1)];
    gradients.push(`radial-gradient(at ${GRADIENT_POSITIONS[i]}, ${c} 0px, transparent 50%)`);
  }
  gradients.push(`linear-gradient(${colors[0]} 0 100%)`);
  return gradients;
}

const BorderGlow = ({
  children,
  className = '',
  edgeSensitivity = 30,
  glowColor = '43 96 56', // Gold HSL (Warm Gold)
  backgroundColor,
  borderRadius = 16,
  glowRadius = 35,
  glowIntensity = 1.0,
  coneSpread = 30,
  animated = false,
  colors = ['#fbbf24', '#f59e0b', '#d97706'], // Warm Gold, Luminous Amber, Deep Gold
  fillOpacity = 0.4,
}) => {
  const cardRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 150, y: 150, px: 50, py: 50 });
  const [cursorAngle, setCursorAngle] = useState(45);
  const [edgeProximity, setEdgeProximity] = useState(0);
  const [sweepActive, setSweepActive] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const checkDark = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    };
    checkDark();

    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const getCenterOfElement = useCallback((el) => {
    const { width, height } = el.getBoundingClientRect();
    return [width / 2, height / 2];
  }, []);

  const getEdgeProximity = useCallback((el, x, y) => {
    const [cx, cy] = getCenterOfElement(el);
    const dx = x - cx;
    const dy = y - cy;
    let kx = Infinity;
    let ky = Infinity;
    if (dx !== 0) kx = cx / Math.abs(dx);
    if (dy !== 0) ky = cy / Math.abs(dy);
    return Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
  }, [getCenterOfElement]);

  const getCursorAngle = useCallback((el, x, y) => {
    const [cx, cy] = getCenterOfElement(el);
    const dx = x - cx;
    const dy = y - cy;
    if (dx === 0 && dy === 0) return 0;
    const radians = Math.atan2(dy, dx);
    let degrees = radians * (180 / Math.PI) + 90;
    if (degrees < 0) degrees += 360;
    return degrees;
  }, [getCenterOfElement]);

  const handlePointerMove = useCallback((e) => {
    if (!isDarkMode) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setCursorPos({ x, y, px: (x / rect.width) * 100, py: (y / rect.height) * 100 });
    setEdgeProximity(getEdgeProximity(card, x, y));
    setCursorAngle(getCursorAngle(card, x, y));
  }, [getEdgeProximity, getCursorAngle, isDarkMode]);

  useEffect(() => {
    if (!animated || !isDarkMode) return;
    const angleStart = 110;
    const angleEnd = 465;
    setSweepActive(true);
    setCursorAngle(angleStart);

    animateValue({ duration: 500, onUpdate: v => setEdgeProximity(v / 100) });
    animateValue({ ease: easeInCubic, duration: 1500, end: 50, onUpdate: v => {
      setCursorAngle((angleEnd - angleStart) * (v / 100) + angleStart);
    }});
    animateValue({ ease: easeOutCubic, delay: 1500, duration: 2250, start: 50, end: 100, onUpdate: v => {
      setCursorAngle((angleEnd - angleStart) * (v / 100) + angleStart);
    }});
    animateValue({ ease: easeInCubic, delay: 2500, duration: 1500, start: 100, end: 0,
      onUpdate: v => setEdgeProximity(v / 100),
      onEnd: () => setSweepActive(false),
    });
  }, [animated, isDarkMode]);

  const colorSensitivity = edgeSensitivity + 15;
  const isVisible = isDarkMode && (isHovered || sweepActive);
  const borderOpacity = isVisible
    ? Math.max(0, (edgeProximity * 100 - colorSensitivity) / (100 - colorSensitivity))
    : 0;
  const glowOpacity = isVisible
    ? Math.max(0, (edgeProximity * 100 - edgeSensitivity) / (100 - edgeSensitivity))
    : 0;

  const meshGradients = buildMeshGradients(colors);
  const borderBg = meshGradients.map(g => `${g} border-box`);
  const fillBg = meshGradients.map(g => `${g} padding-box`);

  const effectiveBg = backgroundColor || (isDarkMode ? '#18181b' : '#ffffff');

  // Radial mask lock to cursor x,y guarantees perfect edge and bottom alignment
  const lightMask = `radial-gradient(circle 350px at ${cursorPos.x}px ${cursorPos.y}px, black 0%, transparent 80%)`;

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      className={`relative grid isolate border ${isDarkMode ? 'border-[#3f3f46]/40' : 'border-[#e6e6e6]'} transition-colors duration-200 ${className}`}
      style={{
        background: effectiveBg,
        borderRadius: `${borderRadius}px`,
        transform: 'translate3d(0, 0, 0.01px)',
        boxShadow: isDarkMode
          ? 'rgba(0,0,0,0.4) 0 4px 20px'
          : '0 0.175px 1.041px rgba(0,0,0,0.01), 0 0.8px 2.925px rgba(0,0,0,0.02), 0 2.025px 7.847px rgba(0,0,0,0.027), 0 4px 18px rgba(0,0,0,0.04)',
      }}
    >
      {/* mesh gradient border (Gold, dark mode only) */}
      {isDarkMode && (
        <div
          className="absolute inset-0 rounded-[inherit] -z-[1] pointer-events-none"
          style={{
            border: '1.5px solid transparent',
            background: [
              `linear-gradient(${effectiveBg} 0 100%) padding-box`,
              'linear-gradient(rgb(255 255 255 / 0%) 0% 100%) border-box',
              ...borderBg,
            ].join(', '),
            opacity: borderOpacity,
            maskImage: lightMask,
            WebkitMaskImage: lightMask,
            transition: isVisible ? 'opacity 0.2s ease-out' : 'opacity 0.6s ease-in-out',
          }}
        />
      )}

      {/* mesh gradient fill near edges (dark mode only) */}
      {isDarkMode && (
        <div
          className="absolute inset-0 rounded-[inherit] -z-[1] pointer-events-none"
          style={{
            border: '1px solid transparent',
            background: fillBg.join(', '),
            maskImage: lightMask,
            WebkitMaskImage: lightMask,
            opacity: borderOpacity * fillOpacity,
            mixBlendMode: 'soft-light',
            transition: isVisible ? 'opacity 0.2s ease-out' : 'opacity 0.6s ease-in-out',
          }}
        />
      )}

      {/* outer Gold glow (dark mode only) */}
      {isDarkMode && (
        <span
          className="absolute pointer-events-none z-[1] rounded-[inherit]"
          style={{
            inset: `${-glowRadius}px`,
            maskImage: lightMask,
            WebkitMaskImage: lightMask,
            opacity: glowOpacity,
            mixBlendMode: 'plus-lighter',
            transition: isVisible ? 'opacity 0.2s ease-out' : 'opacity 0.6s ease-in-out',
          }}
        >
          <span
            className="absolute rounded-[inherit]"
            style={{
              inset: `${glowRadius}px`,
              boxShadow: buildBoxShadow(glowColor, glowIntensity),
            }}
          />
        </span>
      )}

      <div className="flex flex-col relative z-[1] w-full h-full">
        {children}
      </div>
    </div>
  );
};

export default BorderGlow;
