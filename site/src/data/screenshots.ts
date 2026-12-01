// The screenshots of the site and of WordPress.org: the source of truth. scripts/screenshots.mjs takes them on the throwaway demo
// sites (scripts/demo-sites.sh) seeded by ../bin/demo/seed.php. For each one:
//   scenario  the demo site it is taken on (standalone, gatherpress, wordcamp); `any` is taken on standalone
//   locales   the languages it is taken in (the English file is here, the others live in the translation repository)
//   path      the screen, with {event} {course} {design} filled from the seed's ids (.demo/<scenario>.json)
//   scene     a step in scripts/lib/scenes.mjs that puts the screen in the state to show
//   sources   the plugin files the picture depends on: when one changes after the capture, `npm run check` fails until it is taken again
//   usedIn    where it is shown: docs pages (group/page), or `catalog` for the scenario landings and the home
//   wporg     true: it is also a WordPress.org screenshot (the readme's `== Screenshots ==`, in this order)
export const viewport = { width: 1440, height: 900, scale: 2 };

export interface Screenshot {
	id: string;
	scenario: 'standalone' | 'gatherpress' | 'wordcamp';
	locales: string[];
	caption: string;
	path: string;
	scene?: string;
	sources: string[];
	usedIn: string[];
	wporg?: boolean;
}

export const screenshots: Screenshot[] = [
	{ id: 'generator', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The Generator: pick an event, preview each certificate, download.', path: '/wp-admin/admin.php?page=evcert-generator', sources: [ 'includes/events-generator.php', 'src/events-generator/', 'assets/scss/generator.scss' ], usedIn: [ 'start/first-certificate', 'catalog' ], wporg: true },
	{ id: 'participants', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The participants of an event, with the status, roles and certificates.', path: '/wp-admin/admin.php?page=evcert-event&event={event}&view=participants', sources: [ 'includes/events-admin.php', 'includes/class-people-table.php', 'assets/scss/events-admin.scss' ], usedIn: [ 'guides/events-and-participants', 'catalog' ], wporg: true },
	{ id: 'certificates', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The Certificates screen: issued, replaced and the Trash.', path: '/wp-admin/admin.php?page=evcert-certificate', sources: [ 'includes/admin.php', 'includes/class-list-table.php' ], usedIn: [ 'guides/verification', 'catalog' ], wporg: true },
	{ id: 'editor', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The template editor.', path: '/wp-admin/admin.php?page=evcert-template&template={design}&action=edit', scene: 'editor-panels', sources: [ 'src/editor/', 'assets/scss/editor-screen.scss' ], usedIn: [ 'guides/templates', 'catalog' ], wporg: true },
	{ id: 'editor-selection', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The template editor with several elements selected: the bar to group them, the layers and the options.', path: '/wp-admin/admin.php?page=evcert-template&template={design}&action=edit', scene: 'editor-select-all', sources: [ 'src/editor/', 'assets/scss/editor-screen.scss' ], usedIn: [ 'guides/group-blocks' ] },
	{ id: 'editor-inner-blocks', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'Editing a drawing: its place on the page, its dimensions, its view box and the blocks inside it (its paths).', path: '/wp-admin/admin.php?page=evcert-template&template={design}&action=edit', scene: 'editor-inner-blocks', sources: [ 'src/editor/SvgPanels.tsx', 'src/editor/SvgPanel.tsx', 'src/editor/Inserter.tsx', 'assets/scss/editor-screen.scss' ], usedIn: [ 'guides/templates', 'catalog' ] },
	{ id: 'editor-svg-code', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'A drawing is safe: its paths are blocks inside it, listed in Content, and the code box takes a pasted SVG (only filled paths are kept).', path: '/wp-admin/admin.php?page=evcert-template&template={design}&action=edit', scene: 'editor-svg-code', sources: [ 'src/editor/SvgPanels.tsx', 'src/editor/SvgPanel.tsx', 'src/media-chooser/svg-code.ts', 'assets/scss/editor-screen.scss' ], usedIn: [ 'guides/templates', 'catalog' ] },
	{ id: 'editor-text-tags', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'A text is words, values (tags) or both: here “took part in” is words and the event’s title is a value among them.', path: '/wp-admin/admin.php?page=evcert-template&template={design}&action=edit', scene: 'editor-text-tags', sources: [ 'src/editor/FieldText.tsx', 'src/editor/Editor.tsx', 'assets/scss/editor-screen.scss' ], usedIn: [ 'guides/templates', 'catalog' ] },
	{ id: 'export', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'Export to a file.', path: '/wp-admin/admin.php?page=evcert-export', sources: [ 'includes/bundle-admin.php', 'assets/scss/transfer.scss' ], usedIn: [ 'guides/export-and-import', 'catalog' ], wporg: true },
	{ id: 'settings', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The settings and the certificate signature.', path: '/wp-admin/admin.php?page=evcert-options&tab=certificates', sources: [ 'includes/admin-settings.php', 'assets/scss/settings.scss' ], usedIn: [ 'guides/settings' ], wporg: true },
	{ id: 'quick-admin', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The Quick generator in the admin: paste names, pick a template, download.', path: '/wp-admin/admin.php?page=evcert-quick-generator', sources: [ 'includes/generator.php', 'src/quick-generator/', 'assets/scss/quick-generator.scss' ], usedIn: [ 'use-cases/meetup-quick-generator', 'catalog' ] },
	{ id: 'public-generator', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The public page where attendees type their name and download their certificate.', path: '/certificate-generator/', scene: 'hide-tutorial', sources: [ 'includes/quick-generator.php', 'assets/es/quick-generator.js', 'assets/scss/quick-generator.scss' ], usedIn: [ 'use-cases/wordpress-meetup-public-generator', 'catalog' ] },
	{ id: 'events', scenario: 'standalone', locales: [ 'en', 'br' ], caption: 'The events of a course, one per class.', path: '/wp-admin/admin.php?page=evcert-event', sources: [ 'includes/events-admin.php', 'assets/scss/events-admin.scss' ], usedIn: [ 'use-cases/course-with-classes' ] },
	// GatherPress: the same plugin inside GatherPress's menus (demo site: npm run demo-sites -- gatherpress).
	{ id: 'gp-events', scenario: 'gatherpress', locales: [ 'en', 'br' ], caption: 'GatherPress events: the Certificates action of an event brings its RSVPs and check-ins.', path: '/wp-admin/edit.php?post_type=gatherpress_event', scene: 'hover-first-row', sources: [ 'includes/compat/gatherpress.php' ], usedIn: [ 'scenarios/gatherpress', 'catalog' ] },
	{ id: 'gp-participants', scenario: 'gatherpress', locales: [ 'en', 'br' ], caption: 'The participants of a GatherPress event: who RSVP’d, and who was checked in is marked attended.', path: '/wp-admin/admin.php?page=evcert-event&event={event}&view=participants', sources: [ 'includes/compat/gatherpress.php', 'includes/events-admin.php', 'includes/class-people-table.php' ], usedIn: [ 'use-cases/gatherpress-meetup', 'catalog' ] },
	{ id: 'gp-settings', scenario: 'gatherpress', locales: [ 'en', 'br' ], caption: 'The settings are a Certificates tab of GatherPress’s Settings.', path: '/wp-admin/edit.php?post_type=gatherpress_event&page=gatherpress_evcert_certificate_settings', sources: [ 'includes/compat/gatherpress.php', 'includes/admin-settings.php', 'assets/scss/settings.scss' ], usedIn: [ 'scenarios/gatherpress' ] },
	{ id: 'gp-certificates', scenario: 'gatherpress', locales: [ 'en', 'br' ], caption: 'The Certificates screen sits in the Events menu of GatherPress.', path: '/wp-admin/edit.php?post_type=gatherpress_event&page=evcert-certificate', sources: [ 'includes/compat/gatherpress.php', 'includes/admin.php', 'includes/class-list-table.php' ], usedIn: [ 'scenarios/gatherpress', 'catalog' ] },
];
