/**
 * The steps of Opacity (20%) and Rotation (90°), as the Block spacing of the block editor goes by steps and keeps the open value one click away (docs/decisions/0072).
 * A value that is not on a step shows the open field by itself.
 */

/** Opacity goes from 0 to 1 by 20%. */
export const OPACITY_STEPS = [ 0, 0.2, 0.4, 0.6, 0.8, 1 ];

/** Rotation goes by a quarter of a turn, in degrees. */
export const ROTATION_STEPS = [ 0, 90, 180, 270 ];

const same = ( a: number, b: number ) => Math.abs( a - b ) < 1e-6;

/** What a block with no value has: the step the slider rests on. */
export const withDefault = ( value: number | undefined, fallback: number ): number => value ?? fallback;

/** The index of the step a value is on (`turn`: the angles that are the same turn count, 450 is 90), or -1 when it is not on a step. */
export function stepIndex( value: number, steps: number[], turn?: number ): number {
	const v = turn ? ( ( ( value % turn ) + turn ) % turn ) : value;
	return steps.findIndex( ( step ) => same( step, v ) );
}

/** Whether the value is off the steps: the open field is shown. */
export const isCustomStep = ( value: number, steps: number[], turn?: number ): boolean => stepIndex( value, steps, turn ) === -1;

/** The value of the step at a slider position (out of range is the first or the last). */
export const stepValue = ( index: number, steps: number[] ): number => steps[ Math.max( 0, Math.min( steps.length - 1, Math.round( index ) ) ) ];

/** A turn typed in the open field: a whole angle from 0 to 359 (the PDF takes whole degrees); nothing for what is not a number. */
export function turnFrom( text: string ): number | undefined {
	const n = Number.parseFloat( text );
	if ( ! text.trim() || ! Number.isFinite( n ) ) {
		return undefined;
	}
	return ( ( Math.round( n ) % 360 ) + 360 ) % 360;
}

/** An opacity typed as a percent: kept from 0 to 1; nothing for what is not a number. */
export function opacityFrom( text: string ): number | undefined {
	const n = Number.parseFloat( text );
	if ( ! text.trim() || ! Number.isFinite( n ) ) {
		return undefined;
	}
	return Math.round( Math.max( 0, Math.min( 100, n ) ) ) / 100;
}

/**
 * The index of the step nearest to a value (`turn`: the angles are measured around the circle, 359 is a degree from 0); a tie goes to the higher step. What the open value becomes when the
 * person goes back to the steps (docs/decisions/0099).
 */
export function nearestStep( value: number, steps: number[], turn?: number ): number {
	const distance = ( step: number ) => {
		const d = Math.abs( value - step );
		return turn ? Math.min( d % turn, turn - ( d % turn ) ) : d;
	};
	let best = 0;
	steps.forEach( ( step, i ) => {
		// A tie (within the noise of a division) goes up.
		if ( distance( step ) <= distance( steps[ best ] ) + 1e-9 ) {
			best = i;
		}
	} );
	return best;
}

/**
 * What the steps button does: the button is never disabled. Shown over a value that is off the steps, it goes back to the slider with the nearest step written; over a step it only
 * switches; not shown, it opens the open field.
 */
export function stepToggle( shown: boolean, index: number, nearest: number ): { open: boolean; step?: number } {
	if ( ! shown ) {
		return { open: true };
	}
	return index === -1 ? { open: false, step: nearest } : { open: false };
}
