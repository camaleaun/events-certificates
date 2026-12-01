/**
 * The commands of the plugin's own screens (docs/decisions/0064): where to go, a new template, the tabs of the settings and a search of the templates. The core palette already lists the menu items;
 * these are what it cannot know: a page with no menu item, a tab, a template. Pure, so it is tested; index.tsx registers them.
 */
import { __, sprintf } from '@wordpress/i18n';

export type AdminConfig = {
	urls: Partial< Record< 'certificates' | 'events' | 'templates' | 'newTemplate' | 'quick' | 'export' | 'import' | 'settings', string > >;
	tabs: Array< { slug: string; label: string; url: string } >;
	templates: Array< { id: number; title: string; url: string } >;
};

export type AdminCommand = { name: string; label: string; url: string };

export function adminCommands( config: AdminConfig ): AdminCommand[] {
	const u = config.urls;
	const places: Array< [ string, string, string | undefined ] > = [
		[ 'go-certificates', __( 'Go to Certificates', 'events-certificates' ), u.certificates ],
		[ 'go-events', __( 'Go to Events', 'events-certificates' ), u.events ],
		[ 'go-templates', __( 'Go to Templates', 'events-certificates' ), u.templates ],
		[ 'go-quick', __( 'Go to Quick generator', 'events-certificates' ), u.quick ],
		[ 'go-export', __( 'Go to Export', 'events-certificates' ), u.export ],
		[ 'go-import', __( 'Go to Import', 'events-certificates' ), u.import ],
		[ 'go-settings', __( 'Go to Settings', 'events-certificates' ), u.settings ],
		[ 'new-template', __( 'New template', 'events-certificates' ), u.newTemplate ],
	];
	return [
		...places.filter( ( [ , , url ] ) => !! url ).map( ( [ name, label, url ] ) => ( { name: `evcert/admin-${ name }`, label, url: url as string } ) ),
		...config.tabs.map( ( tab ) => ( { name: `evcert/admin-settings-${ tab.slug }`, label: sprintf( /* translators: %s: the name of a tab of the settings (Features, Issuing…). */ __( 'Settings: %s', 'events-certificates' ), tab.label ), url: tab.url } ) ),
	];
}

const plain = ( text: string ) => text.normalize( 'NFD' ).replace( /[̀-ͯ]/g, '' ).toLowerCase();

/** The templates a search finds: any part of the name, with no regard for accents or case; no search offers none. */
export function templateCommands( templates: AdminConfig[ 'templates' ], search: string ): Array< AdminCommand & { id: number } > {
	const term = plain( search.trim() );
	if ( ! term ) {
		return [];
	}
	// The palette gives what was typed whole, the words of the command included ("Open template: Bas"): a template matches by its name or by its command.
	return templates
		.map( ( t ) => ( { id: t.id, name: `evcert/admin-template-${ t.id }`, label: sprintf( /* translators: %s: the name of a certificate template. */ __( 'Open template: %s', 'events-certificates' ), t.title ), url: t.url } ) )
		.filter( ( cmd, i ) => plain( templates[ i ].title ).includes( term ) || plain( cmd.label ).includes( term ) );
}
