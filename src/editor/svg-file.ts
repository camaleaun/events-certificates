/**
 * The viewBox of an svg element: its origin (vx, vy; 0 when not said) and its size (vw, vh; the element's own size when not said, and 100 by 100 with neither),
 * as camaleaun/draw 0.38 keeps them (docs/decisions/0008 of the draw).
 */

/** The largest a viewBox size or origin may be (draw's `SVG_LIMITS.viewBox`). */
export const VIEWBOX_LIMIT = 5000;

type Boxed = { vx?: number; vy?: number; vw?: number; vh?: number; w?: number; h?: number };

/** The viewBox an element is drawn with. */
export function viewBoxOf( el: Boxed ): { vx: number; vy: number; vw: number; vh: number } {
	return { vx: el.vx ?? 0, vy: el.vy ?? 0, vw: el.vw ?? el.w ?? 100, vh: el.vh ?? el.h ?? 100 };
}

/** The viewBox as the attribute says it. */
export function viewBoxText( el: Boxed ): string {
	const { vx, vy, vw, vh } = viewBoxOf( el );
	return `${ vx } ${ vy } ${ vw } ${ vh }`;
}

/** What typing a number in a field of the view box changes: a 0 origin is none, a size is from 1 to the limit (nothing for less than 1). */
export function viewBoxPatch( key: 'vx' | 'vy' | 'vw' | 'vh', value: number ): Partial< Record< 'vx' | 'vy' | 'vw' | 'vh', number | undefined > > {
	if ( ! Number.isFinite( value ) ) {
		return {};
	}
	if ( key === 'vx' || key === 'vy' ) {
		const origin = Math.max( -VIEWBOX_LIMIT, Math.min( VIEWBOX_LIMIT, value ) );
		return { [ key ]: origin === 0 ? undefined : origin };
	}
	return value < 1 ? {} : { [ key ]: Math.min( VIEWBOX_LIMIT, value ) };
}

const attr = ( text: string ) => text.replace( /&/g, '&amp;' ).replace( /"/g, '&quot;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' );

type Drawn = Boxed & { color?: string; paths?: Array< { d: string; fill?: string; rule?: string } > };

/**
 * The SVG code of an element: its viewBox and one `<path>` for each path with data, with no indentation or line breaks. A fill of the theme is written as it is (`$accent`: the code mode of the sidebar reads it
 * back); with `resolve` every fill is a real color (the file to download).
 */
export function svgCode( el: Drawn, resolve?: ( fill: string ) => string ): string {
	const { vx, vy, vw, vh } = viewBoxOf( el );
	const paths = ( el.paths || [] )
		.filter( ( p ) => p.d )
		.map( ( p ) => {
			const fill = resolve ? resolve( p.fill || el.color || '$text' ) : p.fill;
			return `<path d="${ attr( p.d ) }"${ fill ? ` fill="${ attr( fill ) }"` : '' }${ p.rule === 'evenodd' ? ' fill-rule="evenodd"' : '' }/>`;
		} );
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ vx } ${ vy } ${ vw } ${ vh }">${ paths.join( '' ) }</svg>`;
}

/** The name of the file to download: the title as a slug, or "drawing". */
export function svgFileName( title: string ): string {
	const slug = title.normalize( 'NFD' ).replace( /[̀-ͯ]/g, '' ).toLowerCase().replace( /[^a-z0-9]+/g, '-' ).replace( /^-+|-+$/g, '' );
	return `${ slug || 'drawing' }.svg`;
}

import { parseLen } from '@camaleaun/draw';

/**
 * What the two fields of an SVG's size show as their placeholder: with neither side said, the viewBox's size; with one said, the other (auto) follows it with the viewBox's proportion, as an SVG
 * does when only one side is given (`preserveAspectRatio`); with both said, there is nothing auto. `undefined` is a side that does not need one. `width` and `height` are lengths with their
 * unit or a percentage (of `page`, the width of the page).
 */
export function autoSizes( box: { vw?: number; vh?: number }, width: string | undefined, height: string | undefined, page: number ): [ number | undefined, number | undefined ] {
	const vw = box.vw || 100;
	const vh = box.vh || 100;
	const round2 = ( n: number ) => Math.round( n * 100 ) / 100;
	if ( ! width && ! height ) {
		return [ vw, vh ];
	}
	if ( width && height ) {
		return [ undefined, undefined ];
	}
	if ( width ) {
		const w = parseLen( width, page );
		return [ undefined, w > 0 ? round2( ( w * vh ) / vw ) : vh ];
	}
	const h = parseLen( height as string, page );
	return [ h > 0 ? round2( ( h * vw ) / vh ) : vw, undefined ];
}
