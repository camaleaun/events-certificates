/**
 * The card at the top of the Certificate tab, as the post editor's (editor/post-card-panel): the icon of the template, its name (up to two lines) and the Actions menu, which renames it
 * (docs/decisions/0104). The core's own card is bound to the editor's stores, so this is made of the public components.
 */
import { DropdownMenu, Icon, MenuGroup, MenuItem, __experimentalHStack as HStack, __experimentalText as Text, __experimentalVStack as VStack } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { moreVertical } from '@wordpress/icons';
import { certificateTemplate } from './icons';
import { templateTitle } from './template-name';

export default function TemplateCard( { title, onRename }: { title: string; onRename: ( opener?: HTMLElement | null ) => void } ) {
	return (
		<VStack spacing={ 1 } className="evcert-template-card">
			<HStack spacing={ 2 } alignment="flex-start" className="evcert-template-card__header">
				<Icon className="evcert-template-card__icon" icon={ certificateTemplate } />
				<Text className="evcert-template-card__title" as="h2">
					<span className="evcert-template-card__title-name">{ templateTitle( title ) }</span>
				</Text>
				<DropdownMenu className="evcert-template-card__actions" icon={ moreVertical } label={ __( 'Actions', 'events-certificates' ) } toggleProps={ { size: 'small' } as never } popoverProps={ { placement: 'bottom-end' } }>
					{ ( { onClose }: { onClose: () => void } ) => (
						<MenuGroup>
							<MenuItem
								onClick={ () => {
									// The dialog gives the focus back to the button of this menu when it closes (the menu, which had it, is gone by then).
									const opener = document.querySelector< HTMLElement >( '.evcert-template-card__actions button' );
									onClose();
									onRename( opener );
								} }
							>
								{ __( 'Rename', 'events-certificates' ) }
							</MenuItem>
						</MenuGroup>
					) }
				</DropdownMenu>
			</HStack>
		</VStack>
	);
}
