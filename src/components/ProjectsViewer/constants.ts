// Overscroll (accumulated wheel delta past a project's edge) required before
// switching to the adjacent project. Shared so the "next project" indicator can
// complete its letter reveal at exactly the moment the switch fires.
export const WHEEL_THRESHOLD = 2020;

// Touch equivalent of WHEEL_THRESHOLD, expressed in pixels of finger travel
// dragged past a project's edge. Much smaller than the wheel threshold since a
// single deliberate swipe past the edge should be enough to switch projects.
export const TOUCH_THRESHOLD = 150;

// Event dispatched on the active project section carrying the current overscroll
// amount (0..WHEEL_THRESHOLD) so the indicator can factor it into its progress.
export const OVERSCROLL_EVENT = "projectoverscroll";
