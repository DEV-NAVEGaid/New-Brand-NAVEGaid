/**
 * Which marker a pulse looping from 0 to 1 passed last. `marks` holds each marker's position on
 * the loop, in any order. Before the first marker the loop has wrapped, so the furthest one is
 * still the latest.
 */
export function activeMarker(progress: number, marks: readonly number[]): number {
  let latest = -1;
  let furthest = 0;
  marks.forEach((mark, i) => {
    if (mark <= progress && (latest < 0 || mark > marks[latest])) latest = i;
    if (mark > marks[furthest]) furthest = i;
  });
  return latest < 0 ? furthest : latest;
}
