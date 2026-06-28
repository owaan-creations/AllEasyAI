import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import BorderGlow from './BorderGlow';
import Aurora from './Aurora';
import './LandingPage.css';

function useThrottledScroll() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const h = document.documentElement.scrollHeight - window.innerHeight;
          setProgress(h > 0 ? window.scrollY / h : 0);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return progress;
}

function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

function AnimatedCounter({ target, suffix = '', duration = 2000 }: { target: number; suffix?: string; duration?: number }) {
  const { ref, inView } = useInView(0.3);
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [inView, target, duration]);
  return <span ref={ref} className="lp-counter">{val.toLocaleString()}{suffix}</span>;
}

function MouseGlow() {
  const glowRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const posRef = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      posRef.current = { x: e.clientX, y: e.clientY };
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          if (glowRef.current) {
            glowRef.current.style.left = `${posRef.current.x}px`;
            glowRef.current.style.top = `${posRef.current.y}px`;
          }
          rafRef.current = 0;
        });
      }
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => { window.removeEventListener('mousemove', onMove); cancelAnimationFrame(rafRef.current); };
  }, []);
  return <div ref={glowRef} className="lp-mouse-glow" />;
}

function ScrollProgressBar({ progress }: { progress: number }) {
  return (
    <div className="lp-scroll-bar">
      <div className="lp-scroll-bar-fill" style={{ transform: `scaleX(${progress})` }} />
    </div>
  );
}

function TextReveal({ children, delay = 0, className = '', key }: { children: React.ReactNode; delay?: number; className?: string; key?: React.Key }) {
  const { ref, inView } = useInView(0.1);
  return (
    <div ref={ref} className={`lp-text-reveal ${inView ? 'lp-text-reveal--visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function SlideReveal({ children, direction = 'up', delay = 0, className = '', key }: {
  children: React.ReactNode; direction?: 'up' | 'down' | 'left' | 'right'; delay?: number; className?: string; key?: React.Key;
}) {
  const { ref, inView } = useInView(0.1);
  const dirClass = direction === 'up' ? 'lp-slide-up' : direction === 'down' ? 'lp-slide-down' :
    direction === 'left' ? 'lp-slide-left' : 'lp-slide-right';
  return (
    <div ref={ref} className={`lp-slide-reveal ${dirClass} ${inView ? 'lp-slide-reveal--visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function ParallaxSection({ children, speed = 0.3, className = '' }: { children: React.ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          if (!ref.current) { ticking = false; return; }
          const rect = ref.current.getBoundingClientRect();
          const center = rect.top + rect.height / 2;
          const viewCenter = window.innerHeight / 2;
          setOffset((center - viewCenter) * speed);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [speed]);
  return (
    <div ref={ref} className={className} style={{ transform: `translateY(${offset}px)`, willChange: 'transform' }}>
      {children}
    </div>
  );
}

function FloatingParticle({ index }: { index: number; key?: React.Key }) {
  const style = useMemo(() => ({
    left: `${Math.random() * 100}%`,
    animationDelay: `${Math.random() * 8}s`,
    animationDuration: `${6 + Math.random() * 8}s`,
    width: `${2 + Math.random() * 4}px`,
    height: `${2 + Math.random() * 4}px`,
    opacity: 0.15 + Math.random() * 0.25,
  }), []);
  return <div className="lp-particle" style={style} />;
}

const FEATURES = [
  { icon: '🔍', title: 'AI Lead Generation', desc: 'Find local businesses instantly. Enter any niche + city, get phone numbers, addresses, and Google Maps data in seconds.' },
  { icon: '🌐', title: 'AI Website Builder', desc: 'Generate professional websites for any business type with one click. Custom design, SEO-optimized, mobile-ready. No coding needed at all.' },
  { icon: '📞', title: 'AI Cold Call Practice', desc: 'Practice real sales conversations with AI. Get scored on tone, objection handling, and closing. English male voice, real-time feedback.' },
  { icon: '✏️', title: 'AI Site Editor', desc: 'Chat to edit your published sites. Change colors, text, layouts — just tell the AI what you want. Changes go live instantly.' },
  { icon: '📊', title: 'Dashboard & Analytics', desc: 'Track leads, sites, calls, and edits in one place. See your progress, limits, and usage at a glance.' },
  { icon: '💬', title: 'WhatsApp Integration', desc: 'One-tap WhatsApp outreach to leads. Pre-loaded templates. Track who you contacted and who responded.' },
];

const STEPS = [
  { num: '01', title: 'Find Leads', desc: 'Enter a niche and city. AI scans Google Maps and finds real businesses with phone numbers, addresses, and categories.' },
  { num: '02', title: 'Build a Site', desc: 'Select a lead. AI generates a custom, professional website for that business in seconds. One click to publish.' },
  { num: '03', title: 'Practice the Pitch', desc: 'Use AI Cold Call to rehearse your sales conversation. Practice objection handling, closing, and tone before calling.' },
  { num: '04', title: 'Close the Deal', desc: 'Call the business with confidence. Offer them the website you built. Get paid. Repeat.' },
];

const PLANS = [
  { key: 'free', name: 'Free', price: '$0', period: 'forever', badge: '', features: ['3 leads / month', '1 website', '1 live site', '3 min calls / day', 'No site edits'], cta: 'Get Started Free', popular: false },
  { key: 'easyCents', name: 'EasyCents', price: '$5.49', period: '/mo', badge: '', features: ['399 leads / month', '50 websites', '11 live sites', '40 min calls / day', '3 edits / site', 'Download code'], cta: 'Start Free Trial', popular: false },
  { key: 'easyDollar', name: 'EasyDollar', price: '$11.99', period: '/mo', badge: 'Most Popular', features: ['1,000 leads / month', '100 websites', '25 live sites', '90 min calls / day', '10 edits / site', 'Download code'], cta: 'Start Free Trial', popular: true },
  { key: 'easyGrand', name: 'EasyGrand', price: '$19.99', period: '/mo', badge: 'Best Value', features: ['Unlimited leads', 'Unlimited websites', 'Unlimited live sites', 'Unlimited calls', 'Unlimited edits', 'Download code', 'Priority support'], cta: 'Start Free Trial', popular: false },
];

const FAQS = [
  { q: 'What is AllEasy.ai?', a: 'AllEasy.ai is an AI-powered sales co-pilot for freelancers and developers. It helps you find local business leads, generate professional websites with AI, practice cold calls, and close deals — all from one dashboard.' },
  { q: 'Is it really free?', a: 'Yes! The Free plan gives you 3 leads per month, 1 website, 1 live site, and 3 minutes of AI call practice per day. No credit card required. Upgrade anytime for more.' },
  { q: 'How does lead generation work?', a: 'Enter a business type (like "coffee shop") and a city. Our AI searches Google Maps and extracts real business data — names, phone numbers, addresses, and categories. You get verified, actionable leads.' },
  { q: 'How does the website builder work?', a: 'Select a lead from your list. AI analyzes the business type and generates a custom, professional website with the right content, design, and SEO. One click to publish. No coding needed.' },
  { q: 'Can I practice cold calls?', a: 'Yes! AI Cold Call lets you practice real sales conversations. The AI plays the role of a business owner. You get scored on tone, objection handling, and closing. English male voice, real-time feedback.' },
  { q: 'Is there a mobile app?', a: 'Not yet, but AllEasy.ai works perfectly on mobile browsers. The entire dashboard is responsive and optimized for phones and tablets.' },
  { q: 'What payment methods do you accept?', a: 'We accept all major credit cards and debit cards. Payment processing is secure and handled by industry-leading providers. Plans are billed monthly.' },
  { q: 'Can I download the website code?', a: 'Yes! EasyCents, EasyDollar, and EasyGrand plans let you download the full HTML/CSS/JS code for any site you generate. Host it anywhere you want.' },
  { q: 'How many websites can I create?', a: 'Free: 1 total, 1 live. EasyCents: 50 total, 11 live. EasyDollar: 100 total, 25 live. EasyGrand: unlimited everything.' },
  { q: 'What voice languages are supported?', a: 'Currently, AI Cold Call supports English only with a natural male voice (Puck). We plan to add more languages in the future.' },
  { q: 'Is my data safe?', a: 'Absolutely. Your data is encrypted, stored securely, and never shared. Sites are hosted on our servers. We use industry-standard security practices.' },
  { q: 'Can I edit sites after publishing?', a: 'EasyCents: 3 edits per site. EasyDollar: 10 edits per site. EasyGrand: unlimited edits. Just chat with the AI editor to make changes.' },
  { q: 'Who is AllEasy.ai for?', a: 'Freelancers, web developers, digital agencies, and anyone who wants to sell websites to local businesses. It is especially powerful for developers in developing countries looking to earn globally.' },
  { q: 'How do I get started?', a: 'Click "Get Started Free", sign in with Google, and you are in. Start finding leads, building sites, and practicing calls immediately. No setup required.' },
  { q: 'What happens when my plan runs out?', a: 'Your usage resets each month. If you hit your limit, you can upgrade to a higher plan instantly. Your existing sites stay live — you just cannot create new ones until next month or until you upgrade.' },
];

export default function LandingPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const scrollProgress = useThrottledScroll();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showAdPopup, setShowAdPopup] = useState(false);
  const adRef = useRef<HTMLDivElement>(null);
  const adLoaded = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    const prevOverflow = document.body.style.overflow;
    const prevHeight = document.body.style.height;
    document.body.style.overflow = 'auto';
    document.body.style.height = 'auto';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.height = prevHeight;
    };
  }, []);

  useEffect(() => {
    if (!showAdPopup || !adRef.current || adLoaded.current) return;
    adLoaded.current = true;
    const s = document.createElement('script');
    s.src = 'https://quge5.com/88/tag.min.js';
    s.dataset.zone = '11212940';
    s.async = true;
    s.dataset.cfasync = 'false';
    adRef.current.appendChild(s);
  }, [showAdPopup]);

  const handleGetStarted = useCallback(() => {
    setShowAdPopup(true);
    setTimeout(() => {
      setShowAdPopup(false);
      adLoaded.current = false;
      onNavigate('/app');
    }, 4000);
  }, [onNavigate]);

  const scrollTo = useCallback((id: string) => {
    setMobileMenu(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="lp-root">
      {showAdPopup && (
        <div className="lp-ad-popup" onClick={() => { setShowAdPopup(false); adLoaded.current = false; onNavigate('/app'); }}>
          <div className="lp-ad-popup-inner" onClick={(e) => e.stopPropagation()}>
            <div ref={adRef} className="lp-ad-popup-content" />
            <button className="lp-ad-popup-skip" onClick={() => { setShowAdPopup(false); adLoaded.current = false; onNavigate('/app'); }}>Skip →</button>
          </div>
        </div>
      )}
      <MouseGlow />
      <ScrollProgressBar progress={scrollProgress} />

      {/* ══════════ NAV ══════════ */}
      <nav className="lp-nav">
        <div className="lp-nav-inner">
          <div className="lp-nav-brand" style={{ cursor: 'pointer' }} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <span className="lp-nav-logo">⚡</span>
            <span className="lp-nav-name">AllEasy<span className="lp-nav-dot">.ai</span></span>
          </div>
          <div className="lp-nav-links">
            <a href="#features" onClick={(e) => { e.preventDefault(); scrollTo('features'); }}>Features</a>
            <a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works'); }}>How It Works</a>
            <a href="#pricing" onClick={(e) => { e.preventDefault(); scrollTo('pricing'); }}>Pricing</a>
            <a href="#faq" onClick={(e) => { e.preventDefault(); scrollTo('faq'); }}>FAQ</a>
          </div>
          <div className="lp-nav-actions">
            <button className="lp-btn lp-btn-ghost" onClick={() => onNavigate('/app')}>Log In</button>
            <button className="lp-btn lp-btn-primary" onClick={handleGetStarted}>Get Started Free</button>
          </div>
          <button className="lp-nav-hamburger" onClick={() => setMobileMenu(!mobileMenu)}>
            <span /><span /><span />
          </button>
        </div>
        {mobileMenu && (
          <div className="lp-mobile-menu">
            <a href="#features" onClick={(e) => { e.preventDefault(); scrollTo('features'); }}>Features</a>
            <a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works'); }}>How It Works</a>
            <a href="#pricing" onClick={(e) => { e.preventDefault(); scrollTo('pricing'); }}>Pricing</a>
            <a href="#faq" onClick={(e) => { e.preventDefault(); scrollTo('faq'); }}>FAQ</a>
            <button className="lp-btn lp-btn-primary" onClick={handleGetStarted}>Get Started Free</button>
          </div>
        )}
      </nav>

      {/* ══════════ HERO ══════════ */}
      <section className="lp-hero">
        <div className="lp-hero-aurora">
          <Aurora colorStops={['#6366f1', '#a855f7', '#ec4899']} speed={1.5} amplitude={1.2} blend={0.6} />
        </div>
        <div className="lp-hero-overlay" />
        <div className="lp-hero-particles">
          {Array.from({ length: 30 }, (_, i) => <FloatingParticle key={i} index={i} />)}
        </div>
        <div className="lp-hero-content">
          <div className="lp-hero-enter" style={{ animationDelay: '0.1s' }}>
            <div className="lp-badge">AI-Powered Sales Co-Pilot</div>
          </div>
          <div className="lp-hero-enter" style={{ animationDelay: '0.25s' }}>
            <h1 className="lp-hero-title">
              Turn Cold Leads<br />
              Into <span className="lp-gradient-text">Paying Customers</span>
            </h1>
          </div>
          <div className="lp-hero-enter" style={{ animationDelay: '0.4s' }}>
            <p className="lp-hero-sub">
              Find local business leads, generate professional websites with AI,<br className="lp-br-desktop" />
              practice cold calls, and close deals — all from one dashboard.
            </p>
          </div>
          <div className="lp-hero-enter" style={{ animationDelay: '0.55s' }}>
            <div className="lp-hero-ctas">
              <button className="lp-btn lp-btn-primary lp-btn-lg" onClick={handleGetStarted}>
                Get Started Free
                <span className="lp-btn-arrow">→</span>
              </button>
              <a href="#how-it-works" className="lp-btn lp-btn-outline lp-btn-lg" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works'); }}>
                See How It Works
              </a>
            </div>
          </div>
          <div className="lp-hero-enter" style={{ animationDelay: '0.7s' }}>
            <p className="lp-hero-note">No credit card required · Free forever plan</p>
          </div>
        </div>
        <div className="lp-hero-scroll-hint">
          <div className="lp-scroll-mouse">
            <div className="lp-scroll-wheel" />
          </div>
        </div>
      </section>

      {/* ══════════ STATS ══════════ */}
      <section className="lp-stats">
        <div className="lp-container">
          <div className="lp-stats-grid">
            <SlideReveal delay={0}>
              <div className="lp-stat">
                <AnimatedCounter target={10000} suffix="+" />
                <span className="lp-stat-label">Active Users</span>
              </div>
            </SlideReveal>
            <SlideReveal delay={100}>
              <div className="lp-stat">
                <AnimatedCounter target={500000} suffix="+" />
                <span className="lp-stat-label">Leads Generated</span>
              </div>
            </SlideReveal>
            <SlideReveal delay={200}>
              <div className="lp-stat">
                <AnimatedCounter target={50000} suffix="+" />
                <span className="lp-stat-label">Sites Built</span>
              </div>
            </SlideReveal>
            <SlideReveal delay={300}>
              <div className="lp-stat">
                <AnimatedCounter target={1000000} suffix="+" />
                <span className="lp-stat-label">Practice Calls</span>
              </div>
            </SlideReveal>
          </div>
        </div>
      </section>

      {/* ══════════ FEATURES ══════════ */}
      <section id="features" className="lp-section">
        <div className="lp-container">
          <TextReveal>
            <div className="lp-section-header">
              <span className="lp-section-tag">Features</span>
              <h2 className="lp-section-title">Everything you need to <span className="lp-gradient-text">close deals</span></h2>
              <p className="lp-section-desc">From finding leads to closing sales — one AI-powered platform.</p>
            </div>
          </TextReveal>
          <div className="lp-features-grid">
            {FEATURES.map((f, i) => (
              <SlideReveal key={f.title} direction="up" delay={i * 80}>
                <BorderGlow
                  edgeSensitivity={25}
                  glowColor="250 80% 70%"
                  backgroundColor="#0f0f1a"
                  borderRadius={20}
                  glowRadius={30}
                  glowIntensity={0.8}
                  coneSpread={20}
                  colors={['#6366f1', '#a855f7', '#ec4899']}
                >
                  <div className="lp-feature-card">
                    <div className="lp-feature-icon">{f.icon}</div>
                    <h3 className="lp-feature-title">{f.title}</h3>
                    <p className="lp-feature-desc">{f.desc}</p>
                  </div>
                </BorderGlow>
              </SlideReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ HOW IT WORKS ══════════ */}
      <section id="how-it-works" className="lp-section lp-section-dark">
        <div className="lp-container">
          <TextReveal>
            <div className="lp-section-header">
              <span className="lp-section-tag">How It Works</span>
              <h2 className="lp-section-title">4 steps to <span className="lp-gradient-text">your first sale</span></h2>
              <p className="lp-section-desc">No experience needed. Start finding leads and building sites in minutes.</p>
            </div>
          </TextReveal>
          <div className="lp-steps">
            <div className="lp-steps-line" />
            {STEPS.map((s, i) => (
              <SlideReveal key={s.num} direction={i % 2 === 0 ? 'left' : 'right'} delay={i * 120}>
                <div className={`lp-step ${i % 2 === 0 ? 'lp-step--left' : 'lp-step--right'}`}>
                  <div className="lp-step-num">{s.num}</div>
                  <div className="lp-step-content">
                    <h3 className="lp-step-title">{s.title}</h3>
                    <p className="lp-step-desc">{s.desc}</p>
                  </div>
                </div>
              </SlideReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ SHOWCASE ══════════ */}
      <section className="lp-section lp-showcase">
        <div className="lp-container">
          <TextReveal>
            <div className="lp-section-header">
              <span className="lp-section-tag">Showcase</span>
              <h2 className="lp-section-title">See what <span className="lp-gradient-text">AI can build</span></h2>
              <p className="lp-section-desc">Real websites generated by AllEasy.ai — in seconds, not hours.</p>
            </div>
          </TextReveal>
          <div className="lp-showcase-grid">
            {[
              { name: 'Coffee Shop', color: '#6366f1', url: '/showcase/coffee-shop.html', time: '21.4s' },
              { name: 'Fitness Gym', color: '#ec4899', url: '/showcase/gym.html', time: '28.7s' },
              { name: 'Hair Salon', color: '#a855f7', url: '/showcase/salon.html', time: '19.2s' },
              { name: 'Restaurant', color: '#10b981', url: '/showcase/restaurant.html', time: '24.1s' },
            ].map((item, i) => (
              <SlideReveal key={item.name} direction="up" delay={i * 100}>
                <ParallaxSection speed={0.08}>
                  <div className="lp-showcase-card" style={{ '--card-accent': item.color } as React.CSSProperties}>
                    <div className="lp-showcase-preview">
                      <iframe src={item.url} className="lp-showcase-iframe" loading="lazy" title={`${item.name} website generated by AI`} sandbox="allow-same-origin allow-scripts" />
                    </div>
                    <div className="lp-showcase-info">
                      <span className="lp-showcase-badge" style={{ color: item.color }}>AI Generated</span>
                      <h3>{item.name} Website</h3>
                      <p>Generated in {item.time}</p>
                    </div>
                  </div>
                </ParallaxSection>
              </SlideReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ PRICING ══════════ */}
      <section id="pricing" className="lp-section">
        <div className="lp-container">
          <TextReveal>
            <div className="lp-section-header">
              <span className="lp-section-tag">Pricing</span>
              <h2 className="lp-section-title">Start free. <span className="lp-gradient-text">Scale when ready.</span></h2>
              <p className="lp-section-desc">
                Start with the Free tier — no credit card needed. Upgrade anytime.
              </p>
            </div>
          </TextReveal>
          <div className="lp-pricing-grid">
            {PLANS.map((p, i) => (
              <SlideReveal key={p.key} direction="up" delay={i * 80}>
                <div className={`lp-pricing-card ${p.popular ? 'lp-pricing-card--popular' : ''}`}>
                  {p.badge && <div className="lp-pricing-badge">{p.badge}</div>}
                  <div className="lp-pricing-header">
                    <h3 className="lp-pricing-name">{p.name}</h3>
                    <div className="lp-pricing-price">
                      <span className="lp-pricing-amount">{p.price}</span>
                      <span className="lp-pricing-period">{p.period}</span>
                    </div>
                  </div>
                  <ul className="lp-pricing-features">
                    {p.features.map(f => <li key={f}>{f}</li>)}
                  </ul>
                  <div className="lp-pricing-action">
                    {p.key === 'free' ? (
                      <button className="lp-btn lp-btn-block lp-btn-primary" onClick={handleGetStarted}>Get Started Free</button>
                    ) : (
                      <div className="lp-pricing-soon">
                        <span className="lp-pricing-soon-dot" />
                        Coming Soon
                      </div>
                    )}
                  </div>
                </div>
              </SlideReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ FAQ ══════════ */}
      <section id="faq" className="lp-section lp-section-dark">
        <div className="lp-container lp-container-narrow">
          <TextReveal>
            <div className="lp-section-header">
              <span className="lp-section-tag">FAQ</span>
              <h2 className="lp-section-title">Got questions?</h2>
              <p className="lp-section-desc">Everything you need to know about AllEasy.ai.</p>
            </div>
          </TextReveal>
          <div className="lp-faq-list">
            {FAQS.map((f, i) => (
              <SlideReveal key={i} direction="up" delay={i * 40}>
                <div className={`lp-faq-item ${openFaq === i ? 'lp-faq-item--open' : ''}`}
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <div className="lp-faq-question">
                    <span>{f.q}</span>
                    <span className="lp-faq-chevron">›</span>
                  </div>
                  <div className="lp-faq-answer">
                    <p>{f.a}</p>
                  </div>
                </div>
              </SlideReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ CTA ══════════ */}
      <section className="lp-section lp-cta-section">
        <div className="lp-cta-aurora">
          <Aurora colorStops={['#6366f1', '#a855f7', '#ec4899']} speed={1.2} amplitude={1.0} blend={0.6} />
        </div>
        <div className="lp-cta-overlay" />
        <div className="lp-container lp-cta-content">
          <TextReveal>
            <h2 className="lp-cta-title">Ready to start <span className="lp-gradient-text">closing deals?</span></h2>
          </TextReveal>
          <TextReveal delay={100}>
            <p className="lp-cta-desc">Join thousands of freelancers and developers who are earning with AllEasy.ai. Start free — no credit card required.</p>
          </TextReveal>
          <TextReveal delay={200}>
            <div className="lp-hero-ctas">
              <button className="lp-btn lp-btn-primary lp-btn-lg" onClick={handleGetStarted}>
                Get Started Free
                <span className="lp-btn-arrow">→</span>
              </button>
            </div>
          </TextReveal>
        </div>
      </section>

      {/* ══════════ FOOTER ══════════ */}
      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div className="lp-footer-brand">
              <span className="lp-nav-logo">⚡</span>
              <span className="lp-nav-name">AllEasy<span className="lp-nav-dot">.ai</span></span>
              <p>AI-powered sales co-pilot for freelancers and developers.</p>
            </div>
            <div className="lp-footer-col">
              <h4>Product</h4>
              <a href="#features">Features</a>
              <a href="#how-it-works">How It Works</a>
              <a href="#pricing">Pricing</a>
            </div>
            <div className="lp-footer-col">
              <h4>Support</h4>
              <a href="#faq">FAQ</a>
              <a href="mailto:support@alleasy.ai">Contact</a>
            </div>
            <div className="lp-footer-col">
              <h4>Legal</h4>
              <a href="#">Privacy Policy</a>
              <a href="#">Terms of Service</a>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <p>© 2026 AllEasy.ai. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
