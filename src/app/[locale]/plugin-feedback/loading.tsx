// Only on the few routes rendered per request. Not at [locale]: it would start the response
// before a page can call notFound(), so missing themes answered 200 instead of 404.
// Suspense fallback while a page streams in. It sits in normal flow and fills the
// viewport so the footer (rendered outside this boundary) starts below the fold:
// a fixed overlay took no space, the footer painted at the top of the screen and
// jumped a full viewport down when the content arrived (CLS 1.0 on most pages).
// It stays until the page replaces it; hiding it on a timer caused the same jump.
// data-route-loading is read by PageCurtain, which holds the route curtain shut
// until this fallback leaves the DOM. It is an empty dark panel: the curtain and
// the first-paint intro are the loading visuals now.
export default function Loading() {
  return <div data-route-loading className="min-h-svh bg-bgDark" />;
}
