/**
 * The elements of a design as a tree: a group holds elements (`children`) that are placed from its top-left corner. Pure functions on the list of
 * elements, so the editor, the layers and the tests do the same; nothing here knows the page but through the box it is given.
 */
import { inheritText, parseLen, placeChildren, reanchored, type Axis, type Layout, type TextStyle } from '@camaleaun/draw';
import { hiddenValue, inView, placesOf } from './hidden';
import { box, moved, newId, placed, resolve, type Box, type Element, type GroupEl } from './model';

/** An element resolved to x, y, w, h, with the place of its parent's corner on the page (`ox`, `oy`: 0 for what is not in a group). */
export type Placed = Element & { ox?: number; oy?: number };

/** How many groups deep, and how many elements in all (camaleaun/draw's Clean). */
export const MAX_DEPTH = 3;
export const MAX_ELEMENTS = 300;

export const isGroup = ( el: Element | undefined | null ): el is GroupEl => !! el && el.type === 'group';

/** The elements a group holds (none for what is not a group). */
export const childrenOf = ( el: Element ): Element[] => ( isGroup( el ) ? el.children || [] : [] );

/** An element by id, anywhere in the tree. */
export function findEl< T extends Element >( list: T[], id: string | null | undefined ): T | undefined {
	for ( const el of list ) {
		if ( el.id === id ) {
			return el;
		}
		const inner = findEl( childrenOf( el ) as T[], id );
		if ( inner ) {
			return inner;
		}
	}
	return undefined;
}

/** The list with an element changed by `change` wherever it is (the same list when there is none by that id). */
export function mapEl( list: Element[], id: string, change: ( el: Element ) => Element ): Element[] {
	let any = false;
	const out = list.map( ( el ) => {
		if ( el.id === id ) {
			any = true;
			return change( el );
		}
		if ( isGroup( el ) ) {
			const children = mapEl( el.children || [], id, change );
			if ( children !== el.children ) {
				any = true;
				return { ...el, children };
			}
		}
		return el;
	} );
	return any ? out : list;
}

/** The list with an element left out wherever it is. */
export function removeEl( list: Element[], id: string ): Element[] {
	return list
		.filter( ( el ) => el.id !== id )
		.map( ( el ) => ( isGroup( el ) ? { ...el, children: removeEl( el.children || [], id ) } : el ) );
}

/** Every element, groups before what is in them, in the order of painting. */
export function flatten( list: Element[] ): Element[] {
	return list.flatMap( ( el ) => [ el, ...flatten( childrenOf( el ) ) ] );
}

/** The group an element is in (null for what is on the page itself). */
export function parentOf( list: Element[], id: string ): GroupEl | null {
	for ( const el of list ) {
		if ( isGroup( el ) ) {
			if ( ( el.children || [] ).some( ( child ) => child.id === id ) ) {
				return el;
			}
			const inner = parentOf( el.children || [], id );
			if ( inner ) {
				return inner;
			}
		}
	}
	return null;
}

/** How many groups an element is inside. */
export function depthOf( list: Element[], id: string ): number {
	const group = parentOf( list, id );
	return group ? 1 + depthOf( list, group.id ) : 0;
}

/** How many levels of groups a tree has under its first level (a group with no group in it is 1). */
export function groupsDeep( el: Element ): number {
	return isGroup( el ) ? 1 + Math.max( 0, ...( el.children || [] ).map( groupsDeep ) ) : 0;
}

/** The page of what is in a group: its size, with its corner at 0, 0 and no safe margin. */
export const innerPage = ( group: { w: number; h: number } ) => ( { w: group.w, h: group.h, safe: 0 } as { w: number; h: number; safe: number; bg: string; bleed: number } );

/**
 * The elements with their places resolved. What is in a group is placed by the group: in a row, a stack or a grid by the flow, in a free group by its own
 * place or anchors to the group's size (its corner is 0, 0). Each carries the place of its group's corner on the page (`ox`, `oy`) so it can be drawn and
 * picked where it is.
 */
export function resolveTree( list: Element[], page: Parameters< typeof resolve >[ 1 ], ox = 0, oy = 0, group?: GroupEl ): Placed[] {
	const placedList = group ? ( placeChildren( group as never, list as never[] ) as Element[] ) : list.map( ( el ) => resolve( el, page ) );
	return placedList.map( ( r ) => {
		const out = ( ox || oy ? { ...r, ox, oy } : r ) as Placed;
		if ( isGroup( r ) ) {
			return { ...out, children: resolveTree( r.children || [], page, ox + r.x, oy + r.y, r ) } as Placed;
		}
		return out;
	} );
}

/** An element's box on the page (in a group its box is from the group's corner: `ox`, `oy` say where that is). */
export function pageBox( el: Placed ): Box {
	const b = box( el );
	return { ...b, x: b.x + ( el.ox || 0 ), y: b.y + ( el.oy || 0 ) };
}

type Page = Parameters< typeof resolve >[ 1 ];

/** Where the corner of a group is on the page. */
function cornerOf( resolved: Placed[], id: string | null ): { x: number; y: number } {
	const g = id ? ( findEl( resolved, id ) as ( Placed & { x: number; y: number } ) | undefined ) : undefined;
	return g ? { x: ( g.ox || 0 ) + g.x, y: ( g.oy || 0 ) + g.y } : { x: 0, y: 0 };
}

/**
 * Whether an element may be put in a group: the authenticity code and the verification stay on the certificate itself (the signature does not: it is where the signer signs, in a
 * group as anywhere; only the old signature picture slot of an image stays out).
 */
export const canHold = ( el: Element ): boolean => ! flatten( [ el ] ).some( ( e ) => e.type === 'qr' || e.type === 'verification' || e.slot === 'signature' );

const TYPE_KEYS = [ 'font', 'weight', 'size', 'color', 'lh', 'ls', 'upper' ] as const;

/**
 * An element that changes group keeps its look: what a text or a group had inherited from the groups it was in (`was`: the element resolved where it was) is written on it when the group
 * it goes to (`into`, resolved) would give it something else (the page gives it nothing); what it says itself stays. A default is never written (what it looked like then is lost).
 */
function keepLook( el: Element, was: Placed, into: Placed | null ): Element {
	// A drawing (an svg, a signature) takes only the color: when it says none of its own (nothing, empty, currentColor) and the group it goes to would give another, the one it had is written.
	if ( el.type === 'svg' || el.type === 'signature' ) {
		const own = ( el as { color?: string } ).color;
		if ( own && own.toLowerCase() !== 'currentcolor' ) {
			return el;
		}
		const had = ( was as { color?: string } ).color;
		const next = ( into ? inheritText( into as unknown as TextStyle, [ el ] )[ 0 ] : el ) as { color?: string };
		return had !== undefined && next.color !== had ? ( { ...el, color: had } as Element ) : el;
	}
	if ( el.type !== 'text' && el.type !== 'group' ) {
		return el;
	}
	const alignKey = el.type === 'text' ? 'align' : 'textAlign';
	const next = ( into ? inheritText( into as unknown as TextStyle, [ el ] )[ 0 ] : el ) as Record< string, unknown >;
	const out = { ...el } as Record< string, unknown >;
	for ( const key of [ ...TYPE_KEYS, alignKey ] ) {
		const want = ( was as unknown as Record< string, unknown > )[ key ];
		if ( want !== undefined && next[ key ] !== want ) {
			out[ key ] = want;
		}
	}
	return out as unknown as Element;
}

/**
 * An element moved into a group (or out to the page, with `to` null) at a place in its list, keeping its place on the page: its numbers, or its anchors,
 * are written from the new origin. A group does not go into itself or into what it holds, nor deeper than MAX_DEPTH, and an element that has no place
 * in a group (see canHold) does not go into one: the list comes back as it was.
 */
export function moveEl( list: Element[], page: Page, id: string, to: string | null, index?: number ): Element[] {
	const el = findEl( list, id );
	const resolved = resolveTree( list, page );
	const now = findEl( resolved, id ) as Placed | undefined;
	if ( ! el || ! now ) {
		return list;
	}
	const target = to ? findEl( list, to ) : undefined;
	if ( to && ! isGroup( target ) ) {
		return list;
	}
	if ( target && ( target.id === id || findEl( childrenOf( el ), target.id ) || ! canHold( el ) || depthOf( list, target.id ) + 1 + groupsDeep( el ) > MAX_DEPTH ) ) {
		return list;
	}
	const origin = cornerOf( resolved, to );
	const before = cornerOf( resolved, parentOf( list, id )?.id ?? null );
	const was = pageBox( now );
	const local: Box = { x: was.x - origin.x, y: was.y - origin.y, w: was.w, h: was.h };
	const targetAt = to ? ( findEl( resolved, to ) as Placed & { w: number; h: number } ) : null;
	let next: Element;
	if ( el.type === 'line' ) {
		next = moved( el, before.x - origin.x, before.y - origin.y );
	} else if ( el.layout ) {
		const layout = { ...el.layout, ref: to ? ( 'parent' as const ) : el.layout.ref === 'parent' ? ( 'page' as const ) : el.layout.ref };
		next = placed( { ...el, layout }, local, ( targetAt ? innerPage( targetAt ) : page ) as never );
	} else {
		next = { ...el, x: local.x, y: local.y } as Element;
	}
	next = keepLook( next, now, targetAt as Placed | null );
	const without = removeEl( list, id );
	const put = ( items: Element[] ) => {
		const at = index === undefined ? items.length : Math.max( 0, Math.min( index, items.length ) );
		return [ ...items.slice( 0, at ), next, ...items.slice( at ) ];
	};
	return to ? mapEl( without, to, ( g ) => ( { ...g, children: put( ( g as GroupEl ).children || [] ) } as Element ) ) : put( without );
}

/**
 * The elements `ids` (all in the same list) put in a new group that is just as big as they are together, in their place; null when they are not
 * all in one list, or may not be in a group.
 */
export function groupEls( list: Element[], page: Page, ids: string[], group: GroupEl ): Element[] | null {
	const parent = parentOf( list, ids[ 0 ] );
	const siblings = parent ? parent.children || [] : list;
	const picked = siblings.filter( ( el ) => ids.includes( el.id ) );
	if ( ! picked.length || picked.length !== ids.length || ! picked.every( canHold ) || depthOf( list, ids[ 0 ] ) + 1 + Math.max( ...picked.map( groupsDeep ) ) > MAX_DEPTH ) {
		return null;
	}
	const resolved = resolveTree( list, page );
	const boxes = picked.map( ( el ) => pageBox( findEl( resolved, el.id ) as Placed ) );
	const x = Math.min( ...boxes.map( ( b ) => b.x ) );
	const y = Math.min( ...boxes.map( ( b ) => b.y ) );
	const w = Math.max( ...boxes.map( ( b ) => b.x + b.w ) ) - x;
	const h = Math.max( ...boxes.map( ( b ) => b.y + b.h ) ) - y;
	const at = siblings.findIndex( ( el ) => el.id === picked[ 0 ].id );
	const base = cornerOf( resolved, parent ? parent.id : null );
	// The group is made empty, in the place of the first of them, and each one is moved into it: each keeps its place on the page.
	const made = { ...group, x: x - base.x, y: y - base.y, w, h, children: [] } as GroupEl;
	const holder = ( items: Element[] ) => [ ...items.slice( 0, at ), made, ...items.slice( at ) ];
	let tree: Element[] = parent ? mapEl( list, parent.id, ( g ) => ( { ...g, children: holder( ( g as GroupEl ).children || [] ) } as Element ) ) : holder( list );
	for ( const el of picked ) {
		tree = moveEl( tree, page, el.id, made.id );
	}
	return tree;
}

/** The elements of a group put in its place in the list, and the group left out; the list as it was when it is not a group. */
export function ungroupEl( list: Element[], page: Page, id: string ): Element[] {
	const group = findEl( list, id );
	if ( ! isGroup( group ) ) {
		return list;
	}
	const parent = parentOf( list, id );
	const at = ( parent ? parent.children || [] : list ).findIndex( ( el ) => el.id === id );
	let tree = list;
	let n = 0;
	for ( const child of group.children || [] ) {
		tree = moveEl( tree, page, child.id, parent ? parent.id : null, at + n++ );
	}
	return removeEl( tree, id );
}

/** The list with an element put just after another, in the list the other is in (at the end of the page's list when the other is not found). */
export function insertAfter( list: Element[], id: string, el: Element ): Element[] {
	const at = list.findIndex( ( e ) => e.id === id );
	if ( at >= 0 ) {
		return [ ...list.slice( 0, at + 1 ), el, ...list.slice( at + 1 ) ];
	}
	let found = false;
	const out = list.map( ( e ) => {
		if ( found || ! isGroup( e ) ) {
			return e;
		}
		const children = insertAfter( e.children || [], id, el );
		if ( children.length !== ( e.children || [] ).length ) {
			found = true;
			return { ...e, children };
		}
		return e;
	} );
	return found ? out : [ ...list, el ];
}

/** The slots that say what an element is (the date of emission), not where: a copy keeps them. */
const KIND_SLOTS = [ 'date-of-emission' ];

/** An element as a copy: new ids for it and for all that is in it, and no slot (a slot is only of one element), except one that says what it is. */
export function cloneEl( el: Element, name?: string ): Element {
	const copy = { ...el, id: newId( el.type ), slot: el.slot && KIND_SLOTS.includes( el.slot ) ? el.slot : undefined, ...( name ? { name } : {} ) } as Element;
	return isGroup( copy ) ? ( { ...copy, children: ( copy.children || [] ).map( ( child ) => cloneEl( child, child.name ) ) } as Element ) : copy;
}

/** An element sent up or down one place, or to the front or the back, among the elements of its own list. */
export function reorderEl( list: Element[], id: string, to: 'up' | 'down' | 'top' | 'bottom' ): Element[] {
	const i = list.findIndex( ( e ) => e.id === id );
	if ( i >= 0 ) {
		const out = [ ...list ];
		const [ el ] = out.splice( i, 1 );
		const j = to === 'top' ? out.length : to === 'bottom' ? 0 : to === 'up' ? Math.min( out.length, i + 1 ) : Math.max( 0, i - 1 );
		out.splice( j, 0, el );
		return out;
	}
	return list.map( ( e ) => ( isGroup( e ) ? { ...e, children: reorderEl( e.children || [], id, to ) } : e ) );
}

/** Several elements taken out of the tree; the ones `keep` says must stay (the code of authenticity…) are left, and named. */
export function removeEls( list: Element[], ids: string[], keep: ( el: Element ) => boolean = () => false ): { list: Element[]; kept: string[] } {
	const kept: string[] = [];
	let out = list;
	for ( const id of ids ) {
		const el = findEl( out, id );
		if ( ! el ) {
			continue;
		}
		if ( keep( el ) ) {
			kept.push( id );
			continue;
		}
		out = removeEl( out, id );
	}
	return { list: out, kept };
}

/**
 * Several elements copied: each copy is after the last of the selected ones of its own list, in order (as the core's Duplicate does), moved by `shift`, and the copies are what ends up
 * selected. None are made past `max` elements in all.
 */
export function duplicateEls( list: Element[], ids: string[], shift: ( el: Element, dx: number, dy: number, from: Element ) => Element, max: number ): { list: Element[]; ids: string[] } {
	const order = flatten( list ).map( ( el ) => el.id );
	const picked = ids.filter( ( id ) => order.includes( id ) ).sort( ( a, b ) => order.indexOf( a ) - order.indexOf( b ) );
	const after = new Map< string, string >();
	for ( const id of picked ) {
		after.set( parentOf( list, id )?.id ?? '', id );
	}
	let out = list;
	const made: string[] = [];
	for ( const id of picked ) {
		const el = findEl( out, id );
		if ( ! el || flatten( out ).length + flatten( [ el ] ).length > max ) {
			continue;
		}
		const key = parentOf( list, id )?.id ?? '';
		// A group that has no name (it is a Group, a Row… by its layout) has no name when it is copied: the copy is a group as well.
		const copy = shift( cloneEl( el, ! el.name && isGroup( el ) ? undefined : `${ el.name || el.type } copy` ), 10, 10, el );
		out = insertAfter( out, after.get( key ) as string, copy );
		after.set( key, copy.id );
		made.push( copy.id );
	}
	return { list: out, ids: made };
}

/** One patch for every element of a list of ids, at any depth (the alignment of several texts); the others are as they were. */
export function patchEls( list: Element[], ids: string[], patch: Partial< Element > ): Element[] {
	const picked = new Set( ids );
	const walk = ( items: Element[] ): Element[] =>
		items.map( ( el ) => {
			const next = picked.has( el.id ) ? ( { ...el, ...patch } as Element ) : el;
			return isGroup( next ) ? ( { ...next, children: walk( next.children || [] ) } as Element ) : next;
		} );
	return walk( list );
}

/** Several elements sent forward or back together: each list they are in keeps their order, and the first one at the front stays there. */
export function reorderEls( list: Element[], ids: string[], to: 'up' | 'down' | 'top' | 'bottom' ): Element[] {
	const picked = new Set( ids );
	const apply = ( items: Element[] ): Element[] => {
		let out = items;
		if ( items.some( ( el ) => picked.has( el.id ) ) ) {
			const sel = ( el: Element ) => picked.has( el.id );
			if ( to === 'top' ) {
				out = [ ...items.filter( ( el ) => ! sel( el ) ), ...items.filter( sel ) ];
			} else if ( to === 'bottom' ) {
				out = [ ...items.filter( sel ), ...items.filter( ( el ) => ! sel( el ) ) ];
			} else if ( to === 'up' ) {
				out = [ ...items ];
				for ( let i = out.length - 2; i >= 0; i-- ) {
					if ( sel( out[ i ] ) && ! sel( out[ i + 1 ] ) ) {
						[ out[ i ], out[ i + 1 ] ] = [ out[ i + 1 ], out[ i ] ];
					}
				}
			} else {
				out = [ ...items ];
				for ( let i = 1; i < out.length; i++ ) {
					if ( sel( out[ i ] ) && ! sel( out[ i - 1 ] ) ) {
						[ out[ i ], out[ i - 1 ] ] = [ out[ i - 1 ], out[ i ] ];
					}
				}
			}
		}
		return out.map( ( el ) => ( isGroup( el ) ? { ...el, children: apply( el.children || [] ) } : el ) );
	};
	return apply( list );
}

/**
 * Whether sending several elements forward (`up`: the front is the end of a list) or back (`down`) would change anything: some selected one has an unselected neighbour on that side, in
 * its own list. The movers are off when it would not. It agrees with `reorderEls`.
 */
export function canReorder( list: Element[], ids: string[], to: 'up' | 'down' ): boolean {
	const picked = new Set( ids );
	const check = ( items: Element[] ): boolean =>
		items.some( ( el, i ) => {
			const next = to === 'up' ? items[ i + 1 ] : items[ i - 1 ];
			return ( picked.has( el.id ) && !! next && ! picked.has( next.id ) ) || ( isGroup( el ) && check( el.children || [] ) );
		} );
	return check( list );
}

/** What an element has locked, as two answers: its movement and its removal (the core's lock). */
export const lockOf = ( el: { locked?: { move?: true; remove?: true } } ): { move: boolean; remove: boolean } => ( { move: !! el.locked?.move, remove: !! el.locked?.remove } );
export const isMoveLocked = ( el: { locked?: { move?: true; remove?: true } } ): boolean => lockOf( el ).move;
export const isRemoveLocked = ( el: { locked?: { move?: true; remove?: true } } ): boolean => lockOf( el ).remove;
export const isLocked = ( el: { locked?: { move?: true; remove?: true } } ): boolean => isMoveLocked( el ) || isRemoveLocked( el );

/** The lock (`move`, `remove`) put on several elements, and, with `deep`, on everything inside the groups among them; nothing locked takes the key away. */
export function setLock( list: Element[], ids: string[], lock: { move: boolean; remove: boolean }, deep = false ): Element[] {
	const locked = lock.move || lock.remove ? { ...( lock.move ? { move: true as const } : {} ), ...( lock.remove ? { remove: true as const } : {} ) } : undefined;
	const apply = ( el: Element ): Element => ( { ...el, locked, ...( deep && isGroup( el ) ? { children: ( el.children || [] ).map( apply ) } : {} ) } as Element );
	return ids.reduce( ( out, id ) => mapEl( out, id, apply ), list );
}

/**
 * Where several elements are hidden (the Hide dialog): a place that is said (`edit`, `view`) is set on each, one that is left out keeps what each element has; nothing hidden anywhere
 * takes the key away (docs/decisions/0078).
 */
export function setHidden( list: Element[], ids: string[], change: { edit?: boolean; view?: boolean } ): Element[] {
	return ids.reduce(
		( out, id ) =>
			mapEl( out, id, ( el ) => {
				const now = placesOf( el );
				return { ...el, hidden: hiddenValue( { edit: change.edit ?? now.edit, view: change.view ?? now.view } ) } as Element;
			} ),
		list
	);
}

/** Several elements moved by dx, dy with `shift` (the one that knows anchors), except the ones `canMove` refuses (locked, placed by a row…). */
export function nudgeEls( list: Element[], ids: string[], dx: number, dy: number, shift: ( el: Element, dx: number, dy: number ) => Element, canMove: ( el: Element ) => boolean ): Element[] {
	return ids.reduce( ( out, id ) => mapEl( out, id, ( el ) => ( canMove( el ) ? shift( el, dx, dy ) : el ) ), list );
}

export type AlignSide = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

/**
 * Several elements aligned to one side (or the center) of the box they make together, as the align bar of a design tool does. The boxes are on the page (what is
 * in a group counts from the page); each element is moved by the difference with `shift`, the one that knows anchors, so it keeps its own mode and unit.
 * What `canMove` refuses (locked, placed by a row...) stays, and still counts in the box. Fewer than two elements, or all already there: the same list.
 */
export function alignEls( list: Element[], page: Page, ids: string[], side: AlignSide, shift: ( el: Element, dx: number, dy: number ) => Element, canMove: ( el: Element ) => boolean ): Element[] {
	const resolved = resolveTree( list, page );
	const boxes = ids.map( ( id ) => ( { id, el: findEl( resolved, id ) } ) ).filter( ( item ) => !! item.el ).map( ( item ) => ( { id: item.id, b: pageBox( item.el as Placed ) } ) );
	if ( boxes.length < 2 ) {
		return list;
	}
	const left = Math.min( ...boxes.map( ( { b } ) => b.x ) );
	const right = Math.max( ...boxes.map( ( { b } ) => b.x + b.w ) );
	const top = Math.min( ...boxes.map( ( { b } ) => b.y ) );
	const bottom = Math.max( ...boxes.map( ( { b } ) => b.y + b.h ) );
	const delta = ( b: Box ): { dx: number; dy: number } => {
		switch ( side ) {
			case 'left':
				return { dx: left - b.x, dy: 0 };
			case 'center':
				return { dx: ( left + right ) / 2 - ( b.x + b.w / 2 ), dy: 0 };
			case 'right':
				return { dx: right - ( b.x + b.w ), dy: 0 };
			case 'top':
				return { dx: 0, dy: top - b.y };
			case 'middle':
				return { dx: 0, dy: ( top + bottom ) / 2 - ( b.y + b.h / 2 ) };
			default:
				return { dx: 0, dy: bottom - ( b.y + b.h ) };
		}
	};
	return boxes.reduce( ( out, { id, b } ) => {
		const { dx, dy } = delta( b );
		return Math.abs( dx ) < 0.005 && Math.abs( dy ) < 0.005 ? out : mapEl( out, id, ( el ) => ( canMove( el ) ? shift( el, dx, dy ) : el ) );
	}, list );
}

/**
 * What is in a group with the box it has now written as numbers (and no anchors): the group may change how it places them (free, row, stack, grid) and
 * each keeps the size it had, and the place it had to start from. `stored` is what the group holds, `resolved` the same placed: only the box is taken from it, not
 * what a text inherited from the group (that stays the group's to say).
 */
export function bakeChildren( stored: Element[], resolved: Element[] ): Element[] {
	return stored.map( ( el, i ) => {
		const r = ( resolved.find( ( x ) => x.id === el.id ) ?? resolved[ i ] ?? el ) as Placed;
		if ( el.type === 'line' ) {
			return el;
		}
		return { ...el, x: r.x, y: r.y, w: r.w, h: r.h, layout: undefined } as Element;
	} );
}

/**
 * The elements as one flat list in the order of painting, each on the page (a group as its own rectangle, then what is in it with its place on the page and no
 * anchors): for the backends that draw one element after another (the quick generator's PDF and canvas). What is in a hidden group is not drawn.
 */
export function flattenTree( list: Element[], page: Parameters< typeof resolve >[ 1 ] ): Element[] {
	const out: Element[] = [];
	const walk = ( items: Placed[] ) => {
		for ( const el of items ) {
			if ( el.hidden === true ) {
				continue;
			}
			const { ox = 0, oy = 0, ...rest } = el;
			const there = rest.type === 'line' ? ( moved( rest as Element, ox, oy ) as Element ) : ( { ...rest, x: rest.x + ox, y: rest.y + oy, layout: undefined } as Element );
			if ( isGroup( there ) ) {
				const { children, ...frame } = there as GroupEl;
				out.push( { ...frame, type: 'rect' } as unknown as Element );
				walk( ( resolveTreeOf( el ) as Placed[] ) );
			} else {
				out.push( there );
			}
		}
	};
	// It is the published content that is drawn: what is hidden there is out, and takes no room in a flow.
	walk( resolveTree( inView( list ), page ) );
	return out;
}

const resolveTreeOf = ( group: Placed ): Placed[] => ( isGroup( group ) ? ( group.children as Placed[] ) : [] );

/**
 * The group a new element goes in when `selected` is selected: the group itself, or the group the selected element is in; null when it goes on the page (nothing
 * selected, or an element of the page's own list), when it may not be held by a group (see canHold), or when the tree would be too deep or too big.
 */
export function holderFor( list: Element[], selected: string | null | undefined, el: Element ): GroupEl | null {
	const target = selected ? findEl( list, selected ) : undefined;
	const holder = target ? ( isGroup( target ) ? target : parentOf( list, target.id ) ) : null;
	if ( ! holder || ! canHold( el ) || depthOf( list, holder.id ) + 1 + groupsDeep( el ) > MAX_DEPTH || flatten( list ).length + 1 > MAX_ELEMENTS ) {
		return null;
	}
	return holder;
}

/** The list with an element put right before or after another, in the same list (the page's, or the group's the other is in). The list is unchanged when the other is not there. */
export function insertBeside( list: Element[], id: string, el: Element, where: 'before' | 'after' ): Element[] {
	const at = list.findIndex( ( item ) => item.id === id );
	if ( at >= 0 ) {
		const next = [ ...list ];
		next.splice( where === 'before' ? at : at + 1, 0, el );
		return next;
	}
	return list.map( ( item ) => ( isGroup( item ) && findEl( item.children || [], id ) ? ( { ...item, children: insertBeside( item.children || [], id, el, where ) } as Element ) : item ) );
}

/** The list with an element put at the end of a group's own (the front of what is in it). */
export function insertInto( list: Element[], holderId: string, el: Element ): Element[] {
	return mapEl( list, holderId, ( g ) => ( { ...g, children: [ ...( ( g as GroupEl ).children || [] ), el ] } as Element ) );
}


type Size = { w: number; h: number };

/** An axis whose box changes size: it keeps the offset of its mode (a center offset, a distance from the end, an inset's distance, whose size in px is written again), `reanchored()` of camaleaun/draw; from the start nothing needs to change. */
function reanchorAxis( axis: Axis, oldSize: number, oldTotal: number, newTotal: number ): Axis {
	if ( axis.mode === 'start' ) {
		return axis;
	}
	const newSize = axis.size === undefined ? oldSize : parseLen( axis.size, newTotal );
	return reanchored( axis, oldSize, newSize, oldTotal, newTotal );
}

/** The layout of an element after the box it is measured from goes from `oldRef` to `newRef` (its own size in the old box is `oldBox`). */
function reanchorLayout( layout: Layout, oldBox: Size, oldRef: Size, newRef: Size ): Layout {
	return { ...layout, h: reanchorAxis( layout.h, oldBox.w, oldRef.w, newRef.w ), v: reanchorAxis( layout.v, oldBox.h, oldRef.h, newRef.h ) };
}

export const flows = ( el: Element ): boolean => [ 'row', 'stack', 'grid' ].includes( ( el as GroupEl ).arrange || '' );

/**
 * What is in a group, when the group's box goes from `oldBox` to `newBox`: each block measured from the group keeps the offset of its mode (a center offset stays, a distance from the
 * end stays), at any depth; a group that is in it has what it holds follow its own new size. What a row, a stack or a grid places is left as it is (the flow places it).
 */
export function reanchorChildren( children: Element[], oldBox: Size, newBox: Size ): Element[] {
	if ( oldBox.w === newBox.w && oldBox.h === newBox.h ) {
		return children;
	}
	return children.map( ( child ) => {
		const layout = ( child as { layout?: Layout } ).layout;
		if ( ! layout || layout.ref !== 'parent' ) {
			return child;
		}
		const was = resolve( child, innerPage( oldBox ) as never );
		const next = { ...child, layout: reanchorLayout( layout, was as Size, oldBox, newBox ) } as Element;
		if ( isGroup( next ) && ! flows( next ) ) {
			const now = resolve( next, innerPage( newBox ) as never );
			return { ...next, children: reanchorChildren( next.children || [], was as Size, now as Size ) } as Element;
		}
		return next;
	} );
}

/**
 * The elements when the page goes from `oldPage` to `newPage` (a size, an orientation, the safe margin): each one measured from the page or from the safe margin keeps the offset of its
 * mode, and a group that comes out another size has what is in it follow.
 */
export function reanchorTree( list: Element[], oldPage: { w: number; h: number; safe: number }, newPage: { w: number; h: number; safe: number } ): Element[] {
	if ( oldPage.w === newPage.w && oldPage.h === newPage.h && oldPage.safe === newPage.safe ) {
		return list;
	}
	const box = ( page: { w: number; h: number; safe: number }, ref?: string ): Size => ( ref === 'safe' ? { w: page.w - page.safe * 2, h: page.h - page.safe * 2 } : { w: page.w, h: page.h } );
	return list.map( ( el ) => {
		const layout = ( el as { layout?: Layout } ).layout;
		if ( ! layout || layout.ref === 'parent' ) {
			return el;
		}
		const was = resolve( el, oldPage as never );
		const next = { ...el, layout: reanchorLayout( layout, was as Size, box( oldPage, layout.ref ), box( newPage, layout.ref ) ) } as Element;
		if ( isGroup( next ) && ! flows( next ) ) {
			const now = resolve( next, newPage as never );
			return { ...next, children: reanchorChildren( next.children || [], was as Size, now as Size ) } as Element;
		}
		return next;
	} );
}

/** A group after it was changed (`before` to `after`): what is in it follows its new size by the mode of each block. `space` is the box the group is measured from (the page, or the group it is in). */
export function reanchorGroup( before: Element, after: Element, space: Parameters< typeof resolve >[ 1 ] ): Element {
	if ( ! isGroup( before ) || ! isGroup( after ) || flows( after ) ) {
		return after;
	}
	const was = resolve( before, space ) as Size;
	const now = resolve( after, space ) as Size;
	return { ...after, children: reanchorChildren( after.children || [], was, now ) } as Element;
}

/** An element as it is seen inside faded groups: its own opacity times theirs (`alpha`); the same object when there is nothing to multiply (docs/decisions/0094). */
export function seenWith< T extends Element >( el: T, alpha: number ): T {
	return alpha === 1 ? el : ( { ...el, opacity: ( ( el as { opacity?: number } ).opacity ?? 1 ) * alpha } as T );
}

/**
 * The turns an element is in: its ancestor groups that are turned, outermost first, each with the center it turns around (its place on the page, before the groups above it turn it). Drawn
 * as `rotate(turn cx cy)` one inside the other, they put the selection where the turned element is (docs/decisions/0103).
 */
export function turnsOf( tree: Placed[], id: string ): Array< { turn: number; cx: number; cy: number } > {
	const chain: GroupEl[] = [];
	for ( let up = parentOf( tree, id ); up; up = parentOf( tree, up.id ) ) {
		chain.unshift( up );
	}
	return chain.filter( ( g ) => !! g.rotation ).map( ( g ) => {
		const b = pageBox( g as unknown as Placed );
		return { turn: g.rotation as number, cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
	} );
}

/** How much the groups an element is in turn it, in degrees. */
export const turnOf = ( tree: Placed[], id: string ): number => turnsOf( tree, id ).reduce( ( sum, t ) => sum + t.turn, 0 );

/** A movement on the page turned back by `degrees` (what a pointer does on a turned group is, inside the group, this): x, y. */
export function unturn( dx: number, dy: number, degrees: number ): { x: number; y: number } {
	const a = ( -degrees * Math.PI ) / 180;
	return { x: dx * Math.cos( a ) - dy * Math.sin( a ), y: dx * Math.sin( a ) + dy * Math.cos( a ) };
}
