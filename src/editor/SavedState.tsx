/**
 * The state of saving, the first thing on the header's right side as in the post editor (its PostSavedState): "Saving…" with a cloud while it saves, "Saved" with a check when nothing
 * changed (and for a second after a save, even if the design changed in that second), "Unsaved changes" when something did. A button that does nothing, so it is off.
 */
import { Button } from '@wordpress/components';
import { usePrevious } from '@wordpress/compose';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { check, cloud } from '@wordpress/icons';
import { savedState, type EditorStatus } from './save-state';

export default function SavedState( { status }: { status: EditorStatus } ) {
	const [ forced, setForced ] = useState( false );
	const previous = usePrevious( status );
	useEffect( () => {
		if ( previous === 'saving' && status !== 'saving' ) {
			setForced( true );
			const timer = window.setTimeout( () => setForced( false ), 1000 );
			return () => window.clearTimeout( timer );
		}
		return undefined;
	}, [ status ] ); // eslint-disable-line react-hooks/exhaustive-deps
	const state = savedState( status, forced );
	if ( ! state ) {
		return null;
	}
	const text = { saving: __( 'Saving…', 'events-certificates' ), saved: __( 'Saved', 'events-certificates' ), unsaved: __( 'Unsaved changes', 'events-certificates' ) }[ state ];
	return (
		<Button
			className={ `evcert-saved-state is-${ state }${ state === 'saving' ? ' components-animate__loading' : '' }` }
			variant="tertiary"
			size="compact"
			icon={ state === 'saved' ? check : state === 'saving' ? cloud : undefined }
			disabled
			accessibleWhenDisabled
		>
			{ text }
		</Button>
	);
}
