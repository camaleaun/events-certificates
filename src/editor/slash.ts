/**
 * The "/" that opens the list of blocks in a text, as the "/" of the post editor opens its list of blocks, and the "[[" that opens the list of fields (docs/decisions/0081).
 * Pure: tests/js/slash.test.mjs.
 */
import { __, _n, sprintf } from '@wordpress/i18n';

/** What an empty text shows in the editor (only there: the certificate never has it): the two keys, "/" for a block and "[[" for a field. */
export const textPlaceholder = (): string =>
	/* translators: The hint of an empty text in the editor: "/" opens the list of blocks and "[[" the list of fields. Keep "/" and "[[" as they are: they are the keys. */
	__( 'Block / and Field [[', 'events-certificates' );

/**
 * Whether the text before the caret ends in a "/" that opens the list of blocks: at the start of the text or after a space or a new line, with nothing but letters after it (a space
 * closes it). `start` is where the "/" is, `query` what was typed after it.
 */
export function slashAt( before: string ): { start: number; query: string } | null {
	const start = before.lastIndexOf( '/' );
	if ( start < 0 ) {
		return null;
	}
	const query = before.slice( start + 1 );
	if ( /\s/.test( query ) || ( start > 0 && ! /\s/.test( before[ start - 1 ] ) ) ) {
		return null;
	}
	return { start, query };
}

/**
 * Whether the text before the caret ends in a "[[" that opens the list of fields, anywhere in the text, with the name of a field after it. A space, a "]" or a ":" closes it: a field
 * typed by hand (`[[name]]`) is text, as it always was.
 */
export function fieldsAt( before: string ): { start: number; query: string } | null {
	const found = /\[\[([A-Za-z0-9_-]*)$/.exec( before );
	return found ? { start: found.index, query: found[ 1 ] } : null;
}

/** The keys of the fields that have what was typed in their name (or their label), the values first and the standard texts after, each in the order it is in. */
export function matchFields( entries: Array< [ string, { label: string; group?: string } ] >, query: string ): string[] {
	const wanted = query.trim().toLowerCase();
	const found = entries.filter( ( [ key, field ] ) => ! wanted || field.label.toLowerCase().includes( wanted ) || key.toLowerCase().includes( wanted ) );
	return [ ...found.filter( ( [ , field ] ) => field.group !== 'text' ), ...found.filter( ( [ , field ] ) => field.group === 'text' ) ].map( ( [ key ] ) => key );
}

/** The blocks that have what was typed: those whose title starts with it first, then those that contain it, then those that have it in their words; each tier in the order of the list. */
export function matchBlocks< T extends { title: string; keywords?: string; type: string } >( items: T[], query: string ): T[] {
	const wanted = query.trim().toLowerCase();
	if ( ! wanted ) {
		return items;
	}
	const starts = items.filter( ( item ) => item.title.toLowerCase().startsWith( wanted ) );
	const contains = items.filter( ( item ) => ! starts.includes( item ) && item.title.toLowerCase().includes( wanted ) );
	const words = items.filter( ( item ) => ! starts.includes( item ) && ! contains.includes( item ) && ( `${ item.type } ${ item.keywords || '' }` ).toLowerCase().includes( wanted ) );
	return [ ...starts, ...contains, ...words ];
}

/**
 * The text without the "/" and what was typed after it (`start` to `end`). The space before the "/" goes too when nothing but a space or the end of the text comes after, so the words do
 * not end in a space or have two.
 */
export function withoutTrigger( text: string, start: number, end: number ): string {
	const before = text.slice( 0, start );
	const after = text.slice( end );
	if ( /\s$/.test( before ) && ( after === '' || /^\s/.test( after ) ) ) {
		return before.replace( /\s+$/, '' ) + after;
	}
	return before + after;
}

/**
 * What a block chosen from the list does to the text it was chosen in: it takes the place of a text that is empty in every language, as the post editor's takes the place of an empty
 * paragraph; a text with words, one that has to be on every certificate and one that cannot be removed stay, and the block goes right after.
 */
export function slashOutcome( { blankEverywhere, required, removeLocked }: { blankEverywhere: boolean; required: boolean; removeLocked: boolean } ): 'replace' | 'after' {
	return blankEverywhere && ! required && ! removeLocked ? 'replace' : 'after';
}

/** Blocks the "/" list shows when nothing is typed: nine, as the post editor's does; what is typed searches all of them. */
export const SHOWN_BLOCKS = 9;
export function shownBlocks< T extends { title: string; keywords?: string; type: string } >( items: T[], query: string ): T[] {
	return query.trim() ? matchBlocks( items, query ) : items.slice( 0, SHOWN_BLOCKS );
}

/** The id of an option of a list (the editable's `aria-activedescendant` names it). */
export const optionId = ( listId: string, key: string ): string => `${ listId }-${ key.replace( /\s+/g, '-' ) }`;

/** What is said when the list changes, as the core's autocomplete says it. */
export const resultsMessage = ( count: number ): string =>
	count
		? sprintf(
				/* translators: %d: the number of results. */
				_n( '%d result found, use up and down arrow keys to navigate.', '%d results found, use up and down arrow keys to navigate.', count, 'events-certificates' ),
				count
		  )
		: __( 'No results.', 'events-certificates' );
