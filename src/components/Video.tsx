import * as React from "react";

type VideoProps = {
  src: string;
  poster?: string;
  className?: string;
  autoPlay?: boolean;
  loop?: boolean;
  controls?: boolean;
  preload?: "none" | "metadata" | "auto";
  muted?: boolean;
  playsInline?: boolean;
  /** Skip the intersection-observer lazy load — use for video that's visible on initial paint (e.g. hero). */
  priority?: boolean;
};

export function Video({
  src,
  poster,
  className,
  autoPlay = false,
  loop = false,
  controls = true,
  preload = "metadata",
  muted = false,
  playsInline = true,
  priority = false,
}: VideoProps) {
  const ref = React.useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = React.useState(priority);

  React.useEffect(() => {
    if (priority) return;
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoad(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [priority]);

  return (
    <video
      ref={ref}
      className={className}
      poster={poster}
      controls={controls}
      preload={shouldLoad ? preload : "none"}
      playsInline={playsInline}
      muted={muted}
      autoPlay={autoPlay}
      loop={loop}
      {...(shouldLoad ? { src } : {})}
    />
  );
}
