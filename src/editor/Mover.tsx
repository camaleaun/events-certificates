/**
 * The movers of the toolbar over an element (or several): Bring forward and Send backward, two small chevrons one above the other, as the block toolbar of the post editor has them
 * (the markup and the class names are those of the block editor's BlockMover, so its stylesheet draws them). A button is off at the end of the list it moves in.
 */
import { Button, ToolbarGroup, ToolbarItem } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { chevronDown, chevronUp } from '@wordpress/icons';

type Props = {
	/** Whether sending forward (or back) would change anything: `canReorder()` of tree.ts. */
	canUp?: boolean;
	canDown?: boolean;
	onOrder: ( to: 'up' | 'down' ) => void;
};

export default function Mover( { canUp = true, canDown = true, onOrder }: Props ) {
	return (
		<ToolbarGroup className="block-editor-block-mover">
			<div className="block-editor-block-mover__move-button-container">
				<ToolbarItem>
					{ ( props ) => (
						<Button
							__next40pxDefaultSize
							{ ...props }
							className="block-editor-block-mover-button is-up-button"
							icon={ chevronUp }
							label={ __( 'Bring forward', 'events-certificates' ) }
							disabled={ ! canUp }
							accessibleWhenDisabled
							onClick={ canUp ? () => onOrder( 'up' ) : undefined }
						/>
					) }
				</ToolbarItem>
				<ToolbarItem>
					{ ( props ) => (
						<Button
							__next40pxDefaultSize
							{ ...props }
							className="block-editor-block-mover-button is-down-button"
							icon={ chevronDown }
							label={ __( 'Send backward', 'events-certificates' ) }
							disabled={ ! canDown }
							accessibleWhenDisabled
							onClick={ canDown ? () => onOrder( 'down' ) : undefined }
						/>
					) }
				</ToolbarItem>
			</div>
		</ToolbarGroup>
	);
}
