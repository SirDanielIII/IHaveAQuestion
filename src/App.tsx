import {useEffect, useRef, useState} from 'react';
import './App.css';

type Screen = 'prompt' | 'valentine' | 'final';
type Sound = 'click' | 'congratulations' | 'vine_boom';
const isMobile = /Mobi|Android/i.test(navigator.userAgent);

function positionNoButton(button: HTMLButtonElement, randomize: boolean) {
    const app = button.closest('.app');
    if (!app) return;

    const rect = button.getBoundingClientRect();
    const padding = getComputedStyle(app);
    // The visual viewport also accounts for pinch zoom and mobile browser chrome.
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const minX = left + parseFloat(padding.paddingLeft);
    const minY = top + parseFloat(padding.paddingTop);
    const maxX = Math.max(minX, left + (viewport?.width ?? document.documentElement.clientWidth)
        - rect.width - parseFloat(padding.paddingRight));
    // Preserve the original 150px bottom cutoff, without allowing a negative top.
    const maxY = Math.max(minY, top + (viewport?.height ?? window.innerHeight)
        - rect.height - Math.max(150, parseFloat(padding.paddingBottom)));
    const x = randomize ? Math.min(maxX, minX + Math.floor(Math.random() * (maxX - minX + 1)))
        : Math.min(maxX, Math.max(minX, rect.left));
    const y = randomize ? Math.min(maxY, minY + Math.floor(Math.random() * (maxY - minY + 1)))
        : Math.min(maxY, Math.max(minY, rect.top));

    // Measure the layout origin now, rather than reusing a rectangle from before images/fonts loaded.
    const transform = new DOMMatrixReadOnly(getComputedStyle(button).transform);
    const originX = rect.left - transform.m41;
    const originY = rect.top - transform.m42;
    if (randomize) button.style.removeProperty('transition');
    else button.style.transition = 'none'; // A resize must put the button back in view immediately.
    button.style.transform = `translate(${String(x - originX)}px, ${String(y - originY)}px)`;
    button.dataset.moved = 'true';
}

export default function App() {
    const [screen, setScreen] = useState<Screen>('prompt');
    const noBtnRef = useRef<HTMLButtonElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const hoverEnabledRef = useRef(false);
    const audioRef = useRef<Partial<Record<Sound, HTMLAudioElement>>>({});

    function playSound(sound: Sound) {
        // Create each audio element once, on a user gesture (including touch).
        const audio = audioRef.current[sound] ??= new Audio(`${import.meta.env.BASE_URL}${sound}.mp3`);
        if (sound === 'vine_boom') {
            audio.pause();
            audio.currentTime = 0;
        }
        void audio.play().catch(() => {
            // Sound is optional; a browser blocking playback must not interrupt the question.
        });
    }

    function playClick() {
        if (!isMobile) playSound('click');
    }

    useEffect(() => {
        const sounds = audioRef.current;
        return () => {
            Object.values(sounds).forEach(audio => {
                audio.pause();
            });
        };
    }, []);

    useEffect(() => {
        if (screen !== 'prompt') headingRef.current?.focus({preventScroll: true});
        const button = noBtnRef.current;
        if (!button) return;

        hoverEnabledRef.current = false;
        const timer = window.setTimeout(() => { hoverEnabledRef.current = true; }, 10);

        const keepInView = () => {
            if (button.dataset.moved) positionNoButton(button, false);
        };
        // Recheck after rotation, zoom, browser toolbar changes, or a late font load.
        const observer = new ResizeObserver(keepInView);
        observer.observe(button);
        window.addEventListener('resize', keepInView);
        window.addEventListener('scroll', keepInView);
        window.visualViewport?.addEventListener('resize', keepInView);
        window.visualViewport?.addEventListener('scroll', keepInView);
        return () => {
            window.clearTimeout(timer);
            hoverEnabledRef.current = false;
            observer.disconnect();
            window.removeEventListener('resize', keepInView);
            window.removeEventListener('scroll', keepInView);
            window.visualViewport?.removeEventListener('resize', keepInView);
            window.visualViewport?.removeEventListener('scroll', keepInView);
        };
    }, [screen]);

    function moveButton() {
        if (!noBtnRef.current) return;
        playSound('vine_boom');
        positionNoButton(noBtnRef.current, true);
    }

    return (
        <main className="app">
            {/* Remount each screen so the browser cannot briefly reuse the previous image or button styles. */}
            <section key={screen} className={`screenContainer ${screen}`} aria-labelledby="question">
                {screen !== 'prompt' && (
                    <div className="mediaFrame">
                        {screen === 'valentine' ? (
                            <img src={`${import.meta.env.BASE_URL}cat_cute.jpg`} width="735" height="1054"
                                 alt="Kitten with Rose"/>
                        ) : (
                            <img src={`${import.meta.env.BASE_URL}cats_hugging.gif`} width="220" height="193"
                                 alt="Hugging Cats"/>
                        )}
                    </div>
                )}
                <h1 id="question" ref={headingRef} tabIndex={-1}>
                    {screen === 'prompt' ? 'Can I ask you a question?'
                        : screen === 'valentine' ? 'Will you be my Valentine?'
                            : 'Thought you would say no <3'}
                </h1>
                <div className="actions">
                    {screen === 'prompt' && (
                        <button className="btn" onClick={() => {
                            playClick();
                            setScreen('valentine');
                        }}>Sure</button>
                    )}
                    {screen === 'valentine' && (
                        <>
                            <button id="yesBtn" className="btn" onClick={() => {
                                playClick();
                                playSound('congratulations');
                                setScreen('final');
                            }}>❤ Yes</button>
                            <button id="noBtn" className="btn" ref={noBtnRef}
                                    onMouseOver={() => {
                                        // Match the original: one escape on entry, not on every mouse movement.
                                        if (!hoverEnabledRef.current || isMobile) return;
                                        moveButton();
                                    }}
                                    onClick={() => {
                                        playClick();
                                        if (isMobile) moveButton();
                                        else window.location.assign('https://youtu.be/dQw4w9WgXcQ');
                                    }}>💔 No</button>
                        </>
                    )}
                </div>
            </section>
        </main>
    );
}
