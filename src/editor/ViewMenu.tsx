/**
 * The View menu of the header, like the post editor's (editor-preview-dropdown, WP 7.0): one button, a globe when the site has more than one language (the View icon when not), and a menu of the groups
 * that exist (docs/decisions/0063): the screens (a development flag), the language the texts are edited in, Dark mode and Preview in a new tab (disabled until the preview is available). MenuGroup draws the
 * rule between groups; what the menu offers is decided by view-menu.ts.
 */
import { Button, DropdownMenu, MenuGroup, MenuItem, MenuItemsChoice, VisuallyHidden } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { check, desktop, external, globe, mobile, page, seen, tablet } from '@wordpress/icons';
import type { Device, Orientation, View } from './model';
import { languageChoices, viewMenu, type Locale, type WhenOnlyPreview } from './view-menu';

const ICONS = { globe, view: seen, desktop, tablet, mobile };

type Props = {
	locales: Locale[];
	siteLocale: string;
	language: string;
	onLanguage: ( language: string ) => void;
	darkEnabled: boolean;
	dark: boolean;
	onDark: ( dark: boolean ) => void;
	previewAvailable: boolean;
	onPreview: () => void;
	screenViews: boolean;
	view: View;
	onView: ( view: View ) => void;
	whenOnlyPreview?: WhenOnlyPreview;
};

export default function ViewMenu( { locales, siteLocale, language, onLanguage, darkEnabled, dark, onDark, previewAvailable, onPreview, screenViews, view, onView, whenOnlyPreview }: Props ) {
	const menu = viewMenu( { locales, siteLocale, darkEnabled, previewAvailable, screenViews, device: view.device, whenOnlyPreview } );
	if ( menu.button ) {
		return <Button size="compact" icon={ external } onClick={ onPreview } disabled={ menu.previewDisabled } accessibleWhenDisabled label={ __( 'Preview in new tab', 'events-certificates' ) } />;
	}
	if ( ! menu.show ) {
		return null;
	}
	const devices: Array< { value: Device; label: string; icon: typeof page } > = [
		{ value: 'page', label: __( 'Page (print)', 'events-certificates' ), icon: page },
		{ value: 'desktop', label: __( 'Desktop', 'events-certificates' ), icon: desktop },
		{ value: 'tablet', label: __( 'Tablet', 'events-certificates' ), icon: tablet },
		{ value: 'mobile', label: __( 'Mobile', 'events-certificates' ), icon: mobile },
	];
	const orientations: Array< [ Orientation, string ] > = [
		[ 'landscape', __( 'Landscape', 'events-certificates' ) ],
		[ 'portrait', __( 'Portrait', 'events-certificates' ) ],
	];
	const choices = languageChoices( locales, siteLocale );
	return (
		<DropdownMenu
			className={ `evcert-view-dropdown evcert-view-dropdown--${ menu.icon }` }
			icon={ ICONS[ menu.icon ] }
			label={ __( 'View', 'events-certificates' ) }
			popoverProps={ { placement: 'bottom-end' } }
			toggleProps={ { className: 'evcert-view-dropdown__toggle', size: 'compact' } as never }
			menuProps={ { 'aria-label': __( 'View options', 'events-certificates' ) } }
		>
			{ ( { onClose } ) => (
				<>
					{ menu.groups.map( ( group ) => {
						switch ( group ) {
							case 'devices':
								return (
									<MenuGroup key={ group }>
										<MenuItemsChoice
											onHover={ () => {} }
											choices={ devices.map( ( d ) => ( { value: d.value, label: d.label, info: undefined } ) ) }
											value={ view.device }
											onSelect={ ( device: string ) => onView( { ...view, device: device as Device } ) }
										/>
									</MenuGroup>
								);
							case 'orientation':
								return (
									<MenuGroup key={ group } label={ __( 'Orientation', 'events-certificates' ) }>
										<MenuItemsChoice
											onHover={ () => {} }
											choices={ orientations.map( ( [ value, label ] ) => ( { value, label, info: undefined } ) ) }
											value={ view.orientation }
											onSelect={ ( orientation: string ) => view.device !== 'page' && onView( { ...view, orientation: orientation as Orientation } ) }
										/>
									</MenuGroup>
								);
							case 'languages':
								return (
									<MenuGroup key={ group } label={ __( 'Language', 'events-certificates' ) }>
										<MenuItemsChoice
											onHover={ () => {} }
											choices={ choices.map( ( c ) => ( { value: c.value, label: c.label, info: c.isDefault ? __( 'Switch to site language', 'events-certificates' ) : __( 'Switch to this language', 'events-certificates' ) } ) ) }
											value={ language }
											onSelect={ onLanguage }
										/>
									</MenuGroup>
								);
							case 'dark':
								return (
									<MenuGroup key={ group }>
										<MenuItem role="menuitemcheckbox" isSelected={ dark } icon={ dark ? check : undefined } info={ dark ? __( 'Switch to light colors', 'events-certificates' ) : __( 'Switch to dark colors', 'events-certificates' ) } onClick={ () => onDark( ! dark ) }>
											{ __( 'Dark mode', 'events-certificates' ) }
										</MenuItem>
									</MenuGroup>
								);
							default:
								return (
									<MenuGroup key={ group }>
										<MenuItem
											role="menuitem"
											icon={ external }
											iconPosition="right"
											disabled={ menu.previewDisabled }
											{ ...( { accessibleWhenDisabled: true } as object ) }
											onClick={ () => { onPreview(); onClose(); } }
										>
											{ __( 'Preview in new tab', 'events-certificates' ) }
											<VisuallyHidden as="span">{ __( '(opens in a new tab)', 'events-certificates' ) }</VisuallyHidden>
										</MenuItem>
									</MenuGroup>
								);
						}
					} ) }
				</>
			) }
		</DropdownMenu>
	);
}
