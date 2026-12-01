/**
 * The state buttons of the block toolbar, in the group of the block's icon as the core's are (block-toolbar/index.tsx: the block icon, the "Hidden" button and the lock button, then the
 * mover): a Hidden button once the block is hidden, a lock button once it is locked. Each stays, once shown, until the selection changes, so unlocking does not move the buttons under the
 * pointer (the core keeps them until the toolbar is mounted again). The Hidden button opens the Hide dialog, the lock button the lock dialog.
 */
import { ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { lock, seen, unlock, unseen } from '@wordpress/icons';

type Props = {
	/** What the buttons are for: when it changes they start again (a button is shown only for a block that has what it says). */
	selectionKey: string;
	hidden: boolean;
	locked: boolean;
	/** The lock button is for one block, as the core's. */
	withLock?: boolean;
	onHide: () => void;
	onLock: () => void;
};

export default function BlockStateButtons( { selectionKey, hidden, locked, withLock = true, onHide, onLock }: Props ) {
	const [ seenState, setSeen ] = useState( { key: selectionKey, hidden: false, locked: false } );
	const current = seenState.key === selectionKey ? seenState : { key: selectionKey, hidden: false, locked: false };
	if ( ( hidden && ! current.hidden ) || ( locked && ! current.locked ) ) {
		setSeen( { key: selectionKey, hidden: current.hidden || hidden, locked: current.locked || locked } );
	}
	const showHidden = hidden || current.hidden;
	const showLock = withLock && ( locked || current.locked );
	return (
		<>
			{ showHidden && (
				<ToolbarGroup className="block-editor-block-visibility-toolbar">
					<ToolbarButton icon={ hidden ? unseen : seen } label={ hidden ? __( 'Hidden', 'events-certificates' ) : __( 'Visible', 'events-certificates' ) } onClick={ onHide } />
				</ToolbarGroup>
			) }
			{ showLock && (
				<ToolbarGroup className="block-editor-block-lock-toolbar">
					<ToolbarButton icon={ locked ? lock : unlock } label={ locked ? __( 'Unlock', 'events-certificates' ) : __( 'Lock', 'events-certificates' ) } onClick={ onLock } aria-haspopup="dialog" />
				</ToolbarGroup>
			) }
		</>
	);
}
