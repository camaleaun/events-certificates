/**
 * The rename dialog, as the core's (block-editor block-rename/modal): a Name field that starts with the name, the block's own title as the placeholder, and Cancel / Save. An empty
 * name, or the block's own title, puts the name back to what it was before (the name is left out of the file).
 */
import { __experimentalHStack as HStack, __experimentalVStack as VStack, Button, Modal, TextControl } from '@wordpress/components';
import { speak } from '@wordpress/a11y';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

type Props = {
	/** The name the block has now (empty when it has none of its own). */
	name: string;
	/** What it is called when it has no name of its own (its type). */
	original: string;
	/** The new name, or undefined to take the name away. */
	onSave: ( name: string | undefined ) => void;
	onClose: () => void;
};

export default function RenameModal( { name, original, onSave, onClose }: Props ) {
	const [ edited, setEdited ] = useState< string >();
	const shown = edited ?? name;
	const changed = edited !== undefined && edited !== name;
	const reset = edited === original || ( edited ?? '' ).trim() === '';
	const valid = changed || edited === original;
	const submit = () => {
		const next = reset ? undefined : ( edited as string ).trim();
		speak( sprintf( next === undefined ? /* translators: %s: the block's name. */ __( 'Block name reset to: "%s".', 'events-certificates' ) : /* translators: %s: the block's name. */ __( 'Block name changed to: "%s".', 'events-certificates' ), next ?? original ), 'assertive' );
		onSave( next );
		onClose();
	};
	return (
		<Modal title={ __( 'Rename', 'events-certificates' ) } onRequestClose={ onClose } overlayClassName="block-editor-block-rename-modal" focusOnMount="firstContentElement" size="small">
			<form
				onSubmit={ ( event ) => {
					event.preventDefault();
					if ( valid ) {
						submit();
					}
				} }
			>
				<VStack spacing="3">
					<TextControl __next40pxDefaultSize __nextHasNoMarginBottom value={ shown } label={ __( 'Name', 'events-certificates' ) } placeholder={ original } onChange={ setEdited } onFocus={ ( event ) => event.target.select() } />
					<HStack justify="right">
						<Button __next40pxDefaultSize variant="tertiary" onClick={ onClose }>
							{ __( 'Cancel', 'events-certificates' ) }
						</Button>
						<Button __next40pxDefaultSize accessibleWhenDisabled disabled={ ! valid } variant="primary" type="submit">
							{ __( 'Save', 'events-certificates' ) }
						</Button>
					</HStack>
				</VStack>
			</form>
		</Modal>
	);
}
