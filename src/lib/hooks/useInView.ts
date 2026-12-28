import { useState } from "react";
import {
  useInView as useInViewBase,
  type IntersectionOptions,
  type InViewHookResponse,
} from "react-intersection-observer";

/**
 * `useInView` from react-intersection-observer, except `triggerOnce` holds: once the element
 * has been seen, `inView` stays true.
 *
 * The library re-observes whenever its ref callback is called again, and our sections pass it
 * through an inline merged ref (`ref={(node) => { sectionRef.current = node; inViewRef(node); }}`),
 * which React re-runs on every render. A re-render while the section was off screen reported
 * `inView: false`, so scrolling back replayed the entrance animation each time.
 */
export function useInView(options: IntersectionOptions = {}): InViewHookResponse {
  const result = useInViewBase(options);
  const [seen, setSeen] = useState(false);
  if (result.inView && !seen) setSeen(true);

  if (!options.triggerOnce || !seen || result.inView) return result;
  // Same shape as the library's return value: a tuple that also carries named fields.
  const latched = [result.ref, true, result.entry] as unknown as InViewHookResponse;
  latched.ref = result.ref;
  latched.inView = true;
  latched.entry = result.entry;
  return latched;
}
