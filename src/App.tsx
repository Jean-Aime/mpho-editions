import { useEffect, useState } from 'react';
import { stay, type DrawerContent } from './config/experienceConfig';
import { setEntered as setEnteredState, setSoundOn } from './lib/scroll';
import { CookieConsent } from './components/CookieConsent';
import { DetailDrawer } from './components/DetailDrawer';
import { FilmSection } from './components/FilmSection';
import { FinalSection } from './components/FinalSection';
import { Hud } from './components/Hud';
import { InquiryModal } from './components/InquiryModal';
import { PinnedChapters } from './components/PinnedChapters';
import { Preloader } from './components/Preloader';
import { ScrollRail } from './components/ScrollRail';
import { StayEstimator } from './components/StayEstimator';
import { ScrollManager } from './scroll/ScrollManager';
import { ExperienceCanvas } from './three/ExperienceCanvas';
import { setAmbientEnabled, startAmbient } from './lib/audio';

if (typeof window !== 'undefined') {
  window.history.scrollRestoration = 'manual';
}

export default function App() {
  const [entered, setEntered] = useState(false);
  const [sound, setSound] = useState(false);
  const [drawer, setDrawer] = useState<DrawerContent | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [stayBrief, setStayBrief] = useState('');
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Ask browsers not to open the save / download menu on videos.
  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('video')) event.preventDefault();
    };
    const onDragStart = (event: DragEvent) => {
      if (event.target instanceof Element && event.target.closest('video')) event.preventDefault();
    };
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('dragstart', onDragStart);
    return () => {
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('dragstart', onDragStart);
    };
  }, []);

  // lock native scroll until the entry flow is complete
  useEffect(() => {
    document.body.style.overflow = entered ? '' : 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [entered]);

  const handleEnter = (withSound: boolean) => {
    setEntered(true);
    setEnteredState(true);
    setSound(withSound);
    setSoundOn(withSound);
    if (withSound) startAmbient();
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundOn(next);
    if (next) startAmbient();
    else setAmbientEnabled(false);
  };

  return (
    <div className="relative min-h-screen bg-[#0C1713]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-[#E5C99B] focus:px-5 focus:font-mono focus:text-[10px] focus:uppercase focus:tracking-[0.18em] focus:text-[#0C1713]"
      >
        Skip to content
      </a>

      <ExperienceCanvas />

      <ScrollManager
        running={entered}
        paused={Boolean(drawer) || inquiryOpen || cookieSettingsOpen}
      />

      <ScrollRail
        visible={entered}
        paused={Boolean(drawer) || inquiryOpen || cookieSettingsOpen}
      />

      <main id="main" className="relative z-10">
        <PinnedChapters onOpenDrawer={setDrawer} />
        {stay.enableCalculator ? <StayEstimator onSummary={setStayBrief} /> : null}
        <FilmSection />
        <FinalSection
          onOpenDrawer={setDrawer}
          onInquiry={() => setInquiryOpen(true)}
          onOpenCookieSettings={() => setCookieSettingsOpen(true)}
        />
      </main>

      <Hud
        sound={sound}
        onToggleSound={toggleSound}
        onOpenInquiry={() => setInquiryOpen(true)}
      />

      <DetailDrawer content={drawer} onClose={() => setDrawer(null)} />

      <InquiryModal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        stayBrief={stayBrief}
      />

      <CookieConsent
        active={entered}
        settingsOpen={cookieSettingsOpen}
        onCloseSettings={() => setCookieSettingsOpen(false)}
      />

      <Preloader onEnter={handleEnter} />
    </div>
  );
}
