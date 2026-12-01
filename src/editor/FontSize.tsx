/**
 * The font size of a text, built as WordPress's own FontSizePicker (a label and a small button that switches between the list of sizes and an open field with a slider),
 * because the native one cannot do what a certificate needs: its custom field has no step, so 12.5 pt is rounded to 13, and it sends whole numbers back.
 *
 *   - The list is in points (8 to 42), as if no theme.json made presets.
 *   - The open field takes pt, px, mm, cm or in, keeps what is typed up to eight decimals (as CSS does), steps by 0.1 and shows it with no zeros at the end.
 *   - The size is a number of points or a length with its unit ("4.4mm"), as a line height's is; the field shows the unit it is written in.
 *
 * It opens in the open field by itself when the size is not one of the list (or its unit is not points).
 */
import { BaseControl, Button, Dropdown, Flex, FlexItem, Icon, MenuGroup, MenuItem, __experimentalHStack as HStack, RangeControl, __experimentalSpacer as Spacer, __experimentalUnitControl as UnitControl } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { check, chevronDown, settings } from '@wordpress/icons';
import { FONT_SIZE_CHOICES, fontSizeChange, fontSizeOptions, fontSizeShown, fontSizeSlider, fontSizeText, fontSizeUnit, isCustomSize, sizePt } from './size';

type Props = {
	/** Points (a number), or a length with its unit ("4.4mm"): the unit the field shows is the one the size is written in. */
	size?: number | string;
	/** `undefined` is the Default: no size is said, and the text is drawn at 14 pt. */
	onChange: ( size: number | string | undefined ) => void;
};

export default function FontSize( { size, onChange }: Props ) {
	const id = useInstanceId( FontSize, 'evcert-font-size' );
	const [ custom, setCustom ] = useState( () => size !== undefined && isCustomSize( size ) );
	// The field is made again when it loses focus, so what was typed ("12.50") is shown as it was understood ("12.5").
	const [ synced, setSynced ] = useState( 0 );
	const unit = fontSizeUnit( size );
	const pt = sizePt( size );
	const shown = fontSizeShown( size );
	const slider = fontSizeSlider( unit );

	const { options, selected } = fontSizeOptions( size, { default: __( 'Default', 'events-certificates' ), custom: __( 'Custom', 'events-certificates' ) } );

	return (
		<fieldset className="components-font-size-picker evcert-font-size" aria-labelledby={ id }>
			<HStack className="components-font-size-picker__header evcert-font-size__header">
				<BaseControl.VisualLabel id={ id } className="evcert-font-size__label">
					{ __( 'Font size', 'events-certificates' ) }
				</BaseControl.VisualLabel>
				<Button
					className="evcert-font-size__toggle"
					label={ custom ? __( 'Use size preset', 'events-certificates' ) : __( 'Set custom size', 'events-certificates' ) }
					icon={ settings }
					isPressed={ custom }
					size="small"
					onClick={ () => setCustom( ! custom ) }
				/>
			</HStack>
			<div>
				{ ! custom && (
					// A popover, not the select's own list: it flips to open upwards (and shrinks) when there is no room below, and the sidebar that scrolls does not cut it.
					<Dropdown
						className="evcert-font-size__select"
						popoverProps={ { placement: 'bottom-start', flip: true, resize: true, offset: 4, className: 'evcert-font-size__popover' } }
						renderToggle={ ( { isOpen, onToggle } ) => (
							<Button className="evcert-font-size__select-button" aria-haspopup="listbox" aria-expanded={ isOpen } aria-label={ __( 'Size', 'events-certificates' ) } onClick={ onToggle }>
								<span>{ ( options.find( ( o ) => o.key === selected ) || options[ 0 ] ).name }</span>
								<Icon icon={ chevronDown } size={ 18 } />
							</Button>
						) }
						renderContent={ ( { onClose } ) => (
							<MenuGroup>
								{ options.map( ( o ) => (
									<MenuItem
										key={ o.key }
										role="menuitemradio"
										isSelected={ o.key === selected }
										icon={ o.key === selected ? check : undefined }
										iconPosition="right"
										onClick={ () => {
											// Default says no size; a size of the list is in points; "Custom" is the size it already is.
											if ( o.key === 'default' ) {
												onChange( undefined );
											} else if ( o.key !== 'custom' ) {
												onChange( Number( o.key ) );
											}
											onClose();
										} }
									>
										{ o.name }
									</MenuItem>
								) ) }
							</MenuGroup>
						) }
					/>
				) }
				{ custom && (
					<Flex className="components-font-size-picker__custom-size-control">
						<FlexItem isBlock>
							<UnitControl
								key={ `${ unit }-${ synced }` }
								__next40pxDefaultSize
								label={ __( 'Size', 'events-certificates' ) }
								labelPosition="top"
								hideLabelFromVision
								step="any"
								spinFactor={ 0.1 }
								min={ 0 }
								units={ FONT_SIZE_CHOICES.map( ( value ) => ( { value, label: value } ) ) }
								unit={ unit }
								value={ shown }
								onBlur={ () => setSynced( ( n ) => n + 1 ) }
								onChange={ ( next ) => {
									// The control says the same number in the new unit first when the unit is changed: that is only the unit (the size is kept).
									const value = next ? fontSizeChange( next, size, unit ) : undefined;
									if ( value !== undefined ) {
										onChange( value );
									}
								} }
							/>
						</FlexItem>
						<FlexItem isBlock>
							<Spacer marginX={ 2 } marginBottom={ 0 }>
								<RangeControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									className="components-font-size-picker__custom-input"
									label={ __( 'Size', 'events-certificates' ) }
									hideLabelFromVision
									withInputField={ false }
									{ ...slider }
									value={ Math.min( slider.max, Number.parseFloat( fontSizeText( pt, unit ) ) ) }
									onChange={ ( v ) => {
										if ( v !== undefined && v > 0 ) {
											const value = fontSizeChange( `${ v }${ unit }`, size, unit );
											if ( value !== undefined ) {
												onChange( value );
											}
										}
									} }
								/>
							</Spacer>
						</FlexItem>
					</Flex>
				) }
			</div>
		</fieldset>
	);
}
