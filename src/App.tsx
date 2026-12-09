import { Component, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { MainMenu } from './ui/MainMenu';
import { ChapterSelect } from './ui/ChapterSelect';
import { ShopScreen } from './ui/ShopScreen';
import { SettingsPanel } from './ui/SettingsPanel';
import { PauseMenu } from './ui/PauseMenu';
import { CompletionCard } from './ui/CompletionCard';
import { Hud } from './components/Hud';
import { Joystick } from './components/Joystick';
import { ActionButtons } from './components/ActionButtons';
import { TouchLook } from './components/TouchLook';
import { Stage1Scene } from './scenes/Stage1Scene';
import { Chapter1Scene } from './scenes/Chapter1Scene';
import { Chapter2Scene } from './scenes/Chapter2Scene';
import { Chapter3Scene } from './scenes/Chapter3Scene';
import { Chapter4Scene } from './scenes/Chapter4Scene';
import { appStore, setHud, useAppValue, useOverlay } from './game/state';
import { QUALITY } from './game/quality';
import { audio } from './systems/audio';
import { attachKeyboard, resetInput } from './systems/input';

class GraphicsBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#05080f] p-6 text-center">
          <div className="text-[16px] font-black text-white">تعذّر تشغيل الرسوميات ثلاثية الأبعاد</div>
          <p className="max-w-[300px] text-[12px] leading-relaxed text-white/60">
            جرّب متصفح كروم محدّث على أندرويد، وتأكد من تفعيل تسريع الرسوميات. لو المشكلة مستمرة أبلغني.
          </p>
          <code className="max-w-[320px] break-words rounded bg-white/5 p-2 text-[9px] text-white/35">
            {this.state.error}
          </code>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const screen = useAppValue((s) => s.screen);
  const paused = useAppValue((s) => s.paused);
  const chapter = useAppValue((s) => s.chapter);
  const quality = useAppValue((s) => s.settings.quality);
  const muted = useAppValue((s) => s.settings.muted);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [flightUi, setFlightUi] = useState(false);
  useEffect(() => {
    const onFlight = (e: Event) => setFlightUi(Boolean((e as CustomEvent).detail));
    window.addEventListener('bh-flight', onFlight);
    return () => window.removeEventListener('bh-flight', onFlight);
  }, []);
  const overlay = useOverlay();

  useEffect(() => {
    attachKeyboard();
  }, []);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).__bhStartChapter = (id: number) => {
      appStore.set({ screen: 'playing', chapter: id, paused: false });
      setHud({ objective: '', hint: '', prompt: null });
    };
  }, []);

  // Mobile browsers can keep a stale canvas size after rotation.
  useEffect(() => {
    const nudge = () => {
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
    };
    window.addEventListener('orientationchange', nudge);
    window.addEventListener('resize', nudge);
    return () => {
      window.removeEventListener('orientationchange', nudge);
      window.removeEventListener('resize', nudge);
    };
  }, []);

  useEffect(() => {
    audio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && appStore.get().screen === 'playing') {
        appStore.set({ paused: true });
        resetInput();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const startChapter = (id: number) => {
    audio.init();
    audio.setMuted(appStore.get().settings.muted);
    resetInput();
    setCompleted(false);
    setSettingsOpen(false);
    setHud({ objective: '', hint: '', prompt: null });
    appStore.set({ screen: 'playing', chapter: id, paused: false });
  };

  const quitToMenu = () => {
    resetInput();
    setSettingsOpen(false);
    setCompleted(false);
    appStore.set({ screen: 'menu', chapter: null, paused: false });
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-void font-cairo no-select">
      {screen === 'menu' && (
        <MainMenu
          onStart={() => startChapter(0)}
          onChapters={() => appStore.set({ screen: 'chapters' })}
          onSettings={() => setSettingsOpen(true)}
          onShop={() => appStore.set({ screen: 'shop' })}
        />
      )}

      {screen === 'shop' && <ShopScreen onBack={() => appStore.set({ screen: 'menu' })} />}

      {screen === 'chapters' && (
        <ChapterSelect onSelect={(id) => startChapter(id)} onBack={() => appStore.set({ screen: 'menu' })} />
      )}

      {screen === 'playing' && (
        <div className="absolute inset-0">
          <GraphicsBoundary>
            <Canvas
              dpr={QUALITY[quality].dpr}
              shadows
              gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
              camera={{ fov: 62, near: 0.1, far: 900, position: [0, 4, 14] }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 1.08;
              }}
            >
              <Suspense fallback={null}>
                {chapter === 0 && <Stage1Scene quality={quality} onComplete={() => setCompleted(true)} />}
                {chapter === 1 && <Chapter1Scene quality={quality} onComplete={() => setCompleted(true)} />}
                {chapter === 2 && <Chapter2Scene quality={quality} onComplete={() => setCompleted(true)} />}
                {chapter === 3 && <Chapter3Scene quality={quality} onComplete={() => setCompleted(true)} />}
                {chapter === 4 && <Chapter4Scene quality={quality} onComplete={() => setCompleted(true)} />}
              </Suspense>
            </Canvas>
          </GraphicsBoundary>

          <TouchLook />
          <Hud
            onPause={() => {
              appStore.set({ paused: true });
              resetInput();
            }}
          />
          <div className="safe-b pointer-events-none absolute inset-0 z-20">
            <Joystick />
            <div className="absolute bottom-4 right-4">
              <ActionButtons mode={chapter === 1 && flightUi ? 'flight' : 'ground'} />
            </div>
          </div>

          {overlay.label && (
            <button
              type="button"
              onClick={() => overlay.action?.()}
              className="pointer-events-auto absolute left-1/2 top-[36%] z-40 -translate-x-1/2 rounded-2xl border border-ice/50 bg-black/75 px-6 py-3 text-[13px] font-extrabold text-white backdrop-blur active:scale-95"
            >
              {overlay.label}
            </button>
          )}

          {paused && !settingsOpen && (
            <PauseMenu
              onResume={() => appStore.set({ paused: false })}
              onSettings={() => setSettingsOpen(true)}
              onQuit={quitToMenu}
            />
          )}

          {completed && !paused && !settingsOpen && (
            <CompletionCard
              title={chapter === 1 ? 'أكملت الفصل 1' : chapter === 2 ? 'أكملت الفصل 2' : chapter === 3 ? 'أكملت الفصل 3' : chapter === 4 ? 'المهمة اكتملت' : 'أكملت التدريب'}
              body={
                chapter === 1
                  ? 'التحمت بمحطة إنديورانس وعبرت الثقب الدودي.\n\nرسالة من الأرض: «أبي، الإشارة بتاعتك وصلت. كمّل.»'
                  : chapter === 2
                    ? 'أشعلت الأعمدة الثلاث وأقلعت قبل الموجة.\n\nمورف: «الوقت هنا بيكلفنا سنين. اتحرك.»'
                    : chapter === 3
                      ? 'أعدت تشغيل جهاز الإرسال واستعدت الاتصال.\n\nرسالة من الأرض: «٢٣ سنة عدّت. أنا كبرت، وانت لسه بتحاول.»'
                      : chapter === 4
                        ? (() => {
                            let ending: string | null = null;
                            try {
                              ending = localStorage.getItem('bh.ending.v1');
                            } catch {
                              ending = null;
                            }
                            return ending === 'stay'
                              ? 'حاذيت العقد الأربع ونزلت للمستوى الثاني، واخترت تفضل جوه التيسراكت.\n\n«بابا، أنا مش زعلانة. أنت بتحاول، وده اللي وصلني.»'
                              : 'حاذيت العقد الأربع ونزلت للمستوى الثاني، واخترت تبعت الرسالة للأرض.\n\n«المعادلة اللي بعتها أنقذت الأرض. شكرًا يا أبي.»';
                          })()
                        : 'الحركة والكاميرا والجويستيك والدفع النفاث كلها تعمل. الخطوة التالية: الفصل 1 (المدار والثقب الدودي).'
              }
              onContinue={() => setCompleted(false)}
              onMenu={quitToMenu}
            />
          )}
        </div>
      )}

      {settingsOpen && <SettingsPanel onBack={() => setSettingsOpen(false)} />}
    </div>
  );
}
