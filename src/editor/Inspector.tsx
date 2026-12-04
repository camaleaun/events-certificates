/**
 * The selected element's settings, like the block inspector
 * (block-editor/src/components/block-inspector): a card with icon, name and
 * description, then ToolsPanels — Typography, Color, Dimensions, Border —
 * with the public @wordpress/components the block editor's own panels use.
 */
import { fallbackOf, fontFamilies, fontLabel } from './fonts';
import {
	Button,
	DropdownMenu,
	RangeControl,
	SelectControl,
	TextareaControl,
	TextControl,
	ToggleControl,
	__experimentalNumberControl as NumberControl,
	__experimentalUnitControl as UnitControl,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	__experimentalToggleGroupControlOptionIcon as ToggleGroupControlOptionIcon,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalToolsPanelItem as ToolsPanelItem,
	__experimentalHStack as HStack,
	__experimentalVStack as VStack,
} from '@wordpress/components';
import { createInterpolateElement, useRef, useState } from '@wordpress/element';
import { BLOCK_NAMES, DATE_OF_EMISSION } from './dialect';
import { __, _x, sprintf } from '@wordpress/i18n';
import type { ComponentProps } from 'react';
import { justifyBottom, justifyCenter, justifyCenterVertical, justifyLeft, justifyRight, justifyStretch, justifyStretchVertical, justifyTop, alignCenter, alignLeft, alignRight, cornerAll, cornerBottomLeft, cornerBottomRight, cornerTopLeft, cornerTopRight, formatUppercase, Icon, link, linkOff, reset, settings } from '@wordpress/icons';
import { alignEdge, anchorIcons, cornerShapeIcons, elementIcon, heightMode as heightModeIcon } from './icons';
import { naturalSize, type Picked } from './media';
import { SvgSidebar } from './SvgPanels';
import { SIZE_UNITS } from './size-units';
import { axisOffset, shownMode } from '@camaleaun/draw';
import { cornerPatch, cornerShapeOf, typedPatch, axisAtZero, axisResetPatch, asPx, clearSizePatch, fillAxis, isFilled, keepEmpty, resizeSideLen, sizeEmpty, sizeIn, positionFrom, anchorAxis, radiusFrom, radiusNumber, radiusUnit, unitOf, type RadiusUnit } from './size';
import { fields, tokenOnly } from './FieldText';
import { box as boxOf, isLen, layoutFrom, parseLen, lockedRatio, lockedSide, refBox, REQUIRED_SLOTS, type Axis, type AxisMode, type Box, type CornerShape, type Layout, type Design, type Element, type Mode, type GroupEl, fieldValue, runsOf, runsIn, editedLanguagePatch, TEXT_ALIGN } from './model';
import { stockName } from './base';
import { gridEnabled } from './features';
import GroupPanel, { VARIATIONS } from './GroupPanel';
import { GapControl, PaddingControl } from './SpacingControls';
import FontSize from './FontSize';
import TypeLength, { LETTER_SPACING_UNITS, LINE_HEIGHT_UNITS } from './TypeLength';
import LineFields from './LineFields';
import { innerPage } from './tree';
import { ColorItem } from './ColorChoices';
import { groupLabel } from './group-name';
import { PANEL_MENU, appearanceItems, drawingColorSet, opacitySet, radiusSet, rotationSet, strokeWidthSet, textColorSet, weightSet } from './panels';
import { heightMode, heightPatch, type HeightMode } from './text-box';
import RatioLink from './RatioLink';
import SteppedRange from './SteppedRange';
import { OPACITY_STEPS, ROTATION_STEPS, nearestStep, opacityFrom, stepIndex, stepValue, turnFrom, withDefault } from './steps';
import { canLockRatio, lockPatch, ratioPatch, sizeDisabled } from './ratio';

type Props = {
	el: Element;
	stored?: Element | null;
	design: Design;
	mode: Mode;
	tab: 'content' | 'art';
	locale: string;
	/** The language the texts are edited in, and the site's own: the date format is the one of that language. */
	language: string;
	siteLocale: string;
	sample: Record< string, string >;
	onChange: ( patch: Partial< Element > ) => void;
	onImage: ( picked: Picked ) => void;
	onBox: ( b: Box ) => void;
	/** The group the element is in (resolved): what it is anchored to is the group's size, and in a row, a stack or a grid the group places it. */
	holder?: GroupEl | null;
};

/** The font picker's options: the installed fonts the PDF cannot read say what the PDF uses; a font that is not installed says it too. */
function fontOptions( current?: string ) {
	const options = [
		// The default: a text that names no font (a serif); the file does not say it.
		{ value: '', label: __( 'Default', 'events-certificates' ) },
		...fontFamilies().map( ( f ) => ( {
			value: f.value,
			label: f.pdf ? f.label : sprintf( /* translators: 1: a font, 2: the font the PDF uses instead. */ __( '%1$s (the PDF uses %2$s)', 'events-certificates' ), f.label, fontLabel( f.fallback ) ),
		} ) ),
	];
	if ( current && ! options.some( ( o ) => o.value === current ) ) {
		options.push( { value: current, label: sprintf( /* translators: 1: a font, 2: the font used instead. */ __( '%1$s (not installed: %2$s is used)', 'events-certificates' ), current, fontLabel( fallbackOf( current ) ) ) } );
	}
	return options;
}

const num = ( v: number ) => Math.round( v * 100 ) / 100;
/** A corner radius is in px, in percent of the shorter side or in rem (16 px). */
const RADIUS_UNITS = [
	{ value: 'px', label: 'px', step: 1 },
	{ value: '%', label: '%', step: 1 },
	{ value: 'rem', label: 'rem', step: 0.1 },
];
/** The alignments of the text a group gives its texts. */
const TEXT_ALIGN_OPTIONS = () => [
	{ value: 'left', label: __( 'Align text left', 'events-certificates' ), icon: alignLeft },
	{ value: 'center', label: __( 'Align text center', 'events-certificates' ), icon: alignCenter },
	{ value: 'right', label: __( 'Align text right', 'events-certificates' ), icon: alignRight },
];
const STROKE_UNITS = [ { value: 'px', label: 'px', step: 1 } ];

/** The shape of a corner (or of all of them): each is an icon in a list, and the one chosen is the icon of the button. */
function CornerShapeMenu( { shape, label, onChange }: { shape: CornerShape; label: string; onChange: ( shape: CornerShape ) => void } ) {
	const shapes = [ [ 'round', __( 'Round', 'events-certificates' ) ], [ 'scoop', __( 'Scoop', 'events-certificates' ) ], [ 'bevel', __( 'Bevel', 'events-certificates' ) ], [ 'notch', __( 'Notch', 'events-certificates' ) ], [ 'squircle', __( 'Squircle', 'events-certificates' ) ] ] as const;
	return (
		<DropdownMenu
			className="evcert-corner-shape"
			icon={ cornerShapeIcons[ shape ] }
			label={ label }
			popoverProps={ { placement: 'bottom-end', className: 'evcert-menu-fill' } }
			toggleProps={ { size: 'small' } }
			controls={ shapes.map( ( [ value, title ] ) => ( { title, icon: cornerShapeIcons[ value ], isActive: shape === value, role: 'menuitemradio', onClick: () => onChange( value ) } ) ) }
		/>
	);
}

/** A corner radius row, as the core's: the corner's icon, the field with its unit and the slider that goes by one. */
function RadiusRow( { icon, label, value, onText, onNumber }: { icon: ComponentProps< typeof Icon >[ 'icon' ]; label: string; value: number | string | undefined; onText: ( text: string ) => void; onNumber: ( n: number ) => void } ) {
	const unit = radiusUnit( value );
	return (
		<HStack className="evcert-radius__row" spacing={ 2 }>
			<Icon className="evcert-radius__icon" icon={ icon } size={ 24 } />
			<UnitControl step="any" spinFactor={ 1 } __next40pxDefaultSize label={ label } hideLabelFromVision units={ RADIUS_UNITS } min={ 0 } unit={ unit } value={ radiusNumber( value ) ? `${ radiusNumber( value ) }${ unit }` : '' } onChange={ ( v ) => onText( v || '0px' ) } />
			<RangeControl __next40pxDefaultSize __nextHasNoMarginBottom label={ label } hideLabelFromVision withInputField={ false } value={ radiusNumber( value ) } min={ 0 } max={ unit === '%' ? 50 : unit === 'rem' ? 20 : 300 } step={ unit === 'rem' ? 0.1 : 1 } onChange={ ( v ) => v !== undefined && onNumber( v ) } />
		</HStack>
	);
}

export default function Inspector( { el, stored, design, mode, tab, locale, language, siteLocale, sample, onChange, onImage, onBox, holder }: Props ) {
	// The panels ask whether an item has a value with the function they got when the item was first drawn: it reads the latest element through this ref, so a Reset shows when a value changes.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const liveRef = useRef< { el: any; stored: any } >( { el, stored } );
	liveRef.current = { el, stored };
	// What is in a group is placed in the group's box (its corner is 0, 0), not on the page.
	const space = holder ? ( innerPage( holder ) as Design[ 'page' ] ) : design.page;
	const flowed = !! holder && !! holder.arrange;
	// The radii are linked while the four corners are the same; a block whose corners differ shows them unlinked (also after a save and a reload, and when it is selected again). What the link button
	// says is kept for the block it was pressed on.
	const radiiList = ( ( el as { radius?: Array< number | string > } ).radius || [ 0, 0, 0, 0 ] );
	const radiiSame = [ 1, 2, 3 ].every( ( i ) => ( radiiList[ i ] ?? 0 ) === ( radiiList[ 0 ] ?? 0 ) );
	const [ linkChoice, setLinkChoice ] = useState< { id: string; linked: boolean } | null >( null );
	const linked = linkChoice && linkChoice.id === el.id ? linkChoice.linked : radiiSame;
	const setLinked = ( value: boolean ) => setLinkChoice( { id: el.id, linked: value } );
	// A corner's radius typed in a unit ("25%", "12px"). Another unit than the corner has keeps the corner (96px of a 120 x 80 box is 120%: 50 at most) and
	// says it in that unit; the same unit takes the number.
	const radii = ( ( el as { radius?: Array< number | string > } ).radius || [ 0, 0, 0, 0 ] );
	const radiusAt = ( i: number ) => ( radii[ i ] ?? 0 ) as number | string;
	// A corner's radius typed in a unit ("25%", "12px", "2rem"): the number is the corner's in that unit, also when the unit is the one that changed (50% to rem is 50rem).
	const radiusFromText = ( text: string ): number | string => radiusFrom( parseFloat( text ) || 0, /%\s*$/.test( text ) ? '%' : /rem\s*$/i.test( text ) ? 'rem' : 'px' );
	const setRadius = ( i: number, text: string ) => {
		const radius = [ 0, 1, 2, 3 ].map( ( k ) => radiusAt( k ) );
		radius[ i ] = radiusFromText( text );
		onChange( { radius } as Partial< Element > );
	};
	const setAllRadii = ( text: string ) => {
		const r = radiusFromText( text );
		onChange( { radius: [ r, r, r, r ] } as Partial< Element > );
	};
	const required = !! el.slot && REQUIRED_SLOTS.includes( el.slot );
	const typeLabel = {
		text: el.slot === DATE_OF_EMISSION ? __( 'Date of emission', 'events-certificates' ) : __( 'Text', 'events-certificates' ),
		line: __( 'Line', 'events-certificates' ),
		rect: __( 'Rectangle', 'events-certificates' ),
		ellipse: __( 'Ellipse', 'events-certificates' ),
		group: __( 'Group', 'events-certificates' ),
		path: __( 'Shape', 'events-certificates' ),
		image: __( 'Image', 'events-certificates' ),
		svg: __( 'SVG', 'events-certificates' ),
		signature: __( 'Signature', 'events-certificates' ),
		qr: __( 'Authenticity', 'events-certificates' ),
		verification: __( 'Verification', 'events-certificates' ),
	}[ el.type ];
	const anchors = ( part: 'position' | 'anchor' | 'width' | 'height', own = false ) => (
		<Anchors part={ part } el={ el } stored={ stored || el } page={ space } inGroup={ !! holder } flowed={ flowed } onChange={ onChange } onBox={ onBox } own={ own } />
	);
	const isDate = el.type === 'text' && el.slot === DATE_OF_EMISSION;
	const description = isDate
		? __( "The date the certificate is issued, in the site's date format or in the one you write.", 'events-certificates' )
		: required
		? __( 'Required on every certificate: it can be moved and styled, not deleted.', 'events-certificates' )
		: el.type === 'qr' || el.type === 'verification'
		? __( 'The QR code, the code and the hint anyone can use to check the certificate.', 'events-certificates' )
		: el.type === 'signature'
		? __( "Where the signer's signature is drawn (from Settings or the event), upright and as large as it fits. It has no drawing of its own.", 'events-certificates' )
		: el.type === 'text'
		? __( 'Text with fields that each certificate fills in.', 'events-certificates' )
		: el.type === 'group'
		? ( { row: __( 'Arrange blocks horizontally.', 'events-certificates' ), stack: __( 'Arrange blocks vertically.', 'events-certificates' ), grid: __( 'Arrange blocks in a grid.', 'events-certificates' ) } as Record< string, string > )[ ( el as { arrange?: string } ).arrange || '' ] || __( 'Gather blocks in a container.', 'events-certificates' )
		: '';

	return (
		<div className="evcert-inspector">
			<div className="evcert-card">
				<span className="evcert-card__icon">
					<Icon icon={ elementIcon( el.type, el.slot, ( el as { arrange?: string } ).arrange ) } />
				</span>
				<h2 className="evcert-card__title">
					{ el.type === 'group' ? groupLabel( el, stockName ) : stockName( el.name || '' ) || typeLabel }
					{ el.slot && ! BLOCK_NAMES[ `${ el.type }:${ el.slot }` ] && <span className="evcert-slot">{ el.slot }</span> }
				</h2>
				{ description && <p className="evcert-card__description">{ description }</p> }
				{ /* The type of a group (Group, Row, Stack, Grid) is in its card, as the core's variations: bare icons, the one in use dark and boxed. */ }
				{ el.type === 'group' && tab === 'art' && (
					<ToggleGroupControl
						className="evcert-card__variations"
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						hideLabelFromVision
						isAdaptiveWidth
						label={ __( 'Transform to variation', 'events-certificates' ) }
						value={ ( el as { arrange?: string } ).arrange || 'group' }
						onChange={ ( v ) => onChange( { arrange: v === 'group' ? undefined : v } as Partial< Element > ) }
					>
						{ VARIATIONS.filter( ( o ) => o.arrange !== 'grid' || gridEnabled() || ( el as { arrange?: string } ).arrange === 'grid' ).map( ( o ) => (
							<ToggleGroupControlOptionIcon key={ o.label } value={ o.arrange || 'group' } icon={ o.icon } label={ o.label } />
						) ) }
					</ToggleGroupControl>
				) }
			</div>

			{ /* Position first, then the dimensions, as the design tools have them. Each panel starts with its one line (Inline and Block; Width and Height) and nothing else: what is rarely used waits in the panel's menu, as the core's tools panels have it (docs/decisions/0068). */ }
			{ tab === 'art' && ( el.type === 'line' || ! flowed ) && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ __( 'Position', 'events-certificates' ) } resetAll={ () => onChange( { layout: undefined, x: el.x, y: el.y, w: el.w, h: el.h } as Partial< Element > ) } className="dimensions-block-support-panel evcert-position-panel">
					{ el.type !== 'line' && (
						<ToolsPanelItem
							label={ __( 'Position', 'events-certificates' ) }
							hasValue={ () => !! liveRef.current.stored?.layout && ( liveRef.current.stored.layout.h.mode !== 'start' || liveRef.current.stored.layout.v.mode !== 'start' ) }
							onDeselect={ () => onChange( { layout: undefined, x: el.x, y: el.y, w: el.w, h: el.h } as Partial< Element > ) }
							isShownByDefault
						>
							{ anchors( 'position' ) }
						</ToolsPanelItem>
					) }
					{ /* The anchor Inline and Block are measured from (the page or the safe margin): an item of its own, apart from the constraints. */ }
					{ /* With no safe margin the page and the margin are the same box: there is nothing to choose, so the Anchor is not offered (and not in a group, which is measured from its parent). */ }
					{ el.type !== 'line' && ! holder && design.page.safe > 0 && (
						<ToolsPanelItem
							label={ __( 'Anchor', 'events-certificates' ) }
							hasValue={ () => liveRef.current.stored?.layout?.ref === 'safe' }
							onDeselect={ () => onChange( { layout: layoutFrom( { ...( stored?.layout as Layout ), ref: 'page' }, { x: el.x as number, y: el.y as number, w: el.w as number, h: el.h as number }, space as Design[ 'page' ] ) } as Partial< Element > ) }
						>
							{ anchors( 'anchor' ) }
						</ToolsPanelItem>
					) }
					{ el.type === 'line' && (
						<ToolsPanelItem label={ __( 'Position', 'events-certificates' ) } hasValue={ () => false } isShownByDefault>
							<LineFields el={ el } onChange={ onChange } />
						</ToolsPanelItem>
					) }
				</ToolsPanel>
			) }
			{ /* A group's Layout comes before its Dimensions, as the core's. */ }
			{ tab === 'art' && el.type === 'group' && (
				<GroupPanel el={ el } onChange={ onChange } />
			) }

			{ tab === 'art' && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ __( 'Dimensions', 'events-certificates' ) } resetAll={ () => onChange( { grow: undefined, lock: undefined, ...( el.type === 'group' ? { padding: undefined, gap: undefined } : {} ) } as Partial< Element > ) } className={ `dimensions-block-support-panel${ canLockRatio( el.type ) ? ' evcert-has-lock' : '' } evcert-dimensions-panel` }>
					{ el.type !== 'line' && (
						<>
							<ToolsPanelItem
								className="single-column"
								label={ __( 'Width', 'events-certificates' ) }
								hasValue={ () => liveRef.current.el.type === 'svg' && ! sizeEmpty( liveRef.current.stored, 'w' ) }
								onDeselect={ () => liveRef.current.el.type === 'svg' && liveRef.current.stored.vw !== undefined && onChange( clearSizePatch( { ...liveRef.current.stored, x: liveRef.current.el.x, y: liveRef.current.el.y, w: liveRef.current.el.w, h: liveRef.current.el.h }, 'w', space as never ) as Partial< Element > ) }
								isShownByDefault
							>
								{ anchors( 'width' ) }
							</ToolsPanelItem>
							<ToolsPanelItem
								className="single-column"
								label={ __( 'Height', 'events-certificates' ) }
								hasValue={ () => ( liveRef.current.el.type === 'text' && heightMode( ( liveRef.current.stored || liveRef.current.el ) as never ) !== 'auto' ) || ( liveRef.current.el.type === 'svg' && ! sizeEmpty( liveRef.current.stored, 'h' ) ) }
								onDeselect={ () => {
									const box = { x: el.x as number, y: el.y as number, w: el.w as number, h: el.h as number };
									if ( el.type === 'svg' ) {
										// Back to the viewBox's height, unless the viewBox says nothing on that side (not both empty).
										if ( ( stored as { vh?: number } ).vh !== undefined ) {
											onChange( clearSizePatch( { ...( stored as object ), ...box } as never, 'h', space as never ) as Partial< Element > );
										}
										return;
									}
									onChange( heightPatch( ( stored || el ) as never, box, space as never, 'auto' ) as Partial< Element > );
								} }
								isShownByDefault
							>
								{ anchors( 'height' ) }
							</ToolsPanelItem>
						</>
					) }
					{ /* The space of a group, as the core's Dimensions: the padding (four sides, linked or not) and the block spacing between what a row, a stack or a grid places; text fields, no slider. */ }
					{ el.type === 'group' && (
						<ToolsPanelItem label={ __( 'Padding', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.padding } onDeselect={ () => onChange( { padding: undefined } as Partial< Element > ) } isShownByDefault>
							<PaddingControl key={ el.id } value={ ( el as GroupEl ).padding } onChange={ ( padding ) => onChange( { padding } as Partial< Element > ) } />
						</ToolsPanelItem>
					) }
					{ el.type === 'group' && !! ( el as GroupEl ).arrange && (
						<ToolsPanelItem label={ __( 'Block spacing', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.gap } onDeselect={ () => onChange( { gap: undefined } as Partial< Element > ) } isShownByDefault>
							<GapControl value={ ( el as GroupEl ).gap } onChange={ ( gap ) => onChange( { gap } as Partial< Element > ) } />
						</ToolsPanelItem>
					) }
					{ /* In a row or a stack: what is in it may share the room that is left (Fill) or keep its own size (Fit), as the children of a flex layout of the core. */ }
					{ holder && ( holder.arrange === 'row' || holder.arrange === 'stack' ) && (
						<ToolsPanelItem label={ __( 'Fit or Fill', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.grow } onDeselect={ () => onChange( { grow: undefined } ) }>
							<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom isBlock label={ __( 'Size', 'events-certificates' ) } value={ el.grow ? 'fill' : 'fit' } onChange={ ( v ) => onChange( { grow: v === 'fill' ? 1 : undefined } ) }>
								<ToggleGroupControlOption value="fit" label={ __( 'Fit', 'events-certificates' ) } />
								<ToggleGroupControlOption value="fill" label={ __( 'Fill', 'events-certificates' ) } />
							</ToggleGroupControl>
						</ToolsPanelItem>
					) }
				</ToolsPanel>
			) }

			{ /* A text's typography, and a group's: what the texts in it inherit unless they say their own (a field shows the value in effect; the reset of an item takes the block's own off and it follows the group again). */ }
			{ tab === 'art' && ( el.type === 'text' || el.type === 'group' ) && (
				<ToolsPanel
					dropdownMenuProps={ PANEL_MENU }
					label={ __( 'Typography', 'events-certificates' ) }
					resetAll={ () => onChange( { color: undefined, font: undefined, size: undefined, weight: undefined, lh: undefined, ls: undefined, upper: undefined, fit: false, ...( el.type === 'group' ? { textAlign: undefined } : {} ) } as Partial< Element > ) }
					className="typography-block-support-panel evcert-typography-panel"
				>
					<ToolsPanelItem label={ __( 'Color', 'events-certificates' ) } isShownByDefault hasValue={ () => textColorSet( liveRef.current.stored ) } onDeselect={ () => onChange( { color: undefined } ) }>
						<div className="evcert-color-items">
							<ColorItem label={ __( 'Color', 'events-certificates' ) } value={ el.color } clearTo="" design={ design } mode={ mode } onChange={ ( c ) => onChange( { color: c || undefined } ) } />
						</div>
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Font', 'events-certificates' ) } hasValue={ () => liveRef.current.stored.font !== undefined } onDeselect={ () => onChange( { font: undefined } ) }>
						{ /* The first option is the default (a serif): the font is left out of the file. */ }
						<SelectControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Font', 'events-certificates' ) } value={ el.font ?? '' } options={ fontOptions( el.font ) } onChange={ ( font ) => onChange( { font: font || undefined } ) } />
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Size', 'events-certificates' ) } isShownByDefault hasValue={ () => liveRef.current.stored.size !== undefined } onDeselect={ () => onChange( { size: undefined } ) }>
						<FontSize size={ el.size } onChange={ ( size ) => onChange( { size: size === 16 ? undefined : size } as Partial< Element > ) } />
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Appearance', 'events-certificates' ) } hasValue={ () => weightSet( liveRef.current.stored ) } onDeselect={ () => onChange( { weight: undefined } ) }>
						<SelectControl
							__next40pxDefaultSize
							__nextHasNoMarginBottom
							label={ __( 'Appearance', 'events-certificates' ) }
							value={ String( el.weight ?? 400 ) as any }
							options={ [ { label: __( 'Regular', 'events-certificates' ), value: '400' }, { label: __( 'Medium', 'events-certificates' ), value: '500' }, { label: __( 'Semi Bold', 'events-certificates' ), value: '600' } ] }
							onChange={ ( weight ) => onChange( { weight: Number( weight ) === 400 ? undefined : Number( weight ) } ) }
						/>
					</ToolsPanelItem>
					{ /* Empty by default: what none is, is the placeholder. A line height is - (no unit: a multiplier of the size, the default) or %, px, pt…; a letter spacing is % of the size (the default) or px, pt… */ }
					<ToolsPanelItem className="single-column" label={ __( 'Line height', 'events-certificates' ) } hasValue={ () => liveRef.current.stored.lh !== undefined } onDeselect={ () => onChange( { lh: undefined } ) }>
						<TypeLength label={ __( 'Line height', 'events-certificates' ) } value={ el.lh } units={ LINE_HEIGHT_UNITS } defaultUnit="-" placeholder="1.2" onChange={ ( lh ) => onChange( { lh } ) } />
					</ToolsPanelItem>
					<ToolsPanelItem className="single-column" label={ __( 'Letter spacing', 'events-certificates' ) } hasValue={ () => liveRef.current.stored.ls !== undefined } onDeselect={ () => onChange( { ls: undefined } ) }>
						<TypeLength label={ __( 'Letter spacing', 'events-certificates' ) } value={ el.ls } units={ LETTER_SPACING_UNITS } defaultUnit="%" placeholder="0" onChange={ ( ls ) => onChange( { ls } ) } />
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Letter case', 'events-certificates' ) } hasValue={ () => !! liveRef.current.stored.upper } onDeselect={ () => onChange( { upper: undefined } as Partial< Element > ) }>
						<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom isDeselectable label={ __( 'Letter case', 'events-certificates' ) } value={ el.upper ? 'uppercase' : 'none' } onChange={ ( v ) => onChange( { upper: v === 'uppercase' } ) }>
							<ToggleGroupControlOptionIcon value="none" icon={ reset } label={ __( 'None', 'events-certificates' ) } />
							<ToggleGroupControlOptionIcon value="uppercase" icon={ formatUppercase } label={ __( 'Uppercase', 'events-certificates' ) } />
						</ToggleGroupControl>
					</ToolsPanelItem>
					{ el.type === 'group' && (
						<ToolsPanelItem label={ __( 'Text alignment', 'events-certificates' ) } hasValue={ () => liveRef.current.stored.textAlign !== undefined } onDeselect={ () => onChange( { textAlign: undefined } as Partial< Element > ) }>
							<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Text alignment', 'events-certificates' ) } value={ ( el as GroupEl ).textAlign ?? '' } onChange={ ( v ) => onChange( { textAlign: v || undefined } as Partial< Element > ) } isDeselectable>
								{ TEXT_ALIGN_OPTIONS().map( ( o ) => (
									<ToggleGroupControlOptionIcon key={ o.value } value={ o.value } icon={ o.icon } label={ o.label } />
								) ) }
							</ToggleGroupControl>
						</ToolsPanelItem>
					) }
					{ el.type === 'text' && (
					<ToolsPanelItem label={ __( 'Shrink to fit', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.fit } onDeselect={ () => onChange( { fit: false } ) }>
						<ToggleControl __nextHasNoMarginBottom label={ __( 'Shrink to fit (one line)', 'events-certificates' ) } checked={ !! ( el as { fit?: boolean } ).fit } onChange={ ( fit ) => onChange( { fit } ) } />
					</ToolsPanelItem>
					) }
				</ToolsPanel>
			) }

			{ /* In a row or a stack: what is in it may share the room that is left (Fill) or keep its own size (Fit), as the core's children of a flex layout. */ }
			{ tab === 'art' && [ 'rect', 'group', 'ellipse', 'path', 'svg', 'signature' ].includes( el.type ) && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ el.type === 'svg' || el.type === 'signature' ? __( 'Color', 'events-certificates' ) : __( 'Background', 'events-certificates' ) } resetAll={ () => ( el.type === 'svg' || el.type === 'signature' ? onChange( { color: undefined } as Partial< Element > ) : undefined ) } className="color-block-support-panel">
					<div className="evcert-color-items">
						{ ( el.type === 'rect' || el.type === 'group' || el.type === 'ellipse' || el.type === 'path' ) && <ColorItem label={ __( 'Color', 'events-certificates' ) } value={ el.fill } clearTo="" design={ design } mode={ mode } onChange={ ( fill ) => onChange( { fill } as Partial< Element > ) } /> }
						{ /* A drawing's color is its own, the one it takes from its group (no color said: Clear and the reset give it back), or none (#00000000). The item shows what is stored, not what it took: nothing stored is the empty circle, "Inherited" (docs/decisions/0101). */ }
						{ ( el.type === 'svg' || el.type === 'signature' ) && (
							<ToolsPanelItem label={ __( 'Color', 'events-certificates' ) } isShownByDefault hasValue={ () => drawingColorSet( ( liveRef.current.stored || liveRef.current.el ) as { color?: string } ) } onDeselect={ () => onChange( { color: undefined } as Partial< Element > ) }>
								<ColorItem label={ __( 'Color', 'events-certificates' ) } value={ ( stored as { color?: string } | undefined )?.color } clearTo="" drawing emptyLabel={ __( 'Inherited', 'events-certificates' ) } design={ design } mode={ mode } onChange={ ( c ) => onChange( { color: c || undefined } as Partial< Element > ) } />
							</ToolsPanelItem>
						) }
					</div>
				</ToolsPanel>
			) }

			{ tab === 'art' && ( el.type === 'rect' || el.type === 'group' || el.type === 'ellipse' || el.type === 'path' || el.type === 'line' ) && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ el.type === 'line' ? __( 'Line', 'events-certificates' ) : __( 'Border', 'events-certificates' ) } resetAll={ () => onChange( { strokeWidth: el.type === 'line' ? 1 : undefined, ...( el.type === 'line' ? { dash: 'solid' } : {} ), ...( el.type === 'rect' || el.type === 'group' ? { radius: [ 0, 0, 0, 0 ], corner: 'round' } : {} ) } as Partial< Element > ) } className="border-block-support-panel">
					{ /* The stroke's color and width on one row, as the core's Border (color, width and slider; no link here: a stroke has one width). */ }
					<ToolsPanelItem label={ el.type === 'line' ? __( 'Line', 'events-certificates' ) : __( 'Border', 'events-certificates' ) } hasValue={ () => strokeWidthSet( liveRef.current.el as never ) || !! ( liveRef.current.el as any ).stroke } onDeselect={ () => onChange( { stroke: '', strokeWidth: el.type === 'line' ? 1 : undefined } as Partial< Element > ) } isShownByDefault>
						<div className="evcert-border-row">
							<HStack className="evcert-radius__header">
								<span className="evcert-radius__legend">{ el.type === 'line' ? __( 'Line', 'events-certificates' ) : __( 'Border', 'events-certificates' ) }</span>
							</HStack>
							<HStack className="evcert-radius__linked evcert-border-row__line" alignment="center" spacing={ 4 }>
							<UnitControl prefix={ <ColorItem compact label={ el.type === 'line' ? __( 'Line', 'events-certificates' ) : __( 'Stroke', 'events-certificates' ) } value={ ( el as any ).stroke } clearTo="" design={ design } mode={ mode } // A stroke chosen with no width yet gets the width of 1 (a stroke with none would not show); clearing the width goes back to empty.
									onChange={ ( stroke ) => onChange( { stroke, ...( stroke && ! ( el as any ).strokeWidth && el.type !== 'line' ? { strokeWidth: 1 } : {} ) } as Partial< Element > ) } /> } step="any" spinFactor={ 1 } __next40pxDefaultSize label={ __( 'Width', 'events-certificates' ) } hideLabelFromVision units={ STROKE_UNITS } min={ 0 } unit="px" value={ ( el as any ).strokeWidth ? `${ ( el as any ).strokeWidth }px` : '' } onChange={ ( v ) => onChange( { strokeWidth: Math.max( 0, parseFloat( v || '0' ) || 0 ) || ( el.type === 'line' ? 0 : undefined ) } as Partial< Element > ) } />
							<RangeControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Width', 'events-certificates' ) } hideLabelFromVision withInputField={ false } value={ ( el as any ).strokeWidth || 0 } min={ 0 } max={ 60 } step={ 1 } onChange={ ( v ) => onChange( { strokeWidth: v || ( el.type === 'line' ? 0 : undefined ) } as Partial< Element > ) } />
							</HStack>
						</div>
					</ToolsPanelItem>
					{ el.type === 'line' && (
						<ToolsPanelItem label={ __( 'Style', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.dash || 'solid' ) !== 'solid' } onDeselect={ () => onChange( { dash: 'solid' } as Partial< Element > ) } isShownByDefault>
							<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom isBlock label={ __( 'Style', 'events-certificates' ) } value={ el.dash || 'solid' } onChange={ ( v ) => onChange( { dash: v } as Partial< Element > ) }>
								<ToggleGroupControlOption value="solid" label={ __( 'Solid', 'events-certificates' ) } />
								<ToggleGroupControlOption value="dashed" label={ __( 'Dashed', 'events-certificates' ) } />
								<ToggleGroupControlOption value="dotted" label={ __( 'Dotted', 'events-certificates' ) } />
							</ToggleGroupControl>
						</ToolsPanelItem>
					) }
					{ ( el.type === 'rect' || el.type === 'group' ) && (
						<ToolsPanelItem label={ __( 'Radius', 'events-certificates' ) } hasValue={ () => radiusSet( liveRef.current.el as never ) || !! liveRef.current.el.corner } onDeselect={ () => onChange( { radius: [ 0, 0, 0, 0 ], corner: undefined } as Partial< Element > ) }>
							<div className="evcert-radius">
								<HStack className="evcert-radius__header">
									<span className="evcert-radius__legend">{ __( 'Radius', 'events-certificates' ) }</span>
									<HStack className="evcert-radius__tools" spacing={ 1 } expanded={ false }>
										{ /* The shape of the corners is one for all of them, linked or not. */ }
										<CornerShapeMenu shape={ cornerShapeOf( el.corner, 0 ) } label={ __( 'Corner shape', 'events-certificates' ) } onChange={ ( shape ) => onChange( { corner: cornerPatch( el.corner, 'all', shape ) } as Partial< Element > ) } />
										<Button size="small" icon={ linked ? link : linkOff } label={ linked ? __( 'Unlink radii', 'events-certificates' ) : __( 'Link radii', 'events-certificates' ) } onClick={ () => setLinked( ! linked ) } />
									</HStack>
								</HStack>
								{ /* As the core's: an icon, the field and the slider on a row; one row for all corners, or one for each when unlinked (top left, top right, bottom left, bottom right). */ }
								{ linked ? (
									<RadiusRow icon={ cornerAll } label={ __( 'All corners', 'events-certificates' ) } value={ ( el.radius || [ 0 ] )[ 0 ] } onText={ setAllRadii } onNumber={ ( n ) => setAllRadii( `${ n }${ radiusUnit( ( el.radius || [ 0 ] )[ 0 ] ) }` ) } />
								) : (
									<VStack className="evcert-radius__corners" spacing={ 2 }>
										{ [ [ cornerTopLeft, 0, __( 'Top left', 'events-certificates' ) ], [ cornerTopRight, 1, __( 'Top right', 'events-certificates' ) ], [ cornerBottomLeft, 3, __( 'Bottom left', 'events-certificates' ) ], [ cornerBottomRight, 2, __( 'Bottom right', 'events-certificates' ) ] ].map( ( [ icon, i, label ] ) => (
											<RadiusRow key={ i as number } icon={ icon as never } label={ label as string } value={ ( el.radius || [ 0, 0, 0, 0 ] )[ i as number ] } onText={ ( v ) => setRadius( i as number, v ) } onNumber={ ( n ) => setRadius( i as number, `${ n }${ radiusUnit( ( el.radius || [ 0, 0, 0, 0 ] )[ i as number ] ) }` ) } />
										) ) }
									</VStack>
								) }
							</div>
						</ToolsPanelItem>
					) }
				</ToolsPanel>
			) }

			{ /* Appearance: how the block is seen, not where it is or how big (the core's Dimensions has none of these): the opacity and the turn, none shown until it is turned on from the panel's menu (or the block has one), for every block but a line (docs/decisions/0100, 0094). */ }
			{ tab === 'art' && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ __( 'Appearance', 'events-certificates' ) } resetAll={ () => onChange( { rotation: undefined, opacity: undefined } as Partial< Element > ) } className="evcert-appearance-panel">
					{ appearanceItems( el ).rotation && (
						<ToolsPanelItem label={ __( 'Rotation', 'events-certificates' ) } hasValue={ () => rotationSet( liveRef.current.el ) } onDeselect={ () => onChange( { rotation: undefined } ) }>
							<SteppedRange
								label={ __( 'Rotation', 'events-certificates' ) }
								index={ stepIndex( withDefault( el.rotation, 0 ), ROTATION_STEPS, 360 ) }
								nearest={ nearestStep( withDefault( el.rotation, 0 ), ROTATION_STEPS, 360 ) }
								names={ ROTATION_STEPS.map( ( d ) => `${ d }°` ) }
								onStep={ ( i ) => onChange( { rotation: stepValue( i, ROTATION_STEPS ) } ) }
								open={ { min: 0, max: 359, value: ( ( ( el.rotation ?? 0 ) % 360 ) + 360 ) % 360, onChange: ( v ) => onChange( { rotation: v } ) } }
								field={
									<UnitControl
										__next40pxDefaultSize
										label={ __( 'Rotation', 'events-certificates' ) }
										hideLabelFromVision
										min={ 0 }
										max={ 359 }
										step={ 1 }
										spinFactor={ 1 }
										units={ [ { value: 'deg', label: 'deg', step: 1 } ] }
										value={ `${ el.rotation ?? 0 }deg` }
										onChange={ ( v ) => {
											const turn = turnFrom( String( v ?? '' ) );
											if ( turn !== undefined ) {
												onChange( { rotation: turn } );
											}
										} }
									/>
								}
							/>
						</ToolsPanelItem>
					) }
					<ToolsPanelItem label={ __( 'Opacity', 'events-certificates' ) } hasValue={ () => opacitySet( liveRef.current.el ) } onDeselect={ () => onChange( { opacity: undefined } ) }>
						<SteppedRange
							label={ __( 'Opacity', 'events-certificates' ) }
							index={ stepIndex( withDefault( el.opacity, 1 ), OPACITY_STEPS ) }
							nearest={ nearestStep( withDefault( el.opacity, 1 ), OPACITY_STEPS ) }
							names={ OPACITY_STEPS.map( ( o ) => `${ Math.round( o * 100 ) }%` ) }
							onStep={ ( i ) => onChange( { opacity: stepValue( i, OPACITY_STEPS ) } ) }
							open={ { min: 0, max: 100, value: Math.round( ( el.opacity ?? 1 ) * 100 ), onChange: ( v ) => onChange( { opacity: v / 100 } ) } }
							field={
								<UnitControl
									__next40pxDefaultSize
									label={ __( 'Opacity', 'events-certificates' ) }
									hideLabelFromVision
									min={ 0 }
									max={ 100 }
									step={ 1 }
									spinFactor={ 1 }
									units={ [ { value: '%', label: '%', step: 1 } ] }
									value={ `${ Math.round( ( el.opacity ?? 1 ) * 100 ) }%` }
									onChange={ ( v ) => {
										const opacity = opacityFrom( String( v ?? '' ) );
										if ( opacity !== undefined ) {
											onChange( { opacity } );
										}
									} }
								/>
							}
						/>
					</ToolsPanelItem>
				</ToolsPanel>
			) }


			{ tab === 'art' && el.type === 'text' && ( () => {
				// A text that is only fields edits as a placeholder (no chips), so their formats are chosen here.
				const runs = runsIn( el, language );
				const only = tokenOnly( runs );
				const info = fields();
				const formatted = only ? runs.map( ( r, i ) => ( { r, i } ) ).filter( ( { r } ) => 'field' in r && info[ r.field ]?.formats ) : [];
				return formatted.length ? (
					<div className="evcert-inspector__section">
						{ formatted.map( ( { r, i } ) => {
							const field = ( r as { field: string; format?: string } ).field;
							return (
								<SelectControl
									key={ i }
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									label={ sprintf( /* translators: %s: field name, e.g. Date of issue. */ __( 'Format: %s', 'events-certificates' ), info[ field ].label ) }
									value={ ( r as { format?: string } ).format || info[ field ].formats![ 0 ].key }
									options={ info[ field ].formats!.map( ( f ) => ( { label: `${ f.label } — ${ fieldValue( field, f.key, sample, locale ) }`, value: f.key } ) ) }
									onChange={ ( format ) => onChange( { runs: runs.map( ( x, j ) => ( j === i ? { ...x, format } : x ) ), text: undefined } as Partial< Element > ) }
								/>
							);
						} ) }
					</div>
				) : null;
			} )() }

			{ tab === 'art' && isDate && (
				<div className="evcert-inspector__section">
					<TextControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						label={ __( 'Date format', 'events-certificates' ) }
						placeholder={ sample.date_format || 'F j, Y' }
						value={ runsIn( el, language ).map( ( r ) => ( 'text' in r ? r.text : '' ) ).join( '' ) }
						help={ createInterpolateElement(
							/* translators: %s: the date as it is shown, e.g. October 31, 2026. <a>: link to the WordPress documentation of date formats. */
							sprintf( __( 'Shown as %s. Empty: the format of Settings → General. Write the letters as WordPress does, with a backslash before a letter that is a word (<a>documentation</a>).', 'events-certificates' ), fieldValue( 'issued_date', runsOf( el ).map( ( r ) => ( 'text' in r ? r.text : '' ) ).join( '' ) || undefined, sample, locale ) ),
							// eslint-disable-next-line jsx-a11y/anchor-has-content
							{ a: <a href="https://wordpress.org/documentation/article/customize-date-and-time-format/" target="_blank" rel="noreferrer" /> }
						) }
						onChange={ ( format ) => {
							const first = runsIn( el, language )[ 0 ] as { b?: boolean; i?: boolean } | undefined;
							const next = format.trim() ? [ { text: format, ...( first?.b ? { b: true } : {} ), ...( first?.i ? { i: true } : {} ) } ] : [];
							const patch = editedLanguagePatch( el as never, next, language, siteLocale );
							if ( patch ) {
								onChange( patch as Partial< Element > );
							}
						} }
					/>
				</div>
			) }

			{ tab === 'art' && el.type === 'image' && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ __( 'Settings', 'events-certificates' ) } resetAll={ () => onChange( { ratio: 'auto', fit: 'cover' } as Partial< Element > ) }>
					<ToolsPanelItem label={ __( 'Alternative text', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.alt } onDeselect={ () => onChange( { alt: '' } as Partial< Element > ) } isShownByDefault>
						<TextareaControl
							__nextHasNoMarginBottom
							label={ __( 'Alternative text', 'events-certificates' ) }
							value={ el.alt || '' }
							onChange={ ( alt ) => onChange( { alt } as Partial< Element > ) }
						/>
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Aspect ratio', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.ratio || 'auto' ) !== 'auto' } onDeselect={ () => onChange( { ratio: 'auto' } as Partial< Element > ) } isShownByDefault>
						<SelectControl
							__next40pxDefaultSize
							__nextHasNoMarginBottom
							label={ __( 'Aspect ratio', 'events-certificates' ) }
							value={ ( el.ratio || 'auto' ) as any }
							options={ [
								{ label: __( 'Original', 'events-certificates' ), value: 'auto' },
								{ label: __( 'Square - 1:1', 'events-certificates' ), value: '1' },
								{ label: __( 'Standard - 4:3', 'events-certificates' ), value: '4/3' },
								{ label: __( 'Portrait - 3:4', 'events-certificates' ), value: '3/4' },
								{ label: __( 'Classic - 3:2', 'events-certificates' ), value: '3/2' },
								{ label: __( 'Classic Portrait - 2:3', 'events-certificates' ), value: '2/3' },
								{ label: __( 'Wide - 16:9', 'events-certificates' ), value: '16/9' },
								{ label: __( 'Tall - 9:16', 'events-certificates' ), value: '9/16' },
							] }
							onChange={ async ( ratio ) => {
								const b = boxOf( el );
								let r = ratio.split( '/' ).map( Number ).reduce( ( x, y ) => x / y );
								if ( ratio === 'auto' ) {
									if ( ! el.src ) {
										onChange( { ratio } as Partial< Element > );
										return;
									}
									const n = await naturalSize( el.src ).catch( () => null );
									r = n ? n.width / n.height : b.w / b.h;
								}
								onChange( { ratio } as Partial< Element > );
								onBox( { ...b, h: Math.round( ( b.w / r ) * 100 ) / 100 } );
							} }
						/>
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Scale', 'events-certificates' ) } hasValue={ () => liveRef.current.el.fit === 'contain' } onDeselect={ () => onChange( { fit: 'cover' } as Partial< Element > ) } isShownByDefault>
						<ToggleGroupControl
							__next40pxDefaultSize
							__nextHasNoMarginBottom
							isBlock
							label={ __( 'Scale', 'events-certificates' ) }
							value={ el.fit || 'cover' }
							onChange={ ( fit ) => onChange( { fit } as Partial< Element > ) }
						>
							<ToggleGroupControlOption value="cover" label={ __( 'Cover', 'events-certificates' ) } />
							<ToggleGroupControlOption value="contain" label={ __( 'Contain', 'events-certificates' ) } />
						</ToggleGroupControl>
					</ToolsPanelItem>
				</ToolsPanel>
			) }

			{ tab === 'art' && el.type === 'svg' && <SvgSidebar el={ el } design={ design } mode={ mode } onChange={ ( patch ) => onChange( patch as Partial< Element > ) } /> }
			{ tab === 'art' && el.type === 'verification' && (
				<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ __( 'Verification', 'events-certificates' ) } resetAll={ () => onChange( { arrange: 'stack', align: 'center', qr: 44, gap: 2 } as Partial< Element > ) }>
					<ToolsPanelItem label={ __( 'Layout', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.arrange || 'stack' ) !== 'stack' } onDeselect={ () => onChange( { arrange: 'stack' } as Partial< Element > ) } isShownByDefault>
						<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Layout', 'events-certificates' ) } value={ el.arrange || 'stack' } onChange={ ( v ) => onChange( { arrange: v as 'stack' } as Partial< Element > ) }>
							<ToggleGroupControlOption value="stack" label={ __( 'Stack', 'events-certificates' ) } />
							<ToggleGroupControlOption value="row" label={ __( 'Row', 'events-certificates' ) } />
						</ToggleGroupControl>
					</ToolsPanelItem>
					<ToolsPanelItem label={ __( 'Alignment', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.align || 'center' ) !== 'center' } onDeselect={ () => onChange( { align: 'center' } as Partial< Element > ) } isShownByDefault>
						<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Alignment', 'events-certificates' ) } value={ el.align || 'center' } onChange={ ( v ) => onChange( { align: v as 'left' } as Partial< Element > ) }>
							<ToggleGroupControlOptionIcon value="left" icon={ alignLeft } label={ __( 'Left', 'events-certificates' ) } />
							<ToggleGroupControlOptionIcon value="center" icon={ alignCenter } label={ __( 'Center', 'events-certificates' ) } />
							<ToggleGroupControlOptionIcon value="right" icon={ alignRight } label={ __( 'Right', 'events-certificates' ) } />
						</ToggleGroupControl>
					</ToolsPanelItem>
					<ToolsPanelItem className="single-column" label={ __( 'QR code size', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.qr ?? 44 ) !== 44 } onDeselect={ () => onChange( { qr: 44 } as Partial< Element > ) } isShownByDefault>
						<NumberControl __next40pxDefaultSize step="any" label={ __( 'QR code size', 'events-certificates' ) } min={ 8 } value={ el.qr ?? 44 } onChange={ ( v ) => onChange( { qr: Math.max( 8, Number( v ) || 44 ) } as Partial< Element > ) } />
					</ToolsPanelItem>
					<ToolsPanelItem className="single-column" label={ __( 'Gap', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.gap ?? 2 ) !== 2 } onDeselect={ () => onChange( { gap: 2 } as Partial< Element > ) } isShownByDefault>
						<NumberControl __next40pxDefaultSize step="any" spinFactor={ 0.1 } label={ __( 'Gap', 'events-certificates' ) } min={ 0 } value={ el.gap ?? 2 } onChange={ ( v ) => onChange( { gap: Math.max( 0, Number( v ) || 0 ) } as Partial< Element > ) } />
					</ToolsPanelItem>
					<ToolsPanelItem className="single-column" label={ __( 'Code size', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.code?.size ?? 6.5 ) !== 6.5 } onDeselect={ () => onChange( { code: { ...el.code, size: 6.5 } } as Partial< Element > ) } isShownByDefault>
						<NumberControl __next40pxDefaultSize label={ __( 'Code size', 'events-certificates' ) } step="any" spinFactor={ 0.5 } min={ 3 } value={ el.code?.size ?? 6.5 } onChange={ ( v ) => onChange( { code: { ...el.code, size: Math.max( 3, Number( v ) || 6.5 ) } } as Partial< Element > ) } />
					</ToolsPanelItem>
					<ToolsPanelItem className="single-column" label={ __( 'Hint size', 'events-certificates' ) } hasValue={ () => ( liveRef.current.el.hint?.size ?? 6 ) !== 6 } onDeselect={ () => onChange( { hint: { ...el.hint, size: 6 } } as Partial< Element > ) } isShownByDefault>
						<NumberControl __next40pxDefaultSize label={ __( 'Hint size', 'events-certificates' ) } step="any" spinFactor={ 0.5 } min={ 3 } value={ el.hint?.size ?? 6 } onChange={ ( v ) => onChange( { hint: { ...el.hint, size: Math.max( 3, Number( v ) || 6 ) } } as Partial< Element > ) } />
					</ToolsPanelItem>
					<div className="evcert-color-items">
						<ColorItem label={ __( 'Code color', 'events-certificates' ) } value={ el.code?.color || '$muted' } clearTo="$muted" design={ design } mode={ mode } onChange={ ( c ) => onChange( { code: { ...el.code, color: c } } as Partial< Element > ) } />
						<ColorItem label={ __( 'Hint color', 'events-certificates' ) } value={ el.hint?.color || '$muted' } clearTo="$muted" design={ design } mode={ mode } onChange={ ( c ) => onChange( { hint: { ...el.hint, color: c } } as Partial< Element > ) } />
					</div>
				</ToolsPanel>
			) }

		</div>
	);
}

const AXIS_LABELS = () => ( {
	h: {
		start: [ __( 'From left', 'events-certificates' ) ],
		center: [ __( 'From center', 'events-certificates' ) ],
		end: [ __( 'From right', 'events-certificates' ) ],
	},
	v: {
		start: [ __( 'From top', 'events-certificates' ) ],
		center: [ __( 'From center', 'events-certificates' ) ],
		end: [ __( 'From bottom', 'events-certificates' ) ],
	},
} );

const PX_ONLY = [ { value: 'px', label: 'px', step: 1 } ];
const LEN_UNITS = [
	{ value: 'px', label: 'px', step: 0.01 },
	{ value: '%', label: '%', step: 0.1 },
];
const SIMPLE = /^-?\d*\.?\d+(pt|px|mm|cm|in|%)$/;

/**
 * A length: a value and a unit, like the block editor's dimension fields
 * (UnitControl). The settings button switches to a custom value that also
 * takes calc(), like the spacing controls' "Set custom size".
 */
function LengthField( { label, value, total, onChange, locked, menu, before, disabled, plain, units = LEN_UNITS }: { label: string; value: string; total: number; onChange: ( v: string ) => void; locked?: boolean; menu?: JSX.Element; before?: JSX.Element; disabled?: boolean; plain?: boolean; units?: typeof LEN_UNITS } ) {
	const [ custom, setCustom ] = useState( ! SIMPLE.test( value ) );
	const [ text, setText ] = useState( value );
	const [ focused, setFocused ] = useState( false );
	value = asPx( value );
	const shown = focused ? text : value;
	const valid = isLen( shown );
	const commitText = () => {
		if ( isLen( text ) && text !== value ) {
			onChange( /^-?\d*\.?\d+$/.test( text.trim() ) ? `${ text.trim() }px` : text.trim() );
		}
	};
	const toggle = (
		<Button
			size="small"
			icon={ settings }
			isPressed={ custom }
			label={ custom ? __( 'Use a value and unit', 'events-certificates' ) : __( 'Set custom value (calc)', 'events-certificates' ) }
			onClick={ () => {
				if ( custom && ! SIMPLE.test( value ) ) {
					onChange( `${ Math.round( parseLen( value, total ) * 100 ) / 100 }px` );
				}
				setCustom( ! custom );
			} }
		/>
	);
	return (
		<div className="evcert-length">
			<HStack className="evcert-length__header">
				<span className="evcert-length__label">{ label }</span>
				{ /* A button before the menu of the anchor (the reset of the axis). */ }
				{ before }
				{ menu }
				{ ! locked && ! disabled && ! plain && toggle }
			</HStack>
			{ locked || disabled ? (
				// Follows the other size (aspect ratio kept): shown, not edited.
				<UnitControl step="any" spinFactor={ 1 } __next40pxDefaultSize label={ label } hideLabelFromVision units={ units } value={ value } disabled onChange={ () => undefined } />
			) : custom ? (
				<TextControl
					__next40pxDefaultSize
					__nextHasNoMarginBottom
					label={ label }
					hideLabelFromVision
					value={ shown }
					className={ valid ? '' : 'is-invalid' }
					help={ valid ? `= ${ Math.round( parseLen( shown, total ) * 10 ) / 10 } px` : __( 'Use px, mm, % or calc(100% - 20px).', 'events-certificates' ) }
					onFocus={ () => { setText( value ); setFocused( true ); } }
					onBlur={ () => { commitText(); setFocused( false ); } }
					onKeyDown={ ( event: { key: string } ) => event.key === 'Enter' && commitText() }
					onChange={ setText }
				/>
			) : (
				<UnitControl step="any" spinFactor={ 1 }
					__next40pxDefaultSize
					label={ label }
					hideLabelFromVision
					units={ units }
					value={ value }
					onChange={ ( v ) => v && SIMPLE.test( v ) && v !== value && onChange( v ) }
				/>
			) }
		</div>
	);
}

/** Anchors per axis (start, centre, end, stretch) with open length fields, relative to the page or the safe margin. */
/** A number of points in a compact field (X, Y, width and height): what is typed is the number; the unit of the anchors is kept where they are written. */
function PointField( { label, value, onChange, disabled }: { label: string; value: number; onChange: ( v: number ) => void; disabled?: boolean } ) {
	return (
		<UnitControl
			__next40pxDefaultSize
			label={ label }
			labelPosition="top"
			step="any"
			spinFactor={ 1 }
			disabled={ disabled }
			units={ [ { value: 'px', label: 'px', default: 0 } ] }
			value={ `${ Math.round( value * 100 ) / 100 }px` }
			onChange={ ( next ) => {
				const n = Number.parseFloat( String( next ) );
				if ( Number.isFinite( n ) && n !== value ) {
					onChange( n );
				}
			} }
		/>
	);
}

/**
 * Where an element is and how big: the six alignments, then X and Y, then the width and the height (with the link of the aspect ratio), then the constraints (what the position is measured from:
 * the page or the margin, and the anchor of each axis with its offset). The order is that of the design tools (docs/decisions/0062).
 */
function Anchors( { part, el, stored, page, onChange, onBox, withSize = true, inGroup = false, flowed = false, own = false }: { own?: boolean; part: 'position' | 'anchor' | 'width' | 'height'; el: Element; stored: Element; page: Design[ 'page' ]; onChange: ( patch: Partial< Element > ) => void; onBox: ( b: { x: number; y: number; w: number; h: number } ) => void; withSize?: boolean; inGroup?: boolean; flowed?: boolean } ) {
	const labels = AXIS_LABELS();
	const b = { x: el.x as number, y: el.y as number, w: el.w as number, h: el.h as number };
	const layout: Layout = stored.layout || layoutFrom( { h: { mode: 'start' }, v: { mode: 'start' }, ref: inGroup ? 'parent' : 'page' }, b, page );
	const ref = refBox( page, layout.ref );
	const sameBox = ! ( page.safe > 0 );
	// A drawing that says no size on a side keeps saying none when the layout is made again (an alignment, an anchor): only the side that was filled gets its size.
	const set = ( next: Layout, filled?: 'w' | 'h' ) => onChange( keepEmpty( stored as never, { layout: next } as never, filled as never ) as Partial< Element > );
	// The anchor (left, center, right or fill) is what the element is measured from: the element stays where it is and the offset is written again from the
	// new anchor, in the unit it had. What moves it to a side is the Align row.
	const setMode = ( axis: 'h' | 'v', mode: AxisMode ) =>
		set( { ...layout, [ axis ]: anchorAxis( mode, axis === 'h' ? b.x : b.y, axis === 'h' ? b.w : b.h, layout[ axis ], axis === 'h' ? ref.x : ref.y, axis === 'h' ? ref.w : ref.h ) } );
	const setRef = ( r: 'page' | 'safe' ) => set( layoutFrom( { ...layout, ref: r }, b, page ) );
	const target = inGroup ? __( 'group', 'events-certificates' ) : layout.ref === 'safe' ? __( 'margin', 'events-certificates' ) : __( 'page', 'events-certificates' );
	const ratio = lockedRatio( stored );
	const side = ratio ? lockedSide( layout ) : null;
	// X, Y, the width and the height go through the box of the element: the anchors are written again from it, in the units they had. A locked ratio moves the other side with it.
	const move = ( patch: Partial< typeof b > ) => {
		const next = ratioPatch( b, patch, ratio );
		if ( flowed ) {
			onChange( { w: next.w, h: next.h } as Partial< Element > );
		} else {
			onBox( next );
		}
	};
	// Images keep their ratio from Settings > Aspect ratio; the other elements lock here.
	const canLock = canLockRatio( stored.type );
	const toggleLock = () => onChange( lockPatch( stored as never, b ) as Partial< Element > );
	const textHeight = heightMode( stored as never );
	// The sides that cannot be typed: the one an axis that fills decides (not in a row, a stack or a grid), and, locked, the other one too.
	const off = sizeDisabled( { fills: { w: false, h: false }, locked: canLock && !! stored.lock, textAuto: stored.type === 'text' && textHeight === 'auto' } );
	const textAuto = stored.type === 'text' && textHeight === 'auto';
	const withBox = () => ( { ...( stored as object ), x: b.x, y: b.y, w: b.w, h: b.h } as never );
	// Width and Height in px, mm, cm, in or % (a share of the box): what is typed goes to the box when it is in px and the block has no layout (the file stays as it is), and to the layout otherwise.
	const sizeField = ( side: 'w' | 'h', label: string, disabled?: boolean ) => {
		const sized = sizeIn( withBox(), side, page as never );
		const commit = ( next: string | undefined ) => {
			const text = String( next ?? '' ).trim();
			if ( side === 'h' && stored.type === 'text' ) {
				if ( text === '' ) {
					onChange( heightPatch( stored as never, b, page as never, 'auto' ) as Partial< Element > );
					return;
				}
				if ( textAuto && unitOf( text ) === 'px' ) {
					onChange( heightPatch( stored as never, { ...b, h: Number.parseFloat( text ) || b.h }, page as never, 'fixed' ) as Partial< Element > );
					return;
				}
			}
			if ( text === '' ) {
				// An SVG with a viewBox size on that side goes back to its viewBox's size; with none it keeps the size it has (not both empty).
				if ( stored.type === 'svg' && ( side === 'w' ? stored.vw : stored.vh ) !== undefined ) {
					onChange( clearSizePatch( withBox(), side, page as never ) as Partial< Element > );
				}
				return;
			}
			const unit = unitOf( text );
			if ( stored.type === 'svg' ) {
				// What keeps the other side as it was: empty stays empty.
				const patch = resizeSideLen( withBox(), side, text, page as never );
				onChange( keepEmpty( withBox(), patch, side ) as Partial< Element > );
				return;
			}
			// Another unit keeps the number typed (120px to % is 120%): the size is the one the number and the unit say.
			if ( unit === 'px' && ! stored.layout ) {
				const n = Number.parseFloat( text );
				if ( Number.isFinite( n ) && n !== b[ side ] ) {
					move( { [ side ]: n } );
				}
			} else {
				onChange( resizeSideLen( withBox(), side, text, page as never ) as Partial< Element > );
			}
		};
		// An SVG that says no size on a side is as big as its viewBox: the field is empty and says that size (clearing it is the Reset of the item, unless the viewBox says nothing).
		const svgEmpty = stored.type === 'svg' && sizeEmpty( withBox(), side );
		const empty = ( side === 'h' && textAuto ) || svgEmpty;
		return (
			<div className="evcert-length evcert-size-field">
				<HStack className="evcert-length__header">
					<span className="evcert-length__label">{ label }</span>
					{ /* A text with a height typed: a button as the settings of the other fields clears it, and the text is Auto again. When the height is only the placeholder (Auto) there is nothing to clear: the button stays in its place but is not seen (visibility, so the fields do not move when it comes and goes), and Width has one of the same size so the two fields stay level. */ }
					<HStack className="evcert-length__tools" spacing={ 0 } expanded={ false }>
					{ /* Fill: the width or the height becomes 100% (of the box the block is in), as the core's Fill; it is not seen when it already is, and does not move the fields. */ }
					<Button
						size="small"
						icon={ side === 'w' ? justifyStretch : justifyStretchVertical }
						label={ side === 'w' ? __( 'Fill the width', 'events-certificates' ) : __( 'Fill the height', 'events-certificates' ) }
						{ ...( sized.unit === '%' && Number.parseFloat( String( sized.value ) ) === 100 ? { 'aria-hidden': true, tabIndex: -1, style: { visibility: 'hidden' as const } } : {} ) }
						disabled={ disabled }
						onClick={ () => {
							// Fill: 100% of the box from its start (a text height says it as a mode of the height).
							if ( side === 'h' && stored.type === 'text' ) {
								onChange( heightPatch( stored as never, b, page as never, 'fill' ) as Partial< Element > );
							} else {
								const key = side === 'w' ? 'h' : 'v';
								set( { ...layout, [ key ]: fillAxis( layout[ key ] ) }, side );
							}
						} }
					/>
					{ stored.type === 'text' && (
						<Button
							size="small"
							icon={ reset }
							label={ __( 'Auto height', 'events-certificates' ) }
							{ ...( side === 'h' && ! textAuto ? {} : { 'aria-hidden': true, tabIndex: -1, style: { visibility: 'hidden' as const } } ) }
							onClick={ side === 'h' ? () => onChange( heightPatch( stored as never, b, page as never, 'auto' ) as Partial< Element > ) : undefined }
						/>
					) }
					</HStack>
				</HStack>
			<UnitControl
				step="any"
				spinFactor={ 1 }
				__next40pxDefaultSize
				label={ label }
				hideLabelFromVision
				disabled={ disabled }
				units={ SIZE_UNITS }
				// A text with no height is as tall as its lines: the field is empty and says Auto (the core's dimensions say Auto, not the number); clearing it makes the text Auto again.
				placeholder={ empty ? ( stored.type === 'text' ? __( 'Auto', 'events-certificates' ) : String( Math.round( b[ side ] * 100 ) / 100 ) ) : undefined }
				value={ empty ? '' : `${ sized.value }${ sized.unit }` }
				onChange={ commit }
			/>
			</div>
		);
	};

	return (
		<div className="evcert-anchors">
			{ part === 'position' && ! flowed && (() => {
				// Inline and Block go with the anchor of their axis, as the Corner shape does: the menu in the corner of the field has the icon of the anchor in use. Fill is only in the Layout panel (Justification and Alignment).
				const anchorLabels = { h: [ [ 'start', __( 'From start', 'events-certificates' ) ], [ 'center', __( 'Center offset', 'events-certificates' ) ], [ 'end', __( 'From end', 'events-certificates' ) ], [ 'inset', __( 'Inset', 'events-certificates' ) ] ], v: [ [ 'start', __( 'From start', 'events-certificates' ) ], [ 'center', __( 'Center offset', 'events-certificates' ) ], [ 'end', __( 'From end', 'events-certificates' ) ], [ 'inset', __( 'Inset', 'events-certificates' ) ] ] } as const;
				// An axis that says no size (the height of an Auto text, a drawing as big as its viewBox) has no box to be inset in; an inset whose size is no longer the box less the start twice is shown as what it is (from the start).
				const shown = ( axis: 'h' | 'v' ) => shownMode( layout[ axis ], axis === 'h' ? b.w : b.h, axis === 'h' ? ref.w : ref.h );
				const noSize = ( axis: 'h' | 'v' ) => layout[ axis ].size === undefined;
				const chooseAnchor = ( axis: 'h' | 'v', mode: AxisMode ) => setMode( axis, mode );
				const anchorMenu = ( axis: 'h' | 'v' ) => (
					<DropdownMenu
						className="evcert-anchor-menu"
						icon={ anchorIcons[ axis ][ shown( axis ) === 'inset' ? 'inset' : shown( axis ) ] }
						label={ axis === 'h' ? __( 'Inline measured from', 'events-certificates' ) : __( 'Block measured from', 'events-certificates' ) }
						popoverProps={ { placement: 'bottom-end', className: 'evcert-menu-fill' } }
						toggleProps={ { size: 'small' } }
						controls={ anchorLabels[ axis ].map( ( [ value, title ] ) => ( { title, icon: anchorIcons[ axis ][ value ], isActive: shown( axis ) === value, isDisabled: value === 'inset' && noSize( axis ), role: 'menuitemradio', onClick: () => chooseAnchor( axis, value ) } ) ) }
					/>
				);
				// What the field shows and takes is the offset of the mode the axis is in, in px (the file keeps the start: `axisOffset()` computes it). The box when the block has no layout and is from the start.
				const sizeOf = ( axis: 'h' | 'v' ) => ( axis === 'h' ? b.w : b.h );
				const totalOf = ( axis: 'h' | 'v' ) => ( axis === 'h' ? ref.w : ref.h );
				const typed = ( axis: 'h' | 'v', text: string ) => {
					const patch = typedPatch( !! stored.layout, layout, axis, text, ref, sizeOf( axis ), totalOf( axis ) );
					if ( ! patch ) {
						return;
					}
					if ( 'move' in patch ) {
						move( patch.move );
					} else {
						set( patch.layout );
					}
				};
				const positionField = ( axis: 'h' | 'v', label: string ) => {
					const mode = shown( axis );
					const offset = Math.round( axisOffset( { ...layout[ axis ], mode }, sizeOf( axis ), totalOf( axis ) ) * 100 ) / 100;
					// The reset: the offset of the mode the axis is in goes to 0 (the start, the center or the end). The button keeps its place when it does not apply (the offset is already 0), so the fields do not move.
					const at = axis === 'h' ? b.x - ref.x : b.y - ref.y;
					const atZero = axisAtZero( !! stored.layout, layout, axis, at, sizeOf( axis ), totalOf( axis ) );
					const resetButton = (
						<Button
							size="small"
							icon={ reset }
							label={ mode === 'inset' ? __( 'Zero inset', 'events-certificates' ) : mode === 'center' ? __( 'Zero center offset', 'events-certificates' ) : mode === 'end' ? __( 'Zero from end', 'events-certificates' ) : __( 'Zero from start', 'events-certificates' ) }
							{ ...( atZero ? { 'aria-hidden': true, tabIndex: -1, style: { visibility: 'hidden' as const } } : {} ) }
							onClick={ () => {
								const patch = axisResetPatch( !! stored.layout, layout, axis, ref, sizeOf( axis ), totalOf( axis ) );
								if ( 'move' in patch ) {
									move( patch.move );
								} else {
									set( patch.layout );
								}
							} }
						/>
					);
					return <LengthField key={ `${ axis }-${ mode }` } label={ label } before={ resetButton } menu={ anchorMenu( axis ) } plain units={ PX_ONLY } value={ `${ offset }px` } total={ totalOf( axis ) } onChange={ ( v ) => typed( axis, v ) } />;
				};
				return (
					<>
						<div className="evcert-grid-2 evcert-anchors__position">
							{ positionField( 'h', __( 'Inline', 'events-certificates' ) ) }
							{ positionField( 'v', __( 'Block', 'events-certificates' ) ) }
						</div>
					</>
				);
			} )() }
			{ part === 'width' && withSize && sizeField( 'w', __( 'Width', 'events-certificates' ), off.w ) }
			{ part === 'height' && withSize && (
				<div className="evcert-size-height">
					{ canLock && (
						<span className="evcert-size-link">
							<RatioLink locked={ !! stored.lock } onToggle={ toggleLock } />
						</span>
					) }
					{ sizeField( 'h', __( 'Height', 'events-certificates' ), stored.type === 'text' ? false : off.h ) }
				</div>
			) }
			{ part === 'anchor' && ! flowed && (
				<div className="evcert-anchors__anchor">
					{ /* With no safe margin the page and the margin are the same box: nothing to choose, so nothing is selected (what is stored stays). */ }
					<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom isBlock label={ __( 'Anchor', 'events-certificates' ) } value={ sameBox ? undefined : layout.ref || 'page' } onChange={ ( v ) => ! sameBox && setRef( v as 'page' | 'safe' ) }>
						<ToggleGroupControlOption value="page" label={ __( 'Page', 'events-certificates' ) } disabled={ sameBox } />
						<ToggleGroupControlOption value="safe" label={ __( 'Safe', 'events-certificates' ) } aria-label={ __( 'Safe margin', 'events-certificates' ) } disabled={ sameBox } showTooltip />
					</ToggleGroupControl>
				</div>
			) }
		</div>
	);
}
