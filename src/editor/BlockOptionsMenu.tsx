/**
 * The items of the Options menu of a block, from the one list in options-menu.ts: the block toolbar, the toolbar of several blocks and the List's menu of a row all render this, so
 * they are the same menu in the same order, with the post editor's shortcuts.
 */
import { MenuGroup, MenuItem } from '@wordpress/components';
import { lock, unlock } from '@wordpress/icons';
import { VARIATIONS } from './GroupPanel';
import { alignEdge } from './icons';
import { gridEnabled } from './features';
import { optionsMenu, type MenuId, type MenuInput } from './options-menu';

/** What each item does (an item with no handler is left out). */
export type OptionHandlers = Partial< Record< MenuId, () => void > >;

const ALIGN_ICONS: Partial< Record< MenuId, JSX.Element > > = {
	'align-left': alignEdge.left,
	'align-center': alignEdge.centerH,
	'align-right': alignEdge.right,
	'align-top': alignEdge.top,
	'align-middle': alignEdge.middleV,
	'align-bottom': alignEdge.bottom,
};
const VARIATION_ICONS: Partial< Record< MenuId, JSX.Element > > = { group: VARIATIONS[ 0 ].icon, row: VARIATIONS[ 1 ].icon, stack: VARIATIONS[ 2 ].icon, grid: VARIATIONS[ 3 ].icon };

export default function BlockOptionsMenu( { input, handlers, onClose, only }: { input: MenuInput; handlers: OptionHandlers; onClose?: () => void; only?: MenuId[] } ) {
	const sections = optionsMenu( { ...input, grid: gridEnabled() } );
	const item = ( entry: ReturnType< typeof optionsMenu >[ number ][ 'entries' ][ number ] ) => (
		<MenuItem
			key={ entry.id }
			// As the post's: no icons in the list, but Lock's (on the right); the alignments and the ways to group, which are ours, keep theirs.
			icon={ entry.id === 'lock' ? ( input.allLocked ? unlock : lock ) : ALIGN_ICONS[ entry.id ] || ( input.count > 1 ? VARIATION_ICONS[ entry.id ] : undefined ) }
			shortcut={ entry.shortcut }
			disabled={ entry.disabled }
			info={ entry.info }
			// In the List's menu (the core's group holds the item): Group and Lock go before the core's Rename, Hide after it (style.scss).
			className={ only ? ( entry.id === 'visibility' ? 'evcert-layer-item evcert-layer-item--after' : 'evcert-layer-item evcert-layer-item--before' ) : undefined }
			onClick={ () => {
				handlers[ entry.id ]?.();
				onClose?.();
			} }
		>
			{ entry.label }
		</MenuItem>
	);
	// Only some of the items (the List's menu, where the core's own group holds them): the items alone, in order.
	if ( only ) {
		return <>{ sections.flatMap( ( section ) => section.entries ).filter( ( entry ) => handlers[ entry.id ] && only.includes( entry.id ) ).map( item ) }</>;
	}
	return (
		<>
			{ sections.map( ( section ) => {
				const entries = section.entries.filter( ( entry ) => handlers[ entry.id ] );
				return entries.length ? (
					<MenuGroup key={ section.label || entries[ 0 ].id } label={ section.label }>
						{ entries.map( item ) }
					</MenuGroup>
				) : null;
			} ) }
		</>
	);
}
