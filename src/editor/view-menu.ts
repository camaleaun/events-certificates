/**
 * What the View menu of the editor offers (docs/decisions/0063): the languages (only with more than one), the screens (a development flag), Dark mode (only when Settings offers it) and Preview in a new tab.
 * The groups are the ones that exist, in that order; a menu with only a Preview has nothing to choose, so the button is hidden (or kept as a plain Preview button: WHEN_ONLY_PREVIEW).
 */
import type { Device } from './model';

export type Locale = { locale: string; name: string };
export type Group = 'devices' | 'orientation' | 'languages' | 'dark' | 'preview';
export type WhenOnlyPreview = 'hide' | 'button' | 'menu';

/** What the header does when the menu would hold only the Preview: hide the button, keep the plain Preview button, or show the one-item menu. */
export const WHEN_ONLY_PREVIEW: WhenOnlyPreview = 'button';

/** The locale as the site writes it (pt_BR). */
export const normalizeLocale = ( locale: string ): string => locale.replace( '-', '_' );

/** The languages of the menu: the site's first (the default), the others as they come, each once. */
export function languageChoices( locales: Locale[], siteLocale: string ): Array< { value: string; label: string; isDefault: boolean } > {
	const site = normalizeLocale( siteLocale );
	const seen = new Set< string >();
	const list = locales
		.map( ( l ) => ( { value: normalizeLocale( l.locale ), label: l.name } ) )
		.filter( ( l ) => ! seen.has( l.value ) && !! seen.add( l.value ) )
		.map( ( l ) => ( { ...l, isDefault: l.value === site } ) );
	return [ ...list.filter( ( l ) => l.isDefault ), ...list.filter( ( l ) => ! l.isDefault ) ];
}

type Input = {
	locales: Locale[];
	siteLocale: string;
	darkEnabled: boolean;
	previewAvailable: boolean;
	/** The development flag that adds the screens (Desktop, Tablet, Mobile) to the menu. */
	screenViews: boolean;
	device: Device;
	whenOnlyPreview?: WhenOnlyPreview;
};

export function viewMenu( input: Input ): { show: boolean; icon: 'globe' | 'view' | Exclude< Device, 'page' >; groups: Group[]; previewDisabled: boolean; button?: boolean } {
	const languages = languageChoices( input.locales, input.siteLocale ).length > 1;
	const groups: Group[] = [
		...( input.screenViews ? ( [ 'devices', 'orientation' ] as Group[] ) : [] ),
		...( languages ? ( [ 'languages' ] as Group[] ) : [] ),
		...( input.darkEnabled ? ( [ 'dark' ] as Group[] ) : [] ),
		'preview',
	];
	const onlyPreview = groups.length === 1;
	const mode = input.whenOnlyPreview || WHEN_ONLY_PREVIEW;
	const icon = input.screenViews && input.device !== 'page' ? input.device : languages ? 'globe' : 'view';
	return {
		show: ! onlyPreview || mode === 'menu',
		icon,
		groups,
		previewDisabled: ! input.previewAvailable,
		...( onlyPreview && mode === 'button' ? { button: true } : {} ),
	};
}
