/**
 * The Hide dialog, as the core's (block-editor block-visibility/modal) with the two places a certificate has instead of viewports: the editor (Edit), and the published content (View: the
 * page and the PDF). A place is on when the blocks are hidden there; with several blocks that differ it is mixed until it is chosen (docs/decisions/0078).
 */
import { Button, CheckboxControl, Flex, FlexItem, Modal } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { Place } from './hidden';

type State = 'on' | 'off' | 'mixed';

type Props = {
	/** How many blocks it is for. */
	count: number;
	/** What the blocks are now, for each place. */
	initial: Record< Place, State >;
	/** What was changed: a place the person did not touch is left out (blocks that differ keep what they have). */
	onApply: ( change: { edit?: boolean; view?: boolean } ) => void;
	onClose: () => void;
};

export default function VisibilityModal( { count, initial, onApply, onClose }: Props ) {
	const [ state, setState ] = useState< Record< Place, State > >( initial );
	const change = ( place: Place ) => ( state[ place ] !== initial[ place ] ? { [ place ]: state[ place ] === 'on' } : {} );
	const dirty = state.edit !== initial.edit || state.view !== initial.view;
	const item = ( place: Place, label: string ) => (
		<li className="evcert-visibility-modal__item">
			<CheckboxControl
				__nextHasNoMarginBottom
				label={ label }
				checked={ state[ place ] === 'on' }
				indeterminate={ state[ place ] === 'mixed' }
				onChange={ ( on ) => setState( { ...state, [ place ]: on ? 'on' : 'off' } ) }
			/>
		</li>
	);
	return (
		<Modal title={ count > 1 ? __( 'Hide blocks', 'events-certificates' ) : __( 'Hide block', 'events-certificates' ) } onRequestClose={ onClose } overlayClassName="block-editor-block-visibility-modal" size="small">
			<form
				onSubmit={ ( event ) => {
					event.preventDefault();
					if ( dirty ) {
						onApply( { ...change( 'edit' ), ...change( 'view' ) } );
					}
					onClose();
				} }
			>
				<fieldset className="evcert-visibility-modal__options">
					<legend>{ count > 1 ? __( 'Select where you want to hide the blocks. Changes will apply to all selected blocks.', 'events-certificates' ) : __( 'Select where you want to hide the block.', 'events-certificates' ) }</legend>
					{ /* eslint-disable-next-line jsx-a11y/no-redundant-roles */ }
					<ul role="list" className="evcert-visibility-modal__list">
						{ item( 'edit', __( 'Hide in the editor', 'events-certificates' ) ) }
						{ item( 'view', __( 'Omit from the certificate', 'events-certificates' ) ) }
					</ul>
				</fieldset>
				<Flex className="block-editor-block-lock-modal__actions" justify="flex-end" expanded={ false }>
					<FlexItem>
						<Button variant="tertiary" onClick={ onClose } __next40pxDefaultSize>
							{ __( 'Cancel', 'events-certificates' ) }
						</Button>
					</FlexItem>
					<FlexItem>
						<Button variant="primary" type="submit" accessibleWhenDisabled disabled={ ! dirty } __next40pxDefaultSize>
							{ __( 'Apply', 'events-certificates' ) }
						</Button>
					</FlexItem>
				</Flex>
			</form>
		</Modal>
	);
}
