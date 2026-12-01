/**
 * The color pickers of an element: the indicator and the label of a color (ColorItem, as the core's color row), and what its popover offers
 * (ColorChoices): the Theme and the Elements of the design, a custom color and Clear. The page's background uses ColorChoices too.
 * Which swatch is marked, what picking does and when Clear is offered is color-selection.ts (docs/decisions/0097).
 */
import { Button, ColorIndicator, ColorPalette, Dropdown, __experimentalHStack as HStack } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import { stockName } from './base';
import { canClear, colorLabel, isEmptyColor, ownColor, pickerValue, selectedSwatch, swatchKey, swatchPicked } from './color-selection';
import { color, colorGroups, colorIn, swatchName, type Design, type Mode } from './model';

export { colorLabel };

/**
 * The colors to choose from, in a popover: the Theme and the Elements of the design as two groups (a name is in one or the other: a reference, "$base" or "$background", says which),
 * a custom color, and Clear (back to `clearTo`). Only a reference to a swatch marks it; choosing the marked one again keeps the color.
 */
export function ColorChoices( { value, design, mode, onChange, clearTo = '', drawing = false }: { value?: string; design: Design; mode: Mode; onChange: ( v: string ) => void; clearTo?: string; drawing?: boolean } ) {
	const hex = ( c: string ) => ( c === 'transparent' ? '#ffffff00' : c );
	type Item = { slug: string; name: string; color: string };
	const groups: Array< { name: 'theme' | 'elements'; items: Item[] } > = [
		...( design.palette?.length ? [ { name: 'theme' as const, items: design.palette.map( ( s ) => ( { slug: s.slug, name: stockName( swatchName( s ) ), color: s.color } ) ) } ] : [] ),
		...colorGroups( design ).map( ( group ) => ( { name: group.name, items: group.keys.map( ( k ) => ( { slug: k, name: stockName( design.colors[ k ].name ), color: hex( colorIn( design, design.colors[ k ], mode ) ) } ) ) } ) ),
	];
	return (
		<div className="evcert-colors__plain">
			<ColorPalette
				// A Theme swatch and an Element can share a slug: the slug carries its group (`t:` or `e:`), so only the one the value refers to is marked.
				colors={ groups.map( ( group ) => ( { name: group.name === 'theme' ? __( 'Theme', 'events-certificates' ) : __( 'Elements', 'events-certificates' ), colors: group.items.map( ( i ) => ( { ...i, slug: `${ group.name === 'theme' ? 't' : 'e' }:${ i.slug }` } ) ) } ) ) }
				value={ pickerValue( design, value, mode ) }
				selectedSlug={ swatchKey( selectedSwatch( design, value ) ) }
				enableAlpha
				clearable={ false }
				onChange={ ( picked, _group, slug ) => {
					const next = swatchPicked( picked, slug, value );
					// The marked swatch chosen again says nothing: the color is kept (Clear is the button below).
					if ( next !== null ) {
						onChange( next );
					}
				} }
			/>
			<div className="evcert-color-popover__footer">
				<Button variant="tertiary" size="small" disabled={ ! canClear( drawing ? ownColor( value ) : value, clearTo ) } accessibleWhenDisabled onClick={ () => onChange( clearTo ) }>
					{ __( 'Clear', 'events-certificates' ) }
				</Button>
			</div>
		</div>
	);
}

/** A color item like the block editor's ColorGradientDropdown (indicator + name, the choices in a dropdown). */
export function ColorItem( { label, value, design, mode, onChange, clearTo = '', compact = false, emptyLabel, drawing = false }: { label: string; value?: string; design: Design; mode: Mode; onChange: ( v: string ) => void; clearTo?: string; compact?: boolean; emptyLabel?: string; drawing?: boolean } ) {
	const shown = color( design, value, mode );
	return (
		<Dropdown
			className="evcert-color-item"
			popoverProps={ { placement: 'left-start', offset: 36, shift: true, className: 'evcert-colors__popover-wrap' } }
			renderToggle={ ( { isOpen, onToggle } ) => (
				// As the core's color row: the indicator and the label, nothing at the end; the color's name is the tooltip and the accessible name.
				<Button
					__next40pxDefaultSize
					className={ `evcert-color-item__toggle${ isOpen ? ' is-open' : '' }${ compact ? ' is-compact' : '' }` }
					onClick={ onToggle }
					aria-expanded={ isOpen }
					label={ sprintf( /* translators: 1: what the color is for (Text, Fill…), 2: the color's name. */ __( '%1$s: %2$s', 'events-certificates' ), label, colorLabel( design, value, emptyLabel ) ) }
					showTooltip
				>
					<HStack justify="flex-start">
						{ /* No color (nothing, none, transparent, a clear hex, the current color) is the empty circle: a diagonal from the bottom left to the top right. */ }
						<ColorIndicator colorValue={ isEmptyColor( design, value, mode ) ? undefined : shown } />
						{ ! compact && <span className="evcert-color-item__name">{ label }</span> }
					</HStack>
				</Button>
			) }
			renderContent={ () => <ColorChoices value={ value } design={ design } mode={ mode } onChange={ onChange } clearTo={ clearTo } drawing={ drawing } /> }
		/>
	);
}
