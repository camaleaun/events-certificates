/**
 * The alignment of a text in the toolbar, as the core's AlignmentControl but for a text that inherits its alignment: the icon is the alignment it has, or the
 * page's (center) when it says none, and only an alignment that is said is selected. Picking the selected one takes it away (the text inherits again).
 */
import { ToolbarDropdownMenu } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { alignCenter, alignLeft, alignRight } from '@wordpress/icons';
import { alignState } from './panels';

type Align = 'left' | 'center' | 'right';

const ICONS = { left: alignLeft, center: alignCenter, right: alignRight };

export default function TextAlignControl( { value, onChange }: { value?: Align; onChange: ( align: Align | undefined ) => void } ) {
	const { icon, active } = alignState( value );
	const options: Array< [ Align, string ] > = [
		[ 'left', __( 'Align text left', 'events-certificates' ) ],
		[ 'center', __( 'Align text center', 'events-certificates' ) ],
		[ 'right', __( 'Align text right', 'events-certificates' ) ],
	];
	return (
		<ToolbarDropdownMenu
			icon={ ICONS[ icon ] }
			label={ __( 'Align text', 'events-certificates' ) }
			popoverProps={ { placement: 'bottom-start' } }
			controls={ options.map( ( [ align, title ] ) => ( { title, icon: ICONS[ align ], isActive: active === align, role: 'menuitemradio', onClick: () => onChange( active === align ? undefined : align ) } ) ) }
		/>
	);
}
