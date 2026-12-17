"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Hls from "hls.js";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  Settings,
  Subtitles,
  SkipForward,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import type { PlaybackSource, SubtitleTrack } from "@/lib/types/content";

interface VideoPlayerProps {
  contentId: string;
  title: string;
  sources: PlaybackSource[];
  subtitles?: SubtitleTrack[];
  initialPositionSec?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  onNextEpisode?: () => void;
  hasNextEpisode?: boolean;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function VideoPlayer({
  contentId,
  title,
  sources,
  subtitles = [],
  initialPositionSec = 0,
  seasonNumber = 0,
  episodeNumber = 0,
  onNextEpisode,
  hasNextEpisode = false,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [activeSourceIndex, setActiveSourceIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showSubtitlesMenu, setShowSubtitlesMenu] = useState(false);

  // HLS levels & audio tracks
  const [hlsLevels, setHlsLevels] = useState<{ index: number; label: string }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1); // -1 = Auto
  const [audioTracks, setAudioTracks] = useState<{ index: number; name: string }[]>([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState<number>(0);

  // Subtitles & customization
  const [activeSubtitleId, setActiveSubtitleId] = useState<string>("off");
  const [subtitleSize, setSubtitleSize] = useState<"sm" | "md" | "lg">("md");
  const [nextEpisodeCountdown, setNextEpisodeCountdown] = useState<number | null>(null);

  const activeSource = sources[activeSourceIndex] || sources[0];

  const saveProgress = useCallback(
    async (pos: number, dur: number) => {
      if (!dur || pos < 3) return;
      try {
        await fetch("/api/user/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentId,
            seasonNumber,
            episodeNumber,
            positionSec: Math.floor(pos),
            durationSec: Math.floor(dur),
          }),
        });
      } catch {
        // Silent if unauthenticated
      }
    },
    [contentId, seasonNumber, episodeNumber]
  );

  // Initialize HLS or native video
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSource) return;

    setErrorMsg(null);
    setBuffering(true);
    setHlsLevels([]);
    setAudioTracks([]);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls =
      activeSource.streamUrl.includes(".m3u8") ||
      activeSource.provider === "hls" ||
      activeSource.provider === "mux" ||
      activeSource.provider === "cloudflare_stream";

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        startPosition: initialPositionSec > 5 ? initialPositionSec : -1,
      });
      hlsRef.current = hls;

      hls.loadSource(activeSource.streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setBuffering(false);
        const levels = hls.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setHlsLevels(levels);
        setCurrentLevel(-1);

        if (hls.audioTracks && hls.audioTracks.length > 0) {
          setAudioTracks(
            hls.audioTracks.map((t, idx) => ({
              index: idx,
              name: t.name || t.lang || `Track ${idx + 1}`,
            }))
          );
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setErrorMsg("Unable to play this video stream. Try another quality or source.");
            setBuffering(false);
          }
        }
      });
    } else {
      video.src = activeSource.streamUrl;
      if (initialPositionSec > 5) {
        video.currentTime = initialPositionSec;
      }
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeSource, initialPositionSec]);

  // Periodic progress saving
  useEffect(() => {
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (video && !video.paused && video.duration > 0) {
        saveProgress(video.currentTime, video.duration);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [saveProgress]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const skipBy = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch {
      // PiP unavailable
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      switch (e.key.toLowerCase()) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "f":
          e.preventDefault();
          toggleFullscreen();
          break;
        case "m":
          e.preventDefault();
          if (videoRef.current) {
            videoRef.current.muted = !videoRef.current.muted;
            setMuted(videoRef.current.muted);
          }
          break;
        case "arrowleft":
        case "j":
          e.preventDefault();
          skipBy(-10);
          break;
        case "arrowright":
        case "l":
          e.preventDefault();
          skipBy(10);
          break;
        case "p":
          e.preventDefault();
          togglePiP();
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay, toggleFullscreen, skipBy, togglePiP]);

  // Auto-hide controls
  useEffect(() => {
    if (!playing) {
      setShowControls(true);
      return;
    }
    const timer = setTimeout(() => setShowControls(false), 3500);
    return () => clearTimeout(timer);
  }, [playing, currentTime]);

  // Next episode countdown
  useEffect(() => {
    if (nextEpisodeCountdown === null) return;
    if (nextEpisodeCountdown <= 0) {
      setNextEpisodeCountdown(null);
      onNextEpisode?.();
      return;
    }
    const t = setTimeout(() => setNextEpisodeCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [nextEpisodeCountdown, onNextEpisode]);

  const showSkipIntro =
    activeSource?.introStartSec !== undefined &&
    activeSource?.introEndSec !== undefined &&
    currentTime >= activeSource.introStartSec &&
    currentTime < activeSource.introEndSec;

  const showSkipRecap =
    activeSource?.recapStartSec !== undefined &&
    activeSource?.recapEndSec !== undefined &&
    currentTime >= activeSource.recapStartSec &&
    currentTime < activeSource.recapEndSec;

  return (
    <div
      ref={containerRef}
      onMouseMove={() => setShowControls(true)}
      className="group relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl select-none"
    >
      <video
        ref={videoRef}
        playsInline
        crossOrigin="anonymous"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDuration(v.duration || 0);
          setBuffering(false);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          if (videoRef.current) {
            saveProgress(videoRef.current.duration, videoRef.current.duration);
          }
          if (hasNextEpisode && onNextEpisode) {
            setNextEpisodeCountdown(5);
          }
        }}
        onError={() => {
          setErrorMsg("Playback error occurred. Please check stream availability.");
          setBuffering(false);
        }}
        className={`h-full w-full object-contain ${
          subtitleSize === "sm"
            ? "[&::cue]:text-sm"
            : subtitleSize === "lg"
            ? "[&::cue]:text-2xl"
            : "[&::cue]:text-lg"
        }`}
      >
        {subtitles.map((sub) => (
          <track
            key={sub.id}
            kind="subtitles"
            src={sub.url}
            srcLang={sub.language}
            label={sub.label}
            default={activeSubtitleId === sub.id}
          />
        ))}
      </video>

      {/* Buffering Indicator */}
      {buffering && !errorMsg && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
          <Loader2 className="h-12 w-12 animate-spin text-red-500" />
        </div>
      )}

      {/* Error State */}
      {errorMsg && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-6 text-center">
          <AlertTriangle className="mb-3 h-10 w-10 text-amber-400" />
          <p className="text-sm font-medium text-white">{errorMsg}</p>
          <button
            onClick={() => {
              setErrorMsg(null);
              videoRef.current?.load();
            }}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
          >
            Retry Playback
          </button>
        </div>
      )}

      {/* Skip Intro / Skip Recap */}
      {(showSkipIntro || showSkipRecap) && (
        <button
          onClick={() => {
            if (!videoRef.current) return;
            if (showSkipIntro && activeSource.introEndSec) {
              videoRef.current.currentTime = activeSource.introEndSec;
            } else if (showSkipRecap && activeSource.recapEndSec) {
              videoRef.current.currentTime = activeSource.recapEndSec;
            }
          }}
          className="absolute bottom-24 right-6 z-20 flex items-center gap-1.5 rounded-lg border border-white/30 bg-black/80 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white hover:text-black"
        >
          <SkipForward className="h-4 w-4" />
          <span>{showSkipIntro ? "Skip Intro" : "Skip Recap"}</span>
        </button>
      )}

      {/* Next Episode Auto-Play Overlay */}
      {nextEpisodeCountdown !== null && (
        <div className="absolute bottom-24 right-6 z-20 rounded-xl border border-white/20 bg-zinc-950/90 p-4 backdrop-blur-xl">
          <p className="text-xs text-zinc-400">Up Next in {nextEpisodeCountdown}s</p>
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={() => {
                setNextEpisodeCountdown(null);
                onNextEpisode?.();
              }}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black hover:bg-zinc-200"
            >
              Play Next Episode
            </button>
            <button
              onClick={() => setNextEpisodeCountdown(null)}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/20"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Controls Overlay */}
      <div
        className={`absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-4 pb-4 pt-12 transition-opacity duration-300 ${
          showControls ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="mb-2 flex items-center justify-between text-xs text-zinc-300">
          <span className="truncate font-semibold text-white">{title}</span>
          <span>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        {/* Seek Bar */}
        <input
          type="range"
          min={0}
          max={duration || 100}
          value={currentTime}
          onChange={(e) => {
            const val = Number(e.target.value);
            if (videoRef.current) videoRef.current.currentTime = val;
            setCurrentTime(val);
          }}
          className="mb-3 h-1.5 w-full cursor-pointer accent-red-600"
          aria-label="Seek timeline"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={togglePlay}
              className="rounded-lg p-1.5 text-white hover:bg-white/15"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
            </button>

            <button
              onClick={() => skipBy(-10)}
              className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              title="Rewind 10s (J)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={() => skipBy(10)}
              className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              title="Forward 10s (L)"
            >
              <RotateCw className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  if (!videoRef.current) return;
                  videoRef.current.muted = !muted;
                  setMuted(!muted);
                }}
                className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
                aria-label="Mute"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                  if (videoRef.current) {
                    videoRef.current.volume = v;
                    videoRef.current.muted = v === 0;
                  }
                }}
                className="hidden w-20 cursor-pointer accent-white sm:block"
                aria-label="Volume"
              />
            </div>
          </div>

          <div className="relative flex items-center gap-1.5 sm:gap-2">
            {/* Subtitles Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowSubtitlesMenu(!showSubtitlesMenu);
                  setShowSettings(false);
                }}
                className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
                title="Subtitles & Captions"
              >
                <Subtitles className="h-4 w-4" />
              </button>
              {showSubtitlesMenu && (
                <div className="absolute bottom-10 right-0 w-52 rounded-xl border border-white/15 bg-zinc-950/95 p-3 text-xs shadow-2xl">
                  <p className="mb-2 font-semibold text-zinc-300">Subtitles</p>
                  <button
                    onClick={() => {
                      setActiveSubtitleId("off");
                      if (videoRef.current) {
                        Array.from(videoRef.current.textTracks).forEach(
                          (t) => (t.mode = "disabled")
                        );
                      }
                    }}
                    className={`block w-full rounded px-2 py-1 text-left ${
                      activeSubtitleId === "off" ? "bg-red-600 text-white" : "text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    Off
                  </button>
                  {subtitles.map((sub, i) => (
                    <button
                      key={sub.id}
                      onClick={() => {
                        setActiveSubtitleId(sub.id);
                        if (videoRef.current) {
                          Array.from(videoRef.current.textTracks).forEach((t, idx) => {
                            t.mode = idx === i ? "showing" : "disabled";
                          });
                        }
                      }}
                      className={`mt-1 block w-full rounded px-2 py-1 text-left ${
                        activeSubtitleId === sub.id
                          ? "bg-red-600 text-white"
                          : "text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                  <p className="mb-1 mt-3 font-semibold text-zinc-400">Caption Size</p>
                  <div className="flex gap-1">
                    {(["sm", "md", "lg"] as const).map((sz) => (
                      <button
                        key={sz}
                        onClick={() => setSubtitleSize(sz)}
                        className={`flex-1 rounded py-1 uppercase ${
                          subtitleSize === sz ? "bg-white text-black font-bold" : "bg-white/10 text-zinc-300"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Settings: Speed, Quality, Audio */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowSettings(!showSettings);
                  setShowSubtitlesMenu(false);
                }}
                className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
                title="Playback Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
              {showSettings && (
                <div className="absolute bottom-10 right-0 w-56 rounded-xl border border-white/15 bg-zinc-950/95 p-3 text-xs shadow-2xl">
                  <p className="mb-1.5 font-semibold text-zinc-300">Playback Speed</p>
                  <div className="mb-3 flex flex-wrap gap-1">
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                      <button
                        key={rate}
                        onClick={() => {
                          setPlaybackRate(rate);
                          if (videoRef.current) videoRef.current.playbackRate = rate;
                        }}
                        className={`rounded px-2 py-1 ${
                          playbackRate === rate
                            ? "bg-red-600 font-bold text-white"
                            : "bg-white/10 text-zinc-300 hover:bg-white/20"
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>

                  {hlsLevels.length > 0 && (
                    <>
                      <p className="mb-1.5 font-semibold text-zinc-300">Quality</p>
                      <div className="mb-3 flex flex-wrap gap-1">
                        <button
                          onClick={() => {
                            setCurrentLevel(-1);
                            if (hlsRef.current) hlsRef.current.currentLevel = -1;
                          }}
                          className={`rounded px-2 py-1 ${
                            currentLevel === -1
                              ? "bg-red-600 font-bold text-white"
                              : "bg-white/10 text-zinc-300"
                          }`}
                        >
                          Auto
                        </button>
                        {hlsLevels.map((lvl) => (
                          <button
                            key={lvl.index}
                            onClick={() => {
                              setCurrentLevel(lvl.index);
                              if (hlsRef.current) hlsRef.current.currentLevel = lvl.index;
                            }}
                            className={`rounded px-2 py-1 ${
                              currentLevel === lvl.index
                                ? "bg-red-600 font-bold text-white"
                                : "bg-white/10 text-zinc-300"
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {sources.length > 1 && (
                    <>
                      <p className="mb-1.5 font-semibold text-zinc-300">Source</p>
                      <div className="flex flex-wrap gap-1">
                        {sources.map((s, idx) => (
                          <button
                            key={s.id}
                            onClick={() => setActiveSourceIndex(idx)}
                            className={`rounded px-2 py-1 ${
                              activeSourceIndex === idx
                                ? "bg-red-600 font-bold text-white"
                                : "bg-white/10 text-zinc-300"
                            }`}
                          >
                            {s.quality} ({s.provider})
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {audioTracks.length > 1 && (
                    <>
                      <p className="mb-1.5 mt-3 font-semibold text-zinc-300">Audio Track</p>
                      <div className="flex flex-col gap-1">
                        {audioTracks.map((t) => (
                          <button
                            key={t.index}
                            onClick={() => {
                              setCurrentAudioTrack(t.index);
                              if (hlsRef.current) hlsRef.current.audioTrack = t.index;
                            }}
                            className={`rounded px-2 py-1 text-left ${
                              currentAudioTrack === t.index
                                ? "bg-red-600 text-white"
                                : "bg-white/10 text-zinc-300"
                            }`}
                          >
                            {t.name}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={togglePiP}
              className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              title="Picture-in-Picture (P)"
            >
              <PictureInPicture2 className="h-4 w-4" />
            </button>

            <button
              onClick={toggleFullscreen}
              className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              title="Fullscreen (F)"
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" />
              ) : (
                <Maximize className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
