/**
 * Wedding Audio Controller supporting YouTube URLs (via YouTube IFrame Player API)
 * as well as direct MP3/audio stream URLs and Web Audio fallback.
 * Pre-initializes the YouTube player so playback starts instantaneously on open.
 */

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function extractYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

const DEFAULT_YOUTUBE_URL =
  'https://www.youtube.com/watch?v=MOAYZjAarCU&list=RDMOAYZjAarCU&start_radio=1';

class WeddingAudioController {
  private audioEl: HTMLAudioElement | null = null;
  private ytPlayer: any = null;
  private ytReady = false;
  private ytVideoId: string | null = extractYouTubeVideoId(DEFAULT_YOUTUBE_URL);
  private pendingPlay = false;
  private isPlayingState = false;
  private currentUrl: string = DEFAULT_YOUTUBE_URL;
  private listeners = new Set<(playing: boolean) => void>();
  private unlockBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.ensureYouTubePlayer();
      this.bindFirstInteractionAutoplay();
    }
  }

  private bindFirstInteractionAutoplay() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const unlockHandler = () => {
      if (!this.isPlayingState) {
        this.play();
      }
      window.removeEventListener('pointerdown', unlockHandler);
      window.removeEventListener('keydown', unlockHandler);
    };

    window.addEventListener('pointerdown', unlockHandler, { once: true });
    window.addEventListener('keydown', unlockHandler, { once: true });
  }

  public setSourceUrl(url: string) {
    const raw = (url || '').trim();
    const trimmed =
      !raw || raw.includes('Trjrj_fQnIM') ? DEFAULT_YOUTUBE_URL : raw;
    if (trimmed === this.currentUrl && (this.ytPlayer || this.audioEl)) {
      return;
    }

    this.currentUrl = trimmed;
    const videoId = extractYouTubeVideoId(trimmed);

    if (videoId) {
      if (this.audioEl) {
        this.audioEl.pause();
        this.audioEl = null;
      }
      if (this.ytVideoId !== videoId) {
        this.ytVideoId = videoId;
        if (this.ytPlayer && this.ytReady && typeof this.ytPlayer.loadVideoById === 'function') {
          if (this.isPlayingState || this.pendingPlay) {
            this.ytPlayer.loadVideoById({ videoId, startSeconds: 0 });
            this.ytPlayer.unMute?.();
            this.ytPlayer.setVolume?.(100);
          } else {
            this.ytPlayer.cueVideoById({ videoId, startSeconds: 0 });
          }
        } else {
          this.ensureYouTubePlayer();
        }
      } else {
        this.ensureYouTubePlayer();
      }
    } else {
      this.ytVideoId = null;
      if (this.ytPlayer && this.ytReady) {
        this.ytPlayer.pauseVideo?.();
      }
      if (this.audioEl) {
        this.audioEl.pause();
        this.audioEl = null;
      }
    }
  }

  private ensureYouTubePlayer() {
    if (typeof window === 'undefined' || !this.ytVideoId) return;

    // Create hidden container for YT player if not present
    let container = document.getElementById('yt-wedding-audio-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'yt-wedding-audio-container';
      container.style.position = 'fixed';
      container.style.width = '1px';
      container.style.height = '1px';
      container.style.bottom = '0';
      container.style.left = '0';
      container.style.opacity = '0.01';
      container.style.pointerEvents = 'none';
      container.style.zIndex = '-1';
      const inner = document.createElement('div');
      inner.id = 'yt-wedding-audio-player';
      container.appendChild(inner);
      document.body.appendChild(container);
    }

    const createPlayerInstance = () => {
      if (this.ytPlayer || !window.YT || !window.YT.Player) return;
      this.ytPlayer = new window.YT.Player('yt-wedding-audio-player', {
        height: '1',
        width: '1',
        videoId: this.ytVideoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          loop: 1,
          playlist: this.ytVideoId,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (event: any) => {
            this.ytReady = true;
            try {
              event.target.unMute();
              event.target.setVolume(100);
              event.target.playVideo();
            } catch {
              // Browser may wait for user click
            }
            if (this.pendingPlay) {
              this.pendingPlay = false;
              try {
                event.target.unMute();
                event.target.setVolume(100);
                event.target.playVideo();
                this.isPlayingState = true;
                this.notify();
              } catch {
                // Ignore
              }
            }
          },
          onStateChange: (event: any) => {
            // YT.PlayerState.PLAYING === 1, PAUSED === 2, ENDED === 0
            if (event.data === 1) {
              this.isPlayingState = true;
              this.notify();
            } else if (event.data === 2) {
              this.isPlayingState = false;
              this.notify();
            } else if (event.data === 0) {
              // Loop seamlessly
              event.target.seekTo(0);
              event.target.playVideo();
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      createPlayerInstance();
    } else {
      const existingCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (existingCallback) existingCallback();
        createPlayerInstance();
      };
      if (!document.getElementById('yt-iframe-api-script')) {
        const tag = document.createElement('script');
        tag.id = 'yt-iframe-api-script';
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
    }
  }

  public isPlaying(): boolean {
    return this.isPlayingState;
  }

  public subscribe(cb: (playing: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private notify() {
    this.listeners.forEach((cb) => cb(this.isPlayingState));
  }

  public async play(): Promise<void> {
    if (this.ytVideoId) {
      this.pendingPlay = true;
      this.ensureYouTubePlayer();
      if (this.ytPlayer && this.ytReady && typeof this.ytPlayer.playVideo === 'function') {
        try {
          this.ytPlayer.unMute?.();
          this.ytPlayer.setVolume?.(100);
          this.ytPlayer.playVideo();
          this.pendingPlay = false;
          this.isPlayingState = true;
          this.notify();
          return;
        } catch {
          // Will trigger in onReady
        }
      }
      this.isPlayingState = true;
      this.notify();
      return;
    }

    if (this.currentUrl) {
      try {
        if (!this.audioEl) {
          this.audioEl = new Audio(this.currentUrl);
          this.audioEl.loop = true;
          this.audioEl.volume = 0.85;
        }
        await this.audioEl.play();
        this.isPlayingState = true;
        this.notify();
      } catch {
        // Ignore
      }
    }
  }

  public pause(): void {
    this.pendingPlay = false;
    if (this.ytPlayer && this.ytReady && typeof this.ytPlayer.pauseVideo === 'function') {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.isPlayingState = false;
    this.notify();
  }

  public async toggle(): Promise<boolean> {
    if (this.isPlayingState) {
      this.pause();
    } else {
      await this.play();
    }
    return this.isPlayingState;
  }
}

export const weddingAudio = new WeddingAudioController();
