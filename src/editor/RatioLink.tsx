/**
 * The lock of the aspect ratio between Width and Height: a small button with the aspect ratio icon, plain when the ratio is free ("Lock aspect ratio") and a dark filled
 * button with the icon inverted when it is kept ("Unlock aspect ratio"). Locked, changing one side changes the other.
 */
import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { aspectRatio } from '@wordpress/icons';

export default function RatioLink( { locked, onToggle }: { locked: boolean; onToggle: () => void } ) {
	return (
		<Button
			className={ `evcert-ratio-link${ locked ? ' is-locked' : '' }` }
			size="small"
			iconSize={ 24 }
			icon={ aspectRatio }
			label={ locked ? __( 'Unlock aspect ratio', 'events-certificates' ) : __( 'Lock aspect ratio', 'events-certificates' ) }
			showTooltip
			onClick={ onToggle }
		/>
	);
}
