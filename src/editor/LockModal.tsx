/**
 * The lock dialog, as the core's (block-editor block-lock/modal), with its markup and its classes (`block-editor-block-lock-modal__*`, styled by the
 * block editor's own stylesheet): "Lock all", "Lock movement" and "Lock removal" as checkboxes, and for a group "Apply to all blocks inside". There is
 * no "Lock editing": the core offers it only to the Navigation block. It opens from the Options menu of the toolbar and of a row of the List.
 */
import { Button, CheckboxControl, Flex, FlexItem, Icon, Modal, ToggleControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { lock as lockIcon, unlock as unlockIcon } from '@wordpress/icons';

export type Lock = { move: boolean; remove: boolean };

type Props = {
	/** What is being locked: a block's name, or how many blocks. */
	name: string;
	/** What is locked now (every block of the selection has it). */
	initial: Lock;
	/** Whether a group is among them: its blocks inside can be locked too. */
	hasGroup: boolean;
	onApply: ( lock: Lock, deep: boolean ) => void;
	onClose: () => void;
};

export default function LockModal( { name, initial, hasGroup, onApply, onClose }: Props ) {
	const [ lock, setLock ] = useState< Lock >( initial );
	const [ deep, setDeep ] = useState( false );
	const all = lock.move && lock.remove;
	const mixed = ( lock.move || lock.remove ) && ! all;
	const dirty = lock.move !== initial.move || lock.remove !== initial.remove || ( hasGroup && deep );
	return (
		<Modal title={ sprintf( /* translators: %s: the name of the block. */ __( 'Lock %s', 'events-certificates' ), name ) } onRequestClose={ onClose } size="small" overlayClassName="block-editor-block-lock-modal">
			<form
				onSubmit={ ( event ) => {
					event.preventDefault();
					if ( dirty ) {
						onApply( lock, deep );
					}
					onClose();
				} }
			>
				<fieldset className="block-editor-block-lock-modal__options">
					<legend>{ __( 'Select the features you want to lock', 'events-certificates' ) }</legend>
					<ul role="list" className="block-editor-block-lock-modal__checklist">
						<li>
							<CheckboxControl __nextHasNoMarginBottom className="block-editor-block-lock-modal__options-all" label={ __( 'Lock all', 'events-certificates' ) } checked={ all } indeterminate={ mixed } onChange={ ( on ) => setLock( { move: on, remove: on } ) } />
							<ul role="list" className="block-editor-block-lock-modal__checklist">
								<li className="block-editor-block-lock-modal__checklist-item">
									<CheckboxControl __nextHasNoMarginBottom label={ __( 'Lock movement', 'events-certificates' ) } checked={ lock.move } onChange={ ( move ) => setLock( { ...lock, move } ) } />
									<Icon className="block-editor-block-lock-modal__lock-icon" icon={ lock.move ? lockIcon : unlockIcon } />
								</li>
								<li className="block-editor-block-lock-modal__checklist-item">
									<CheckboxControl __nextHasNoMarginBottom label={ __( 'Lock removal', 'events-certificates' ) } checked={ lock.remove } onChange={ ( remove ) => setLock( { ...lock, remove } ) } />
									<Icon className="block-editor-block-lock-modal__lock-icon" icon={ lock.remove ? lockIcon : unlockIcon } />
								</li>
							</ul>
						</li>
					</ul>
					{ hasGroup && <ToggleControl __nextHasNoMarginBottom className="block-editor-block-lock-modal__template-lock" label={ __( 'Apply to all blocks inside', 'events-certificates' ) } checked={ deep } onChange={ () => setDeep( ! deep ) } /> }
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
