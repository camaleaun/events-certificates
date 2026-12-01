/**
 * The elements of a design as blocks of the block editor (docs/decisions/0045, 0046, 0047): each element is a block of its type (an SVG
 * has its paths as an attribute), and the block's clientId is the element's id, so a selection means the same in both. The block editor's own
 * List View shows them (as layers) and its store is where a drawing is edited.
 */
import { gridEnabled } from './features';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { BlockEditorProvider, BlockSettingsMenuControls, __experimentalListView as ListView, store as blockEditorStore } from '@wordpress/block-editor';
import { getBlockType, getBlockVariations, registerBlockType, registerBlockVariation } from '@wordpress/blocks';
import { useDispatch, useSelect } from '@wordpress/data';
import { elementIcon, groupIconOf } from './icons';
import { FALLBACK } from './dialect';
import { BLOCK_OF, blockKey, ELEMENT_ATTRIBUTES, ELEMENT_KEYS, TYPE_OF, toBlocks, toElements, type Instance } from './block-attrs';
import { isRequired, type Element } from './model';
import { canGroupIds, inListOrder, isContiguous } from './selection';
import BlockOptionsMenu, { type OptionHandlers } from './BlockOptionsMenu';
import { isMac } from './shortcuts';
import { hiddenAnywhere } from './hidden';
import { groupsDeep, canHold, flatten, isGroup, isLocked, moveEl, findEl, mapEl, MAX_DEPTH, MAX_ELEMENTS } from './tree';

export { BLOCK_OF, blockKey, ELEMENT_KEYS, toBlocks, toElements };

/** Makes the editor know the blocks of a drawing (only to list them: what draws them is the canvas). */
export function registerBlocks( titles: Record< string, string > ) {
	[ ...Object.values( BLOCK_OF ), FALLBACK ].forEach( ( name ) => {
		if ( getBlockType( name ) ) {
			return;
		}
		const key = TYPE_OF[ name ];
		const [ type, slot ] = ( key || '' ).split( ':' );
		registerBlockType( name, {
			apiVersion: 3,
			title: titles[ key ] || name,
			category: 'design',
			icon: type ? elementIcon( type as Element[ 'type' ], slot ) : 'edit',
			attributes: ELEMENT_ATTRIBUTES,
			// The core's own Lock and Hide items are not offered (the layers' menu has ours, LayerMenu); the lock and the visibility attributes are the core's, so its List View shows their icons.
			supports: { html: false, reusable: false, className: false, customClassName: false, lock: false, visibility: false },
			// What a group holds is anything but the certificate's own parts (tree.ts says which: the layers' drag is checked there).
			edit: () => null,
			save: () => null,
		} as never );
	} );
	// A group is a Group, a Row, a Stack or a Grid by its layout: the layers show the icon and the title of the one it is (until the owner writes a name of its own).
	const group = BLOCK_OF.group;
	if ( getBlockType( group ) && ! getBlockVariations( group )?.length ) {
		const variation = ( name: string, arrange: string | undefined, title: string ) => ( {
			name,
			title,
			icon: groupIconOf( arrange ),
			attributes: arrange ? { arrange } : {},
			...( arrange ? {} : { isDefault: true } ),
			isActive: ( attributes: Record< string, unknown > ) => ( ( attributes.arrange as string | undefined ) || undefined ) === arrange,
		} );
		registerBlockVariation( group, [
			variation( 'group', undefined, titles.group || 'Group' ),
			variation( 'row', 'row', titles[ 'group:row' ] || 'Row' ),
			variation( 'stack', 'stack', titles[ 'group:stack' ] || 'Stack' ),
			...( gridEnabled() ? [ variation( 'grid', 'grid', titles[ 'group:grid' ] || 'Grid' ) ] : [] ),
		] as never );
	}
}

/** What the menu of a layer can do with the elements it is for (the editor knows how). */
export type LayerActions = {
	onGroup: ( ids: string[], arrange?: 'row' | 'stack' | 'grid' ) => void;
	onUngroup: ( id: string ) => void;
	onToggle: ( ids: string[], key: 'hidden' ) => void;
	/** Opens the lock dialog (movement, removal, both) for these blocks. */
	onLock: ( ids: string[] ) => void;
	onRename: ( id: string ) => void;
};

/**
 * Group (or Ungroup), Lock and Hide in the menu of a layer, in the post editor's order and with its shortcuts (the same entries as the toolbar's menu, options-menu.ts), with the
 * editor's own rules (the core's Group would make a group with no place or size). The core's dropdown keeps the rest, which is the post's as it is: Copy, Cut, Duplicate, Rename and
 * Delete (its Rename is the one that gives a layer its name: the List shows names only for blocks that can be renamed). The List the block editor exports cannot take a menu of its own,
 * so these are a fill of the core's; the style sheet puts Group and Lock before its Rename and Hide after it, as in the post.
 */
function LayerMenu( { tree, actions }: { tree: Element[]; actions: LayerActions } ) {
	return (
		<BlockSettingsMenuControls>
			{ ( { selectedClientIds, onClose }: { selectedClientIds: string[]; onClose?: () => void } ) => {
				const ids = ( selectedClientIds || [] ).filter( ( id ) => ! id.includes( ':' ) );
				const els = ids.map( ( id ) => findEl( tree, id ) ).filter( Boolean ) as Element[];
				if ( ! els.length ) {
					return null;
				}
				const only = els.length === 1 ? els[ 0 ] : null;
				const all = flatten( tree );
				const input = { mac: isMac( navigator.platform ), count: els.length, oneGroup: !! only && isGroup( only ), canGroup: canGroupIds( tree, ids ), allLocked: els.every( ( el ) => isLocked( el ) ), hiddenAnywhere: els.every( ( el ) => hiddenAnywhere( el ) ), required: els.every( ( el ) => isRequired( el, all ) ) };
				const handlers: OptionHandlers = {
					group: only && isGroup( only ) ? undefined : () => actions.onGroup( ids ),
					ungroup: only && isGroup( only ) ? () => actions.onUngroup( only.id ) : undefined,
					row: els.length > 1 ? () => actions.onGroup( ids, 'row' ) : undefined,
					stack: els.length > 1 ? () => actions.onGroup( ids, 'stack' ) : undefined,
					grid: els.length > 1 ? () => actions.onGroup( ids, 'grid' ) : undefined,
					lock: () => actions.onLock( ids ),
					visibility: () => actions.onToggle( ids, 'hidden' ),
				};
				return <BlockOptionsMenu input={ input } handlers={ handlers } onClose={ onClose } only={ [ 'group', 'row', 'stack', 'grid', 'ungroup', 'lock', 'visibility' ] } />;
			} }
		</BlockSettingsMenuControls>
	);
}

/** What is selected: the editor's own list of ids (the core's store can only hold a run of siblings), and where a range from the keyboard or Shift starts. */
export type Selection = { ids: string[]; anchor: string | null };

/**
 * Keeps the editor's selection and the block editor's (the layers') the same one: the editor's list is the truth, the store mirrors it when it can (one element, or a run of siblings),
 * and what is selected in the layers is taken back as the selection.
 */
function SyncSelection( { selection, tree, onChange }: { selection: Selection; tree: Element[]; onChange: ( ids: string[], anchor: string | null ) => void } ) {
	const key = selection.ids.join( ',' );
	const inStore = ( useSelect as any )( ( select: any ) => ( select( blockEditorStore ).getSelectedBlockClientIds() as string[] ).join( ',' ), [] ) as string;
	const start = ( useSelect as any )( ( select: any ) => select( blockEditorStore ).getBlockSelectionStart() as string | null, [] ) as string | null;
	const { selectBlock, multiSelect, clearSelectedBlock } = ( useDispatch as any )( blockEditorStore ) as { selectBlock: ( id: string ) => void; multiSelect: ( a: string, b: string ) => void; clearSelectedBlock: () => void };
	// What the store should say after what was pushed to it: the echo of that is not a choice made in the layers.
	const expected = useRef( '' );
	/** Puts the editor's selection in the store (one element, or a run of siblings; anything else leaves the store empty). */
	const push = () => {
		const ids = selection.ids;
		const ordered = inListOrder( tree, ids );
		let want = '';
		if ( ids.length === 1 ) {
			want = ids[ 0 ];
		} else if ( ids.length > 1 && isContiguous( tree, ids ) ) {
			want = ordered.join( ',' );
		}
		expected.current = want;
		if ( want === inStore ) {
			return;
		}
		if ( ids.length === 1 ) {
			selectBlock( ids[ 0 ] );
		} else if ( want ) {
			multiSelect( ordered[ 0 ], ordered[ ordered.length - 1 ] );
		} else {
			clearSelectedBlock();
		}
	};
	useEffect( () => {
		push();
		// Only when the editor's selection changes.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ key ] );
	useEffect( () => {
		if ( inStore === expected.current || inStore === key ) {
			return;
		}
		// The store lost the selection while the layers were not being used (it does when the blocks are reset after a change, as typing a number in the settings of an element that is in a
		// group): that is not a choice, the selection is put back.
		if ( ! inStore && key && ! document.activeElement?.closest?.( '.block-editor-list-view' ) ) {
			expected.current = '';
			push();
			return;
		}
		// Chosen in the layers (not a tree id such as an inner block of a path, which has a colon).
		const ids = inStore ? inStore.split( ',' ).filter( ( id ) => ! id.includes( ':' ) ) : [];
		expected.current = inStore;
		onChange( ids, ids.length > 1 ? start ?? ids[ 0 ] : ids[ 0 ] ?? null );
		// Only when the block editor's selection changes.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ inStore ] );
	return null;
}

/**
 * Tells the block editor's store that every group holds blocks of its own (what InnerBlocks does when a block draws them): without it the List View's menu does not offer to
 * duplicate, copy or move what is in a group, as the store takes the group for a block that has no list.
 */
function GroupLists() {
	const ids = ( useSelect as any )(
		( select: any ) => {
			const walk = ( blocks: Instance[] ): string[] => blocks.flatMap( ( b ) => ( b.name === BLOCK_OF.group ? [ b.clientId, ...walk( b.innerBlocks ) ] : walk( b.innerBlocks ) ) );
			return walk( select( blockEditorStore ).getBlocks() ).join( ',' );
		},
		[]
	) as string;
	const { updateBlockListSettings } = ( useDispatch as any )( blockEditorStore ) as { updateBlockListSettings: ( id: string, settings: Record< string, unknown > ) => void };
	useEffect( () => {
		ids.split( ',' ).filter( Boolean ).forEach( ( id ) => updateBlockListSettings( id, { templateLock: false } ) );
		// Only when the groups change.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ ids ] );
	return null;
}

/** Whether a tree of elements may be: no group deeper than MAX_DEPTH, no more than MAX_ELEMENTS, and nothing in a group that has its place on the certificate itself. */
export function validTree( list: Element[] ): boolean {
	return flatten( list ).length <= MAX_ELEMENTS && list.every( ( el ) => groupsDeep( el ) <= MAX_DEPTH ) && list.every( ( el ) => ! isGroup( el ) || ( el.children || [] ).every( canHold ) );
}

/**
 * What the layers' drag did, as elements: an element that changed of group keeps its place on the page (its numbers, or its anchors, are written from
 * the new origin), and a tree the rules do not allow is refused (null). `page` is the page the elements are placed in.
 */
export function reparented( before: Element[], after: Element[], page: Parameters< typeof moveEl >[ 1 ] ): Element[] | null {
	if ( ! validTree( after ) ) {
		return null;
	}
	const parent = ( list: Element[], id: string ): string | null | undefined => {
		const walk = ( items: Element[], up: string | null ): string | null | undefined => {
			for ( const el of items ) {
				if ( el.id === id ) {
					return up;
				}
				const inner = walk( isGroup( el ) ? el.children || [] : [], el.id );
				if ( inner !== undefined ) {
					return inner;
				}
			}
			return undefined;
		};
		return walk( list, null );
	};
	let out = after;
	for ( const el of flatten( after ) ) {
		const was = parent( before, el.id );
		const now = parent( after, el.id );
		if ( was !== undefined && was !== now ) {
			// The element as it would be if it had been moved there, with its place kept.
			const moved = findEl( moveEl( before, page, el.id, now ?? null ), el.id );
			if ( moved ) {
				out = mapEl( out, el.id, ( current ) => ( { ...moved, ...( isGroup( current ) ? { children: current.children } : {} ) } as Element ) );
			}
		}
	}
	return out;
}

/** The block editor's store for the editor: the elements as blocks, the selection kept the same, what changes in it written back. */
export function BlocksProvider( { elements, page, selection, onSelection, onElements, actions, children }: { elements: Element[]; page: Parameters< typeof moveEl >[ 1 ]; selection: Selection; onSelection: ( ids: string[], anchor: string | null ) => void; onElements: ( next: Element[] ) => void; actions?: LayerActions; children: React.ReactNode } ) {
	// A key that changes when a change was refused, so the store goes back to the elements.
	const [ refused, setRefused ] = useState( 0 );
	const blocks = useMemo( () => toBlocks( elements ), [ elements ] );
	const change = ( next: Instance[] ) => {
		const after = reparented( elements, toElements( next ), page );
		// What has to be on every certificate is not lost to a delete or a paste in the layers.
		const all = flatten( elements );
		const lost = !! after && all.some( ( el ) => isRequired( el, all ) && ! findEl( after, el.id ) );
		if ( after && ! lost ) {
			onElements( after );
		} else {
			setRefused( ( n ) => n + 1 );
		}
	};
	return (
		<BlockEditorProvider key={ refused } value={ blocks } onChange={ change } onInput={ change } settings={ {} }>
			<SyncSelection selection={ selection } tree={ elements } onChange={ onSelection } />
			<GroupLists />
			{ actions && <LayerMenu tree={ elements } actions={ actions } /> }
			{ children }
		</BlockEditorProvider>
	);
}

/** The layers of a design: the block editor's List View (inside a BlocksProvider). */
export function BlockLayers() {
	// The groups start closed on every load (the group of the selected element opens by itself, as in the core's List View).
	return <ListView isExpanded={ false } showBlockMovers={ false } />;
}
