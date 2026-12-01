/**
 * The link between Width and Height (the chain between the two fields, as the core's Link sides button is between the sides): with the aspect ratio locked, changing one side
 * changes the other. Pure, so it is tested without a browser (tests/js/ratio.test.mjs). The ratio itself is the element's `lock` (width over height), written to the file as
 * `style.dimensions.aspectRatio`.
 */
export type RatioBox = { x: number; y: number; w: number; h: number };

const round2 = ( n: number ) => Math.round( n * 100 ) / 100;

/** The box with `patch` applied; with a ratio, the side that was not typed follows (rounded to two decimals, as the fields show it). */
export function ratioPatch( box: RatioBox, patch: Partial< RatioBox >, ratio?: number ): RatioBox {
	const next = { ...box, ...patch };
	if ( ! ( ratio && Number.isFinite( ratio ) && ratio > 0 ) ) {
		return next;
	}
	if ( 'w' in patch ) {
		next.h = round2( next.w / ratio );
	} else if ( 'h' in patch ) {
		next.w = round2( next.h * ratio );
	}
	return next;
}

/**
 * Which sides cannot be typed: the one an axis that fills decides, and, with the ratio locked, the other one too (the drawing derives it from the side that fills); a text in
 * Auto height has no height of its own.
 */
export function sizeDisabled( { fills, locked, textAuto }: { fills: { w: boolean; h: boolean }; locked: boolean; textAuto: boolean } ): { w: boolean; h: boolean } {
	return { w: fills.w || ( locked && fills.h ), h: fills.h || ( locked && fills.w ) || textAuto };
}

/** The blocks that have the link: the shapes, the QR code, the drawings and the signature. An image keeps its ratio from its own Settings; a text, a group and the rest have none. */
export const canLockRatio = ( type: string ): boolean => [ 'rect', 'ellipse', 'qr', 'svg', 'signature' ].includes( type );

/**
 * The patch of a block for the link pressed: locked, it keeps the ratio it has now (a drawing, its viewBox's: it snaps to it); unlocked, the ratio is taken away. With a layout the
 * sizes are the layout's own, so only the ratio is written.
 */
export function lockPatch( el: { type?: string; lock?: number; vw?: number; vh?: number; layout?: unknown }, box: { w: number; h: number } ): { lock?: number; h?: number } {
	if ( el.lock ) {
		return { lock: undefined };
	}
	const lock = el.type === 'svg' && el.vw && el.vh ? el.vw / el.vh : box.w / box.h;
	return el.layout ? { lock } : { lock, h: round2( box.w / lock ) };
}
