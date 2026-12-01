/**
 * The design editor: the page as an SVG that fills the window, elements
 * selected and dragged with snapping to the page centre, the safe margin and
 * the other elements, and a floating Dock with everything else.
 */
import { fontStack, weightFor } from './fonts';
import { darkEnabled, declarationEnabled } from './darkMode';
import apiFetch from '@wordpress/api-fetch';
import { Button, ColorPalette, DropdownMenu, Icon, MenuGroup, MenuItem, Popover, Snackbar, Spinner, RangeControl, SelectControl, TextControl, ToggleControl, __experimentalConfirmDialog as ConfirmDialog, __experimentalHStack as HStack } from '@wordpress/components';
import { store as commandsStore, useCommands } from '@wordpress/commands';
import { dispatch as wpDispatch } from '@wordpress/data';
import { alignCenter, arrowDown, arrowUp, check, chevronLeft, chevronRight, closeSmall, copy, download, drawerRight, external, globe, group as groupIcon, lineSolid, listView, lock as lockIcon, moreVertical, pages, pencil, plus, redo as redoIcon, seen, styles, trash, undo as undoIcon, upload } from '@wordpress/icons';
import { editorCommands, type CommandAction } from './commands';
import { languageChoices } from './view-menu';
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from '@wordpress/element';
import { __, _n, isRTL, sprintf } from '@wordpress/i18n';
import { blockKey, display, headerKey, isMac, redoShortcut } from './shortcuts';
import { alignEdge, elementIcon } from './icons';
import {
	box,
	color,
	create,
	moved,
	newId,
	placed,
	fromView,
	readDesign,
	toView,
	svgPaths,
	resolve,
	rectPath,
	runsHtml,
	runsIn,
	editedLanguagePatch,
	runsOf,
	type Box,
	type Design,
	type Element,
	type Insertable,
	type Where,
	type Mode,
	type Run,
	type TextEl,
	type GroupEl,
	type View, layoutFrom, refBox, heightOf, lockedRatio, isRequired, toStored, type SvgPath, type Paint, pageColor, baseBack, fromSide, toSide, type Side } from './model';
import DesignPanel, { setSample } from './DesignPanel';
import VisibilityModal from './VisibilityModal';
import { hiddenAnywhere, hiddenState, inEdit } from './hidden';
import RenameModal from './RenameModal';
import TemplateRenameModal from './TemplateRenameModal';
import { templateTitle } from './template-name';
import { afterRemove, seedBlank, withoutLoneDefault } from './default-text';
import { blankEverywhere, opensInEdit, opensOnSelect } from './edit-mode';
import { slashOutcome, textPlaceholder } from './slash';
import { insertItems } from './inserter-items';
import ElementToolbar from './ElementToolbar';
import LockModal from './LockModal';
import FieldText, { type FieldTextCommands } from './FieldText';
import Inserter from './Inserter';
import { ImagePlaceholder } from './ImageSource';
import { QR_PLACEHOLDER } from './qr-placeholder';
import ImportModal, { type Imported } from './ImportModal';
import Inspector from './Inspector';
import ViewMenu from './ViewMenu';
import SvgEditor from './SvgEditor';
import type { Picked } from './media';
import { BlockLayers, BlocksProvider, registerBlocks, type Selection } from './blocks';
import { adoptColors, blockMarkupOf, CLIPBOARD_TYPE, copyIsOfElements, copyMarkup, copyPayload, elementsOfMarkup, pasteEls, type ClipboardPayload } from './clipboard';
import { runsFromText } from './rich';
import { FIELD_KEYS } from './fieldKeys';
import { canGroupIds, escapeIds, selectAllIds, selectionType } from './selection';
import SelectionToolbar, { ALIGNS } from './SelectionToolbar';
import BlockCanvas from './BlockCanvas';
import { alignAxis, fillAxis, isFilled } from './size';
import { reanchorGroup, insertBeside, isLocked, isMoveLocked, isRemoveLocked, lockOf, setLock, alignEls, bakeChildren, patchEls, canReorder, cloneEl, duplicateEls, nudgeEls, removeEls, reorderEls, setHidden, findEl, holderFor, insertInto, flatten, groupEls, innerPage, insertAfter, isGroup, mapEl, parentOf, removeEl, reorderEl, resolveTree, ungroupEl, canHold, MAX_ELEMENTS, type AlignSide, type Placed } from './tree';
import { cleanForSlug } from '@wordpress/url';
import { fontSizePt as sizePt, fromMarkup, isMarkup, lineHeightFactor, toMarkup } from '@camaleaun/draw';
import { BLOCK_OPTIONS, fromFile, toFile } from './dialect';
import { groupLabel, unnameDefaults, withLayout } from './group-name';
import SavedState from './SavedState';
import { baseDesign, blankDesign, stockName, withRequired } from './base';
import { verificationParts } from './verification';
import { Shape, textStyle, LOCALE, LanguageContext } from './Shape';
import { fitScale, isFit, ZOOM_MAX, ZOOM_MIN, type FitMode, type ZoomMode } from './zoom';
import './style.scss';
import { commonAlign } from './panels';

// The block types of a drawing, known to the block editor only to be listed (the canvas draws them): docs/decisions/0046.
registerBlocks( { 'group:row': __( 'Row', 'events-certificates' ), 'group:stack': __( 'Stack', 'events-certificates' ), 'group:grid': __( 'Grid', 'events-certificates' ), text: __( 'Text', 'events-certificates' ), rect: __( 'Rectangle', 'events-certificates' ), ellipse: __( 'Ellipse', 'events-certificates' ), group: __( 'Group', 'events-certificates' ), path: __( 'Shape', 'events-certificates' ), line: __( 'Line', 'events-certificates' ), image: __( 'Image', 'events-certificates' ), svg: __( 'SVG', 'events-certificates' ), qr: __( 'QR code', 'events-certificates' ), signature: __( 'Signature', 'events-certificates' ), verification: __( 'Verification', 'events-certificates' ), 'text:date-of-emission': __( 'Date of emission', 'events-certificates' ) } );

declare global {
	interface Window {
		// development: unfinished features, off unless a constant turns them on (includes/admin-app.php).
		evcertEditor: { previewFields?: Record< string, { label: string; title?: string } >; siteLocale?: string; locales?: { locale: string; name: string }[]; design: number; base?: Design; exitUrl: string; exportZip?: { url: string; fonts: number; images: number }; urls?: Record< string, string >; families?: import( './fonts' ).FontFamily[]; sample: Record< string, string >; roles: Record< string, string >; isDefault: boolean; development?: { screenViews?: boolean } };
	}
}

type History = { past: Design[]; present: Design; future: Design[] };
type Action =
	| { type: 'load'; design: Design }
	| { type: 'commit'; design: Design }
	| { type: 'undo' }
	| { type: 'redo' };

function historyReducer( state: History, action: Action ): History {
	switch ( action.type ) {
		case 'load':
			return { past: [], present: action.design, future: [] };
		case 'commit':
			if ( action.design === state.present ) {
				return state;
			}
			return { past: [ ...state.past.slice( -99 ), state.present ], present: action.design, future: [] };
		case 'undo':
			if ( ! state.past.length ) {
				return state;
			}
			return { past: state.past.slice( 0, -1 ), present: state.past[ state.past.length - 1 ], future: [ state.present, ...state.future ] };
		case 'redo':
			if ( ! state.future.length ) {
				return state;
			}
			return { past: [ ...state.past, state.present ], present: state.future[ 0 ], future: state.future.slice( 1 ) };
	}
	return state;
}

/** The shortcuts as tooltips write them, the post editor's (src/editor/shortcuts.ts). */
const MAC = isMac( navigator.platform );
/** Where a block goes when it is put in a group: from the group's corner, or placed by the flow of a row, a stack or a grid (docs/decisions/0093). */
const whereOf = ( holder: { arrange?: string } | null | undefined ): Where | undefined => ( holder ? { inGroup: true, flowed: [ 'row', 'stack', 'grid' ].includes( holder.arrange || '' ) } : undefined );
/** The empty Text a blank template opens with. */
const newText = ( design: Design ): Element => create( 'text', design ) as Element;
const displayShortcut = display( MAC );


/** The fits of the page, in the order of the menu (and of the palette). */
const fitLabels = (): Array< [ FitMode, string ] > => [
	[ 'horizontal', __( 'Fit horizontal', 'events-certificates' ) ],
	[ 'vertical', __( 'Fit vertical', 'events-certificates' ) ],
	[ 'view', __( 'Fit view', 'events-certificates' ) ],
];

/** Zoom in the footer: out, the level (a menu: the three fits, 50–200%), in. The level shown is the real one, also in a fit. */
function ZoomControl( { zoom, zoomMode, onZoom, onFit }: { zoom: number; zoomMode: ZoomMode; onZoom: ( z: number ) => void; onFit: ( mode: FitMode ) => void } ) {
	return (
		<div className="evcert-zoom">
			<Button size="small" icon={ lineSolid } label={ __( 'Zoom out', 'events-certificates' ) } shortcut={ displayShortcut.primary( '-' ) } onClick={ () => onZoom( zoom / 1.25 ) } disabled={ zoom <= ZOOM_MIN } />
			<DropdownMenu
				icon={ null }
				label={ __( 'Zoom', 'events-certificates' ) }
				text={ `${ Math.round( zoom * 100 ) }%` }
				toggleProps={ { size: 'small', className: 'evcert-zoom__level' } as any }
				popoverProps={ { placement: 'top-end' } }
			>
				{ ( { onClose } ) => (
					<>
						<MenuGroup>
							{ fitLabels().map( ( [ mode, label ] ) => (
								<MenuItem
									key={ mode }
									role="menuitemradio"
									icon={ zoomMode === mode ? check : undefined }
									isSelected={ zoomMode === mode }
									shortcut={ mode === 'view' ? displayShortcut.primary( '0' ) : undefined }
									onClick={ () => { onFit( mode ); onClose(); } }
								>
									{ label }
								</MenuItem>
							) ) }
						</MenuGroup>
						<MenuGroup>
							{ [ 0.5, 1, 2 ].map( ( z ) => (
								<MenuItem
									key={ z }
									role="menuitemradio"
									icon={ zoomMode === z ? check : undefined }
									isSelected={ zoomMode === z }
									shortcut={ z === 1 ? displayShortcut.primary( '1' ) : undefined }
									onClick={ () => { onZoom( z ); onClose(); } }
								>
									{ `${ z * 100 }%` }
								</MenuItem>
							) ) }
						</MenuGroup>
					</>
				) }
			</DropdownMenu>
			<Button size="small" icon={ plus } label={ __( 'Zoom in', 'events-certificates' ) } shortcut={ displayShortcut.primary( '+' ) } onClick={ () => onZoom( zoom * 1.25 ) } disabled={ zoom >= ZOOM_MAX } />
		</div>
	);
}

/** A design with no stock name on its groups (they were all made with the name Group): a group is a Group, a Row, a Stack or a Grid by its layout. */
const unnamed = ( design: Design ): Design => ( { ...design, elements: unnameDefaults( design.elements as never, stockName ) as unknown as Element[] } );

export default function Editor() {
	const config = window.evcertEditor;
	const [ history, dispatch ] = useReducer( historyReducer, { past: [], present: baseDesign(), future: [] } );
	// The stored design, and the design as the current view shows it (the print page or a screen).
	const stored = history.present;
	const [ view, setView ] = useState< View >( { device: 'page', orientation: 'landscape' } );
	// The sheet being designed: the certificate (front) or the declaration page (back).
	const [ side, setSide ] = useState< Side >( 'front' );
	const design = useMemo( () => toView( toSide( stored, side ), view ), [ stored, view, side ] );
	const shown = design;
	// Preview values: the design's own, where set (an empty one means not set), over the defaults.
	const sample = useMemo( () => ( { ...config.sample, ...Object.fromEntries( Object.entries( design.sample || {} ).filter( ( [ , v ] ) => v !== '' ) ) } ), [ design.sample ] );
	// Anchored elements resolved to x/y/w/h for drawing, hit testing and snapping.
	// The elements placed (what is in a group from its corner: `ox`, `oy` say where that is on the page).
	// The editor's canvas is the editor's place: what is hidden there is `hidden` (and takes no room in a flow); what is hidden in the published content only is drawn, faded.
	const resolvedShown = useMemo( () => ( { ...shown, elements: resolveTree( inEdit( shown.elements ), shown.page ) as Element[] } ), [ shown ] );
	// The group that has just been put in and has no layout chosen yet.
	const [ choosing, setChoosing ] = useState< string | null >( null );
	// What is selected: the editor's own list of ids (the block editor's store can only hold a run of siblings), and where a range starts.
	const [ selection, setSelection ] = useState< Selection >( { ids: [], anchor: null } );
	// One element (what the Inspector and the toolbar show), or several (they can be put in a group, moved, copied or deleted together).
	const selected = selection.ids.length === 1 ? selection.ids[ 0 ] : null;
	const selectedMany = selection.ids.length > 1 ? selection.ids : [];
	const setSelected = ( id: string | null ) => setSelection( id ? { ids: [ id ], anchor: id } : { ids: [], anchor: null } );
	const selectIds = ( ids: string[], anchor: string | null = ids[ 0 ] ?? null ) => setSelection( { ids, anchor } );
	const [ mode, setMode ] = useState< Mode >( 'light' );
	// The language the texts are shown and edited in: the site's own to begin with (not saved, not in the undo history).
	const siteLocale = ( config.siteLocale || config.locales?.[ 0 ]?.locale || 'en_US' ).replace( '-', '_' );
	const [ language, setLanguage ] = useState( siteLocale );
	const [ opening, setOpening ] = useState( false );
	// One mode, like the block editor: click selects and drags, double-click edits text.
	const tab = 'art' as 'content' | 'art';
	const [ panel, setPanel ] = useState< 'insert' | 'layers' | null >( null );
	// The Settings aside starts closed (docs/decisions/0049).
	const [ sidebar, setSidebar ] = useState< 'design' | 'element' | null >( null );
		const [ editing, setEditing ] = useState< { id: string; runs: Run[] } | null >( null );
	const textCommands = useRef< FieldTextCommands | null >( null );
	const [ marks, setMarks ] = useState( { b: false, i: false } );
	const [ drawing, setDrawing ] = useState< string | null >( null );
	// Each message has its own id: a second one is a new Snackbar with its own six seconds, not the one that was there with its time cut short.
	const [ notice, setNoticeState ] = useState< { id: number; text: string } | null >( null );
	const noticeId = useRef( 0 );
	const setNotice = ( text: string | null ) => setNoticeState( text === null ? null : { id: ++noticeId.current, text } );
	// Something deep in a panel says a thing (an SVG that lost paths) with a window event, as a message of the editor.
	useEffect( () => {
		const say = ( event: Event ) => setNotice( String( ( event as CustomEvent ).detail ) );
		window.addEventListener( 'evcert-notice', say );
		return () => window.removeEventListener( 'evcert-notice', say );
	}, [] );
	const [ importing, setImporting ] = useState( false );
	const [ restoring, setRestoring ] = useState( false );
	const [ editAnchor, setEditAnchor ] = useState< HTMLElement | null >( null );
	useEffect( () => {
		setEditAnchor( editing ? ( document.querySelector( '.evcert-text--editing' ) as HTMLElement | null ) : null );
	}, [ editing?.id ] );
	// `sidebar: false` leaves the Settings aside as it is (the seeded text of a blank template opens in edit with the aside closed: docs/decisions/0049, 0082).
	// A text being typed in that is no longer there (an undo took it away) ends the editing.
	useEffect( () => {
		if ( editing && ! findEl( design.elements, editing.id ) ) {
			setEditing( null );
		}
	}, [ design.elements, editing?.id ] );
	const startEditing = ( el: Element, { sidebar = true }: { sidebar?: boolean } = {} ) => {
		if ( el.type === 'text' ) {
			setSelected( el.id );
			if ( sidebar ) {
				setSidebar( 'element' );
			}
			setEditing( { id: el.id, runs: runsIn( el, language ) } );
		}
	};
	/** The caret back in the text being edited: a menu or the command palette that has just closed gives the focus back to its own button. */
	const focusEditing = () => {
		const focus = () => ( document.querySelector( '.evcert-text--editing' ) as HTMLElement | null )?.focus();
		window.setTimeout( focus, 0 );
		window.setTimeout( focus, 120 );
	};
	const stopEditing = () => {
		const original = editing ? findEl( design.elements, editing.id ) : null;
		// The words that were typed, or none when they are blank (the text shows its placeholder again; the date of emission is the date in the site's format).
		const patch = editing && original ? editedLanguagePatch( original as TextEl, editing.runs, language, siteLocale ) : null;
		if ( editing && patch ) {
			update( editing.id, patch as Partial< Element > );
		}
		setEditing( null );
	};
	// The blocks the "/" of the text being edited offers (docs/decisions/0081): what a group can hold when the text is in one, and none when a block that goes after the text would be one too many.
	const blockItems = useMemo( () => {
		if ( ! editing ) {
			return [];
		}
		const typedBlank = editing.runs.every( ( run ) => 'text' in run && ! run.text.trim() );
		if ( flatten( design.elements ).length + 1 > MAX_ELEMENTS && ! typedBlank ) {
			return [];
		}
		const holder = parentOf( design.elements, editing.id );
		return insertItems().filter( ( item ) => ! holder || holderFor( design.elements, editing.id, create( item.type, design ) ) !== null );
	}, [ editing, design ] );
	// Another language: the words being typed are kept first, then the texts show (and are edited) in it.
	const changeLanguage = ( next: string ) => {
		if ( next === language ) {
			return;
		}
		stopEditing();
		setLanguage( next );
		const name = ( config.locales || [] ).find( ( l ) => l.locale.replace( '-', '_' ) === next )?.name || next;
		setNotice( sprintf( /* translators: %s: the name of a language. */ __( 'Editing the texts in %s.', 'events-certificates' ), name ) );
	};
	const [ title, setTitle ] = useState( '' );
	const [ status, setStatus ] = useState< 'loading' | 'saved' | 'dirty' | 'saving' | 'error' >( 'loading' );
	// A level, or a fit of the page in the visible area: the editor opens fitting the whole page.
	const [ zoomMode, setZoomMode ] = useState< ZoomMode >( 'view' );
	// The visible area of the stage without its padding (null until it is measured).
	const [ area, setArea ] = useState< { w: number; h: number } | null >( null );
	// The zoom is the level, or the scale of the fit in the area; a fit follows the area (the window, the panels that open and close).
	const zoom = useMemo( () => ( typeof zoomMode === 'number' ? zoomMode : ( area && fitScale( zoomMode, design.page, area ) ) || 1 ), [ zoomMode, area, design.page ] );
	const fit = useCallback( ( mode: FitMode ) => setZoomMode( mode ), [] );
	// Fit horizontal and Fit vertical use all the area, with no room and no shadow around the page; Fit view and the levels keep their room.
	const fullFit = zoomMode === 'horizontal' || zoomMode === 'vertical';
	// ...and no border either, as long as the page fills the area both ways; with a gap at the sides (Fit vertical of a page narrower than the
	// area) or above and below, the page keeps its shadow and its edge.
	const fillsX = fullFit && !! area && design.page.w * zoom >= area.w - 0.5;
	const fillsY = fullFit && !! area && design.page.h * zoom >= area.h - 0.5;
	const flush = fillsX && fillsY;
	const loaded = status !== 'loading';
	const svgRef = useRef< SVGSVGElement >( null );
	const wrapRef = useRef< HTMLDivElement >( null );
	const savedRef = useRef< Design | null >( null );
	const savedTitleRef = useRef( '' );
	// The roles this template applies to (Designs\ROLES_META); the default template has none.
	const [ roles, setRoles ] = useState< string[] >( [] );
	const savedRolesRef = useRef( '' );
	const selRef = useRef< SVGRectElement >( null );
	const [ anchor, setAnchor ] = useState< SVGRectElement | null >( null );
	useEffect( () => setAnchor( selRef.current ), [ selection.ids.join( ',' ), tab, zoom ] );
	// The rectangle of the selection may be drawn a render after the selection changes (the first block put in an empty template is placed once the page is measured): the toolbar follows it
	// whenever it shows up, not only when the selection changes.
	useEffect( () => {
		if ( selRef.current !== anchor ) {
			setAnchor( selRef.current );
		}
	} );

	// Load the design.
	useEffect( () => {
		apiFetch< { title: { raw: string }; content: { raw: string }; meta?: { _evcert_roles?: string[] } } >( { path: `/wp/v2/evcert-designs/${ config.design }?context=edit` } )
			.then( ( post ) => {
				let loaded = baseDesign();
				try {
					// Block markup (docs/decisions/0045).
					const parsed = isMarkup( post.content.raw ) ? ( fromFile( fromMarkup( post.content.raw, BLOCK_OPTIONS ) ) as unknown as Design ) : undefined;
					if ( parsed && Array.isArray( parsed.elements ) ) {
						loaded = parsed;
					}
				} catch ( e ) {}
				// A blank template opens with an empty Text to type in, and does not keep it when it stays empty (docs/decisions/0080).
				const read = unnamed( withRequired( readDesign( loaded ) ) );
				loaded = seedBlank( read, newText );
				savedRef.current = loaded;
				dispatch( { type: 'load', design: loaded } );
				// ...and it opens ready to type, selected, with the caret in it and the aside closed (docs/decisions/0082).
				if ( loaded !== read ) {
					setSelected( loaded.elements[ 0 ].id );
					setEditing( { id: loaded.elements[ 0 ].id, runs: [] } );
				}
				savedTitleRef.current = post.title.raw;
				const loadedRoles = post.meta?._evcert_roles || [];
				savedRolesRef.current = loadedRoles.join( ',' );
				setRoles( loadedRoles );
				setTitle( post.title.raw );
				setStatus( 'saved' );
			} )
			.catch( () => setStatus( 'error' ) );
	}, [ config.design ] );

	// Unsaved: the design or its name differ from what was saved.
	useEffect( () => {
		if ( status !== 'loading' && status !== 'saving' ) {
			setStatus( stored === savedRef.current && title === savedTitleRef.current && roles.join( ',' ) === savedRolesRef.current ? 'saved' : 'dirty' );
		}
	}, [ stored, title, roles ] );

	/**
	 * Zooms to a level keeping the point under the pointer (or the stage's
	 * centre) where it is, like vector apps.
	 */
	const zoomTo = ( next: number, at?: { clientX: number; clientY: number } ) => {
		const wrap = wrapRef.current;
		const svg = svgRef.current;
		const z = Math.max( ZOOM_MIN, Math.min( ZOOM_MAX, next ) );
		if ( ! wrap || ! svg ) {
			setZoomMode( z );
			return;
		}
		const stage = wrap.getBoundingClientRect();
		const rect = svg.getBoundingClientRect();
		const px = at ? at.clientX : stage.left + stage.width / 2;
		const py = at ? at.clientY : stage.top + stage.height / 2;
		// The page point under (px, py), to put back there after the zoom.
		const ux = ( px - rect.left ) / zoom;
		const uy = ( py - rect.top ) / zoom;
		setZoomMode( z );
		requestAnimationFrame( () => {
			const after = svg.getBoundingClientRect();
			wrap.scrollLeft += after.left + ux * z - px;
			wrap.scrollTop += after.top + uy * z - py;
		} );
	};
	const zoomRef = useRef( zoomTo );
	zoomRef.current = zoomTo;

	// Cmd/Ctrl + wheel and trackpad pinch (a wheel with ctrlKey) zoom around the pointer.
	useEffect( () => {
		const wrap = wrapRef.current;
		if ( ! wrap ) {
			return;
		}
		const onWheel = ( event: WheelEvent ) => {
			if ( ! event.ctrlKey && ! event.metaKey ) {
				return;
			}
			event.preventDefault();
			zoomRef.current( zoomLevel.current * Math.exp( -event.deltaY * ( event.ctrlKey && ! event.metaKey ? 0.01 : 0.002 ) ), event );
		};
		wrap.addEventListener( 'wheel', onWheel, { passive: false } );
		return () => wrap.removeEventListener( 'wheel', onWheel );
	}, [ loaded ] );
	const zoomLevel = useRef( zoom );
	zoomLevel.current = zoom;
	// The visible area of the stage, without its padding (CSS has it, 24px): a fit follows it, so the window, and the panels that open and
	// close, refit the page without anything listening for them.
	useEffect( () => {
		const wrap = wrapRef.current;
		if ( ! wrap ) {
			return;
		}
		const measure = () => {
			const style = getComputedStyle( wrap );
			const w = wrap.clientWidth - parseFloat( style.paddingLeft ) - parseFloat( style.paddingRight );
			const h = wrap.clientHeight - parseFloat( style.paddingTop ) - parseFloat( style.paddingBottom );
			setArea( ( prev ) => ( prev && Math.abs( prev.w - w ) < 1 && Math.abs( prev.h - h ) < 1 ? prev : { w, h } ) );
		};
		measure();
		const observer = new ResizeObserver( measure );
		observer.observe( wrap );
		return () => observer.disconnect();
	}, [ loaded, fullFit ] );
	// Entering a fit shows the page from its top, centred; the area changing inside a fit keeps the same part of the page in view.
	const zoomSeen = useRef< { zoom: number; mode: ZoomMode } | null >( null );
	useLayoutEffect( () => {
		const wrap = wrapRef.current;
		const prev = zoomSeen.current;
		zoomSeen.current = { zoom, mode: zoomMode };
		if ( ! wrap || ! isFit( zoomMode ) ) {
			return;
		}
		if ( ! prev || prev.mode !== zoomMode ) {
			wrap.scrollTop = 0;
			wrap.scrollLeft = ( wrap.scrollWidth - wrap.clientWidth ) / 2;
		} else if ( prev.zoom !== zoom ) {
			wrap.scrollTop *= zoom / prev.zoom;
			wrap.scrollLeft *= zoom / prev.zoom;
		}
	}, [ zoom, zoomMode ] );

	// Space + drag pans the view (the hand tool).
	const [ panning, setPanning ] = useState( false );
	const panRef = useRef< { x: number; y: number; left: number; top: number } | null >( null );
	useEffect( () => {
		const typing = ( t: EventTarget | null ) => !! t && ( ( t as HTMLElement ).isContentEditable || [ 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON' ].includes( ( t as HTMLElement ).tagName ) );
		const down = ( event: KeyboardEvent ) => {
			if ( event.code === 'Space' && ! typing( event.target ) ) {
				event.preventDefault();
				setPanning( true );
			}
		};
		const up = ( event: KeyboardEvent ) => event.code === 'Space' && setPanning( false );
		window.addEventListener( 'keydown', down );
		window.addEventListener( 'keyup', up );
		return () => {
			window.removeEventListener( 'keydown', down );
			window.removeEventListener( 'keyup', up );
		};
	}, [] );


	const commit = ( next: Design ) => dispatch( { type: 'commit', design: fromSide( stored, fromView( toSide( stored, side ), next, view ), side ) } );
	/** Shows a sheet; the declaration page starts from the standard one the first time. */
	const showSide = ( next: Side ) => {
		if ( next === 'back' && ! stored.back ) {
			dispatch( { type: 'commit', design: { ...stored, back: { elements: baseBack( stored ) } } } );
		}
		setSelected( null );
		setSide( next );
	};
	const replaceDesign = ( next: Design ) => dispatch( { type: 'commit', design: next } );
	/** A design that has nothing on it gets an empty Text to type in (Clear, an import of a blank template), as a blank template opens (docs/decisions/0080, 0082). */
	const replaceWithSeed = ( next: Design ) => {
		const seeded = seedBlank( next, newText );
		replaceDesign( seeded );
		if ( seeded !== next ) {
			setSelected( seeded.elements[ 0 ].id );
			setEditing( { id: seeded.elements[ 0 ].id, runs: [] } );
			focusEditing();
		}
	};
	/** An element moved by dx, dy (an anchored one by its anchors, to the size of its group when it is in one). */
	// `from` is the element that is placed now (a copy is moved from the place of the one it copies): its box, and the group it is in, are looked up by its id.
	const shift = ( e: Element, dx: number, dy: number, from: Element = e ): Element => {
		const holder = parentOf( resolvedShown.elements, from.id );
		const at = findEl( resolvedShown.elements, from.id ) as Element | undefined;
		return e.layout && at ? placed( e, box( moved( at, dx, dy ) ), ( holder ? innerPage( holder ) : design.page ) as never ) : moved( e, dx, dy );
	};
	// The Fill and the Stroke last set on a rectangle or an ellipse: the next one starts with them (only while the editor is open).
	const paintRef = useRef< Paint >( { fill: '#000000', stroke: '' } );
	const update = ( id: string, patch: Partial< Element > ) => {
		const changed = findEl( design.elements, id );
		// A group that changes how it places what is in it (free, row, stack, grid): they keep the size they have, and start from the place they have.
		if ( changed && isGroup( changed ) && 'arrange' in patch && ( patch as Partial< GroupEl > ).arrange !== changed.arrange ) {
			// A group is a Group, a Row, a Stack or a Grid by its layout: the name it had by default goes, and one the owner wrote stays.
			patch = { ...patch, ...withLayout( changed, ( patch as Partial< GroupEl > ).arrange, stockName ) } as Partial< Element >;
			const now = findEl( resolvedShown.elements, id ) as GroupEl | undefined;
			if ( now && ( now.children || [] ).length ) {
				patch = { ...patch, children: bakeChildren( ( changed as GroupEl ).children || [], now.children ) } as Partial< Element >;
			}
		}
		if ( changed && ( changed.type === 'rect' || changed.type === 'ellipse' ) ) {
			const { fill, stroke } = patch as Partial< Paint >;
			paintRef.current = { fill: fill ?? paintRef.current.fill, stroke: stroke ?? paintRef.current.stroke };
		}
		const holder = parentOf( resolvedShown.elements, id );
		commit( { ...design, elements: mapEl( design.elements, id, ( el ) => reanchorGroup( el, { ...el, ...patch } as Element, ( holder ? innerPage( holder ) : design.page ) as never ) ) } );
	};
	const current = ( findEl( resolvedShown.elements, selected ) as Placed | undefined ) || null;
	const currentStored = findEl( design.elements, selected ) || null;
	// The group the selected element is in (resolved): in a row, a stack or a grid its place is not the element's to say.
	const currentHolder = current ? parentOf( resolvedShown.elements, current.id ) : null;
	/** Several elements deleted at once (one undo): what must stay (the code of authenticity…) is left, and stays selected. */
	// The lock dialog (the blocks it is for): opened from the Options of the toolbar and of the List.
	const [ locking, setLocking ] = useState< string[] | null >( null );
	// The rename dialog (the block it is for).
	const [ renaming, setRenaming ] = useState< string | null >( null );
	// The template's own Rename dialog (the card's Actions menu and the palette open it).
	const [ renamingTemplate, setRenamingTemplate ] = useState( false );
	const renameOpener = useRef< HTMLElement | null >( null );
	const removeMany = ( ids: string[] ) => {
		const out = removeEls( design.elements, ids, ( el ) => isRequired( el, flatten( design.elements ) ) || isRemoveLocked( el ) );
		if ( out.kept.length ) {
			setNotice( _n( 'Kept: it has to be on every certificate.', 'Kept: they have to be on every certificate.', out.kept.length, 'events-certificates' ) );
		}
		if ( out.list === design.elements ) {
			return;
		}
		// As the post editor: what is left selected is what had to stay; when all went, the block before the first deleted one (the one above it in the List) is selected.
		const order = flatten( design.elements ).map( ( el ) => el.id );
		const gone = ids.filter( ( id ) => ! out.kept.includes( id ) && order.includes( id ) );
		const first = gone.length ? Math.min( ...gone.map( ( id ) => order.indexOf( id ) ) ) : -1;
		const before = order.slice( 0, Math.max( first, 0 ) ).reverse().find( ( id ) => ! gone.includes( id ) );
		// What is left when nothing is: one empty Text, as the post editor leaves an empty paragraph (docs/decisions/0082), in the same commit so one undo brings back what was deleted.
		const left = afterRemove( design, { ...design, elements: out.list }, newText );
		commit( left.design );
		if ( left.seeded ) {
			setEditing( { id: left.seeded, runs: [] } );
			setSelected( left.seeded );
			focusEditing();
			return;
		}
		selectIds( out.kept.length ? out.kept : before ? [ before ] : [] );
	};
	const remove = ( id: string ) => removeMany( [ id ] );
	/** The last paste: the same copy pasted again is moved a little more each time, so the copies do not hide each other. */
	const pasted = useRef< { key: string; n: number } >( { key: '', n: 0 } );
	/**
	 * Copy or cut: what is selected goes on the clipboard as elements (to paste here or in another template) and as the block markup of the layers, in the html and in the plain text, as
	 * the post editor does (a text editor gets the blocks). The words of a text are copied by selecting them in the text, in its editing mode.
	 */
	const toClipboard = ( data: DataTransfer, cut: boolean ): boolean => {
		const payload = copyPayload( design.elements, design.page, selection.ids, design );
		if ( ! payload.elements.length ) {
			return false;
		}
		data.setData( CLIPBOARD_TYPE, JSON.stringify( { ...payload, cut } as ClipboardPayload ) );
		const markup = copyMarkup( payload.elements );
		data.setData( 'text/html', markup );
		data.setData( 'text/plain', markup );
		pasted.current = { key: '', n: 0 };
		if ( cut ) {
			removeMany( selection.ids );
		}
		return true;
	};
	/** What a paste brings: our own elements, the blocks of a certificate (as the layers copy them), or plain text, which is a new text. */
	const fromClipboard = ( data: DataTransfer ): { els: Element[]; key: string; cut: boolean } | null => {
		const own = data.getData( CLIPBOARD_TYPE );
		if ( own ) {
			try {
				const payload = JSON.parse( own ) as ClipboardPayload;
				if ( payload.version === 1 && Array.isArray( payload.elements ) && payload.elements.length ) {
					return { els: adoptColors( payload.elements, payload.source || { colors: {}, palette: [] }, design ), key: payload.elements.map( ( el ) => el.id ).join( ',' ), cut: !! payload.cut };
				}
			} catch ( e ) {
				// Not ours: read what else it holds.
			}
		}
		const markup = blockMarkupOf( data.getData( 'text/html' ), data.getData( 'text/plain' ) );
		const els = markup ? elementsOfMarkup( markup ) : null;
		if ( els ) {
			// With no source theme, a color of a theme the other template lacks stays a reference and is drawn as the fallback.
			return { els: adoptColors( els, { colors: {}, palette: [] }, design ), key: markup, cut: false };
		}
		const text = data.getData( 'text/plain' );
		if ( text.trim() ) {
			const el = create( 'text', design, paintRef.current ) as TextEl;
			return { els: [ { ...el, runs: runsFromText( text, FIELD_KEYS ) as Run[] } as Element ], key: '', cut: false };
		}
		return null;
	};
	const pasteFromClipboard = ( data: DataTransfer ): boolean => {
		const got = fromClipboard( data );
		if ( ! got ) {
			return false;
		}
		const same = got.key !== '' && pasted.current.key === got.key;
		const n = same ? pasted.current.n + 1 : got.cut ? 0 : 1;
		pasted.current = { key: got.key, n };
		const out = pasteEls( design.elements, design.page, got.els, { selected: selection.ids, offset: n * 10, max: MAX_ELEMENTS } );
		if ( ! out ) {
			setNotice( __( 'There is no room for more blocks.', 'events-certificates' ) );
			return true;
		}
		if ( out.ids.length ) {
			commit( { ...design, elements: out.list } );
			selectIds( out.ids );
		}
		return true;
	};
	/** Several elements copied at once, each after the last that was selected of its list; the copies are selected. */
	const duplicateMany = ( ids: string[] ) => {
		const out = duplicateEls( design.elements, ids, shift, MAX_ELEMENTS );
		if ( ! out.ids.length ) {
			return;
		}
		commit( { ...design, elements: out.list } );
		selectIds( out.ids );
	};
	const duplicate = ( id: string ) => duplicateMany( [ id ] );
	const reorder = ( id: string, to: 'up' | 'down' | 'top' | 'bottom' ) => commit( { ...design, elements: reorderEl( design.elements, id, to ) } );
	// The same for several at once: each list keeps their order; lock and hide are on for all, or off when all had it.
	const reorderMany = ( ids: string[], to: 'up' | 'down' | 'top' | 'bottom' ) => commit( { ...design, elements: reorderEls( design.elements, ids, to ) } );
	/** Several elements aligned to a side of the box they make together (one undo). What is locked, or placed by a row, a stack or a grid, stays where it is. */
	const alignMany = ( ids: string[], side: AlignSide ) =>
		commit( { ...design, elements: alignEls( design.elements, design.page, ids, side, ( e, x, y ) => shift( e, x, y ), ( el ) => ! isMoveLocked( el ) && ! parentOf( resolvedShown.elements, el.id )?.arrange ) } );
	// Hide and Show open the dialog (the core's does): where a block is hidden is a choice, in the editor, in the published content, or in both (docs/decisions/0078).
	const [ hiding, setHiding ] = useState< string[] | null >( null );
	const toggleMany = ( ids: string[], _key?: 'hidden' ) => setHiding( ids );
	/** A new Text right before or after a block (Add before, Add after), in the list the block is in; it is the selected block. */
	const addBeside = ( id: string, where: 'before' | 'after' ) => {
		const holder = parentOf( design.elements, id );
		const box = holder ? ( findEl( resolvedShown.elements, holder.id ) as GroupEl | undefined ) : undefined;
		const el = create( 'text', box ? { ...design, page: { ...design.page, w: box.w, h: box.h, safe: 0 } } : design, paintRef.current, whereOf( holder ) );
		commit( { ...design, elements: insertBeside( design.elements, id, el, where ) } );
		setSelected( el.id );
		setSidebar( 'element' );
		setPanel( null );
		// A new text opens ready to type (docs/decisions/0082).
		startEditing( el );
		focusEditing();
	};
	/**
	 * A block chosen from the "/" list of a text being edited (docs/decisions/0081): it takes the place of the text when that has no words in any language and has not to stay, as the post
	 * editor's takes the place of an empty paragraph; otherwise the words typed are kept and the block goes right after the text. One commit, so one undo.
	 */
	const chooseBlockInText = ( id: string, type: Insertable, runs: Run[] ) => {
		const original = findEl( design.elements, id ) as TextEl | undefined;
		if ( ! original ) {
			return;
		}
		const holder = parentOf( design.elements, id );
		const box = holder ? ( findEl( resolvedShown.elements, holder.id ) as GroupEl | undefined ) : undefined;
		const el = create( type, box ? { ...design, page: { ...design.page, w: box.w, h: box.h, safe: 0 } } : design, paintRef.current, whereOf( holder ) );
		const outcome = slashOutcome( { blankEverywhere: blankEverywhere( original, runs, language, siteLocale ), required: isRequired( original, flatten( design.elements ) ), removeLocked: isRemoveLocked( original ) } );
		let elements: Element[];
		if ( outcome === 'replace' ) {
			elements = mapEl( design.elements, id, () => el );
		} else {
			const patch = editedLanguagePatch( original, runs, language, siteLocale );
			elements = insertBeside( patch ? mapEl( design.elements, id, ( old ) => ( { ...old, ...patch } as Element ) ) : design.elements, id, el, 'after' );
		}
		commit( { ...design, elements } );
		setEditing( null );
		setSelected( el.id );
		setSidebar( 'element' );
		setPanel( null );
		// A group asks which layout it is; a text goes on being typed in.
		setChoosing( el.type === 'group' ? el.id : null );
		if ( el.type === 'text' ) {
			startEditing( el );
		}
	};
	const insert = ( type: Insertable ) => {
		let el = create( type, design, paintRef.current );
		// With a group selected (or an element that is in one) the new element goes in that group, at the end of its own list (the front of what is in it), at its center.
		const holder = holderFor( design.elements, selected, el );
		const box = holder ? ( findEl( resolvedShown.elements, holder.id ) as GroupEl | undefined ) : undefined;
		if ( holder && box ) {
			el = create( type, { ...design, page: { ...design.page, w: box.w, h: box.h, safe: 0 } }, paintRef.current, whereOf( holder ) );
		}
		commit( { ...design, elements: holder && box ? insertInto( design.elements, holder.id, el ) : [ ...design.elements, el ] } );
		setSelected( el.id );
		// A group asks which layout it is (Group, Row, Stack, Grid) before anything is put in it.
		setChoosing( el.type === 'group' ? el.id : null );
		setSidebar( 'element' );
		setPanel( null );
		// A new text opens ready to type (not the date of emission: its empty value is the date in the site's format).
		if ( opensInEdit( el, language ) ) {
			startEditing( el );
			focusEditing();
		}
	};
	/**
	 * The selected elements (one or more of one list) put in a group, as big as they are together and in their place: free, or as a row, a stack or a grid (the
	 * group's layout chosen with the toolbar of the selection; a group of one element asks for it). In a row, a stack or a grid each keeps the size it has.
	 */
	const group = ( ids: string[], arrange?: GroupEl[ 'arrange' ] ) => {
		// The group that holds a selection is free and has no layout: it is placed where the selection is (groupEls), not at the center.
		const made = create( 'group', design, undefined, { bare: true } ) as GroupEl;
		// A text being typed in is grouped with the words typed so far, in the same commit (one undo), and its editing ends.
		const typing = editing && ids.includes( editing.id ) ? findEl( design.elements, editing.id ) : null;
		const patch = typing ? editedLanguagePatch( typing as TextEl, editing!.runs, language, siteLocale ) : null;
		const source = patch && typing ? mapEl( design.elements, typing.id, ( old ) => ( { ...old, ...patch } as Element ) ) : design.elements;
		const next = groupEls( source, design.page, ids, made );
		if ( ! next ) {
			return;
		}
		let elements = next;
		if ( arrange ) {
			const placed = findEl( resolveTree( next, design.page ), made.id ) as GroupEl | undefined;
			elements = mapEl( next, made.id, ( g ) => ( { ...g, arrange, children: bakeChildren( ( g as GroupEl ).children || [], placed?.children || [] ) } as Element ) );
		}
		commit( { ...design, elements } );
		if ( typing ) {
			setEditing( null );
		}
		setSelected( made.id );
		// Asked for a layout already (the selection's toolbar) or not (one element: the group asks).
		setChoosing( ids.length === 1 && ! arrange ? made.id : null );
		setSidebar( 'element' );
	};
	/** A group undone: what is in it goes to its place in the list, each where it is on the page. */
	const ungroup = ( id: string ) => {
		const next = ungroupEl( design.elements, design.page, id );
		if ( next === design.elements ) {
			return;
		}
		commit( { ...design, elements: next } );
		setSelected( null );
	};

	const save = async () => {
		setStatus( 'saving' );
		try {
			await apiFetch( { path: `/wp/v2/evcert-designs/${ config.design }`, method: 'POST', data: { title, content: toMarkup( toFile( toStored( withoutLoneDefault( stored ) ) ) as never, BLOCK_OPTIONS ), ...( config.isDefault ? {} : { meta: { _evcert_roles: roles } } ) } } );
			savedRef.current = stored;
			savedTitleRef.current = title;
			savedRolesRef.current = roles.join( ',' );
			setStatus( 'saved' );
		} catch ( e ) {
			setStatus( 'error' );
		}
	};

	/** The design as a file of blocks (the markup a template is kept as, docs/decisions/0045). */
	const exportBlocks = () => {
		const blob = new Blob( [ toMarkup( toFile( toStored( withoutLoneDefault( stored ) ) ) as never, BLOCK_OPTIONS ) ], { type: 'text/html' } );
		const a = document.createElement( 'a' );
		a.href = URL.createObjectURL( blob );
		// certificate.<slug of the title>.html, the slug as WordPress makes it (no accents, lower case, dashes).
		a.download = `certificate.${ cleanForSlug( title ) || 'untitled' }.html`;
		a.click();
		URL.revokeObjectURL( a.href );
	};
	/** The saved template with the pictures and installed fonts it uses, as a ZIP (the server makes it: the files are on the server). */
	const exportZip = () => {
		if ( config.exportZip ) {
			window.location.href = config.exportZip.url;
		}
	};
	/** Replaces the whole design with an imported one, back on the print page with nothing selected. */
	const applyImport = ( { design: imported, title: importedTitle }: Imported ) => {
		if ( editing ) {
			setEditing( null );
		}
		setDrawing( null );
		setSelected( null );
		setView( { device: 'page', orientation: view.orientation } );
		replaceWithSeed( unnamed( withRequired( readDesign( { ...baseDesign(), ...imported } as Design ) ) ) );
		if ( importedTitle ) {
			setTitle( importedTitle );
		}
		setNotice( __( 'Design imported. Save to keep it.', 'events-certificates' ) );
	};
	/** An image picked for an element: keeps the element's width and, unless it covers, the image's ratio. */
	const pickImage = ( id: string, picked: Picked ) => {
		const el = findEl( design.elements, id );
		if ( ! el || el.type !== 'image' ) {
			return;
		}
		let next: Element = { ...el, src: picked.src, attachment: picked.attachment, alt: picked.alt ?? el.alt };
		if ( picked.width && picked.height && ( ! el.ratio || el.ratio === 'auto' ) ) {
			const b = box( resolve( el, design.page ) );
			next = placed( next, { ...b, h: Math.round( ( b.w * picked.height ) / picked.width * 100 ) / 100 }, design.page );
		}
		commit( { ...design, elements: mapEl( design.elements, id, () => next ) } );
	};
	const setBox = ( id: string, b: Box ) => {
		const holder = parentOf( resolvedShown.elements, id );
		commit( { ...design, elements: mapEl( design.elements, id, ( e ) => reanchorGroup( e, placed( e, b, ( holder ? innerPage( holder ) : design.page ) as never ), ( holder ? innerPage( holder ) : design.page ) as never ) ) } );
	};

	// Copy, cut and paste of the selection (in a text field the text editor has its own: ADR 0054; in the layers the core's do the same with the same blocks).
	useEffect( () => {
		const mine = ( event: ClipboardEvent ) => {
			const target = event.target as HTMLElement | null;
			return ! event.defaultPrevented && !! target && ! target.closest?.( 'input, textarea, [contenteditable="true"], .block-editor-list-view' );
		};
		const onCopy = ( event: ClipboardEvent ) => {
			// Text the user selected (the sidebar, a notice) is copied as the text it is; the elements are copied when they are what is selected.
			const hasTextSelection = !! window.getSelection()?.toString().trim();
			if ( mine( event ) && copyIsOfElements( { selected: selection.ids.length, editable: false, hasTextSelection, defaultPrevented: false } ) && event.clipboardData && toClipboard( event.clipboardData, event.type === 'cut' ) ) {
				event.preventDefault();
			}
		};
		const onPaste = ( event: ClipboardEvent ) => {
			if ( mine( event ) && event.clipboardData && pasteFromClipboard( event.clipboardData ) ) {
				event.preventDefault();
			}
		};
		document.addEventListener( 'copy', onCopy );
		document.addEventListener( 'cut', onCopy );
		document.addEventListener( 'paste', onPaste );
		return () => {
			document.removeEventListener( 'copy', onCopy );
			document.removeEventListener( 'cut', onCopy );
			document.removeEventListener( 'paste', onPaste );
		};
	} );

	// Keyboard: arrows nudge, Delete removes, Cmd/Ctrl+Z/Shift+Z/D/S.
	useEffect( () => {
		const onKey = ( event: KeyboardEvent ) => {
			// What the layers (or anything else) already did with the key is theirs: Cmd+Shift+D there duplicates once.
			if ( event.defaultPrevented ) {
				return;
			}
			// The settings (Shift + Cmd/Ctrl + comma) and the List (Ctrl + Option + O, Shift + Alt + O outside a Mac) open and close wherever the focus is, as the core's toggle-sidebar and toggle-list-view do.
			const header = headerKey( event, MAC );
			if ( header === 'toggle-settings' ) {
				event.preventDefault();
				setSidebar( sidebarTab ? null : current ? 'element' : 'design' );
				return;
			}
			if ( header === 'toggle-list' ) {
				event.preventDefault();
				setPanel( panel === 'layers' ? null : 'layers' );
				return;
			}
			const target = event.target as HTMLElement;
			if ( target && ( target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable ) ) {
				// Cmd+G groups the text being typed in too (the browser's "find next" is not wanted there).
				if ( target.closest?.( '.evcert-text--editing' ) && selected && blockKey( event, MAC ) === 'group' ) {
					event.preventDefault();
					group( [ selected ] );
				}
				return;
			}
			const mod = event.metaKey || event.ctrlKey;
			const blockAction = blockKey( event, MAC );
			// Zoom: Cmd/Ctrl + / - / 0 (fit) / 1 (100%), instead of the browser's page zoom.
			if ( mod && ( event.key === '=' || event.key === '+' ) ) {
				event.preventDefault();
				zoomTo( zoom * 1.25 );
				return;
			}
			if ( mod && event.key === '-' ) {
				event.preventDefault();
				zoomTo( zoom / 1.25 );
				return;
			}
			if ( mod && event.key === '0' ) {
				event.preventDefault();
				fit( 'view' );
				return;
			}
			if ( mod && event.key === '1' ) {
				event.preventDefault();
				zoomTo( 1 );
				return;
			}
			if ( header === 'undo' || header === 'redo' ) {
				event.preventDefault();
				dispatch( { type: header } );
			} else if ( header === 'save' ) {
				event.preventDefault();
				save();
			} else if ( blockAction === 'group' && ( selected || selectedMany.length ) ) {
				event.preventDefault();
				group( selectedMany.length > 1 ? selectedMany : [ selected as string ] );
			} else if ( blockAction === 'ungroup' && selected ) {
				event.preventDefault();
				const el = findEl( design.elements, selected );
				if ( el && isGroup( el ) ) {
					ungroup( el.id );
				}
			} else if ( blockAction === 'duplicate' && selection.ids.length ) {
				event.preventDefault();
				duplicateMany( selection.ids );
			} else if ( blockAction === 'remove' && selection.ids.length ) {
				event.preventDefault();
				removeMany( selection.ids );
			} else if ( mod && event.key.toLowerCase() === 'a' && ! editing ) {
				event.preventDefault();
				selectIds( selectAllIds( design.elements, selection.ids ) );
			} else if ( ( event.key === 'Delete' || event.key === 'Backspace' ) && selection.ids.length ) {
				event.preventDefault();
				removeMany( selection.ids );
			} else if ( event.key === 'Enter' && selected && ! editing ) {
				const el = findEl( design.elements, selected );
				if ( el && el.type === 'text' ) {
					event.preventDefault();
					startEditing( el );
				}
			} else if ( event.key === 'Escape' ) {
				// Several become the first, one goes up to its group, then nothing.
				selectIds( escapeIds( design.elements, selection.ids ) );
				setPanel( null );
			} else if ( selection.ids.length && event.key.startsWith( 'Arrow' ) ) {
				event.preventDefault();
				const step = event.shiftKey ? 10 : 1;
				const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
				const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
				// What is locked, or placed by a row, a stack or a grid, does not move by hand.
				const movable = ( el: Element ) => ! isMoveLocked( el ) && ! parentOf( resolvedShown.elements, el.id )?.arrange;
				if ( ( dx || dy ) && selection.ids.some( ( id ) => { const el = findEl( design.elements, id ); return !! el && movable( el ); } ) ) {
					commit( { ...design, elements: nudgeEls( design.elements, selection.ids, dx, dy, ( e, x, y ) => shift( e, x, y ), movable ) } );
				}
			}
		};
		// The shortcuts the List (the core's) takes for its own and does nothing with here (Hide, Add before, Add after) or that open a dialog (Rename): taken before it sees them.
		const onKeyFirst = ( event: KeyboardEvent ) => {
			const action = blockKey( event, MAC );
			if ( ! action || ! [ 'toggle-visibility', 'insert-before', 'insert-after', 'rename' ].includes( action ) || ! selection.ids.length ) {
				return;
			}
			const target = event.target as HTMLElement;
			if ( target && ( target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable ) ) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			if ( action === 'toggle-visibility' ) {
				toggleMany( selection.ids, 'hidden' );
			} else if ( selection.ids.length === 1 && action === 'rename' ) {
				setRenaming( selection.ids[ 0 ] );
			} else if ( selection.ids.length === 1 ) {
				addBeside( selection.ids[ 0 ], action === 'insert-before' ? 'before' : 'after' );
			}
		};
		window.addEventListener( 'keydown', onKeyFirst, true );
		window.addEventListener( 'keydown', onKey );
		return () => {
			window.removeEventListener( 'keydown', onKeyFirst, true );
			window.removeEventListener( 'keydown', onKey );
		};
	} );

	const { w, h, safe } = shown.page;
	const bg = pageColor( shown, mode );
	const textEls = useMemo( () => flatten( shown.elements ).filter( ( el ) => el.type === 'text' ), [ shown ] );

	/**
	 * Opens the certificate page with the design as it is now (unsaved changes
	 * included) and the preview data. The tab opens first, so browsers don't
	 * block it, then goes to the address once the design is stored.
	 */
	const preview = () => {
		if ( opening ) {
			return;
		}
		setOpening( true );
		const tab = window.open( '', '_blank' );
		apiFetch< { url: string } >( { path: '/evcert/v1/preview', method: 'POST', data: { design: toStored( withoutLoneDefault( stored ) ), role: roles[ 0 ] || '', locale: language } } )
			.then( ( { url } ) => {
				if ( tab ) {
					tab.location.href = url;
				} else {
					window.open( url, '_blank' );
				}
			} )
			.catch( () => {
				tab?.close();
				setNotice( __( 'Couldn’t open the preview.', 'events-certificates' ) );
			} )
			.finally( () => setOpening( false ) );
	};

	const layerName = ( el: Element ) => ( el.type === 'group' ? groupLabel( el, stockName ) : stockName( el.name || '' ) || el.type );

	const sidebarTab = current ? sidebar : sidebar === 'element' ? 'design' : sidebar;

	// The command palette (the bar at the top opens it): the editor's actions, the ones that do not apply left out ('root': listed as suggestions).
	const selectedEl = selected ? findEl( design.elements, selected ) : undefined;
	// The commands of the palette: which exist and when they can be used is commands.ts (a pure list, tested); what each does is here.
	const icons: Record< string, JSX.Element > = { pencil, check, undo: undoIcon, redo: redoIcon, plus, listView, drawerRight, pages, external, seen, globe, copy, trash, group: groupIcon, lock: lockIcon, arrowUp, arrowDown, alignCenter, download, upload, chevronLeft, 'align-left': alignEdge.left, 'align-center': alignEdge.centerH, 'align-right': alignEdge.right, 'align-top': alignEdge.top, 'align-middle': alignEdge.middleV, 'align-bottom': alignEdge.bottom };
	const urls: Record< 'templates' | 'certificates' | 'events' | 'quick' | 'settings', string | undefined > = { templates: config.exitUrl, certificates: config.urls?.certificates, events: config.urls?.events, quick: config.urls?.quick, settings: config.urls?.settings };
	// Where the focus goes once the palette has closed (it returns the focus to the button that opened it): into the panel the command opened, else to the canvas, as the post editor does
	// (its "Open List View" focuses the list, a block command the block). A command that opens a dialog or leaves the page keeps its own.
	const focusAfter = ( action: CommandAction ): string[] | null => {
		switch ( action.do ) {
			case 'open-inserter': return [ '.evcert-inserter input' ];
			// The list's first row (as the core's List View does), the panel's close button when the list is empty; never the List tab.
			case 'toggle-list': return panel === 'layers' ? [ '.evcert-stage' ] : [ '.evcert-layers-panel [role="row"] a, .evcert-layers-panel [role="row"] button', '.evcert-left-panel .evcert-sidebar-close' ];
			case 'toggle-settings': return sidebarTab ? [ '.evcert-stage' ] : [ '#evcert-settings [role="tab"][aria-selected="true"]', '#evcert-settings button' ];
			case 'tab-design': case 'tab-block': return [ '#evcert-settings [role="tab"][aria-selected="true"]', '#evcert-settings button' ];
			case 'preview': case 'export': case 'export-zip': case 'import': case 'restore': case 'go': return null;
			default: return [ '.evcert-stage' ];
		}
	};
	const runAction = ( action: CommandAction ) => {
		const ids = selection.ids;
		const next = focusAfter( action );
		if ( next ) {
			window.setTimeout( () => ( next.map( ( selector ) => document.querySelector( selector ) ).find( Boolean ) as HTMLElement | undefined )?.focus(), 120 );
		}
		switch ( action.do ) {
			case 'save': save(); break;
			case 'undo': dispatch( { type: 'undo' } ); break;
			case 'redo': dispatch( { type: 'redo' } ); break;
			case 'open-inserter': setPanel( 'insert' ); break;
			case 'insert': insert( action.type ); break;
			case 'toggle-list': setPanel( panel === 'layers' ? null : 'layers' ); break;
			case 'toggle-settings': setSidebar( sidebarTab ? null : current ? 'element' : 'design' ); break;
			case 'tab-design': setSidebar( 'design' ); break;
			case 'tab-block': if ( current ) { setSidebar( 'element' ); } break;
			case 'toggle-side': showSide( side === 'back' ? 'front' : 'back' ); break;
			case 'preview': preview(); break;
			case 'toggle-dark': setMode( mode === 'light' ? 'dark' : 'light' ); break;
			case 'language': changeLanguage( action.language ); break;
			case 'fit': fit( action.mode ); break;
			case 'zoom-in': zoomTo( zoom * 1.25 ); break;
			case 'zoom-out': zoomTo( zoom / 1.25 ); break;
			case 'zoom-100': zoomTo( 1 ); break;
			case 'select-all': selectIds( selectAllIds( design.elements, selection.ids ) ); break;
			case 'duplicate': duplicateMany( ids ); break;
			case 'delete': removeMany( ids ); break;
			case 'group': group( ids ); break;
			case 'ungroup': if ( selected ) { ungroup( selected ); } break;
			case 'toggle-lock': setLocking( ids ); break;
			case 'toggle-hide': toggleMany( ids, 'hidden' ); break;
			case 'order': reorderMany( ids, action.to ); break;
			case 'rename': if ( ids.length === 1 ) { setRenaming( ids[ 0 ] ); } break;
			case 'rename-template': setRenamingTemplate( true ); break;
			case 'add-beside': if ( ids.length === 1 ) { addBeside( ids[ 0 ], action.where ); } break;
			case 'align': alignMany( ids, action.side ); break;
			case 'export': exportBlocks(); break;
			case 'export-zip': exportZip(); break;
			case 'import': setImporting( true ); break;
			case 'clear': replaceWithSeed( blankDesign() ); break;
			case 'restore': setRestoring( true ); break;
			case 'go': { const url = urls[ action.where ]; if ( url ) { window.location.href = url; } break; }
		}
	};
	const picked = selection.ids.map( ( id ) => findEl( design.elements, id ) ).filter( Boolean ) as Element[];
	useCommands(
		editorCommands( {
			status,
			canUndo: !! history.past.length,
			canRedo: !! history.future.length,
			panel,
			settingsOpen: !! sidebarTab,
			side,
			declaration: declarationEnabled() || side === 'back',
			darkEnabled: darkEnabled(),
			dark: mode === 'dark',
			languages: languageChoices( config.locales || [], siteLocale ),
			language,
			selection: {
				ids: selection.ids,
				allLocked: picked.length > 0 && picked.every( ( el ) => isLocked( el ) ),
				allHidden: picked.length > 0 && picked.every( ( el ) => hiddenAnywhere( el ) ),
				oneGroup: picked.length === 1 && isGroup( picked[ 0 ] ),
				canDelete: picked.some( ( el ) => ! isRequired( el, flatten( design.elements ) ) ),
			},
			elementCount: design.elements.length,
			hasFiles: !! config.exportZip,
			hasUrl: { templates: !! urls.templates, certificates: !! urls.certificates, events: !! urls.events, quick: !! urls.quick, settings: !! urls.settings },
		} ).map( ( cmd ) => ( { name: cmd.name, label: cmd.label, icon: icons[ cmd.icon ], category: 'command' as const, context: 'root', disabled: cmd.disabled, callback: ( { close }: { close: () => void } ) => { close(); runAction( cmd.action ); } } ) )
	);

	return (
		<div className={ `evcert-editor is-${ mode }${ sidebarTab ? ' has-sidebar' : '' }${ panel ? ' has-panel' : '' }` }>
			<header className="evcert-header">
				<div className="evcert-header-left">
					<Button className="evcert-back" size="compact" icon={ isRTL() ? chevronRight : chevronLeft } href={ config.exitUrl } label={ __( 'View Templates', 'events-certificates' ) } tooltipPosition="bottom" />
					{ tab === 'art' && (
						<Button
							className="evcert-inserter-toggle"
							variant="primary"
							size="compact"
							icon={ plus }
							isPressed={ panel === 'insert' }
							aria-expanded={ panel === 'insert' }
							onClick={ () => setPanel( panel === 'insert' ? null : 'insert' ) }
							label={ panel === 'insert' ? __( 'Close', 'events-certificates' ) : __( 'Add block', 'events-certificates' ) }
						/>
					) }
					<Button size="compact" icon={ undoIcon } onClick={ () => dispatch( { type: 'undo' } ) } disabled={ ! history.past.length } accessibleWhenDisabled label={ __( 'Undo', 'events-certificates' ) } shortcut={ displayShortcut.primary( 'z' ) } />
					<Button size="compact" icon={ redoIcon } onClick={ () => dispatch( { type: 'redo' } ) } disabled={ ! history.future.length } accessibleWhenDisabled label={ __( 'Redo', 'events-certificates' ) } shortcut={ redoShortcut( MAC ) } />
					<Button size="compact" icon={ listView } isPressed={ panel === 'layers' } aria-expanded={ panel === 'layers' } onClick={ () => setPanel( panel === 'layers' ? null : 'layers' ) } label={ __( 'List', 'events-certificates' ) } shortcut={ displayShortcut.access( 'o' ) } />
				</div>
				<div className="evcert-header-center">
					<button type="button" className="evcert-document-bar" aria-haspopup="dialog" onClick={ () => ( wpDispatch( commandsStore ) as unknown as { open: () => void } ).open() }>
						<span className="evcert-document-title">{ templateTitle( title ) }</span>
						<span className="evcert-document-type">· { __( 'Certificate template', 'events-certificates' ) }</span>
					</button>
				</div>
				<div className="evcert-header-right">
					{ /* The state of saving comes first, as in the post editor; the Save button is the primary one. */ }
					<SavedState status={ status } />
					{ /* The declaration sheet: pressed while it is shown (the certificate is not shown then); a second press goes back. */ }
					{ ( declarationEnabled() || side === 'back' ) && <Button size="compact" icon={ pages } isPressed={ side === 'back' } onClick={ () => showSide( side === 'back' ? 'front' : 'back' ) } label={ __( 'Declaration', 'events-certificates' ) } /> }
					{ /* One View menu (docs/decisions/0063): the language the texts are edited in, Dark mode and Preview in a new tab; the screens too behind EVCERT_DEVELOPMENT_SCREEN_VIEWS. */ }
					<ViewMenu
						locales={ config.locales || [] }
						siteLocale={ siteLocale }
						language={ language }
						onLanguage={ changeLanguage }
						darkEnabled={ darkEnabled() }
						dark={ mode === 'dark' }
						onDark={ ( dark ) => setMode( dark ? 'dark' : 'light' ) }
						previewAvailable={ status !== 'loading' && ! opening }
						onPreview={ preview }
						screenViews={ !! config.development?.screenViews }
						view={ view }
						onView={ ( next ) => setView( next ) }
					/>
					<Button size="compact" icon={ drawerRight } isPressed={ !! sidebarTab } onClick={ () => setSidebar( sidebarTab ? null : current ? 'element' : 'design' ) } label={ __( 'Settings', 'events-certificates' ) } shortcut={ displayShortcut.primaryShift( ',' ) } aria-controls="evcert-settings" aria-expanded={ !! sidebarTab } />
					<Button
						variant="primary"
						size="compact"
						className="evcert-save"
						onClick={ save }
						isBusy={ status === 'saving' }
						disabled={ status !== 'dirty' && status !== 'error' }
						accessibleWhenDisabled
						label={ status === 'error' ? __( 'Couldn’t save. Try again.', 'events-certificates' ) : undefined }
						showTooltip={ status === 'error' }
					>
						{ __( 'Save', 'events-certificates' ) }
					</Button>
					<DropdownMenu icon={ moreVertical } label={ __( 'Options', 'events-certificates' ) } popoverProps={ { placement: 'bottom-end' } } toggleProps={ { size: 'compact', tooltipPosition: 'bottom' } as never }>
						{ ( { onClose } ) => (
							<>
								<MenuGroup label={ __( 'Design', 'events-certificates' ) }>
									<MenuItem onClick={ () => { exportBlocks(); onClose(); } }>{ __( 'Export', 'events-certificates' ) }</MenuItem>
									{ config.exportZip && <MenuItem onClick={ () => { exportZip(); onClose(); } }>{ __( 'Export with its files (.zip)', 'events-certificates' ) }</MenuItem> }
									<MenuItem onClick={ () => { setImporting( true ); onClose(); } }>{ __( 'Import…', 'events-certificates' ) }</MenuItem>
									<MenuItem onClick={ () => { setRestoring( true ); onClose(); } }>{ __( 'Restore', 'events-certificates' ) }</MenuItem>
									<MenuItem onClick={ () => { replaceWithSeed( blankDesign() ); onClose(); } }>{ __( 'Clear', 'events-certificates' ) }</MenuItem>
								</MenuGroup>
							</>
						) }
					</DropdownMenu>
				</div>
			</header>

			<BlocksProvider
				elements={ design.elements }
				page={ design.page }
				selection={ selection }
				onSelection={ ( ids, anchor ) => {
					selectIds( ids, anchor );
					if ( ids.length ) {
						setSidebar( 'element' );
					}
					// An empty text picked in the List opens ready to type (docs/decisions/0082).
					const picked = ids.length === 1 ? ( findEl( resolvedShown.elements, ids[ 0 ] ) as Element | undefined ) : undefined;
					if ( picked && opensOnSelect( ids, picked, language ) ) {
						const stored = findEl( design.elements, ids[ 0 ] );
						if ( stored ) {
							startEditing( stored );
						}
					}
				} }
				onElements={ ( elements ) => {
					// The List's own Delete: when it leaves nothing, one empty Text, as the post editor's (docs/decisions/0082).
					const left = afterRemove( design, { ...design, elements }, newText );
					commit( left.design );
					if ( left.seeded ) {
						setSelected( left.seeded );
						setEditing( { id: left.seeded, runs: [] } );
						focusEditing();
					}
				} }
				actions={ { onGroup: ( ids, arrange ) => group( ids, arrange ), onUngroup: ( id ) => ungroup( id ), onToggle: ( ids, key ) => toggleMany( ids, key ), onLock: ( ids ) => setLocking( ids ), onRename: ( id ) => setRenaming( id ) } }
			>
			<div className="evcert-body">
				{ panel && (
					<aside className="evcert-left-panel">
						{ panel === 'insert' ? (
							<Inserter onInsert={ insert } onClose={ () => setPanel( null ) } />
						) : (
							<>
								{ /* As the core's List View sidebar: the tab (one: the list) and the close button, then the list with a little room around it. */ }
								<div className="evcert-sidebar-tabs">
									<button type="button" role="tab" aria-selected="true" className="is-active">
										{ __( 'List', 'events-certificates' ) }
									</button>
									<Button size="compact" icon={ closeSmall } className="evcert-sidebar-close" onClick={ () => setPanel( null ) } label={ __( 'Close', 'events-certificates' ) } />
								</div>
								<div className="evcert-layers-panel">
									<BlockLayers />
								</div>
							</>
						) }
					</aside>
				) }

				{ status === 'loading' && (
					<div className="evcert-loading">
						<Spinner />
					</div>
				) }
				<div
					className={ `evcert-stage${ fullFit ? ' is-fit-full' : '' }${ flush ? ' is-fit-flush' : '' }${ status === 'loading' || ! area ? ' is-waiting' : '' }${ panning ? ' is-panning' : '' }${ panRef.current ? ' is-grabbing' : '' }` }
					ref={ wrapRef }
					tabIndex={ -1 }
					onPointerDownCapture={ ( event ) => {
						// A click on the stage takes the focus from the layers: their own keys (copy, paste, delete) would otherwise answer to the canvas.
						( event.currentTarget as HTMLElement ).focus( { preventScroll: true } );
						if ( ! panning || ! wrapRef.current ) {
							return;
						}
						// The hand tool: nothing gets selected or dragged.
						event.preventDefault();
						event.stopPropagation();
						panRef.current = { x: event.clientX, y: event.clientY, left: wrapRef.current.scrollLeft, top: wrapRef.current.scrollTop };
						( event.currentTarget as HTMLElement ).setPointerCapture( event.pointerId );
					} }
					onPointerMoveCapture={ ( event ) => {
						const p = panRef.current;
						if ( p && wrapRef.current ) {
							event.stopPropagation();
							wrapRef.current.scrollLeft = p.left - ( event.clientX - p.x );
							wrapRef.current.scrollTop = p.top - ( event.clientY - p.y );
						}
					} }
					onPointerUpCapture={ ( event ) => {
						if ( panRef.current ) {
							event.stopPropagation();
							panRef.current = null;
						}
					} }
					onPointerDown={ ( event ) => {
						if ( editing ) {
							stopEditing();
						}
						// With Shift (or Cmd/Ctrl) the box that may follow adds to what is selected.
						if ( ! ( event.shiftKey || event.metaKey || event.ctrlKey ) ) {
							setSelected( null );
						}
					} }
				>
						<LanguageContext.Provider value={ language }>
						<BlockCanvas
							design={ resolvedShown }
							mode={ mode }
							sample={ sample }
							zoom={ zoom }
							edges={ { x: ! fillsX, y: ! fillsY } }
							svgRef={ svgRef }
							selRef={ selRef }
							tab={ tab }
							editingId={ editing ? editing.id : null }
							onEdit={ ( el ) => startEditing( el ) }
							opensOnClick={ ( el ) => opensInEdit( el, language ) }
							choosing={ choosing }
							onChoose={ ( id, arrange ) => {
								update( id, { arrange } as Partial< Element > );
								setChoosing( null );
							} }
							onGroup={ group }
							onPatch={ ( patches ) => commit( { ...design, elements: patches.reduce( ( list, { id, patch } ) => {
								const holder = parentOf( resolvedShown.elements, id );
								return mapEl( list, id, ( el ) => reanchorGroup( el, { ...el, ...patch } as Element, ( holder ? innerPage( holder ) : design.page ) as never ) );
							}, design.elements ) } ) }
							selection={ selection }
							onSelect={ ( ids, anchor ) => {
								selectIds( ids, anchor );
								if ( ids.length ) {
									setSidebar( 'element' );
								}
							} }
							overlay={
								editing
									? ( flatten( resolvedShown.elements ) as Placed[] )
											.filter( ( el ) => el.id === editing.id && el.type === 'text' )
											.map( ( el ) => (
												<foreignObject key={ el.id } x={ ( el.x || 0 ) + ( el.ox || 0 ) } y={ ( el.y || 0 ) + ( el.oy || 0 ) } width={ el.w } height={ Math.max( heightOf( el ), sizePt( ( el as TextEl ).size ) * lineHeightFactor( ( el as TextEl ).lh, sizePt( ( el as TextEl ).size ) ) * 6 ) } style={ { overflow: 'visible' } } onPointerDown={ ( event ) => event.stopPropagation() }>
													<FieldText
														inline
														label={ stockName( el.name || '' ) || __( 'Text', 'events-certificates' ) }
														runs={ editing.runs }
														onChange={ ( runs ) => setEditing( { id: el.id, runs } ) }
														sample={ sample }
														locale={ language.replace( '_', '-' ) }
														emptyText={ el.slot === 'date-of-emission' ? sample.date_format || 'F j, Y' : textPlaceholder() }
														plain={ el.slot === 'date-of-emission' }
														blocks={ el.slot === 'date-of-emission' ? undefined : { items: blockItems, choose: ( type, runs ) => chooseBlockInText( el.id, type, runs ) } }
														style={ textStyle( el as TextEl, shown, mode ) }
														commands={ textCommands }
														onMarks={ setMarks }
														preview={ { defaults: config.sample, overrides: design.sample || {}, set: ( key, value ) => commit( { ...design, sample: setSample( design.sample, key, value ) } ) } }
														onDone={ stopEditing }
													/>
												</foreignObject>
											) )
									: null
							}
							placeholder={ ( el, select, startMove ) => (
								<foreignObject
									x={ el.x }
									y={ el.y }
									width={ el.w }
									height={ el.h }
									className={ `evcert-el${ selected === el.id ? ' is-selected' : '' }` }
									onPointerDown={ ( event ) => {
										event.stopPropagation();
										select();
										if ( ! isMoveLocked( el ) && ( event.target as HTMLElement ).closest( 'button, input, a' ) === null ) {
											startMove( event );
										}
									} }
								>
									<div className="evcert-image-ph">
										<ImagePlaceholder onPick={ ( picked ) => pickImage( el.id, picked ) } />
									</div>
								</foreignObject>
							) }
						/>
						</LanguageContext.Provider>
				</div>

				{ sidebarTab && (
					<aside id="evcert-settings" className="evcert-sidebar" aria-label={ __( 'Settings', 'events-certificates' ) }>
						<div className="evcert-sidebar-tabs" role="tablist">
							<button type="button" role="tab" aria-selected={ sidebarTab === 'design' } className={ sidebarTab === 'design' ? 'is-active' : '' } onClick={ () => setSidebar( 'design' ) }>
								{ __( 'Certificate', 'events-certificates' ) }
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={ sidebarTab === 'element' }
								className={ sidebarTab === 'element' ? 'is-active' : '' }
								disabled={ ! current && ! selectedMany.length }
								onClick={ () => setSidebar( 'element' ) }
							>
								{ __( 'Block', 'events-certificates' ) }
							</button>
							{ /* As the core's: the small close icon in a compact button, with a tooltip that has the shortcut. */ }
							<Button size="compact" icon={ closeSmall } className="evcert-sidebar-close" onClick={ () => setSidebar( null ) } label={ __( 'Close settings', 'events-certificates' ) } shortcut={ displayShortcut.primaryShift( ',' ) } aria-controls="evcert-settings" />
						</div>
						{ sidebarTab === 'element' && current && (
							<Inspector key={ current.id } el={ current } stored={ currentStored } design={ design } mode={ mode } tab={ tab } locale={ LOCALE } language={ language } siteLocale={ siteLocale } sample={ sample } onChange={ ( patch ) => update( current.id, patch ) } onBox={ ( b ) => setBox( current.id, b ) } onImage={ ( picked ) => pickImage( current.id, picked ) } holder={ currentHolder } />
						) }
						{ sidebarTab === 'element' && ! current && selectedMany.length > 0 && (
							<div className="evcert-inspector">
								<div className="evcert-card">
									<span className="evcert-card__icon">
										<Icon icon={ copy } />
									</span>
									<div>
										<h2 className="evcert-card__title">{ sprintf( /* translators: %d: how many blocks are selected. */ _n( '%d block selected', '%d blocks selected', selectedMany.length, 'events-certificates' ), selectedMany.length ) }</h2>
									</div>
								</div>
								<div className="evcert-anchors__align" role="group" aria-label={ __( 'Align', 'events-certificates' ) }>
									<span className="components-base-control__label">{ __( 'Align', 'events-certificates' ) }</span>
									<HStack spacing={ 1 } justify="flex-start">
										{ ALIGNS().map( ( [ side, icon, text ] ) => (
											<Button key={ side } icon={ icon } size="compact" label={ text } onClick={ () => alignMany( selectedMany, side ) } />
										) ) }
									</HStack>
								</div>
								<ul className="evcert-selected-list">
									{ selectedMany.map( ( id ) => {
										const el = findEl( design.elements, id );
										return el ? (
											<li key={ id }>
												<Button variant="tertiary" icon={ elementIcon( el.type, el.slot ) } onClick={ () => setSelected( id ) }>
													{ layerName( el ) }
												</Button>
											</li>
										) : null;
									} ) }
								</ul>
							</div>
						) }
						{ sidebarTab === 'design' && <DesignPanel design={ stored } mode={ mode } title={ title } sample={ sample } defaults={ config.sample } onRename={ ( opener ) => { renameOpener.current = opener ?? null; setRenamingTemplate( true ); } } roles={ roles } roleLabels={ config.roles } isDefault={ config.isDefault } onRoles={ setRoles } onChange={ replaceDesign } /> }
					</aside>
				) }
			</div>
			</BlocksProvider>

			{ locking && ( () => {
				const els = locking.map( ( id ) => findEl( design.elements, id ) ).filter( Boolean ) as Element[];
				return els.length ? (
					<LockModal
						name={ els.length === 1 ? ( els[ 0 ].type === 'group' ? groupLabel( els[ 0 ], stockName ) : stockName( els[ 0 ].name || '' ) || els[ 0 ].type ) : sprintf( /* translators: %d: how many blocks. */ _n( '%d block', '%d blocks', els.length, 'events-certificates' ), els.length ) }
						initial={ { move: els.every( ( el ) => lockOf( el ).move ), remove: els.every( ( el ) => lockOf( el ).remove ) } }
						hasGroup={ els.some( isGroup ) }
						onApply={ ( lock, deep ) => commit( { ...design, elements: setLock( design.elements, locking, lock, deep ) } ) }
						onClose={ () => setLocking( null ) }
					/>
				) : null;
			} )() }
			{ hiding && ( () => {
				const els = hiding.map( ( id ) => findEl( design.elements, id ) ).filter( Boolean ) as Element[];
				return els.length ? (
					<VisibilityModal
						count={ els.length }
						initial={ { edit: hiddenState( els, 'edit' ), view: hiddenState( els, 'view' ) } }
						onApply={ ( change ) => {
							commit( { ...design, elements: setHidden( design.elements, hiding, change ) } );
							const hidden = ( change.edit ?? hiddenState( els, 'edit' ) === 'on' ) || ( change.view ?? hiddenState( els, 'view' ) === 'on' );
							setNotice( hidden ? sprintf( els.length > 1 ? /* translators: %s: the shortcut of the List. */ __( 'Blocks hidden. You can access them via the List (%s).', 'events-certificates' ) : /* translators: %s: the shortcut of the List. */ __( 'Block hidden. You can access it via the List (%s).', 'events-certificates' ), display( MAC ).access( 'o' ) ) : null );
						} }
						onClose={ () => setHiding( null ) }
					/>
				) : null;
			} )() }
			{ renamingTemplate && <TemplateRenameModal title={ title } onSave={ setTitle } onClose={ () => { setRenamingTemplate( false ); const opener = renameOpener.current; renameOpener.current = null; if ( opener ) { setTimeout( () => opener.focus(), 0 ); } } } /> }
			{ renaming && ( () => {
				const el = findEl( design.elements, renaming );
				return el ? <RenameModal name={ stockName( el.name || '' ) } original={ el.type === 'group' ? groupLabel( { ...el, name: undefined } as never, stockName ) : insertItems().find( ( item ) => item.type === el.type )?.title || el.type } onSave={ ( name ) => update( el.id, { name } as Partial< Element > ) } onClose={ () => setRenaming( null ) } /> : null;
			} )() }
			{ selectedMany.length > 1 && tab === 'art' && ! editing && ! drawing && (
				<SelectionToolbar
					anchor={ anchor }
					els={ selectedMany.map( ( id ) => findEl( design.elements, id ) ).filter( Boolean ) as Element[] }
					type={ selectionType( design.elements, selectedMany ) }
					canGroup={ canGroupIds( design.elements, selectedMany ) }
					required={ selectedMany.every( ( id ) => { const el = findEl( design.elements, id ); return ! el || isRequired( el, flatten( design.elements ) ); } ) }
					onGroup={ ( arrange ) => group( selectedMany, arrange ) }
					onOrder={ ( to ) => reorderMany( selectedMany, to ) }
					canUp={ canReorder( design.elements, selectedMany, 'up' ) }
					canDown={ canReorder( design.elements, selectedMany, 'down' ) }
					onToggle={ ( key ) => toggleMany( selectedMany, key ) }
					onLock={ () => setLocking( selectedMany ) }
					onDuplicate={ () => duplicateMany( selectedMany ) }
					onRemove={ () => removeMany( selectedMany ) }
					onCopy={ () => document.execCommand( 'copy' ) }
					onCut={ () => document.execCommand( 'cut' ) }
					onAlign={ ( side ) => alignMany( selectedMany, side ) }
					textAlign={ commonAlign( selectedMany.map( ( id ) => findEl( design.elements, id ) ).filter( Boolean ) as never ) }
					onTextAlign={ selectedMany.every( ( id ) => findEl( design.elements, id )?.type === 'text' ) ? ( align ) => commit( { ...design, elements: patchEls( design.elements, selectedMany, { align } as Partial< Element > ) } ) : undefined }
				/>
			) }
			{ current && selectedMany.length < 2 && ( tab === 'art' || editing ) && ! drawing && (
				<ElementToolbar
					anchor={ editing ? editAnchor : anchor }
					editing={ !! editing }
					marks={ marks }
					onBold={ () => textCommands.current?.bold() }
					onItalic={ () => textCommands.current?.italic() }
					onInsertField={ ( field ) => textCommands.current?.insertField( field ) }
					onToggleEdit={ () => ( editing ? stopEditing() : current && startEditing( current ) ) }
					el={ current }
					required={ isRequired( current, flatten( design.elements ) ) }
					onSelectParent={ () => setSidebar( 'element' ) }
					parent={ currentHolder ? { label: groupLabel( currentHolder as never, stockName ), icon: elementIcon( 'group', undefined, ( currentHolder as { arrange?: string } ).arrange ), onSelect: () => setSelected( currentHolder.id ) } : undefined }
					onOrder={ ( to ) => reorder( current.id, to ) }
					onAlign={ ( align ) => {
						update( current.id, { align } as Partial< Element > );
						// The choice leaves the field of the text: it gets the focus back, so the editing goes on.
						if ( editing ) {
							window.setTimeout( () => ( document.querySelector( '.evcert-text--editing' ) as HTMLElement | null )?.focus(), 0 );
						}
					} }
					onPatch={ ( patch ) => update( current.id, patch ) }
					parentLayout={ currentHolder && ( currentHolder as { arrange?: string } ).arrange ? { arrange: ( currentHolder as { arrange: 'row' | 'stack' | 'grid' } ).arrange, justify: ( currentHolder as { justify?: string } ).justify, align: ( currentHolder as { align?: string } ).align, onPatch: ( patch ) => update( currentHolder.id, patch ) } : undefined }
					canUp={ canReorder( design.elements, [ current.id ], 'up' ) }
					canDown={ canReorder( design.elements, [ current.id ], 'down' ) }
					onToggle={ () => toggleMany( [ current.id ] ) }
					onLock={ () => setLocking( [ current.id ] ) }
					onDuplicate={ () => duplicate( current.id ) }
					onAddBefore={ () => addBeside( current.id, 'before' ) }
					onAddAfter={ () => addBeside( current.id, 'after' ) }
					onRename={ () => setRenaming( current.id ) }
					isHidden={ !! currentStored && hiddenAnywhere( currentStored ) }
					stored={ currentStored || undefined }
					onCopy={ () => document.execCommand( 'copy' ) }
					onCut={ () => document.execCommand( 'cut' ) }
					onGroup={ canHold( current ) ? () => group( [ current.id ] ) : undefined }
					onUngroup={ isGroup( current ) ? () => ungroup( current.id ) : undefined }
					onRemove={ () => remove( current.id ) }
					onImage={ ( picked ) => pickImage( current.id, picked ) }
					onEditDrawing={ () => setDrawing( current.id ) }
				/>
			) }
			<footer className="evcert-footer">
				<nav className="evcert-breadcrumb" aria-label={ __( 'Selection', 'events-certificates' ) }>
					<button type="button" onClick={ () => setSelected( null ) }>
						{ __( 'Certificate', 'events-certificates' ) }
					</button>
					{ current && (
						<>
							<span aria-hidden="true"> › </span>
							<span>{ layerName( current ) }</span>
						</>
					) }
					{ selectedMany.length > 0 && (
						<>
							<span aria-hidden="true"> › </span>
							<span>{ sprintf( /* translators: %d: how many blocks are selected. */ _n( '%d block', '%d blocks', selectedMany.length, 'events-certificates' ), selectedMany.length ) }</span>
						</>
					) }
				</nav>
				{ view.device !== 'page' && (
					<span className="evcert-view-badge">
						{ sprintf(
							/* translators: 1: screen (Desktop, Tablet, Mobile), 2: orientation, 3: width, 4: height. */
							__( '%1$s · %2$s · %3$s × %4$s', 'events-certificates' ),
							{ desktop: __( 'Desktop', 'events-certificates' ), tablet: __( 'Tablet', 'events-certificates' ), mobile: __( 'Mobile', 'events-certificates' ) }[ view.device ],
							view.orientation === 'portrait' ? __( 'Portrait', 'events-certificates' ) : __( 'Landscape', 'events-certificates' ),
							String( design.page.w ),
							String( design.page.h )
						) }
					</span>
				) }
				<ZoomControl zoom={ zoom } zoomMode={ zoomMode } onZoom={ ( z ) => zoomTo( z ) } onFit={ fit } />
			</footer>

			{ drawing && ( () => {
				const el = findEl( design.elements, drawing );
				return el && el.type === 'svg' ? <SvgEditor el={ resolve( el, design.page ) as typeof el } design={ design } mode={ mode } onApply={ ( patch ) => update( el.id, patch as Partial< Element > ) } onClose={ () => setDrawing( null ) } /> : null;
			} )() }
			{ restoring && (
				<ConfirmDialog
					className="evcert-confirm"
					confirmButtonText={ __( 'Restore', 'events-certificates' ) }
					cancelButtonText={ __( 'Cancel', 'events-certificates' ) }
					onConfirm={ () => { replaceDesign( baseDesign() ); setSelected( null ); setRestoring( false ); } }
					onCancel={ () => setRestoring( false ) }
				>
					<p>{ __( 'This replaces everything in this template (the page, the blocks and the colors) with the Basic design, the one a new site starts from.', 'events-certificates' ) }</p>
					<p>{ __( 'Nothing is saved until you click Save, and Undo brings your design back.', 'events-certificates' ) }</p>
				</ConfirmDialog>
			) }
			{ importing && <ImportModal onImport={ applyImport } onClose={ () => setImporting( false ) } /> }
			{ notice && (
				<div className="evcert-snackbar">
					<Snackbar key={ notice.id } onRemove={ () => setNotice( null ) }>{ notice.text }</Snackbar>
				</div>
			) }
		</div>
	);
}

