/**
 * The space of a group, as the core's Dimensions has it with a custom value: a text field with the slider that goes by one beside it (a certificate has no spacing presets):
 * the padding, by axis (block: top and bottom, inline: left and right) or by side when unlinked, and the block spacing (the gap between
 * what a row, a stack or a grid places, the same along both, with no icon). The padding fields have the icon of what they set in front of them.
 */
import { Button, __experimentalHStack as HStack, Icon, Path, RangeControl, SVG, __experimentalUnitControl as UnitControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { link, linkOff } from '@wordpress/icons';
import type { Padding } from './model';
import { paddingPatch, paddingSidesOf } from './size';

const PX = [ { value: 'px', label: 'px', step: 1 } ];

/** The icons of the core's spacing controls (packages/icons: sides-all, sides-vertical, sides-horizontal): a stroke, and the sides that are not the ones set are at 25%. */
const sidesIcon = ( faint: string, solid: string ) => (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" focusable="false">
		{ faint && <Path opacity=".25" d={ faint } /> }
		<Path d={ solid } />
	</SVG>
);
const sidesVertical = sidesIcon( 'M5.5 7.5L5.5 16.5M18.5 16.5L18.5 7.5', 'M16.5 5.5L7.5 5.5M7.5 18.5L16.5 18.5' );
const sidesHorizontal = sidesIcon( 'M7.5 18.5L16.5 18.5M16.5 5.5L7.5 5.5', 'M18.5 16.5L18.5 7.5M5.5 7.5L5.5 16.5' );
const sidesTop = sidesIcon( 'M5.5 7.5L5.5 16.5M7.5 18.5L16.5 18.5M18.5 16.5L18.5 7.5', 'M16.5 5.5L7.5 5.5' );
const sidesRight = sidesIcon( 'M16.5 5.5L7.5 5.5M5.5 7.5L5.5 16.5M7.5 18.5L16.5 18.5', 'M18.5 16.5L18.5 7.5' );
const sidesBottom = sidesIcon( 'M18.5 16.5V7.5M16.5 5.5H7.5M5.5 7.5V16.5', 'M7.5 18.5H16.5' );
const sidesLeft = sidesIcon( 'M7.5 18.5L16.5 18.5M18.5 16.5L18.5 7.5M16.5 5.5L7.5 5.5', 'M5.5 7.5L5.5 16.5' );

/** A length in px typed in a field: its number, 0 when empty or not a number. */
const typed = ( text: string | undefined ): number => Math.max( 0, Number.parseFloat( text ?? '' ) || 0 );

function PxField( { label, icon: glyph, value, onChange }: { label: string; icon?: JSX.Element; value: number; onChange: ( n: number ) => void } ) {
	return (
		<HStack className="evcert-spacing__field" spacing={ 2 }>
			{ glyph && <Icon className="evcert-spacing__icon" icon={ glyph } size={ 24 } /> }
			<UnitControl step="any" spinFactor={ 1 } __next40pxDefaultSize label={ label } hideLabelFromVision units={ PX } min={ 0 } value={ value ? `${ value }px` : '' } placeholder="0" onChange={ ( v ) => onChange( typed( v ) ) } />
			{ /* The slider that goes by one beside the field, as the core's custom spacing and as the radius has it. */ }
			<RangeControl __next40pxDefaultSize __nextHasNoMarginBottom label={ label } hideLabelFromVision withInputField={ false } value={ value } min={ 0 } max={ 100 } step={ 1 } onChange={ ( v ) => v !== undefined && onChange( v ) } />
		</HStack>
	);
}

/**
 * The padding: the two axes, block (top and bottom) and inline (left and right), are shown at once; unlinked, each splits into its sides (top / block start, bottom /
 * block end, left / inline start, right / inline end). Linked again, an axis takes the value of both its sides.
 */
export function PaddingControl( { value, onChange }: { value: Padding | undefined; onChange: ( padding: Padding | undefined ) => void } ) {
	const sides = paddingSidesOf( value );
	const [ unlinked, setUnlinked ] = useState( sides.top !== sides.bottom || sides.left !== sides.right );
	const fields: Array< [ 'top' | 'right' | 'bottom' | 'left', string, JSX.Element ] > = [
		[ 'top', __( 'Top (block start)', 'events-certificates' ), sidesTop ],
		[ 'right', __( 'Right (inline end)', 'events-certificates' ), sidesRight ],
		[ 'bottom', __( 'Bottom (block end)', 'events-certificates' ), sidesBottom ],
		[ 'left', __( 'Left (inline start)', 'events-certificates' ), sidesLeft ],
	];
	return (
		<div className="evcert-spacing evcert-spacing--padding">
			<HStack className="evcert-radius__header">
				<span className="evcert-radius__legend">{ __( 'Padding', 'events-certificates' ) }</span>
				<Button size="small" icon={ unlinked ? linkOff : link } label={ unlinked ? __( 'Link sides', 'events-certificates' ) : __( 'Unlink sides', 'events-certificates' ) } onClick={ () => setUnlinked( ! unlinked ) } />
			</HStack>
			<div className="evcert-spacing__axes">
				{ unlinked ? (
					fields.map( ( [ side, label, glyph ] ) => <PxField key={ side } label={ label } icon={ glyph } value={ sides[ side ] } onChange={ ( n ) => onChange( paddingPatch( value, side, n ) ) } /> )
				) : (
					<>
						<PxField label={ __( 'Block', 'events-certificates' ) } icon={ sidesVertical } value={ sides.top } onChange={ ( n ) => onChange( paddingPatch( value, 'block', n ) ) } />
						<PxField label={ __( 'Inline', 'events-certificates' ) } icon={ sidesHorizontal } value={ sides.left } onChange={ ( n ) => onChange( paddingPatch( value, 'inline', n ) ) } />
					</>
				) }
			</div>
		</div>
	);
}

/** The block spacing: the gap between what a row, a stack or a grid places, one field for both the row and the column. */
export function GapControl( { value, onChange }: { value: number | undefined; onChange: ( gap: number | undefined ) => void } ) {
	return (
		<div className="evcert-spacing evcert-spacing--gap">
			<span className="evcert-radius__legend">{ __( 'Block spacing', 'events-certificates' ) }</span>
			<PxField label={ __( 'Block spacing', 'events-certificates' ) } value={ value ?? 0 } onChange={ ( n ) => onChange( n > 0 ? n : undefined ) } />
		</div>
	);
}
