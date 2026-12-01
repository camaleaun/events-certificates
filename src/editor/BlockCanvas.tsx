/**
 * The canvas of the certificate editor on the block editor's store (docs/decisions/0046): the elements it draws are the blocks of the
 * store, a selection is the store's, and what a drag or a resize ends in is one update of the attributes of a block. While the
 * pointer is down the box follows it as a preview, so the history keeps one step for the gesture.
 */
import { useRef, useState } from '@wordpress/element';
import { useDispatch, useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { resizeBox, snap, type Guide } from '@camaleaun/draw';
import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { toElements, type Selection } from './blocks';
import { clickTarget, commonParent, inListOrder, marqueeIds, rangeIds, toggleIds } from './selection';
import { box, heightOf, lockedRatio, moved, pageColor, placed, type Design, type Element, type GroupEl, type Mode } from './model';
import { Shape } from './Shape';
import { VARIATIONS } from './GroupPanel';
import { inEdit, viewOnly } from './hidden';
import { findEl, flatten, flows, innerPage, isGroup, mapEl, pageBox, parentOf, reanchorChildren, resolveTree, seenWith, turnOf, turnsOf, unturn, type Placed } from './tree';
import { heightMode, textResize } from './text-box';

const HANDLES = [ 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w' ];
const SNAP = 5;

type Drag = { kind: 'move' | 'resize' | 'point'; id: string; /** The other selected elements that move along (a move of several). */ peers?: Element[]; handle?: string; end?: 1 | 2; start: { x: number; y: number }; origin: Element; wasSelected: boolean; moved: boolean };

type Props = {
	design: Design;
	mode: Mode;
	sample: Record< string, string >;
	zoom: number;
	// The sides of the page's edge that are drawn (a page that fills the area has its edge over the stage's border, which would double it): the left
	// and right lines (x), the top and bottom ones (y). 
	edges?: { x: boolean; y: boolean };
	svgRef: React.RefObject< SVGSVGElement >;
	selRef: React.Ref< SVGRectElement >;
	tab: string;
	/** The text being edited in place: not drawn under its editor, which the editor draws (`overlay`). */
	editingId: string | null;
	overlay: React.ReactNode;
	onEdit: ( el: Element ) => void;
	/** Whether a click on this text (not selected yet) opens it for typing: it is empty (docs/decisions/0082). */
	opensOnClick?: ( el: Element ) => boolean;
	/** The group that has just been put in and has no layout chosen yet: it shows the choice (as the core's Group does) until one is made. */
	choosing: string | null;
	onChoose: ( id: string, arrange: GroupEl[ 'arrange' ] ) => void;
	/** Puts the selected elements in a group (the editor knows how). */
	onGroup: ( ids: string[], arrange?: GroupEl[ 'arrange' ] ) => void;
	/** What the editor draws in place of a picture with nothing chosen yet (a foreignObject, or null for the usual drawing). */
	placeholder: ( el: Element, select: () => void, startMove: ( event: React.PointerEvent ) => void ) => React.ReactNode;
	/** What is selected (the editor's list of ids and where a range starts), and how to change it. */
	selection: Selection;
	onSelect: ( ids: string[], anchor: string | null ) => void;
	/** Changes of several elements at once (a move of several): one undo step. */
	onPatch: ( patches: { id: string; patch: Record< string, unknown > }[] ) => void;
};

const diff = ( before: Record< string, unknown >, after: Record< string, unknown > ) => Object.fromEntries( Object.entries( after ).filter( ( [ key, value ] ) => JSON.stringify( before[ key ] ) !== JSON.stringify( value ) ) );

export default function BlockCanvas( { design, mode, sample, zoom, edges = { x: true, y: true }, svgRef, selRef, tab, editingId, overlay, onEdit, opensOnClick, placeholder, choosing, onChoose, onGroup, selection, onSelect, onPatch }: Props ) {
	const blocks = ( useSelect as any )( ( select: any ) => select( blockEditorStore ).getBlocks(), [] ) as any[];
	// What is selected is the editor's own list (the store can only hold a run of siblings).
	const selected = selection.ids.length === 1 ? selection.ids[ 0 ] : null;
	const many = selection.ids.length > 1 ? selection.ids : [];
	const { updateBlockAttributes } = ( useDispatch as any )( blockEditorStore ) as { updateBlockAttributes: ( id: string, patch: Record< string, unknown > ) => void };
	const dragRef = useRef< Drag | null >( null );
	const [ preview, setPreview ] = useState< Element | null >( null );
	// The others that move along while several are dragged, where they would be.
	// A box drawn on the page to select what it touches: from where it began, to where it is, whether it adds to the selection, and the locked element it began on (a click on it selects it).
	// What a click would select where the pointer is (a faint outline, so the rule that a click selects the group can be seen).
	const [ hover, setHover ] = useState< string | null >( null );
	const [ marquee, setMarquee ] = useState< { from: { x: number; y: number }; to: { x: number; y: number }; add: boolean; on: string | null } | null >( null );
	const [ peerPreview, setPeerPreview ] = useState< Record< string, Element > | null >( null );
	const [ guides, setGuides ] = useState< Guide[] >( [] );

	const { w, h, safe } = design.page;
	const stored = toElements( blocks );
	// The editor's place: what is hidden there is `hidden` (not drawn, no room in a flow); what is hidden in the published content only is drawn, faded.
	const resolved = resolveTree( inEdit( stored ), design.page );
	const faded = new Set( flatten( stored ).filter( viewOnly ).map( ( el ) => el.id ) );
	// The elements as they are drawn: with the preview of a drag in the place of the one that is dragged (it keeps where its group's corner is).
	// A group that is made another size in a drag has what is in it follow by the mode of each block (a center offset stays, a % follows), so nothing jumps when it is let go (docs/decisions/0092).
	const withPreview = ( tree: Placed[], el: Element | null ) =>
		el
			? ( mapEl( tree, el.id, ( old ) => {
					const o = old as Placed;
					const next = { ...el, ox: o.ox, oy: o.oy } as unknown as Placed;
					if ( isGroup( el ) && isGroup( o ) && ( el.w !== o.w || el.h !== o.h ) && ! flows( el ) ) {
						const source = findEl( stored, el.id ) as GroupEl | undefined;
						const kids = reanchorChildren( source?.children || [], { w: o.w, h: o.h }, { w: el.w, h: el.h } );
						return { ...next, children: resolveTree( kids, design.page, ( o.ox || 0 ) + el.x, ( o.oy || 0 ) + el.y, el as GroupEl ) } as unknown as Element;
					}
					return next as unknown as Element;
			  } ) as Placed[] )
			: tree;
	const shownTree = Object.values( peerPreview || {} ).reduce( ( tree, el ) => withPreview( tree, el ), withPreview( resolved, preview ) );
	const current = ( findEl( shownTree, selected ) as Placed | undefined ) || null;
	const selBox = current ? pageBox( current ) : null;
	// The box of all the selected elements together.
	const manyBoxes = many.map( ( id ) => findEl( shownTree, id ) as Placed | undefined ).filter( Boolean ).map( ( el ) => pageBox( el as Placed ) );
	const manyBox = manyBoxes.length
		? { x: Math.min( ...manyBoxes.map( ( b ) => b.x ) ), y: Math.min( ...manyBoxes.map( ( b ) => b.y ) ), w: Math.max( ...manyBoxes.map( ( b ) => b.x + b.w ) ) - Math.min( ...manyBoxes.map( ( b ) => b.x ) ), h: Math.max( ...manyBoxes.map( ( b ) => b.y + b.h ) ) - Math.min( ...manyBoxes.map( ( b ) => b.y ) ) }
		: null;
	// What a row, a stack or a grid places is not dragged or resized by hand: the layers and the group's own settings decide it.
	const flowed = ( el: Element ) => {
		const g = parentOf( shownTree, el.id );
		return !! g && [ 'row', 'stack', 'grid' ].includes( g.arrange || '' );
	};
	const bg = pageColor( design, mode );

	const toPage = ( event: { clientX: number; clientY: number } ) => {
		const rect = svgRef.current!.getBoundingClientRect();
		return { x: ( event.clientX - rect.left ) / zoom, y: ( event.clientY - rect.top ) / zoom };
	};
	const start = ( event: React.PointerEvent, drag: Omit< Drag, 'wasSelected' | 'moved' > ) => {
		event.stopPropagation();
		( event.target as Element & globalThis.Element ).setPointerCapture?.( event.pointerId );
		dragRef.current = { ...drag, wasSelected: selected === drag.id, moved: false };
	};
	const select = ( id: string ) => onSelect( [ id ], id );

	const beginMarquee = ( event: React.PointerEvent, on: string | null ) => {
		( event.target as Element & globalThis.Element ).setPointerCapture?.( event.pointerId );
		const at = toPage( event );
		setMarquee( { from: at, to: at, add: event.shiftKey || event.metaKey || event.ctrlKey, on } );
	};

	const onMove = ( event: React.PointerEvent ) => {
		if ( ! dragRef.current && ! marquee && tab === 'art' && ! editingId ) {
			const id = ( event.target as globalThis.Element ).closest?.( 'g.evcert-el' )?.getAttribute( 'data-id' );
			const over = id ? clickTarget( shownTree, id, selection.ids ) : null;
			if ( over !== hover ) {
				setHover( over );
			}
		}
		if ( marquee ) {
			setMarquee( { ...marquee, to: toPage( event ) } );
			return;
		}
		const drag = dragRef.current;
		if ( ! drag ) {
			return;
		}
		const p = toPage( event );
		// In a turned group the pointer's movement on the page is turned back, so the block follows the pointer inside the group; and nothing snaps there (the guides are the page's).
		const turn = turnOf( shownTree, drag.id );
		const away = unturn( p.x - drag.start.x, p.y - drag.start.y, turn );
		const dx = away.x;
		const dy = away.y;
		let next: Element = drag.origin;
		let found: Guide[] = [];
		if ( drag.kind === 'move' ) {
			next = moved( drag.origin, dx, dy );
			const peers = drag.peers || [];
			if ( ! event.altKey && ! turn ) {
				const mine = flatten( [ drag.origin, ...peers ] ).map( ( e ) => e.id );
				const others = flatten( resolved as Element[] ).filter( ( el ) => ! mine.includes( el.id ) && ! el.hidden && el.type !== 'line' ).map( ( el ) => pageBox( el as Placed ) );
				// What several move as one: their box together is what snaps.
				const boxes = [ next, ...peers.map( ( peer ) => moved( peer, dx, dy ) ) ].map( ( el ) => pageBox( el as Placed ) );
				const x1 = Math.min( ...boxes.map( ( b ) => b.x ) );
				const y1 = Math.min( ...boxes.map( ( b ) => b.y ) );
				const together = { x: x1, y: y1, w: Math.max( ...boxes.map( ( b ) => b.x + b.w ) ) - x1, h: Math.max( ...boxes.map( ( b ) => b.y + b.h ) ) - y1 };
				const s = snap( together as never, design.page, others, SNAP / zoom );
				next = moved( next, s.dx, s.dy );
				found = s.guides;
			}
			if ( peers.length ) {
				const along = { x: ( next as { x: number } ).x - ( drag.origin as { x: number } ).x, y: ( next as { y: number } ).y - ( drag.origin as { y: number } ).y };
				const shiftBy = drag.origin.type === 'line' ? { x: ( next as { x1: number } ).x1 - ( drag.origin as { x1: number } ).x1, y: ( next as { y1: number } ).y1 - ( drag.origin as { y1: number } ).y1 } : along;
				setPeerPreview( Object.fromEntries( peers.map( ( peer ) => [ peer.id, moved( peer, shiftBy.x, shiftBy.y ) ] ) ) );
			}
		} else if ( drag.kind === 'resize' && drag.origin.type !== 'line' ) {
			let b = resizeBox( box( drag.origin ), drag.handle || 'se', dx, dy, event.shiftKey || drag.origin.type === 'qr' || !! lockedRatio( drag.origin ), event.altKey );
			if ( drag.origin.type === 'text' ) {
				// A text that is as tall as its lines (Auto) is pulled by its width only; the handles above and below make it Fixed (text-box.ts).
				const stored = findEl( design.elements, drag.origin.id );
				b = textResize( drag.handle || 'se', box( drag.origin ), b, stored ? heightMode( stored ) : 'fixed' ).box;
			}
			next = { ...drag.origin, ...b };
		} else if ( drag.origin.type === 'line' ) {
			const key = drag.end === 1 ? { x: 'x1', y: 'y1' } : { x: 'x2', y: 'y2' };
			let nx = ( drag.origin as any )[ key.x ] + dx;
			let ny = ( drag.origin as any )[ key.y ] + dy;
			if ( event.shiftKey ) {
				const ox = drag.end === 1 ? drag.origin.x2 : drag.origin.x1;
				const oy = drag.end === 1 ? drag.origin.y2 : drag.origin.y1;
				const angle = Math.round( Math.atan2( ny - oy, nx - ox ) / ( Math.PI / 4 ) ) * ( Math.PI / 4 );
				const len = Math.hypot( nx - ox, ny - oy );
				nx = ox + Math.cos( angle ) * len;
				ny = oy + Math.sin( angle ) * len;
			}
			next = { ...drag.origin, [ key.x ]: nx, [ key.y ]: ny } as Element;
		}
		drag.moved = drag.moved || Math.abs( dx ) + Math.abs( dy ) > 1 / zoom;
		setGuides( found );
		setPreview( next );
	};

	// The empty text pressed on: let go without moving, it opens for typing (a drag moves it, as ever).
	const tapRef = useRef< Element | null >( null );
	const onUp = () => {
		const tap = tapRef.current;
		tapRef.current = null;
		if ( marquee ) {
			const rect = { x: Math.min( marquee.from.x, marquee.to.x ), y: Math.min( marquee.from.y, marquee.to.y ), w: Math.abs( marquee.to.x - marquee.from.x ), h: Math.abs( marquee.to.y - marquee.from.y ) };
			setMarquee( null );
			if ( rect.w + rect.h < 3 / zoom ) {
				// A click, not a box: on a locked element it selects that.
				if ( marquee.on ) {
					select( marquee.on );
					if ( tap && tap.id === marquee.on ) {
						onEdit( tap );
					}
				}
				return;
			}
			// Inside the group of what is selected, the box takes what is in that group; elsewhere, what is on the page itself.
			const context = selection.ids.length ? commonParent( shownTree, selection.ids ) : null;
			const group = context ? ( findEl( shownTree, context ) as Placed | undefined ) : undefined;
			const startedIn = !! group && ( () => { const b = pageBox( group ); return marquee.from.x >= b.x && marquee.from.x <= b.x + b.w && marquee.from.y >= b.y && marquee.from.y <= b.y + b.h; } )();
			const found = marqueeIds( shownTree, rect, startedIn ? ( context as string ) : null );
			// What is found may be in different groups (the box takes what is inside a group it only touches): they are all selected.
			const ids = marquee.add ? inListOrder( shownTree, [ ...selection.ids, ...found ] ) : found;
			onSelect( ids, ids[ 0 ] ?? null );
			return;
		}
		const drag = dragRef.current;
		dragRef.current = null;
		// What an element changes when it is where `at` says: absolute elements take the numbers, anchored ones update their anchors (docs/decisions/0004). What is in a group is placed from
		// the group's corner, and anchored to its size.
		const patchOf = ( id: string, at: Element ) => {
			const before = findEl( stored, id ) as Element;
			const holder = parentOf( resolved, id );
			const space = holder ? innerPage( holder ) : design.page;
			return diff( before as never, ( at.type === 'line' ? at : placed( before, box( at ), space as never ) ) as never );
		};
		if ( drag && preview && drag.moved ) {
			if ( drag.peers?.length || isGroup( drag.origin ) ) {
				// Several moved together, or a group (what is in it follows its new size in the same change): one change, one undo step.
				onPatch( [ { id: drag.id, patch: patchOf( drag.id, preview ) }, ...Object.values( peerPreview || {} ).map( ( peer ) => ( { id: peer.id, patch: patchOf( peer.id, peer ) } ) ) ] );
			} else {
				updateBlockAttributes( drag.id, patchOf( drag.id, preview ) );
			}
		} else if ( drag && drag.peers?.length && ! drag.moved ) {
			// Pressed on one of several and let go: that one is what is selected.
			select( drag.id );
		} else if ( drag && drag.wasSelected && ! drag.moved && drag.origin.type === 'text' ) {
			onEdit( drag.origin );
		} else if ( tap && ( ! drag || ! drag.moved ) ) {
			onEdit( tap );
		}
		setPeerPreview( null );
		setPreview( null );
		setGuides( [] );
	};


	const extend = ( event: React.PointerEvent, id: string ) => {
		// Shift selects a range, in the order of the list, from where the selection started to this one; Cmd or Ctrl adds this one or takes it out (as the post editor and the layers do).
		// Both ends are lifted to one list when they are in different groups.
		if ( ! selection.ids.length || ( ! event.shiftKey && ! event.metaKey && ! event.ctrlKey ) ) {
			return false;
		}
		event.stopPropagation();
		if ( event.metaKey || event.ctrlKey ) {
			onSelect( toggleIds( shownTree, selection.ids, id ), selection.anchor ?? selection.ids[ 0 ] );
		} else {
			const anchor = selection.anchor ?? selection.ids[ 0 ];
			onSelect( rangeIds( shownTree, anchor, id ), anchor );
		}
		return true;
	};

	/** An element as it is drawn; a group is its own box, and what is in it from its corner. */
	const draw = ( el: Placed, alpha = 1 ): React.ReactNode => {
		if ( el.hidden || ( editingId === el.id && el.type === 'text' ) ) {
			return null;
		}
		// A click on what is in a group selects the group (the outermost one) and drags it; a double click goes down one level, as in Figma. What is already selected stays the target.
		const chain: Placed[] = [ el ];
		for ( let up = parentOf( shownTree, el.id ); up; up = parentOf( shownTree, up.id ) ) {
			chain.unshift( up as unknown as Placed );
		}
		const at = chain.findIndex( ( c ) => c.id === selected || many.includes( c.id ) );
		const target = tab === 'content' ? el : ( findEl( shownTree, clickTarget( shownTree, el.id, selection.ids ) ) as Placed ) || chain[ 0 ];
		// Pressing on one of several selected moves them all (the ones that can move: not locked, not placed by a row, a stack or a grid).
		const peers = many.includes( target.id ) ? ( many.filter( ( id ) => id !== target.id ).map( ( id ) => findEl( shownTree, id ) ).filter( ( peer ) => !! peer && ! peer.locked && ! flowed( peer ) ) as Element[] ) : [];
		const begin = ( event: React.PointerEvent ) => start( event, { kind: 'move', id: target.id, start: toPage( event ), origin: target, peers } );
		const ph = el.type === 'image' && ! el.src && el.slot !== 'logo' ? placeholder( el, () => select( target.id ), begin ) : null;
		if ( ph ) {
			return <g key={ el.id }>{ ph }</g>;
		}
		// What is in a faded group is seen with the group's opacity multiplied into its own (docs/decisions/0094); the ids, the selection and the drag keep the element itself.
		const shape = <Shape el={ seenWith( el, alpha ) } design={ design } mode={ mode } sample={ sample } />;
		const inner = isGroup( el ) ? (
			<g transform={ `translate(${ el.x } ${ el.y })` } clipPath={ el.clip ? `url(#evcert-clip-${ el.id })` : undefined }>
				{ el.clip && (
					<clipPath id={ `evcert-clip-${ el.id }` }>
						<rect width={ Math.max( 0, el.w ) } height={ Math.max( 0, el.h ) } />
					</clipPath>
				) }
				{ ( el.children as Placed[] ).map( ( child ) => draw( child, alpha * ( el.opacity ?? 1 ) ) ) }
				{ choosing === el.id && ! ( el.children || [] ).length && <Variations group={ el } onChoose={ ( arrange ) => onChoose( el.id, arrange ) } /> }
			</g>
		) : null;
		const whole = (
			<>
				{ shape }
				{ inner }
			</>
		);
		return (
			<g
				key={ el.id }
				data-id={ el.id }
				className={ `evcert-el${ el.locked ? ' is-locked' : '' }${ faded.has( el.id ) ? ' is-faded' : '' }` }
				onDoubleClick={ ( event ) => {
					event.stopPropagation();
					// Inside a selected group: the next level down toward what was clicked; at the bottom, edit it.
					const down = tab !== 'content' && at >= 0 && at + 1 < chain.length ? chain[ at + 1 ] : null;
					if ( down ) {
						select( down.id );
						if ( down.type === 'text' && opensOnClick?.( down ) ) {
							onEdit( down );
						}
						return;
					}
					onEdit( el );
				} }
				onPointerDown={ ( event ) => {
					if ( tab === 'content' && el.type !== 'text' ) {
						return;
					}
					event.stopPropagation();
					if ( ( event.shiftKey || event.metaKey || event.ctrlKey ) && extend( event, target.id ) ) {
						return;
					}
					// An empty text that is the target (not one inside a group, which selects the group) opens for typing when the pointer is let go without moving.
					tapRef.current = tab !== 'content' && target.id === el.id && el.type === 'text' && ! ( many.length > 1 && many.includes( target.id ) ) && opensOnClick?.( el ) ? el : null;
					// What is locked cannot be dragged, so a drag that starts on it draws a box (a click on it selects it).
					if ( target.locked && tab !== 'content' && ! ( many.length > 1 && many.includes( target.id ) ) ) {
						beginMarquee( event, target.id );
						return;
					}
					// One of several that are selected stays so (to be dragged with the others; let go without moving, it is the one selected).
					if ( ! ( many.length > 1 && many.includes( target.id ) && tab !== 'content' ) ) {
						select( target.id );
					}
					if ( tab === 'content' ) {
						onEdit( el );
						return;
					}
					if ( ! target.locked && ! flowed( target ) ) {
						begin( event );
					} else {
						dragRef.current = null;
					}
				} }
			>
				{ el.rotation && el.type !== 'line' ? <g transform={ `rotate(${ el.rotation } ${ el.x + el.w / 2 } ${ el.y + heightOf( el ) / 2 })` }>{ whole }</g> : whole }
			</g>
		);
	};

	return (
		<svg ref={ svgRef } className="evcert-canvas" width={ w * zoom } height={ h * zoom } viewBox={ `0 0 ${ w } ${ h }` } onPointerMove={ onMove } onPointerUp={ onUp } onPointerLeave={ () => setHover( null ) } onPointerDown={ ( event ) => tab === 'art' && beginMarquee( event, null ) }>
			<defs>
				<pattern id="evcert-checker" width="12" height="12" patternUnits="userSpaceOnUse">
					<rect width="12" height="12" fill="#ffffff" />
					<rect width="6" height="6" fill="#f0f0f1" />
					<rect x="6" y="6" width="6" height="6" fill="#f0f0f1" />
				</pattern>
				<clipPath id="evcert-page">
					<rect x={ 0 } y={ 0 } width={ w } height={ h } />
				</clipPath>
			</defs>
			<rect className="evcert-sheet" x={ 0 } y={ 0 } width={ w } height={ h } fill={ bg === 'transparent' || bg === 'none' ? 'url(#evcert-checker)' : bg } />
			<g clipPath="url(#evcert-page)">
				{ shownTree.map( ( top ) => draw( top ) ) }
				{ overlay }
			</g>
			<g className="evcert-guides" pointerEvents="none">
				{ edges.x && edges.y ? (
					<rect x={ 0 } y={ 0 } width={ w } height={ h } className="evcert-trim" />
				) : (
					<>
						{ edges.x && <line x1={ 0 } y1={ 0 } x2={ 0 } y2={ h } className="evcert-trim" /> }
						{ edges.x && <line x1={ w } y1={ 0 } x2={ w } y2={ h } className="evcert-trim" /> }
						{ edges.y && <line x1={ 0 } y1={ 0 } x2={ w } y2={ 0 } className="evcert-trim" /> }
						{ edges.y && <line x1={ 0 } y1={ h } x2={ w } y2={ h } className="evcert-trim" /> }
					</>
				) }
				{ /* The safe margin is drawn only when the page has one. */ }
				{ safe > 0 && <rect x={ safe } y={ safe } width={ w - safe * 2 } height={ h - safe * 2 } className="evcert-safe" /> }
				{ guides.map( ( g, i ) =>
					g.kind === 'gap' ? null : g.axis === 'x' ? <line key={ i } x1={ g.at } x2={ g.at } y1={ 0 } y2={ h } className="evcert-snap" /> : <line key={ i } y1={ g.at } y2={ g.at } x1={ 0 } x2={ w } className="evcert-snap" />
				) }
			</g>
			{ hover && ! dragRef.current && ! marquee && ! selection.ids.includes( hover ) && tab === 'art' && ! editingId && ( () => {
				const over = findEl( shownTree, hover ) as Placed | undefined;
				const b = over ? pageBox( over ) : null;
				return b ? <rect className="evcert-hover" x={ b.x } y={ b.y } width={ Math.max( 1, b.w ) } height={ Math.max( 1, b.h ) } /> : null;
			} )() }
			{ marquee && ( marquee.from.x !== marquee.to.x || marquee.from.y !== marquee.to.y ) && (
				<rect className="evcert-marquee" x={ Math.min( marquee.from.x, marquee.to.x ) } y={ Math.min( marquee.from.y, marquee.to.y ) } width={ Math.abs( marquee.to.x - marquee.from.x ) } height={ Math.abs( marquee.to.y - marquee.from.y ) } />
			) }
			{ many.length > 1 && tab === 'art' && ! editingId && (
				<g className="evcert-selection is-many">
					{ /* Each selected element is a fill with some opacity (as the post editor's selected blocks); they are not drawn while one is dragged, so the guides can be seen. */ }
					{ ! dragRef.current?.moved &&
						many.map( ( id ) => {
							const el = findEl( shownTree, id ) as Placed | undefined;
							const b = el ? pageBox( el ) : null;
							return b ? <rect key={ id } className="evcert-selection__fill" x={ b.x } y={ b.y } width={ Math.max( 4 / zoom, b.w ) } height={ Math.max( 4 / zoom, b.h ) } /> : null;
						} ) }
					{ /* The box of them all: its outline, and where the toolbar is anchored. */ }
					{ manyBox && <rect ref={ selRef } className="evcert-selection__bounds" x={ manyBox.x } y={ manyBox.y } width={ Math.max( 1, manyBox.w ) } height={ Math.max( 1, manyBox.h ) } /> }
				</g>
			) }
			{ current && selBox && tab === 'art' && ! editingId && (
				<g className="evcert-selection" transform={ turnsOf( shownTree, current.id ).map( ( t ) => `rotate(${ t.turn } ${ t.cx } ${ t.cy })` ).join( ' ' ) || undefined }>
					<rect ref={ selRef } x={ selBox.x } y={ selBox.y } width={ Math.max( 1, selBox.w ) } height={ Math.max( 1, selBox.h ) } />
					{ current.type === 'line'
						? ( [ 1, 2 ] as const ).map( ( end ) => (
								<circle key={ end } cx={ end === 1 ? current.x1 : current.x2 } cy={ end === 1 ? current.y1 : current.y2 } r={ 5 / zoom } onPointerDown={ ( event ) => start( event, { kind: 'point', id: current.id, end, start: toPage( event ), origin: current } ) } />
						  ) )
						: ! current.locked && ! flowed( current ) &&
						  HANDLES.map( ( hd ) => {
								const hx = selBox.x + ( hd.includes( 'w' ) ? 0 : hd.includes( 'e' ) ? selBox.w : selBox.w / 2 );
								const hy = selBox.y + ( hd.includes( 'n' ) ? 0 : hd.includes( 's' ) ? selBox.h : selBox.h / 2 );
								const s = 8 / zoom;
								return <rect key={ hd } className={ `evcert-handle is-${ hd }` } x={ hx - s / 2 } y={ hy - s / 2 } width={ s } height={ s } onPointerDown={ ( event ) => start( event, { kind: 'resize', id: current.id, handle: hd, start: toPage( event ), origin: current } ) } />;
						  } ) }
				</g>
			) }
		</svg>
	);
}

/** The core's choice of a layout for a group that has just been put in: Group, Row, Stack or Grid, in that order. */
function Variations( { group, onChoose }: { group: GroupEl; onChoose: ( arrange: GroupEl[ 'arrange' ] ) => void } ) {
	const options = VARIATIONS;
	return (
		<foreignObject x={ 0 } y={ 0 } width={ Math.max( 0, group.w ) } height={ Math.max( 0, group.h ) } onPointerDown={ ( event ) => event.stopPropagation() }>
			<div className="evcert-variations" role="group" aria-label={ __( 'Choose a layout for the group', 'events-certificates' ) }>
				<p className="evcert-variations__title">{ __( 'Group: choose a layout', 'events-certificates' ) }</p>
				<div className="evcert-variations__list">
					{ options.map( ( o ) => (
						<Button key={ o.label } className="evcert-variations__option" icon={ o.icon } iconSize={ 24 } label={ o.label } showTooltip onClick={ () => onChoose( o.arrange ) }>
							<span>{ o.label }</span>
						</Button>
					) ) }
				</div>
			</div>
		</foreignObject>
	);
}
