/**
 * The groups of an SVG in the sidebar and in the Edit SVG dialog (docs/decisions/0074): **View box** (Inline, Block, Width and Height of the viewBox, in px) and **Content**
 * (the paths, with a menu: edit as code, download, remove all). The size of the drawing is in Dimensions, like any block's. The viewBox and the size cannot both be left empty:
 * an SVG with no size is as big as its viewBox, and one with no viewBox size takes its own size as the viewBox.
 */
import { Button, DropdownMenu, MenuGroup, MenuItem, TextareaControl, __experimentalHStack as HStack, __experimentalUnitControl as UnitControl, } from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { check, code, download, moreVertical, plus, trash } from '@wordpress/icons';
import { PANEL_MENU } from './panels';
import { PathList } from './SvgPanel';
import RatioLink from './RatioLink';
import { emptiedElement } from './svg-draft';
import { drawnLengthsPatch, sizeEmpty as emptySide } from './size';
import { SIZE_UNITS } from './size-units';
import { svgCode, svgFileName, viewBoxPatch } from './svg-file';
import { notesText, parseSvgText, problemText, skippedText } from '../media-chooser/svg-code';
import { color, svgPaths, type Design, type Mode, type SvgEl, type SvgPath } from './model';

type View = { vx?: number; vy?: number; vw?: number; vh?: number };

/** The View box group: four fields in px (the origin and the size of the viewBox). An origin of 0 is the placeholder, and a size that is not said is the size of the SVG. */
export function ViewBoxPanel( { view, size, sizeEmpty, onChange, menu = PANEL_MENU }: { view: View; size: { w?: number; h?: number }; sizeEmpty: { w: boolean; h: boolean }; onChange: ( patch: View ) => void; menu?: { popoverProps?: { placement?: 'left-start' | 'bottom-end'; offset?: number } } } ) {
	// One field: px is the only unit (in blue as a selector with one choice); an empty field says its placeholder (0 for the origin, the size of the SVG for the viewBox's size).
	// The size of the viewBox can go back to the SVG's own size (Reset) while the Dimensions say that size and the origin is 0 0: then nothing of the viewBox is left to say.
	const atOrigin = ! view.vx && ! view.vy;
	const canClear = { w: ! sizeEmpty.w && atOrigin, h: ! sizeEmpty.h && atOrigin };
	const sizeSaid = view.vw !== undefined || view.vh !== undefined;
	const resettable = sizeSaid && ( ( view.vw === undefined || canClear.w ) && ( view.vh === undefined || canClear.h ) );
	const input = ( key: keyof View, label: string, placeholder: string, blocked = false ) => (
		<UnitControl
			__next40pxDefaultSize
			step="any"
			spinFactor={ 1 }
			label={ label }
			labelPosition="top"
			placeholder={ placeholder }
			units={ [ { value: 'px', label: 'px', step: 1 } ] }
			value={ view[ key ] ? `${ view[ key ] }px` : '' }
			onChange={ ( next ) => {
				const text = String( next ?? '' ).trim();
				if ( text === '' ) {
					// The size of the viewBox may be cleared only while the SVG says its own size on that side (not both empty at once).
					if ( ! blocked ) {
						onChange( { [ key ]: undefined } );
					}
					return;
				}
				onChange( viewBoxPatch( key as 'vx', Number.parseFloat( text ) ) );
			} }
		/>
	);
	// The Origin (Inline, Block) is off until the menu turns it on (or it has a value); the size is always there, so this is not a ToolsPanel (it would hide it, and list it in the menu).
	const [ originOn, setOriginOn ] = useState( false );
	const originShown = originOn || !! view.vx || !! view.vy;
	return (
		<div className="evcert-content-panel evcert-viewbox-panel">
			<HStack className="evcert-content-panel__header">
				<h2 className="evcert-content-panel__title">{ __( 'View box', 'events-certificates' ) }</h2>
				<DropdownMenu icon={ moreVertical } toggleProps={ { size: 'small' } } label={ __( 'View box options', 'events-certificates' ) } popoverProps={ menu?.popoverProps ?? { placement: 'bottom-end' } }>
					{ ( { onClose } ) => (
						<MenuGroup label={ __( 'View box', 'events-certificates' ) }>
							<MenuItem
								role="menuitemcheckbox"
								isSelected={ originShown }
								icon={ originShown ? check : undefined }
								iconPosition="right"
								onClick={ () => {
									if ( originShown ) {
										onChange( { vx: undefined, vy: undefined } );
									}
									setOriginOn( ! originShown );
									onClose();
								} }
							>
								{ __( 'Origin', 'events-certificates' ) }
							</MenuItem>
							{ /* Always there (it cannot be turned off); Reset when the viewBox has a size that can go back to the SVG's own. */ }
							{ resettable ? (
								<MenuItem
									role="menuitem"
									suffix={ <span className="evcert-menu-reset">{ __( 'Reset', 'events-certificates' ) }</span> }
									onClick={ () => {
										onChange( { vw: undefined, vh: undefined } );
										onClose();
									} }
								>
									{ __( 'Size', 'events-certificates' ) }
								</MenuItem>
							) : (
								<MenuItem role="menuitemcheckbox" isSelected icon={ check } iconPosition="right" disabled>
									{ __( 'Size', 'events-certificates' ) }
								</MenuItem>
							) }
						</MenuGroup>
					) }
				</DropdownMenu>
			</HStack>
			<div className="evcert-viewbox-rows">
				{ originShown && (
					<div className="evcert-viewbox-origin__fields">
						{ input( 'vx', __( 'Inline', 'events-certificates' ), '0' ) }
						{ input( 'vy', __( 'Block', 'events-certificates' ), '0' ) }
					</div>
				) }
				{ /* Clearing a side is only possible while the SVG says its own size on that side (not both empty at once). */ }
				<div className="evcert-viewbox-origin__fields">
					{ input( 'vw', __( 'Width', 'events-certificates' ), String( size.w ?? 100 ), ! canClear.w ) }
					{ input( 'vh', __( 'Height', 'events-certificates' ), String( size.h ?? 100 ), ! canClear.h ) }
				</div>
			</div>
		</div>
	);
}

type DrawnProps = { title?: string } & View & { paths: SvgPath[]; color?: string };

/** The Content group: the paths, with a header of its own (the title, a plain +, and a ⋮ menu: edit as code or as a list, download, remove all). */
export function ContentPanel( { drawing, design, mode, current, onPatch, onPaths, onEmpty, onImport, onFocus, placement = 'left-start', pathLimit, menu = PANEL_MENU }: {
	drawing: DrawnProps;
	design: Design;
	mode: Mode;
	current: string;
	onPatch: ( patch: Partial< DrawnProps > ) => void;
	onPaths: ( next: SvgPath[] ) => void;
	onEmpty: () => void;
	onImport: ( svg: { vx?: number; vy?: number; vw: number; vh: number; w?: number; h?: number; width?: string; height?: string; paths: SvgPath[] } ) => void;
	onFocus?: ( index: number | null ) => void;
	placement?: 'left-start' | 'bottom-start';
	// The most a path of a pasted SVG may have (a picture keeps less than an element of a template).
	pathLimit?: number;
	menu?: { popoverProps?: { placement?: 'left-start' | 'bottom-end'; offset?: number } };
} ) {
	const [ asCode, setAsCode ] = useState( false );
	// The code box takes the focus when it opens (Paste another SVG): what is pasted goes straight in.
	const codeBox = useRef< HTMLTextAreaElement >( null );
	useEffect( () => {
		if ( asCode ) {
			codeBox.current?.focus();
		}
	}, [ asCode ] );
	// The code box works as "Paste another SVG" of the dialogs: it starts empty with the code of the drawing as its placeholder, an SVG pasted (or typed) that is usable replaces the
	// drawing at once and goes back to the list, and what is not usable says why (src/editor/SvgSource.tsx).
	const [ text, setText ] = useState( '' );
	const [ problem, setProblem ] = useState( '' );
	const [ notice, setNotice ] = useState( '' );
	const open = () => {
		setText( '' );
		setProblem( '' );
		setNotice( '' );
		setAsCode( true );
	};
	/** Takes a text that is a usable SVG; says so and returns false when it is not. */
	const take = ( value: string, say: boolean ): boolean => {
		const parsed = parseSvgText( value, drawing.title || '', pathLimit );
		if ( 'draft' in parsed ) {
			const { draft } = parsed;
			setNotice( [ parsed.skipped ? skippedText( parsed.skipped ) : '', parsed.notes ? notesText( parsed.notes ) : '' ].filter( Boolean ).join( ' ' ) );
			setProblem( '' );
			setText( '' );
			setAsCode( false );
			onImport( { vx: draft.vx, vy: draft.vy, vw: draft.vw as number, vh: draft.vh as number, w: draft.w, h: draft.h, width: draft.width, height: draft.height, paths: draft.paths } );
			return true;
		}
		setProblem( say ? problemText( parsed.problem ) : '' );
		return false;
	};
	const download_ = () => {
		const file = svgCode( drawing, ( fill ) => color( design, fill, mode ) );
		const url = URL.createObjectURL( new Blob( [ file ], { type: 'image/svg+xml' } ) );
		const link = document.createElement( 'a' );
		link.href = url;
		link.download = svgFileName( drawing.title || '' );
		document.body.appendChild( link );
		link.click();
		link.remove();
		URL.revokeObjectURL( url );
	};
	return (
		<div className="evcert-content-panel">
			<HStack className="evcert-content-panel__header">
				<h2 className="evcert-content-panel__title">{ __( 'Content', 'events-certificates' ) }</h2>
				<HStack justify="flex-end" spacing={ 0 } expanded={ false }>
					<DropdownMenu icon={ moreVertical } toggleProps={ { size: 'small' } } label={ __( 'Content options', 'events-certificates' ) } popoverProps={ menu?.popoverProps ?? { placement: 'bottom-end' } }>
						{ ( { onClose } ) => (
							<>
								<MenuGroup>
									<MenuItem
										icon={ code }
										onClick={ () => {
											if ( asCode ) {
												setAsCode( false );
											} else {
												open();
											}
											onClose();
										} }
									>
										{ asCode ? __( 'Edit as list', 'events-certificates' ) : __( 'Paste another SVG', 'events-certificates' ) }
									</MenuItem>
									<MenuItem icon={ download } onClick={ () => { download_(); onClose(); } }>
										{ __( 'Download', 'events-certificates' ) }
									</MenuItem>
								</MenuGroup>
								<MenuGroup>
									<MenuItem icon={ trash } isDestructive onClick={ () => { setAsCode( false ); onEmpty(); onClose(); } }>
										{ __( 'Remove all', 'events-certificates' ) }
									</MenuItem>
								</MenuGroup>
							</>
						) }
					</DropdownMenu>
				</HStack>
			</HStack>
			{ /* The label of what is below, and the + that adds a path on its line. */ }
			<HStack className="evcert-length__header evcert-content-panel__label">
				<span className="evcert-length__label">{ asCode ? __( 'Code', 'events-certificates' ) : __( 'Paths', 'events-certificates' ) }</span>
				{ ! asCode && <Button size="small" icon={ plus } label={ __( 'Add path', 'events-certificates' ) } onClick={ () => onPaths( [ ...drawing.paths, { d: '' } ] ) } /> }
			</HStack>
			{ asCode ? (
				<>
					<TextareaControl
						ref={ codeBox }
						className="evcert-content-panel__code"
						__nextHasNoMarginBottom
						label={ __( 'SVG code', 'events-certificates' ) }
						hideLabelFromVision
						help={ __( 'Paste the code of an SVG here. Only filled <path d="…"> elements are read: strokes are not drawn yet.', 'events-certificates' ) }
						placeholder={ svgCode( drawing ) }
						rows={ 12 }
						spellCheck={ false }
						value={ text }
						onChange={ ( value ) => {
							setText( value );
							take( value, false );
						} }
						onPaste={ ( event: React.ClipboardEvent ) => {
							// What was pasted goes straight in when it is usable; else it lands in the box, with what is wrong.
							const pasted = event.clipboardData.getData( 'text' );
							if ( take( pasted, false ) ) {
								event.preventDefault();
							} else {
								setProblem( problemText( ( parseSvgText( pasted ) as { problem: 'empty' } ).problem ) );
							}
						} }
						onBlur={ () => text.trim() && take( text, true ) }
					/>
					{ problem && <p className="evcert-content-panel__error" role="alert">{ problem }</p> }
				</>
			) : (
				<>
				{ notice && <p className="evcert-svg-code__problem" role="status">{ notice }</p> }
				<PathList bare paths={ drawing.paths } current={ current } design={ design } mode={ mode } onPaths={ onPaths } onImport={ onImport } onFocus={ onFocus } onEmpty={ onEmpty } placement={ placement } />
				</>
			) }
		</div>
	);
}

/** The SVG block in the sidebar: the View box and the Content groups (its size is in Dimensions). */
export function SvgSidebar( { el, design, mode, onChange }: { el: SvgEl; design: Design; mode: Mode; onChange: ( patch: Partial< SvgEl > ) => void } ) {
	const paths = svgPaths( el );
	return (
		<>
			<ViewBoxPanel view={ el } size={ { w: el.w, h: el.h } } sizeEmpty={ { w: emptySide( el as never, 'w' ), h: emptySide( el as never, 'h' ) } } onChange={ ( patch ) => onChange( patch ) } />
			<ContentPanel
				drawing={ { title: el.title, vx: el.vx, vy: el.vy, vw: el.vw, vh: el.vh, paths, color: el.color } }
				design={ design }
				mode={ mode }
				current={ el.color || '$text' }
				onPatch={ ( patch ) => onChange( patch as Partial< SvgEl > ) }
				onPaths={ ( next ) => onChange( { paths: next } ) }
				onEmpty={ () => onChange( emptiedElement() ) }
				onImport={ ( { vx, vy, vw, vh, width, height, paths: imported } ) => onChange( { vx, vy, vw, vh, paths: imported, ...( drawnLengthsPatch( { ...el, vw, vh } as never, width, height, design.page ) as Partial< SvgEl > ) } ) }
			/>
		</>
	);
}

/**
 * The Dimensions group of the Edit SVG dialogs (the media tab and the signer panel too): the width and the height of the drawing as in the sidebar's Dimensions (a field each, in
 * px, with the lock of the aspect ratio between them). An empty side shows the viewBox's size as its placeholder.
 */
export function DimensionsPanel( { w, h, lengths, placeholder, locked, onLock, onChange, note }: {
	w?: number;
	h?: number;
	/** An element of a template: the length each side says, with its unit ("30mm", "100%"); empty is as big as the viewBox. There is no lock between the two. */
	lengths?: { width?: string; height?: string };
	placeholder: [ number, number ];
	locked: boolean;
	onLock: () => void;
	onChange: ( side: 'w' | 'h', value: string ) => void;
	note?: string;
} ) {
	const field = ( side: 'w' | 'h', label: string, value: number | string | undefined, hint: number ) => (
		<div className="evcert-length evcert-size-field">
			<HStack className="evcert-length__header">
				<span className="evcert-length__label">{ label }</span>
			</HStack>
			<UnitControl
				__next40pxDefaultSize
				step="any"
				spinFactor={ 1 }
				label={ label }
				hideLabelFromVision
				min={ 0.01 }
				placeholder={ String( hint ) }
				units={ lengths ? SIZE_UNITS : [ { value: 'px', label: 'px', step: 0.01 } ] }
				value={ lengths ? value ?? '' : value ? `${ value }px` : '' }
				onChange={ ( next ) => onChange( side, String( next ?? '' ).trim() ) }
			/>
		</div>
	);
	return (
		<div className="evcert-content-panel evcert-dimensions-dialog">
			<HStack className="evcert-content-panel__header">
				<h2 className="evcert-content-panel__title">{ __( 'Dimensions', 'events-certificates' ) }</h2>
			</HStack>
			<div className={ `evcert-anchors__size${ lengths ? '' : ' has-link' }` }>
				{ field( 'w', __( 'Width', 'events-certificates' ), lengths ? lengths.width : w, placeholder[ 0 ] ) }
				{ ! lengths && <RatioLink locked={ locked } onToggle={ onLock } /> }
				{ field( 'h', __( 'Height', 'events-certificates' ), lengths ? lengths.height : h, placeholder[ 1 ] ) }
			</div>
			{ note && <p className="description">{ note }</p> }
		</div>
	);
}
