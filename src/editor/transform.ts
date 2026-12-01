/**
 * "Transform to" of the element toolbar (as the core's block switcher: block-editor/src/components/block-switcher): what an element can become, and the patch that does it.
 *
 *   - SVG ⇄ Signature: the signature has no drawing of its own (only the ink), so the SVG's paths are given up, and a signature becomes the default icon, with the ratio of the box it has (locked).
 *   - Text ⇄ Date of emission: a date of emission is a text with that slot whose words are the format of the date; a text that becomes one gives its words up (a word
 *     is read as a date format), and a date that becomes a text keeps the date as a field, written in the format it had.
 *
 * The place, the size, the layout, the color and the rest stay: a transform is a patch that is merged into the element.
 */
import { datedRuns, type Element, type Run } from './model';
import { emptiedElement } from './svg-draft';

export type Target = 'svg' | 'signature' | 'text' | 'date-of-emission';

type Shape = { type: string; slot?: string; name?: string; w?: number; h?: number };

/** The kind of an element for the menu: the date of emission is a text with a slot. */
export function kindOf( el: Shape ): string {
	return el.type === 'text' && el.slot === 'date-of-emission' ? 'date-of-emission' : el.type;
}

const TARGETS: Record< string, Target[] > = {
	svg: [ 'signature' ],
	signature: [ 'svg' ],
	text: [ 'date-of-emission' ],
	'date-of-emission': [ 'text' ],
};

/** What the element can be turned into (none for most elements). */
export function transformsOf( el: Shape ): Target[] {
	return TARGETS[ kindOf( el ) ] || [];
}

const STOCK: Record< Target, string > = { svg: 'SVG', signature: 'Signature', text: 'Text', 'date-of-emission': 'Date of emission' };

// A name the person gave stays; a stock name (or none) becomes the one of the new kind.
const named = ( el: Shape, to: Target ) => ( ! el.name || Object.values( STOCK ).includes( el.name ) ? STOCK[ to ] : el.name );

/** The patch that turns the element into `to`, or null when it cannot be. */
export function transformPatch( el: Shape & { runs?: Run[] }, to: Target ): Partial< Element > | null {
	if ( ! transformsOf( el ).includes( to ) ) {
		return null;
	}
	switch ( to ) {
		case 'signature':
			return { type: 'signature', name: named( el, to ), title: undefined, paths: undefined, vx: undefined, vy: undefined, vw: undefined, vh: undefined } as unknown as Partial< Element >;
		case 'svg':
			return { type: 'svg', name: named( el, to ), lock: el.w && el.h ? el.w / el.h : 1, ...emptiedElement() } as unknown as Partial< Element >;
		case 'date-of-emission':
			return { slot: 'date-of-emission', name: named( el, to ), text: undefined, runs: undefined, variants: undefined } as unknown as Partial< Element >;
		default:
			return { slot: undefined, name: named( el, to ), runs: datedRuns( el, el.runs || [] ) } as unknown as Partial< Element >;
	}
}
