/**
 * The elements of a design as the attributes of the block editor's blocks, and back (pure: tested without the block editor, tests/js/block-attrs.test.mjs).
 *
 * The block's clientId is the element's id. The core reads some attributes to draw its List View and to guard what a layer may do, so the element's own words
 * are mapped to them: `locked` {move, remove} is the core's `lock` (the lock icon of a layer, and what cannot be dragged or deleted), and an element hidden anywhere
 * is `metadata.blockVisibility: false` (the hidden icon; where it is hidden, `hidden: { edit?, view? }`, is the attribute `visibility`). What the element calls `lock` is the kept ratio (a number), which the core's `lock` (an object)
 * cannot hold: it is `ratioLock` in a block.
 */
import { stockName } from './base';
import { BLOCK_NAMES, FALLBACK } from './dialect';
import type { Element } from './model';
import { isGroup } from './tree';

/** The block of each element type (the names the design is written with: src/editor/dialect.ts). */
export const BLOCK_OF = BLOCK_NAMES;
/** The key of a block name: the type, or `type:slot` for a type that has a block of its own for a slot (the date of emission). */
export const TYPE_OF = Object.fromEntries( Object.entries( BLOCK_OF ).map( ( [ key, name ] ) => [ name, key ] ) );

/** The key of an element's block: `type:slot` when that slot has a block of its own, else the type. */
export const blockKey = ( el: { type: string; slot?: string } ): string => ( el.slot && BLOCK_OF[ `${ el.type }:${ el.slot }` ] ? `${ el.type }:${ el.slot }` : el.type );

export type Instance = { clientId: string; name: string; isValid: boolean; attributes: Record< string, unknown >; innerBlocks: Instance[] };

/**
 * Every key an element may have (the attributes of its block: id and name are the block's own; the lock and the visibility are the core's own `lock` and `metadata`).
 * The block editor keeps, when it copies a block (Duplicate in the layers), only the attributes its type says, so a type with none would copy an empty element.
 * A key with no type takes any value.
 */
export const ELEMENT_KEYS = [
	'x', 'y', 'w', 'h', 'opacity', 'rotation', 'lock', 'ratioLock', 'visibility', 'layout', 'views', 'grow', 'slot',
	'fill', 'stroke', 'strokeWidth', 'radius', 'corner', 'dash', 'x1', 'y1', 'x2', 'y2',
	'clip', 'arrange', 'gap', 'padding', 'justify', 'align', 'verticalAlign', 'columns',
	'text', 'runs', 'variants', 'font', 'weight', 'size', 'color', 'lh', 'ls', 'min', 'upper', 'fit',
	'd', 'vx', 'vy', 'vw', 'vh', 'paths', 'title', 'markup',
	'src', 'alt', 'attachment', 'ratio',
	'qr', 'code', 'hint', 'type',
];
/** The attributes of every block: the core's `lock` is an object (it types it so when a block does not say). */
export const ELEMENT_ATTRIBUTES: Record< string, Record< string, unknown > > = Object.fromEntries( ELEMENT_KEYS.map( ( key ) => [ key, key === 'lock' ? { type: 'object' } : {} ] ) );

/** Elements as blocks, in the order of the design: the first is the back of the canvas, the last the front (the order they were added in; the layers list them so). */
export function toBlocks( elements: Element[] ): Instance[] {
	return elements.map( ( element ) => {
		const { type, id, name, locked, hidden, lock, ...attributes } = element as Element & { children?: Element[] };
		const key = blockKey( element );
		// The block says the slot, so it is not an attribute of it.
		if ( key !== type ) {
			delete ( attributes as { slot?: unknown } ).slot;
		}
		// What is in a group is its inner blocks, all the way down.
		delete ( attributes as { children?: unknown } ).children;
		const out: Record< string, unknown > = { ...attributes };
		if ( locked && ( locked.move || locked.remove ) ) {
			out.lock = { ...( locked.move ? { move: true } : {} ), ...( locked.remove ? { remove: true } : {} ) };
		}
		if ( typeof lock === 'number' ) {
			out.ratioLock = lock;
		}
		// The List View shows a block's own name (metadata.name) when it has one, and its hidden icon for metadata.blockVisibility: false.
		const metadata = { ...( name ? { name: stockName( name ) } : {} ), ...( hidden ? { blockVisibility: false } : {} ) };
		// Where it is hidden (the editor, the published content, both) is the element's own `hidden`: the store keeps it as `visibility`, and `blockVisibility: false` is for the List's icon.
		if ( hidden && hidden !== true ) {
			out.visibility = hidden;
		}
		return {
			clientId: id,
			name: BLOCK_OF[ key ] || FALLBACK,
			isValid: true,
			attributes: { ...out, ...( BLOCK_OF[ key ] ? {} : { type } ), ...( Object.keys( metadata ).length ? { metadata } : {} ) },
			innerBlocks: isGroup( element ) ? toBlocks( element.children || [] ) : [],
		};
	} );
}

/** Blocks back to elements: the same order. */
export function toElements( blocks: Instance[] ): Element[] {
	return blocks.map( ( block ) => {
		const [ type, ...slot ] = ( TYPE_OF[ block.name ] || ( block.attributes.type as string ) ).split( ':' );
		const { metadata, lock, ratioLock, visibility, ...attributes } = block.attributes as Record< string, unknown > & { metadata?: { name?: string; blockVisibility?: unknown }; lock?: { move?: boolean; remove?: boolean }; ratioLock?: number; visibility?: { edit?: true; view?: true } };
		delete attributes.type;
		const locked = lock && ( lock.move || lock.remove ) ? { ...( lock.move ? { move: true } : {} ), ...( lock.remove ? { remove: true } : {} ) } : undefined;
		const element: Record< string, unknown > = {
			type,
			id: block.clientId,
			...( metadata?.name ? { name: metadata.name } : {} ),
			...attributes,
			...( locked ? { locked } : {} ),
			...( metadata?.blockVisibility === false ? { hidden: visibility && ( visibility.edit || visibility.view ) ? visibility : true } : {} ),
			...( typeof ratioLock === 'number' ? { lock: ratioLock } : {} ),
			...( slot.length ? { slot: slot.join( ':' ) } : {} ),
		};
		if ( type === 'group' ) {
			element.children = toElements( block.innerBlocks || [] );
		}
		return element as unknown as Element;
	} );
}
