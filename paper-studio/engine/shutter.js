// Motion-blur shutter state (render.mjs --blur). While the renderer seeks a sub-frame time inside a frame's shutter,
// SHUTTER.frame holds the frame's own time: UI that must not ghost across a change (subtitle chunks) reads it instead.
export const SHUTTER = { frame: null };
