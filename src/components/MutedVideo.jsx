import React, { useEffect, useRef, useState } from 'react';

function SpeakerIcon({ muted }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path d="M4 9v6h3.5L12 19V5L7.5 9H4Z" fill="currentColor" />
      {muted ? (
        <path
          d="m16 9 4 6m0-6-4 6"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M15.5 8.5a5 5 0 0 1 0 7"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M18 6a8.5 8.5 0 0 1 0 12"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

/**
 * Vídeo que começa mudo por padrão. Ao passar o mouse (ou focar pelo teclado) surge um
 * botão para ligar o som; no celular ele fica sempre visível.
 */
export function MutedVideo({
  src,
  poster,
  frameClassName = '',
  videoClassName = '',
  autoPlay = false,
  loop = false,
  controls = true,
  soundToggle = true,
  startMuted = true,
  preload = 'metadata',
  ariaLabel,
  children,
}) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(startMuted);
  // a capa do vídeo só é baixada quando ele está chegando na tela
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const video = videoRef.current;
    if (!video || near) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    video.muted = startMuted;
    setMuted(startMuted);
    if (!autoPlay) return undefined;
    // só toca enquanto aparece na tela: fora dela gastava bateria e internet à toa
    let pausedByUs = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (pausedByUs) video.play?.().catch(() => {});
          pausedByUs = false;
        } else if (!video.paused) {
          pausedByUs = true;
          video.pause();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [src, autoPlay, startMuted]);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    if (!nextMuted) {
      video.volume = 1;
      video.play?.().catch(() => {});
    }
    setMuted(nextMuted);
  };

  return (
    <div className={`video-sound ${frameClassName}`.trim()}>
      <video
        ref={videoRef}
        className={videoClassName || undefined}
        src={src}
        poster={near ? poster : undefined}
        controls={controls}
        muted={muted}
        loop={loop}
        playsInline
        preload={autoPlay ? 'none' : preload}
        aria-label={ariaLabel}
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
      />
      {soundToggle ? (
        <button
          type="button"
          className={`video-sound__toggle${muted ? '' : ' is-on'}`}
          onClick={toggleSound}
          aria-pressed={!muted}
          title={muted ? 'Ativar som' : 'Desativar som'}
        >
          <SpeakerIcon muted={muted} />
          <span>{muted ? 'Ativar som' : 'Som ligado'}</span>
        </button>
      ) : null}
      {children}
    </div>
  );
}
