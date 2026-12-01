/**
 * The dialog that renames the template, as the post editor's Rename (core-actions rename-post): a Name field and Cancel / Save. It changes the name in the editor, which is saved with
 * the template (the editor says "Unsaved changes" until then); an empty name is allowed, the template is then called the Certificate (docs/decisions/0104).
 */
import { __experimentalHStack as HStack, __experimentalVStack as VStack, Button, Modal, TextControl } from '@wordpress/components';
import { speak } from '@wordpress/a11y';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { renamedTitle, templateTitle } from './template-name';

export default function TemplateRenameModal( { title, onSave, onClose }: { title: string; onSave: ( title: string ) => void; onClose: () => void } ) {
	const [ value, setValue ] = useState( title );
	const submit = () => {
		const next = renamedTitle( value, title );
		if ( next.changed ) {
			onSave( next.title );
			speak( sprintf( /* translators: %s: the name of the template. */ __( 'Template name changed to: "%s".', 'events-certificates' ), templateTitle( next.title ) ), 'assertive' );
		}
		onClose();
	};
	return (
		<Modal title={ __( 'Rename', 'events-certificates' ) } onRequestClose={ onClose } overlayClassName="evcert-template-rename" focusOnMount="firstContentElement" size="medium">
			<form
				onSubmit={ ( event ) => {
					event.preventDefault();
					submit();
				} }
			>
				<VStack spacing="5">
					<TextControl __next40pxDefaultSize __nextHasNoMarginBottom value={ value } label={ __( 'Name', 'events-certificates' ) } placeholder={ templateTitle( '' ) } onChange={ setValue } onFocus={ ( event ) => event.target.select() } />
					<HStack justify="right">
						<Button __next40pxDefaultSize variant="tertiary" onClick={ onClose }>
							{ __( 'Cancel', 'events-certificates' ) }
						</Button>
						<Button __next40pxDefaultSize variant="primary" type="submit">
							{ __( 'Save', 'events-certificates' ) }
						</Button>
					</HStack>
				</VStack>
			</form>
		</Modal>
	);
}
