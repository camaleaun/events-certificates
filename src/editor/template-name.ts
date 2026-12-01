/**
 * The name of a template: what the card and the top bar say of it, and what the Rename dialog makes of what was typed (docs/decisions/0104).
 */
import { __ } from '@wordpress/i18n';

/** The name a template shows: its own, trimmed, else the Certificate (a name is not required). */
export const templateTitle = ( title?: string ): string => ( title ?? '' ).trim() || __( 'Certificate', 'events-certificates' );

/** What the Rename dialog keeps of what was typed: the name trimmed, and whether it is another one than the template has (an empty name is allowed). */
export function renamedTitle( value: string, current: string ): { title: string; changed: boolean } {
	const title = value.trim();
	return { title, changed: title !== current.trim() };
}
