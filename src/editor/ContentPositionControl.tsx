/**
 * The content position of a text with a height in the toolbar, as the Cover block's (block-editor's BlockAlignmentMatrixControl): a button with the icon of the cell in use that opens
 * the 3 x 3 matrix. A cell writes the alignment into `align` and the vertical position into `verticalAlign` (src/editor/text-box.ts, docs/decisions/0075).
 */
import { AlignmentMatrixControl, Dropdown, ToolbarButton } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { contentPatch, contentPosition } from './text-box';
import { TEXT_ALIGN, type Element } from './model';

export default function ContentPositionControl( { el, onPatch }: { el: Element; onPatch: ( patch: Partial< Element > ) => void } ) {
	const value = contentPosition( el as never, TEXT_ALIGN ) as never;
	return (
		<Dropdown
			popoverProps={ { placement: 'bottom-start' } }
			renderToggle={ ( { isOpen, onToggle } ) => (
				<ToolbarButton
					icon={ <AlignmentMatrixControl.Icon value={ value } /> }
					label={ __( 'Change content position', 'events-certificates' ) }
					aria-expanded={ isOpen }
					onClick={ onToggle }
				/>
			) }
			renderContent={ () => (
				<div className="evcert-content-position-popover">
					<AlignmentMatrixControl label={ __( 'Content position', 'events-certificates' ) } width={ 80 } value={ value } onChange={ ( next: string ) => onPatch( contentPatch( next, TEXT_ALIGN ) as Partial< Element > ) } />
				</div>
			) }
		/>
	);
}
