/**
 * Which swatch of a color popover is marked for a value, what picking one does, and when Clear is offered: pure, so it is tested without React (docs/decisions/0097).
 *
 * A swatch is marked only when the value is a reference to it (`$slug`: an Element first, then the Theme, as the color resolves). A literal color, currentColor, a transparent color
 * and a built-in color the design does not have mark none: a reference follows its swatch when the swatch changes, a literal does not, so they are not the same color.
 */
import { __ } from '@wordpress/i18n';
import { stockName } from './base';
import { color, colorGroups, swatchName, type Design, type Mode, type Swatch } from './model';

export type SwatchChoice = { group: 'theme' | 'elements'; slug: string };

/** The key given to the palette when no swatch is marked: a slug no swatch has (a real slug is never `-`, and the prefixed ones have a colon). */
export const NO_SWATCH = '-';

const text = ( value: unknown ): string => ( typeof value === 'string' ? value : '' );

/** The swatch a value refers to, or null: `$slug` of an Element the design offers, else of a Theme swatch. */
export function selectedSwatch( design: Design, value: unknown ): SwatchChoice | null {
	const v = text( value );
	if ( ! v.startsWith( '$' ) ) {
		return null;
	}
	const slug = v.slice( 1 );
	if ( colorGroups( design ).some( ( group ) => group.keys.includes( slug ) ) ) {
		return { group: 'elements', slug };
	}
	return ( design.palette || [] ).some( ( s ) => s.slug === slug ) ? { group: 'theme', slug } : null;
}

/** The slug the combined palette is given as the one marked: the group and the slug (`t:` Theme, `e:` Elements), so the two groups that share a slug are told apart. */
export const swatchKey = ( choice: SwatchChoice | null ): string => ( choice ? `${ choice.group === 'theme' ? 't' : 'e' }:${ choice.slug }` : NO_SWATCH );

/** The slug marked in a palette that is the Theme only (the colors of the design are edited there): the slug of the swatch the value refers to, or none. */
export function paletteSwatch( palette: Swatch[], value: unknown ): string {
	const v = text( value );
	const slug = v.startsWith( '$' ) ? v.slice( 1 ) : '';
	return slug && palette.some( ( s ) => s.slug === slug ) ? slug : NO_SWATCH;
}

/**
 * What choosing in the palette makes of the value: a swatch is a reference to it (the slug comes with its `t:`/`e:` prefix, or bare with `raw`), a custom color is the color; `undefined`
 * (the palette says it when the marked swatch is chosen again) is null, "keep the color". Clearing is the popover's own button.
 */
export function swatchPicked( picked: string | undefined, slug: string | undefined, _value?: string, raw = false ): string | null {
	if ( slug ) {
		return `$${ raw ? slug : slug.slice( 2 ) }`;
	}
	return picked === undefined ? null : picked;
}

/**
 * Whether a value is no color at all, the empty circle (a circle with a diagonal): nothing said, empty, none, transparent, a fully clear hex, currentColor, or a reference that resolves to
 * nothing. A color of its own is not.
 */
export function isEmptyColor( design: Design, value: unknown, mode: Mode ): boolean {
	const v = text( value );
	if ( ! v || v.toLowerCase() === 'currentcolor' || v.toLowerCase() === 'transparent' ) {
		return true;
	}
	const shown = color( design, v, mode );
	return shown === 'none' || shown === 'transparent';
}

/** The color a drawing says of its own: none for nothing, empty or currentColor (it follows its group), else the value (an explicit none, #00000000, is its own). */
export const ownColor = ( value: unknown ): string | undefined => {
	const v = text( value );
	return v && v.toLowerCase() !== 'currentcolor' ? v : undefined;
};

/** Whether Clear does something: whenever the value is not what Clear gives (a transparent color is a color, so it can be cleared). */
export const canClear = ( value: unknown, clearTo = '' ): boolean => text( value ) !== clearTo;

/** The color the custom color button shows: none for no color, a transparent color as such (#00000000), else the color the value is. */
export function pickerValue( design: Design, value: unknown, mode: Mode ): string | undefined {
	const v = text( value );
	if ( ! v ) {
		return undefined;
	}
	if ( v.toLowerCase() === 'transparent' ) {
		return '#00000000';
	}
	const shown = color( design, v, mode );
	return shown === 'none' ? '#00000000' : shown;
}

/** What a color value is called: the name of the color of the design or of the theme, "Default" for a built-in one, else the value. */
export function colorLabel( design: Design, value?: unknown, emptyLabel?: string ): string {
	const v = text( value );
	const key = v.startsWith( '$' ) ? v.slice( 1 ) : '';
	const variable = key ? design.colors[ key ] : null;
	const swatch = key && ! variable ? ( design.palette || [] ).find( ( s ) => s.slug === key ) : null;
	if ( v.toLowerCase() === 'transparent' || /^#(?:[0-9a-f]{3}0|[0-9a-f]{6}00)$/i.test( v ) ) {
		return __( 'Transparent', 'events-certificates' );
	}
	// No color of its own, said by the caller (a drawing that follows its group: "Inherited"); else the current color.
	if ( emptyLabel && ( ! v || v.toLowerCase() === 'currentcolor' ) ) {
		return emptyLabel;
	}
	if ( v.toLowerCase() === 'currentcolor' ) {
		return __( 'Current color', 'events-certificates' );
	}
	return variable ? stockName( variable.name ) : swatch ? stockName( swatchName( swatch ) ) : key === 'background' ? __( 'Transparent', 'events-certificates' ) : key ? __( 'Default', 'events-certificates' ) : v || __( 'None', 'events-certificates' );
}
