// Overscroll (accumulated wheel delta past a project's edge) required before
// switching to the adjacent project. Shared so the "next project" indicator can
// complete its letter reveal at exactly the moment the switch fires.
export const WHEEL_THRESHOLD = 2020;

// Event dispatched on the active project section carrying the current overscroll
// amount (0..WHEEL_THRESHOLD) so the indicator can factor it into its progress.
export const OVERSCROLL_EVENT = "projectoverscroll";
