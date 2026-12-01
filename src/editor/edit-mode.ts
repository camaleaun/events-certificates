/**
 * When a text opens ready to type (docs/decisions/0082): a text that is new or empty, as a new paragraph of the post editor opens with the caret in it. The pencil of the toolbar is the
 * switch: pressed while editing, pressing it again goes to move and resize. Pure: tests/js/edit-mode.test.mjs.
 */
import { runsIn, runsOf, type Element, type Run } from './model';

/** Whether a list of runs has no words and no fields (spaces only is none). */
export const blankRuns = ( list: Run[] ): boolean => list.every( ( run ) => 'text' in run && ! run.text.trim() );

const norm = ( locale: string ) => locale.replace( '-', '_' );

/**
 * Whether a text has no words in any language, with `runs` the words being typed in `language`: a block can take its place (the "/" list). Words in another language, or the default words
 * shown in this one, are words.
 */
export function blankEverywhere( original: { runs?: Run[]; variants?: Record< string, Run[] > }, runs: Run[], language: string, siteLocale: string ): boolean {
	return (
		blankRuns( runs ) &&
		Object.entries( original.variants || {} ).every( ( [ key, value ] ) => norm( key ) === norm( language ) || blankRuns( value ) ) &&
		( norm( language ) === norm( siteLocale ) || blankRuns( runsOf( original ) ) )
	);
}

/**
 * Whether a text opens in edit when it is made or picked: it has no words in the language shown (a field is a word). Not the date of emission (its empty value is the date in the site's
 * format, a finished state), and not a text that is hidden in the editor (nothing to type in). `el` is the element as the editor shows it, so `hidden` means hidden there.
 */
export function opensInEdit( el: Element | undefined, language: string ): boolean {
	if ( ! el || el.type !== 'text' || el.hidden === true ) {
		return false;
	}
	const text = el as unknown as { slot?: string; runs?: Run[]; variants?: Record< string, Run[] > };
	return text.slot !== 'date-of-emission' && blankRuns( runsIn( text, language ) );
}

/** Whether picking these opens the text in edit: exactly one, and it opens. */
export const opensOnSelect = ( ids: string[], el: Element | undefined, language: string ): boolean => ids.length === 1 && opensInEdit( el, language );
