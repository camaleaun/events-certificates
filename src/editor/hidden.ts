/**
 * Where a block is hidden (docs/decisions/0078): in the editor (`edit`), in the published content, the page and the PDF (`view`), or in both. An element keeps `hidden: true` (both) or
 * `hidden: { edit?: true, view?: true }`, as camaleaun/draw 0.41 reads and writes it (`metadata.blockVisibility`). Pure: the Hide dialog, the canvas and the List say what is hidden
 * where from these, and tests/js/hidden-places.test.mjs checks them.
 */
import { hiddenIn as drawHiddenIn, inContext, type Place } from '@camaleaun/draw';
import type { Element } from './model';

export type { Place };
/** What an element says: hidden in both, or in one of the places. */
export type Hidden = true | { edit?: true; view?: true };
export type Places = { edit?: boolean; view?: boolean };

/** Whether an element is hidden in a place. */
export const hiddenIn = ( el: { hidden?: unknown }, place: Place ): boolean => drawHiddenIn( el, place );

/** Whether it is hidden in any place (the List shows its hidden icon, the toolbar its Hidden button). */
export const hiddenAnywhere = ( el: { hidden?: unknown } ): boolean => hiddenIn( el, 'edit' ) || hiddenIn( el, 'view' );

/** What the dialog shows for a place when it is for these elements: on (all are hidden there), off (none) or mixed. */
export function hiddenState( els: Array< { hidden?: unknown } >, place: Place ): 'on' | 'off' | 'mixed' {
	const some = els.some( ( el ) => hiddenIn( el, place ) );
	const all = els.length > 0 && els.every( ( el ) => hiddenIn( el, place ) );
	return all ? 'on' : some ? 'mixed' : 'off';
}

/** What an element says for the two places the dialog has: hidden in each. */
export const placesOf = ( el: { hidden?: unknown } ): { edit: boolean; view: boolean } => ( { edit: hiddenIn( el, 'edit' ), view: hiddenIn( el, 'view' ) } );

/** The value an element keeps for where it is hidden: true for both, an object for one, nothing for neither. */
export function hiddenValue( places: { edit?: boolean; view?: boolean } ): Hidden | undefined {
	if ( places.edit && places.view ) {
		return true;
	}
	if ( places.edit ) {
		return { edit: true };
	}
	if ( places.view ) {
		return { view: true };
	}
	return undefined;
}

/** The elements as they are in the published content: what is hidden there is out (and takes no room in a flow), what is hidden in the editor only is in. */
export const inView = < T extends { hidden?: unknown } >( list: T[] ): T[] => inContext( list as never, 'view' ) as unknown as T[];
/** The elements as they are in the editor: what is hidden there is out of the canvas, what is hidden in the published content only is in (the canvas shows it faded). */
export const inEdit = < T extends { hidden?: unknown } >( list: T[] ): T[] => inContext( list as never, 'edit' ) as unknown as T[];

/** The elements of a list that are hidden in the published content only (the canvas draws them faded). */
export const viewOnly = ( el: Element ): boolean => hiddenIn( el, 'view' ) && ! hiddenIn( el, 'edit' );
