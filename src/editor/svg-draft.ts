/**
 * The draft of a drawing in the SVG dialogs, and what is decided about it with no browser (tests/js): the "info" icon a drawing starts
 * from and is given back when its last path is removed, what a pasted SVG replaces, and the ink of the "current color" swatch.
 */
import type { SvgPath } from '@camaleaun/draw';

// `w` and `h` are the size the drawing prefers to be shown at (a logo or a signature), in points; empty, it is shown at its viewBox's. For an element of a template the size is `width` and
// `height`: the length each side says, with its unit ("30mm", "117px") or a percentage ("100%"); a side that says none is as big as the viewBox (auto).
export type SvgDraft = { title: string; vx?: number; vy?: number; vw?: number; vh?: number; w?: number; h?: number; width?: string; height?: string; paths: SvgPath[] };

/** The WordPress icon library's "info" icon: one path with no fill-rule (the winding does the hole). */
export const INFO_ICON = 'M5.5 12a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0ZM12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm.75 4v1.5h-1.5V8h1.5Zm0 8v-5h-1.5v5h1.5Z';
export const INFO_VIEWBOX = 24;
/** The size a new drawing is shown at: a square of 96 x 96. */
export const INFO_SIZE = 96;

/** The info icon as the SVG code the SVG code box shows as its example. */
export const infoSvg = (): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ INFO_VIEWBOX } ${ INFO_VIEWBOX }">\n  <path d="${ INFO_ICON }"/>\n</svg>`;

/** What a new drawing is: the info icon, 24 x 24, shown at 96 x 96. Always a new object. */
export const defaultDrawing = (): SvgDraft => ( { title: '', vw: INFO_VIEWBOX, vh: INFO_VIEWBOX, w: INFO_SIZE, h: INFO_SIZE, paths: [ { d: INFO_ICON } ] } );

/**
 * What an element of a template takes when its last path is removed (in its sidebar, and in the draft of its dialog): the info icon on a
 * 24 x 24 viewBox. Its title, color, size on the page and layout are not in it, so they stay. Always a new object.
 */
export const emptiedElement = () => ( { vx: undefined, vy: undefined, vw: INFO_VIEWBOX, vh: INFO_VIEWBOX, paths: [ { d: INFO_ICON } ] } );

/**
 * The draft once its last path is removed: the info icon again, so a drawing is never empty. A drawing goes back to what a new one is
 * (its title kept); an element of a template keeps its own size on the page, so it does not jump.
 */
export function refilled( draft: SvgDraft, element?: boolean ): SvgDraft {
	if ( element ) {
		const { vx, vy, vw, vh, paths } = emptiedElement();
		return { ...draft, vx, vy, vw, vh, paths };
	}
	return { ...defaultDrawing(), title: draft.title };
}

/**
 * A pasted SVG in place of the draft: an element of a template keeps its title; its size is the length each side of the code said (`width`, `height`: with their unit, or a %, also when they are the
 * viewBox itself), and a side that says none is left empty (the pasted viewBox decides how big it is: its size is the placeholder). It is never the size of what was there before.
 */
export const taken = ( pasted: SvgDraft, base: SvgDraft, element?: boolean ): SvgDraft => {
	if ( ! element ) {
		return pasted;
	}
	const { w: _w, h: _h, ...rest } = pasted;
	return { ...rest, title: base.title };
};

