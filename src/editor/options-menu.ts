/**
 * The Options menu of a block, as a list (pure: tested in tests/js/options-menu.test.mjs). The block toolbar, the toolbar of several blocks and the List's menu of a row show this
 * one list, in the post editor's order with its shortcuts: Copy, Cut, Duplicate, Add before, Add after | Group, Lock, Rename, Hide | Delete. What the post has no equivalent for
 * (Add note, Create pattern, Edit as HTML) is not here, and the shortcut of an item the post gives none (Lock) is not shown. Align, for several blocks, is ours: a design tool's.
 */
import { __ } from '@wordpress/i18n';
import { display } from './shortcuts';

export type MenuId =
	| 'copy' | 'cut' | 'duplicate' | 'add-before' | 'add-after'
	| 'align-left' | 'align-center' | 'align-right' | 'align-top' | 'align-middle' | 'align-bottom'
	| 'group' | 'row' | 'stack' | 'grid' | 'ungroup' | 'lock' | 'rename' | 'visibility' | 'delete';

export type MenuEntry = { id: MenuId; label: string; shortcut?: string; disabled?: boolean; info?: string };
export type MenuSection = { label?: string; entries: MenuEntry[] };

export type MenuInput = {
	/** Whether the keys are the Mac's (⌘⌥⇧) or the others' (Ctrl+Alt+Shift). */
	mac: boolean;
	/** How many blocks the menu is for. */
	count: number;
	/** The one block is a group (it can be ungrouped). */
	oneGroup: boolean;
	/** Whether these blocks can be put in a group. */
	canGroup: boolean;
	allLocked: boolean;
	/** Whether the blocks are hidden (so the item shows them). */
	hiddenAnywhere: boolean;
	/** Whether what is selected has to stay (the code of authenticity…): it cannot be cut or deleted. */
	required: boolean;
	/** Whether Grid is offered as a way to group (the flag `evcert_editor_grid`; off by default). */
	grid?: boolean;
};

export function optionsMenu( input: MenuInput ): MenuSection[] {
	const { mac, count, oneGroup, canGroup, allLocked, hiddenAnywhere, required } = input;
	const keys = display( mac );
	const one = count === 1;
	const out: MenuSection[] = [];

	out.push( {
		entries: [
			{ id: 'copy', label: __( 'Copy', 'events-certificates' ), shortcut: keys.primary( 'c' ) },
			{ id: 'cut', label: __( 'Cut', 'events-certificates' ), shortcut: keys.primary( 'x' ), disabled: required },
			{ id: 'duplicate', label: __( 'Duplicate', 'events-certificates' ), shortcut: keys.primaryShift( 'd' ) },
			...( one
				? ( [
						{ id: 'add-before', label: __( 'Add before', 'events-certificates' ), shortcut: keys.primaryAlt( 't' ) },
						{ id: 'add-after', label: __( 'Add after', 'events-certificates' ), shortcut: keys.primaryAlt( 'y' ) },
				  ] as MenuEntry[] )
				: [] ),
		],
	} );

	if ( count > 1 ) {
		out.push( {
			label: __( 'Align', 'events-certificates' ),
			entries: [
				{ id: 'align-left', label: __( 'Align left', 'events-certificates' ) },
				{ id: 'align-center', label: __( 'Align center', 'events-certificates' ) },
				{ id: 'align-right', label: __( 'Align right', 'events-certificates' ) },
				{ id: 'align-top', label: __( 'Align top', 'events-certificates' ) },
				{ id: 'align-middle', label: __( 'Align middle', 'events-certificates' ) },
				{ id: 'align-bottom', label: __( 'Align bottom', 'events-certificates' ) },
			],
		} );
	}

	const manage: MenuEntry[] = [];
	if ( one && oneGroup ) {
		manage.push( { id: 'ungroup', label: __( 'Ungroup', 'events-certificates' ), shortcut: keys.primaryShift( 'g' ) } );
	} else if ( canGroup ) {
		manage.push( { id: 'group', label: __( 'Group', 'events-certificates' ), shortcut: keys.primary( 'g' ) } );
		if ( ! one ) {
			manage.push(
				{ id: 'row', label: __( 'Row', 'events-certificates' ) },
				{ id: 'stack', label: __( 'Stack', 'events-certificates' ) },
				...( input.grid ? [ { id: 'grid' as const, label: __( 'Grid', 'events-certificates' ) } ] : [] )
			);
		}
	}
	manage.push( { id: 'lock', label: allLocked ? __( 'Unlock', 'events-certificates' ) : __( 'Lock', 'events-certificates' ) } );
	if ( one ) {
		manage.push( { id: 'rename', label: __( 'Rename', 'events-certificates' ), shortcut: keys.primaryAlt( 'r' ) } );
	}
	manage.push( { id: 'visibility', label: hiddenAnywhere ? __( 'Show', 'events-certificates' ) : __( 'Hide', 'events-certificates' ), shortcut: keys.primaryShift( 'h' ) } );
	out.push( { entries: manage } );

	out.push( {
		entries: [
			{
				id: 'delete',
				label: __( 'Delete', 'events-certificates' ),
				shortcut: keys.access( 'z' ),
				disabled: required,
				info: required ? ( one ? __( 'Required: it can be moved, not deleted.', 'events-certificates' ) : __( 'Required: they can be moved, not deleted.', 'events-certificates' ) ) : undefined,
			},
		],
	} );

	return out;
}
