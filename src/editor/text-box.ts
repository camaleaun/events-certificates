/**
 * The height of a text is Auto (it says none: it is as tall as its lines), Fixed (it says one) or Fill (it stretches): what each is in the model and what choosing it, or pulling a handle of the
 * canvas, writes (docs/decisions/0062). The geometry is camaleaun/draw's (`isAutoHeight`, `layoutFrom`); this only decides what is written.
 */
import { layoutFrom, type Layout, type PageBox } from '@camaleaun/draw';

export type HeightMode = 'auto' | 'fixed' | 'fill';
type Box = { x: number; y: number; w: number; h: number };
type Stored = { type?: string; h?: number; layout?: Layout };

const round2 = ( n: number ) => Math.round( n * 100 ) / 100;

/** The mode of the height of a text as it is stored. */
export function heightMode( stored: Stored ): HeightMode {
	const v = stored.layout?.v;
	if ( v ) {
		return /^100(\.0+)?%$/.test( String( v.size ?? '' ).trim() ) ? 'fill' : v.size === undefined ? 'auto' : 'fixed';
	}
	return stored.h === undefined ? 'auto' : 'fixed';
}

/**
 * What choosing a mode writes, from the box the text has now (`b`, resolved): Auto takes the height off (and the size of the vertical axis); Fixed writes the height it has; Fill stretches it over the
 * reference box. A text with no layout stays with none except for Fill, which needs the anchors.
 */
export function heightPatch< T extends Stored >( stored: T, b: Box, page: PageBox, mode: HeightMode ): Partial< T > {
	if ( ! stored.layout && mode !== 'fill' ) {
		return ( mode === 'auto' ? { h: undefined } : { h: round2( b.h ) } ) as Partial< T >;
	}
	const layout: Layout = stored.layout || layoutFrom( { h: { mode: 'start' }, v: { mode: 'start' }, ref: 'page' }, b, page );
	if ( mode === 'fill' ) {
		return { layout: { ...layout, v: { mode: layout.v.mode, start: '0px', size: '100%' } } } as unknown as Partial< T >;
	}
	// Auto and Fixed are anchored by a start, a center or an end; from Fill the start is where it is.
	const next = layoutFrom( layout, b, page );
	if ( mode === 'auto' ) {
		delete next.v.size;
	}
	return { layout: next } as unknown as Partial< T >;
}

/**
 * What a handle of the canvas does to a text: in Auto the side and corner handles change the width only (the height is its lines'), and the ones above and below make it Fixed; a Fixed or a
 * Fill text takes the box the handle made.
 */
export function textResize( handle: string, origin: Box, next: Box, mode: HeightMode ): { box: Box; mode: HeightMode } {
	if ( mode !== 'auto' ) {
		return { box: next, mode };
	}
	if ( handle === 'n' || handle === 's' ) {
		return { box: next, mode: 'fixed' };
	}
	return { box: { x: next.x, y: origin.y, w: next.w, h: origin.h }, mode: 'auto' };
}

/** Whether a text has a content position (the Cover's 3 x 3 matrix): it needs a height, Fixed or Fill, to have room above and below its lines. */
export function hasContentPosition( stored: Stored ): boolean {
	return stored.type === 'text' && heightMode( stored ) !== 'auto';
}

/** The value of the matrix, "row column" (`top left`, `center center`): the vertical position and the alignment, the host's when the text says none. */
export function contentPosition( el: { align?: string; verticalAlign?: string }, fallback: 'left' | 'center' | 'right' ): string {
	return `${ el.verticalAlign === 'center' || el.verticalAlign === 'bottom' ? el.verticalAlign : 'top' } ${ el.align === 'left' || el.align === 'center' || el.align === 'right' ? el.align : fallback }`;
}

/** What a cell of the matrix writes: the alignment of its column (written even when it is the host's: a person who chose center said center, and the alignment control shows it when the height is Auto again) and the vertical position (not written when it is top). */
export function contentPatch( value: string, fallback: 'left' | 'center' | 'right' ): { align: 'left' | 'center' | 'right' | undefined; verticalAlign: 'center' | 'bottom' | undefined } {
	const [ row, column ] = value.split( ' ' );
	const align = column === 'left' || column === 'right' || column === 'center' ? column : fallback;
	return { align, verticalAlign: row === 'center' || row === 'bottom' ? row : undefined };
}
