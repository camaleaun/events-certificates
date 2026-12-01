/**
 * Registers the commands of the plugin's own screens in the command palette (Cmd/Ctrl + K): see commands.ts and includes/admin-commands.php.
 */
import { useCommandLoader, useCommands } from '@wordpress/commands';
import { createRoot } from '@wordpress/element';
import { chevronLeft, plus } from '@wordpress/icons';
import { adminCommands, templateCommands, type AdminConfig } from './commands';

declare global {
	interface Window {
		evcertAdminCommands?: AdminConfig;
	}
}

function Commands( { config }: { config: AdminConfig } ) {
	const go = ( url: string ) => ( { close }: { close: () => void } ) => {
		close();
		window.location.href = url;
	};
	useCommands(
		adminCommands( config ).map( ( cmd ) => ( {
			name: cmd.name,
			label: cmd.label,
			icon: cmd.name.endsWith( 'new-template' ) ? plus : chevronLeft,
			category: 'command' as const,
			context: 'root',
			callback: go( cmd.url ),
		} ) )
	);
	useCommandLoader( {
		name: 'evcert/admin-templates',
		context: 'root',
		hook: ( { search }: { search: string } ) => ( {
			isLoading: false,
			commands: templateCommands( config.templates, search ).map( ( cmd ) => ( { name: cmd.name, label: cmd.label, icon: chevronLeft, callback: go( cmd.url ) } ) ),
		} ),
	} );
	return null;
}

const config = window.evcertAdminCommands;
if ( config ) {
	const host = document.createElement( 'div' );
	host.hidden = true;
	document.body.appendChild( host );
	createRoot( host ).render( <Commands config={ config } /> );
}
