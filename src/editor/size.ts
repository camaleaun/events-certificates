/**
 * The size typed in the SVG editor's Size row, as the patch of the element it is for: the new width and height, and its layout (a layout
 * keeps the sizes as lengths) made again for the box it has now. Nothing when there is no size or it is the one the element already has.
 */
import { ratioPatch } from './ratio';
import { axisOffset, axisWithOffset, cornerShapeAt, insetAxis, fontSizePt as sizePt, paddingSides, reanchored, layoutFrom, lockedSide, parseLen, UNITS, type Axis, type AxisMode, type CornerShape, type CornerShapes, type Layout, type PageBox, type Padding } from '@camaleaun/draw';

type Sized = { x: number; y: number; w: number; h: number; layout?: Layout; lock?: number };

const round2 = ( n: number ) => Math.round( n * 100 ) / 100;

/** A size as the Size row shows it: points with two decimals at most. */
export const shown = round2;

export function sizePatch( el: Sized, w: number | undefined, h: number | undefined, page: PageBox ): Partial< Sized > {
	if ( ! w || ! h || ( round2( el.w ) === w && round2( el.h ) === h ) ) {
		return {};
	}
	return { w, h, ...( el.layout ? { layout: resizedLayout( el.layout, el, w, h, page ) } : {} ) };
}

/**
 * The layout of an element that is made another size by its Width or Height: each axis keeps the offset of its mode (the offset from the start, from the center or from the end) and its
 * size changes, in the unit it had, so the start is written again (`reanchored()` of camaleaun/draw): a block anchored to the center grows on both sides of it, one anchored to the end grows
 * toward the start. (Dragging a handle on the canvas moves an edge on purpose and writes the start from the box: that is `layoutFrom`.)
 */
function resizedLayout( layout: Layout, el: Sized, w: number, h: number, page: PageBox ): Layout {
	const axis = ( a: Axis, side: 'w' | 'h', size: number ): Axis => {
		const was = side === 'w' ? el.w : el.h;
		if ( round2( was ) === size ) {
			return a;
		}
		const total = boxTotal( layout.ref, side, page );
		// An inset stays centered and an inset: the distance is what is left over, halved.
		if ( a.mode === 'inset' ) {
			return insetAxis( ( total - size ) / 2, total );
		}
		const next = { ...a, size: lengthIn( size, unitOf( a.size ?? a.start ), total ) };
		return { ...next, start: reanchored( a, was, size, total, total ).start };
	};
	return { ...layout, h: axis( layout.h, 'w', w ), v: axis( layout.v, 'h', h ) };
}

/**
 * The patch for the size of an element whose drawing was edited (the Edit SVG dialog, or a pasted SVG): the length each side says is that side's size, in the unit it was written in (a percentage is a
 * share of the page); a side that says none is cleared (as the Reset of Dimensions does): it is as big as the viewBox. Each side is its own.
 */
export function drawnLengthsPatch( el: Sized, width: string | undefined, height: string | undefined, page: PageBox ): Partial< Sized > {
	// What the code said is said whatever the lock: each side is set on its own, and the locked ratio becomes the one the two sides make.
	const free = { ...el, lock: undefined };
	const side = ( now: Sized, which: 'w' | 'h', text: string | undefined ) => ( text ? keepEmpty( now, resizeSideLen( now, which, text, page ), which ) : clearSizePatch( now, which, page ) );
	const first = side( free, 'w', width );
	const both = { ...first, ...side( { ...free, ...first }, 'h', height ) };
	if ( ! el.lock ) {
		return both;
	}
	// Locked: two sides that were said make their own ratio; with a width only the height follows it with the viewBox's ratio; with a height only (or none that follows) there is no lock to keep: in a
	// locked ratio the height follows the width, so a height that is said alone would be given back.
	const box = el as Sized & { vw?: number; vh?: number };
	if ( width && height ) {
		return { ...both, lock: ( both.w ?? el.w ) / ( both.h ?? el.h ) };
	}
	return { ...both, lock: height ? undefined : ( box.vw || 24 ) / ( box.vh || 24 ) };
}

/** Which size follows the other when the element keeps its ratio (the `lock`): the height, unless only the height fills; null with no lock. */
export function followed( el: Sized ): 'w' | 'h' | null {
	if ( ! ( ( el.lock || 0 ) > 0 ) ) {
		return null;
	}
	return el.layout ? lockedSide( el.layout ) : 'h';
}

/**
 * The patch of an element for a width or a height typed in its Size row: the other side follows when the ratio is kept, and nothing
 * changes for a value that is not a size.
 */
export function resizeSide( el: Sized, side: 'w' | 'h', value: number, page: PageBox ): Partial< Sized > {
	if ( ! ( value > 0 ) ) {
		return {};
	}
	// Locked, the other side follows whichever is typed (the link between Width and Height); the drawing derives the follower from the ratio again, so both stay consistent.
	const { w, h } = ratioPatch( { x: el.x, y: el.y, w: el.w, h: el.h }, { [ side ]: value }, el.lock );
	return sizePatch( el, round2( w ), round2( h ), page );
}

export type Unit = 'px' | 'mm' | 'cm' | 'in' | '%';

/** The unit a length is written in (px when it has none, or is a calc(); a length in pt is px: a pixel is a point here). */
export function unitOf( length?: string ): Unit {
	const m = length && ! /calc/i.test( length ) ? /(pt|px|mm|cm|in|%)\s*$/i.exec( length ) : null;
	const unit = m ? m[ 1 ].toLowerCase() : 'px';
	return ( unit === 'pt' ? 'px' : unit ) as Unit;
}

/** A length as the fields show it: one written in pt is px (a pixel is a point here, and the lists of units have no pt). */
export const asPx = ( length: string ): string => length.replace( /(\d)\s*pt\b/gi, '$1px' );

/** A length in points written in a unit: two decimals (three in inches); % is of `total`. The same as lenLike() of camaleaun/draw. */
export function lengthIn( pt: number, unit: Unit, total = 0, digits?: number ): string {
	const round = ( n: number, d: number ) => Math.round( n * 10 ** d ) / 10 ** d;
	if ( unit === '%' ) {
		return `${ round( total ? ( pt / total ) * 100 : 0, digits ?? 2 ) }%`;
	}
	return `${ round( pt / ( UNITS[ unit ] || 1 ), digits ?? ( unit === 'in' ? 3 : 2 ) ) }${ unit }`;
}

/**
 * An axis labelled `mode` that puts the element's first edge at `pos` (points on the page, or in the group): the start (the distance of that edge from the start of the box, which is
 * what the file keeps; the mode is only how it is shown, see axisOffset()), in the unit the axis was written in (a `%` stays a `%`, a calc() is written in points). `origin` and `total`
 * are the box the axis is measured from. A drawing that says no size keeps saying none (its size is the viewBox's).
 */
export function axisAt( mode: AxisMode, pos: number, sizePt: number, previous: Axis | undefined, origin: number, total: number ): Axis {
	const unit = unitOf( previous?.size ?? previous?.start );
	const len = ( pt: number ) => lengthIn( pt, unit, total );
	const noSize = !! previous && previous.size === undefined;
	return { mode, start: len( pos - origin ), ...( noSize ? {} : { size: len( sizePt ) } ) };
}

/**
 * Changing the anchor of an axis (what the element is measured from: its left, its center or its right; or both, to fill): the element stays where it is
 * and the offset is written again from the new anchor, in the unit the axis had.
 */
export function anchorAxis( mode: AxisMode, pos: number, sizePt: number, previous: Axis | undefined, origin: number, total: number ): Axis {
	// An inset is the block centered in its box with the same distance from both edges (the size is the box less that twice).
	if ( mode === 'inset' ) {
		return insetAxis( ( total - sizePt ) / 2, total );
	}
	return axisAt( mode, pos, sizePt, previous, origin, total );
}

/**
 * Aligning an element to the start, the center or the end of its box: it moves there and keeps its anchor (anchored to the end and aligned to the
 * start, it is at "right = the box minus its width").
 */
export function alignAxis( side: 'start' | 'center' | 'end', sizePt: number, previous: Axis | undefined, origin: number, total: number ): Axis {
	let mode = previous?.mode ?? 'start';
	// An inset is already centered: aligning it to the center changes nothing, to a side makes it from that side.
	if ( mode === 'inset' && previous ) {
		if ( side === 'center' ) {
			return previous;
		}
		mode = side;
	}
	const pos = side === 'start' ? origin : side === 'center' ? origin + ( total - sizePt ) / 2 : origin + total - sizePt;
	return axisAt( mode, pos, sizePt, previous, origin, total );
}

/** The decimal separator of a language ("," for pt-BR, "." for English); English when the language is not known. */
export function decimalSeparator( locale: string ): string {
	try {
		return new Intl.NumberFormat( locale ).formatToParts( 1.1 ).find( ( part ) => part.type === 'decimal' )?.value ?? '.';
	} catch {
		return '.';
	}
}

/** A text with its decimal numbers in the separator of the language ("8.47mm" is "8,47mm" in pt-BR): for what is shown, never for what is stored. */
export function localizedNumbers( text: string, locale: string ): string {
	const separator = decimalSeparator( locale );
	return separator === '.' ? text : text.replace( /(\d)\.(?=\d)/g, `$1${ separator }` );
}

/** The sizes of the list, in points (as if no theme.json made presets). */
export const FONT_SIZES = [ 8, 10, 12, 14, 16, 18, 24, 32, 42 ];

/** The units a font size may be typed in (the unit of the field; px is the point). */
export const FONT_SIZE_UNITS = [ 'px', 'mm', 'cm', 'in' ] as const;
export type FontSizeUnit = ( typeof FONT_SIZE_UNITS )[ number ];
/** The units the field offers: px (a file may still say a size in mm, cm or in, and it is read). */
export const FONT_SIZE_CHOICES: readonly FontSizeUnit[] = [ 'px' ];

/** The size of a text in points: a number is points, a text a length with its unit ("4.4mm"); camaleaun/draw reads both. */
export { sizePt };

const round8 = ( n: number ) => Math.round( n * 1e8 ) / 1e8;

/**
 * A font size typed ("12.5", "9.75pt", "4,4mm") in points, with up to eight decimals (as CSS has): what is typed is kept, not rounded to a step. The unit is the text's, or
 * `unit` (the field's) when it has none. At least 1 pt and at most 1000 (what a file may say); nothing for a text that is not a size.
 */
export function fontSizePt( text: string, unit: string = 'px' ): number | undefined {
	const m = /^\s*(\d*[.,]?\d+)\s*([a-z]*)\s*$/i.exec( text );
	if ( ! m ) {
		return undefined;
	}
	const typed = m[ 2 ].toLowerCase();
	const factor = UNITS[ typed || unit ];
	if ( ! factor ) {
		return undefined;
	}
	const pt = round8( round8( Number.parseFloat( m[ 1 ].replace( ',', '.' ) ) ) * factor );
	return Math.min( 1000, Math.max( 1, pt ) );
}

/** A font size in points as the field shows it in a unit: up to eight decimals, with no zeros at the end ("12.5pt", "12pt", "4.4mm"). */
export function fontSizeText( pt: number, unit: string = 'px' ): string {
	return `${ Number( ( pt / ( UNITS[ unit ] || 1 ) ).toFixed( 8 ) ) }${ unit }`;
}

/** The unit a size is written in: px, mm, cm or in when it is a length with one, else points. */
export function fontSizeUnit( size: unknown ): FontSizeUnit {
	const unit = typeof size === 'string' ? /([a-z]+)\s*$/i.exec( size )?.[ 1 ].toLowerCase() : undefined;
	return unit === 'mm' || unit === 'cm' || unit === 'in' ? unit : 'px';
}

/** The size as the field shows it: the length as it was written ("4.4mm", with no zeros at the end), or the points with their unit. */
export function fontSizeShown( size: unknown ): string {
	const written = typeof size === 'string' ? /^\s*(\d*\.?\d+)/.exec( size )?.[ 1 ] : undefined;
	return written !== undefined ? `${ Number( written ) }${ fontSizeUnit( size ) }` : fontSizeText( sizePt( size ), 'px' );
}

/** Whether the size is not one of the list (or is written in another unit than points): the field opens by itself. */
export function isCustomSize( size: unknown ): boolean {
	return fontSizeUnit( size ) !== 'px' || ! FONT_SIZES.includes( sizePt( size ) );
}

/**
 * The options of the list of font sizes, as the native picker has them: **Default** first (no size: the text is drawn at 14 pt), then the sizes of the list with no hint, and "Custom" (after the
 * Default) when the size is not one of them. `selected` is the key of the one that is chosen.
 */
export function fontSizeOptions( size: unknown, labels: { default: string; custom: string } ): { options: Array< { key: string; name: string; hint?: string } >; selected: string } {
	const custom = size !== undefined && isCustomSize( size );
	return {
		options: [
			{ key: 'default', name: labels.default },
			...( custom ? [ { key: 'custom', name: labels.custom } ] : [] ),
			...FONT_SIZES.map( ( s ) => ( { key: String( s ), name: `${ s } px` } ) ),
		],
		selected: size === undefined ? 'default' : custom ? 'custom' : String( sizePt( size ) ),
	};
}

/** What the size is for a number in a unit: points are a number, any other unit a length ("4.4mm"). */
const sizeValue = ( n: number, unit: string ): number | string => ( unit === 'px' ? n : `${ n }${ unit }` );

/**
 * What a change of the field makes of the size. When the unit is changed the control says the same number in the new unit: the number is kept (14 px to mm is 14mm), cut to 1 to 1000
 * points; any other text is a number in the unit of the field, as typed. Nothing when there is nothing to change.
 */
export function fontSizeChange( text: string, size: unknown, unit: string ): number | string | undefined {
	const pt = sizePt( size );
	const typed = /^\s*\d*[.,]?\d+\s*([a-z]*)\s*$/i.exec( text )?.[ 1 ].toLowerCase();
	let next: number | string | undefined;
	if ( typed && typed !== unit && FONT_SIZE_UNITS.includes( typed as FontSizeUnit ) ) {
		// Another unit keeps the number (14 px to mm is 14mm), cut to the 1 to 1000 points a size may be.
		const f = UNITS[ typed ];
		const n = Number.parseFloat( ( /^\s*(\d*[.,]?\d+)/.exec( text )?.[ 1 ] ?? '' ).replace( ',', '.' ) );
		if ( ! Number.isFinite( n ) ) {
			return undefined;
		}
		next = sizeValue( round8( Math.max( 1 / f, Math.min( 1000 / f, n ) ) ), typed );
	} else {
		const points = fontSizePt( text, unit );
		const f = UNITS[ unit ] || 1;
		const n = /^\s*(\d*[.,]?\d+)/.exec( text )?.[ 1 ];
		if ( points === undefined || n === undefined ) {
			return undefined;
		}
		const typedNumber = round8( Number.parseFloat( n.replace( ',', '.' ) ) );
		const inRange = typedNumber * f >= 1 && typedNumber * f <= 1000 ? typedNumber : round8( points / f );
		next = sizeValue( inRange, unit );
	}
	return next === size ? undefined : next;
}

/** The range of the slider beside the field, in the unit shown: 1 to 100 points, by tenths (hundredths for the units that are big). */
export function fontSizeSlider( unit: string ): { min: number; max: number; step: number } {
	const f = UNITS[ unit ] || 1;
	const two = ( n: number ) => Math.round( n * 100 ) / 100;
	return { min: two( 1 / f ), max: two( 100 / f ), step: f >= 28 ? 0.01 : 0.1 };
}

/** The layout an element has, or the one that holds it where it is (anchored to the start of the page). */
function layoutOf( el: Sized, page: PageBox ): Layout {
	return el.layout || layoutFrom( { h: { mode: 'start' }, v: { mode: 'start' }, ref: 'page' }, { x: el.x, y: el.y, w: el.w, h: el.h }, page );
}

/** The size of an element on a side as the unit of its layout shows it: the number and the unit (pt with no layout). */
export function sizeIn( el: Sized, side: 'w' | 'h', page?: PageBox ): { value: number; unit: Unit } {
	const axis = side === 'w' ? el.layout?.h : el.layout?.v;
	const unit = unitOf( axis?.size );
	const pt = side === 'w' ? el.w : el.h;
	const digits = unit === 'in' ? 3 : 2;
	// A % is a share of the box the element is placed in (the page, or the safe margin).
	const share = unit === '%' && page ? boxTotal( el.layout?.ref, side, page ) : 0;
	return { value: Math.round( ( pt / ( unit === '%' ? ( share || 1 ) / 100 : UNITS[ unit ] || 1 ) ) * 10 ** digits ) / 10 ** digits, unit };
}

/** The length of the box an element is placed in, on a side: the page, or the page without its safe margin. */
function boxTotal( ref: string | undefined, side: 'w' | 'h', page: PageBox ): number {
	const total = side === 'w' ? page.w : page.h;
	return ref === 'safe' ? total - page.safe * 2 : total;
}

/**
 * The patch of an element for a width or a height typed in its Size row with a unit ("42.5mm"): the size follows the ratio when it is kept, and
 * the layout is made again with the size written in that unit. The same unit as the layout's, or another one: a change of unit alone (the
 * value is the size the element has) only rewrites how the size is written.
 */
export function resizeSideLen( el: Sized, side: 'w' | 'h', text: string, page: PageBox ): Partial< Sized > {
	const unit = unitOf( text );
	const axisKey = side === 'w' ? 'h' : 'v';
	const base = layoutOf( el, page );
	const total = boxTotal( base.ref, side, page );
	const pt = unit === '%' ? ( ( Number.parseFloat( text ) || 0 ) / 100 ) * total : parseLen( text, 0 );
	const writtenIn: Layout = { ...base, [ axisKey ]: { ...base[ axisKey ], size: `0${ unit }` } };
	const current = side === 'w' ? el.w : el.h;
	// A unit alone: the number is the size the element has, in that unit (rounded as it is written): the layout says it in the new unit.
	if ( ! ( pt > 0 ) || Number.parseFloat( lengthIn( current, unit, total ) ) === Number.parseFloat( text ) ) {
		return { layout: layoutFrom( writtenIn, { x: el.x, y: el.y, w: el.w, h: el.h }, page ) };
	}
	const patch = resizeSide( { ...el, layout: writtenIn }, side, pt, page );
	return patch.layout || ! Object.keys( patch ).length ? patch : { ...patch, layout: layoutFrom( writtenIn, { x: el.x, y: el.y, w: patch.w ?? el.w, h: patch.h ?? el.h }, page ) };
}

/** A corner radius is a number (points), a percentage of the shorter side ("25%", 0 to 50: 50% makes a pill) or a length in rem ("2rem": 16 points each). */
export type Radius = number | string;
export type RadiusUnit = 'px' | '%' | 'rem';

export const radiusUnit = ( v?: Radius ): RadiusUnit => ( typeof v === 'string' ? ( /%\s*$/.test( v ) ? '%' : /rem\s*$/i.test( v ) ? 'rem' : 'px' ) : 'px' );
export const radiusNumber = ( v?: Radius ): number => ( typeof v === 'string' ? Number.parseFloat( v ) || 0 : v || 0 );

/** A radius for a number typed in a unit (the number is kept when the unit changes): a number in points, a string with % (kept between 0 and 50) or with rem. */
export function radiusFrom( n: number, unit: RadiusUnit ): Radius {
	if ( unit === 'rem' ) {
		return `${ Math.max( 0, n ) }rem`;
	}
	return unit === '%' ? `${ Math.max( 0, Math.min( n, 50 ) ) }%` : Math.max( 0, n );
}

/**
 * Whether the offset of an axis (`h` inline, `v` block) in the mode it is in is 0: from the start at the start, from the center centered, from the end flush with the end (`axisOffset()` of
 * camaleaun/draw). A block with no layout is from the start, by where it is (`at`, from the box of the anchor).
 */
export function axisAtZero( hasLayout: boolean, layout: Layout, axis: 'h' | 'v', at: number, sizePt: number, total: number ): boolean {
	if ( ! hasLayout ) {
		return Math.abs( at ) < 0.005;
	}
	return Math.abs( axisOffset( layout[ axis ], sizePt, total ) ) < 0.005;
}

/** The patch that zeroes the offset of an axis in the mode it is in (the mode and the size stay): the box moves to the start for a block with no layout, the start of the axis says it otherwise. */
export function axisResetPatch( hasLayout: boolean, layout: Layout, axis: 'h' | 'v', ref: { x: number; y: number }, sizePt: number, total: number ): { move: { x?: number; y?: number } } | { layout: Layout } {
	if ( ! hasLayout ) {
		return { move: positionFrom( axis === 'h' ? { x: 0 } : { y: 0 }, ref ) };
	}
	return { layout: { ...layout, [ axis ]: axisWithOffset( layout[ axis ], 0, sizePt, total ) } };
}

/** The four sides of a padding (one number for all, or the sides that are said; what is not said is 0). */
export const paddingSidesOf = ( padding: Padding | undefined ) => paddingSides( padding );

/** The `padding` after a side (or all of them, `'all'`) is typed: the shortest form (nothing when every side is 0, one number when the four are the same, the sides that are not 0 otherwise). */
export function paddingPatch( padding: Padding | undefined, at: 'all' | 'inline' | 'block' | 'top' | 'right' | 'bottom' | 'left', n: number ): Padding | undefined {
	const value = Math.max( 0, Number.isFinite( n ) ? n : 0 );
	const sides = { ...paddingSides( padding ) };
	if ( at === 'all' ) {
		return value > 0 ? value : undefined;
	}
	if ( at === 'inline' ) {
		sides.left = value;
		sides.right = value;
	} else if ( at === 'block' ) {
		sides.top = value;
		sides.bottom = value;
	} else {
		sides[ at ] = value;
	}
	const all = [ sides.top, sides.right, sides.bottom, sides.left ];
	if ( all.every( ( v ) => v === all[ 0 ] ) ) {
		return all[ 0 ] > 0 ? all[ 0 ] : undefined;
	}
	return Object.fromEntries( Object.entries( sides ).filter( ( [ , v ] ) => v > 0 ) ) as Padding;
}

/** The shape of the corner `i` (top left, top right, bottom right, bottom left) of a rectangle that says its `corner` as a shape for all or one for each. */
export const cornerShapeOf = ( corner: CornerShapes | undefined, i: number ): CornerShape => cornerShapeAt( corner, i );

/** The `corner` after a shape is chosen for all the corners (`'all'`) or for one (its index): the shortest form (nothing when every corner is round, one shape when all are the same, an object by corner otherwise). */
export function cornerPatch( corner: CornerShapes | undefined, at: number | 'all', shape: CornerShape ): CornerShapes | undefined {
	const names = [ 'topLeft', 'topRight', 'bottomRight', 'bottomLeft' ] as const;
	const shapes = names.map( ( _, i ) => ( at === 'all' || at === i ? shape : cornerShapeAt( corner, i ) ) );
	if ( shapes.every( ( s ) => s === shapes[ 0 ] ) ) {
		return shapes[ 0 ] === 'round' ? undefined : shapes[ 0 ];
	}
	return Object.fromEntries( names.map( ( name, i ) => [ name, shapes[ i ] ] ).filter( ( [ , s ] ) => s !== 'round' ) ) as CornerShapes;
}

/** The patch of a line that has its box moved or stretched: `key` is the one that changes (x, y, w or h) to `value` points. */
export function lineBoxPatch( el: { x1: number; y1: number; x2: number; y2: number }, key: 'x' | 'y' | 'w' | 'h', value: number ): Partial< { x1: number; y1: number; x2: number; y2: number } > {
	const x = Math.min( el.x1, el.x2 );
	const y = Math.min( el.y1, el.y2 );
	const v = Math.max( 0, value );
	switch ( key ) {
		case 'x':
			return { x1: el.x1 + ( v - x ), x2: el.x2 + ( v - x ) };
		case 'y':
			return { y1: el.y1 + ( v - y ), y2: el.y2 + ( v - y ) };
		case 'w':
			// The left end stays where it is; the other end is the width away, on the side the line went.
			return el.x2 >= el.x1 ? { x2: el.x1 + v } : { x1: el.x2 + v };
		default:
			return el.y2 >= el.y1 ? { y2: el.y1 + v } : { y1: el.y2 + v };
	}
}

/** Whether an SVG says no size on a side (its layout has none there): it is as big as its viewBox. */
export function sizeEmpty( el: Sized & { type?: string }, side: 'w' | 'h' ): boolean {
	const axis = side === 'w' ? el.layout?.h : el.layout?.v;
	return el.type === 'svg' && !! axis && axis.size === undefined;
}

/** The patch of an SVG for a side left empty: its layout is made again with no size on that axis (what it is then is the viewBox's, which the layout does not say). */
export function clearSizePatch( el: Sized, side: 'w' | 'h', page: PageBox ): Partial< Sized > {
	const key = side === 'w' ? 'h' : 'v';
	const base = layoutOf( el, page );
	const { size: _said, ...rest } = base[ key ];
	return { layout: { ...base, [ key ]: rest } };
}

/** A patch that makes a layout again: the sides that said no size keep saying none (only the one that was typed gets its size). */
export function keepEmpty( el: Sized & { type?: string }, patch: Partial< Sized >, typed: 'w' | 'h' ): Partial< Sized > {
	if ( ! patch.layout ) {
		return patch;
	}
	const layout = { ...patch.layout, h: { ...patch.layout.h }, v: { ...patch.layout.v } };
	( [ [ 'w', 'h' ], [ 'h', 'v' ] ] as const ).forEach( ( [ side, key ] ) => {
		if ( side !== typed && sizeEmpty( el, side ) ) {
			delete layout[ key ].size;
		}
	} );
	return { ...patch, layout };
}


/** The position as Inline and Block show it: from the box of the anchor (the page, or the safe margin), to two decimals. */
export const positionIn = ( at: { x: number; y: number }, ref: { x: number; y: number } ): { x: number; y: number } => ( {
	x: Math.round( ( at.x - ref.x ) * 100 ) / 100,
	y: Math.round( ( at.y - ref.y ) * 100 ) / 100,
} );

/** What is typed in Inline or Block, from the box of the anchor, as the position on the page (what is kept). */
export const positionFrom = ( typed: { x?: number; y?: number }, ref: { x: number; y: number } ): { x?: number; y?: number } => ( {
	...( typed.x !== undefined ? { x: Math.round( ( typed.x + ref.x ) * 100 ) / 100 } : {} ),
	...( typed.y !== undefined ? { y: Math.round( ( typed.y + ref.y ) * 100 ) / 100 } : {} ),
} );

/**
 * What is typed in Inline or Block (the offset of the mode the axis is in, in px): a block with no layout, from the start, moves its box (`move`, the page position); any other puts the
 * start that gives that offset in the layout of the axis (`layout`). Nothing for what is not a number.
 */
export function typedPatch( hasLayout: boolean, layout: Layout, axis: 'h' | 'v', text: string, ref: { x: number; y: number }, sizePt: number, total: number ): { move: { x?: number; y?: number } } | { layout: Layout } | null {
	const n = Number.parseFloat( text.replace( ',', '.' ) );
	if ( ! Number.isFinite( n ) || ! /^\s*-?\d*[.,]?\d+\s*(px|pt)?\s*$/i.test( text ) ) {
		return null;
	}
	if ( ! hasLayout && layout[ axis ].mode === 'start' ) {
		return { move: positionFrom( axis === 'h' ? { x: n } : { y: n }, ref ) };
	}
	return { layout: { ...layout, [ axis ]: axisWithOffset( layout[ axis ], n, sizePt, total ) } };
}

/** Fill: the width or the height is 100% of the box, from its start (the mode stays: filling is the same offset from any side). */
export function fillAxis( previous: Axis | undefined ): Axis {
	return { mode: previous?.mode ?? 'start', start: '0px', size: '100%' };
}

/** Whether the axis is a Fill: 100% of the box, from its start. */
export function isFilled( axis?: Axis ): boolean {
	return !! axis && /^100(\.0+)?%$/.test( String( axis.size ?? '' ).trim() ) && ! Number.parseFloat( String( axis.start ) || '0' );
}
