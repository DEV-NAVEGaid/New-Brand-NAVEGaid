"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { usePerformanceModeContext } from "@/contexts/PerformanceModeContext";

interface ScrollVideoLogoProps {
  videoSrc: string;
  fallbackSrc?: string;
  className?: string;
  showStaticLogo?: boolean;
}

export default function ScrollVideoLogo({
  videoSrc,
  fallbackSrc,
  className = "",
  showStaticLogo = false,
}: ScrollVideoLogoProps) {
  const { isLiteMode } = usePerformanceModeContext();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const videoLoadedRef = useRef(false);

  // Check if desktop on mount + listen for changes
  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mediaQuery.matches);

    const handleChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      // Reset video state on viewport change
      videoLoadedRef.current = false;
      setIsVideoLoaded(false);
      setVideoError(false);
    };
    mediaQuery.addEventListener("change", handleChange);

    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const handleVideoReady = useCallback(() => {
    if (videoLoadedRef.current) return; // Already loaded, skip redundant calls
    videoLoadedRef.current = true;
    setIsVideoLoaded(true);
    setVideoError(false);
    if (videoRef.current) {
      videoRef.current.play().catch(() => {
        // If autoplay fails, still mark as loaded so video is visible
      });
    }
  }, []);

  const handleVideoError = useCallback(() => {
    setVideoError(true);
    setIsVideoLoaded(false);
    videoLoadedRef.current = false;
  }, []);

  // Video loading - event listeners only, no polling
  useEffect(() => {
    if (!isDesktop || videoError) return;

    const video = videoRef.current;
    if (!video) return;

    // Reset for new source
    videoLoadedRef.current = false;

    const handleLoad = () => handleVideoReady();
    const handleError = () => handleVideoError();

    // Only listen for loadeddata (first frame ready) — canplay can fire
    // before any pixel is painted, hiding the fallback prematurely.
    video.addEventListener("loadeddata", handleLoad);
    video.addEventListener("error", handleError);

    // Force reload the video source
    video.load();

    return () => {
      video.removeEventListener("loadeddata", handleLoad);
      video.removeEventListener("error", handleError);
    };
  }, [isDesktop, videoSrc, videoError, handleVideoReady, handleVideoError]);

  // SSR/initial render, mobile, or lite mode: show arrow icon with no video overhead
  if (isLiteMode || !isDesktop) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <ArrowUpRight className="w-5 h-5" />
      </div>
    );
  }

  // Desktop with static logo + animated video side by side
  if (showStaticLogo) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        {/* Static logo - always visible */}
        {fallbackSrc && (
          <div className="relative h-full aspect-2/1 shrink-0">
            <Image
              src={fallbackSrc}
              alt="NAVEGaid"
              fill
              className="object-contain"
              priority
            />
          </div>
        )}

        {/* Animated logo */}
        <div className="relative h-full aspect-square shrink-0">
          {/* Fallback arrow icon while loading or on error */}
          {(!isVideoLoaded || videoError) && (
            <div className="absolute inset-0 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          )}
          <video
            ref={videoRef}
            key={`${videoSrc}-${isDesktop}`}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onPlaying={handleVideoReady}
            onError={handleVideoError}
            className={`w-full h-full object-contain transition-opacity duration-500 ${
              isVideoLoaded && !videoError ? "opacity-100" : "opacity-0"
            }`}
          >
            <source src={videoSrc} type="video/mp4" />
          </video>
        </div>
      </div>
    );
  }

  // Desktop: default behavior - show video with arrow fallback during load
  return (
    <div className={`relative ${className}`}>
      {/* Fallback Arrow Icon - Visible until video is loaded (like mobile) */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${
          isVideoLoaded && !videoError ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <ArrowUpRight className="w-5 h-5" />
      </div>

      {/* Video - Fades in when loaded */}
      <video
        ref={videoRef}
        key={`${videoSrc}-${isDesktop}`}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onPlaying={handleVideoReady}
        onError={handleVideoError}
        className={`w-full h-full object-contain rounded-xs transition-opacity duration-300 ${
          isVideoLoaded && !videoError ? "opacity-100" : "opacity-0"
        }`}
      >
        <source src={videoSrc} type="video/mp4" />
      </video>
    </div>
  );
}
