/**
 * The empty Text a blank template opens with (docs/decisions/0080), as the post editor opens a new post with an empty paragraph: it is there to type in, and it is not kept when it stays
 * empty (the post editor does not save a lone unmodified default block: blocks/src/api/serializer, `__unstableSerializeAndClean`). Pure: tests/js/default-text.test.mjs.
 */
import type { Design, Element } from './model';

/** What a text made by the editor has, and what its box may be: nothing else is a change. */
const KEPT_KEYS = new Set( [ 'id', 'type', 'name', 'x', 'y', 'w', 'h', 'layout', 'runs', 'views' ] );

/** Whether an element is a Text as the editor made it: no words, no slot, no style, no lock, no variants; its box and its name `Text` are no change (an empty text prints nothing). */
export function isUnmodifiedDefault( el: Element ): boolean {
	if ( el.type !== 'text' ) {
		return false;
	}
	const text = el as unknown as Record< string, unknown >;
	if ( text.name !== undefined && text.name !== 'Text' ) {
		return false;
	}
	const runs = Array.isArray( text.runs ) ? ( text.runs as Array< { text?: string } > ) : [];
	if ( runs.some( ( run ) => ( run.text || '' ).trim() !== '' ) ) {
		return false;
	}
	return Object.entries( text ).every( ( [ key, value ] ) => KEPT_KEYS.has( key ) || value === undefined );
}

/** An empty design starts with one empty Text (made by `make`); one that has elements is as it is. */
export function seedBlank< D extends Pick< Design, 'elements' > >( design: D, make: ( design: D ) => Element ): D {
	return design.elements.length === 0 ? { ...design, elements: [ make( design ) ] } : design;
}

/** The design as it is kept: a lone empty Text is left out, as the post editor leaves out its empty paragraph; on the front and on the back (the declaration page). */
export function withoutLoneDefault< D extends Pick< Design, 'elements' > & { back?: { elements: Element[] } } >( design: D ): D {
	const front = design.elements.length === 1 && isUnmodifiedDefault( design.elements[ 0 ] );
	const back = !! design.back && design.back.elements.length === 1 && isUnmodifiedDefault( design.back.elements[ 0 ] );
	if ( ! front && ! back ) {
		return design;
	}
	return { ...design, ...( front ? { elements: [] } : {} ), ...( back ? { back: { ...design.back, elements: [] } } : {} ) };
}

/**
 * What a delete leaves, as the post editor's `ensureDefaultBlock` after removing blocks: when no element is left one empty Text takes the place (made by `make`, and its id is what to select and
 * type in); while any is left, nothing is added (the last Text deleted with other blocks left is not brought back). The design is the same object when nothing is added.
 */
export function afterRemove< D extends Pick< Design, 'elements' > >( before: D, after: D, make: ( design: D ) => Element ): { design: D; seeded: string | null } {
	if ( ! before.elements.length || after.elements.length ) {
		return { design: after, seeded: null };
	}
	const design = seedBlank( after, make );
	return { design, seeded: design.elements[ 0 ].id };
}
