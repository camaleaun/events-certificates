/**
 * The toolbar over several selected elements, as the block toolbar of several blocks (block-editor/src/components/block-toolbar): first the icon of the type when all are the
 * same (or "multiple elements" when not) that turns them into a group, then the movers, the four ways to group them (Group, Row, Stack, Grid) and, last, the Options menu with
 * what can be done with all of them. docs/decisions/0056.
 */
import TextAlignControl from './TextAlignControl';
import { DropdownMenu, Popover, Toolbar, ToolbarButton, ToolbarDropdownMenu, ToolbarGroup, ToolbarItem } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { copy, moreVertical } from '@wordpress/icons';
import Mover from './Mover';
import BlockOptionsMenu from './BlockOptionsMenu';
import BlockStateButtons from './BlockStateButtons';
import { isMac } from './shortcuts';

import { alignEdge, cut, elementIcon } from './icons';

import { toolbarAnchor } from './toolbar-place';

import { isLocked as anyLock, type AlignSide } from './tree';

import { VARIATIONS } from './GroupPanel';

import type { Element } from './model';

type Props = {
	anchor: globalThis.Element | null;
	els: Element[];
	/** The type when all are the same (its icon leads the bar), else null. */
	type: { type: string; slot?: string } | null;
	canGroup: boolean;
	/** Whether every one of them has to stay (Delete is off). */
	required: boolean;
	onGroup: ( arrange?: ( typeof VARIATIONS )[ number ][ 'arrange' ] ) => void;
	onOrder: ( to: 'up' | 'down' | 'top' | 'bottom' ) => void;
	/** Whether sending them forward (or back) would change anything: the movers are off when all are at that end of their lists. */
	canUp?: boolean;
	canDown?: boolean;
	onToggle: ( key: 'hidden' ) => void;
	/** Opens the lock dialog for the blocks selected. */
	onLock: () => void;
	onDuplicate: () => void;
	onRemove: () => void;
	onCopy?: () => void;
	onCut?: () => void;
	/** Aligns them to a side of the box they make together. */
	onAlign?: ( side: AlignSide ) => void;
	/** The alignment of the texts, when they all are texts: the one they share (or none), and what choosing one does for all. */
	textAlign?: 'left' | 'center' | 'right';
	onTextAlign?: ( align: 'left' | 'center' | 'right' | undefined ) => void;
};

/** The six alignments, in the order of a design tool's align bar: the three of the horizontal axis, then the three of the vertical. */
export const ALIGNS = (): Array< [ AlignSide, JSX.Element, string ] > => [
	[ 'left', alignEdge.left, __( 'Align left', 'events-certificates' ) ],
	[ 'center', alignEdge.centerH, __( 'Align center', 'events-certificates' ) ],
	[ 'right', alignEdge.right, __( 'Align right', 'events-certificates' ) ],
	[ 'top', alignEdge.top, __( 'Align top', 'events-certificates' ) ],
	[ 'middle', alignEdge.middleV, __( 'Align middle', 'events-certificates' ) ],
	[ 'bottom', alignEdge.bottom, __( 'Align bottom', 'events-certificates' ) ],
];

export default function SelectionToolbar( { anchor, els, type, canGroup, required, onGroup, onOrder, canUp = true, canDown = true, onToggle, onLock, onDuplicate, onRemove, onCopy, onCut, onAlign, textAlign, onTextAlign }: Props ) {
	if ( ! anchor ) {
		return null;
	}
	const isLocked = els.some( ( el ) => anyLock( el ) );
	const allHidden = els.every( ( el ) => el.hidden );
	const label = __( 'Multiple blocks selected', 'events-certificates' );
	return (
		<Popover anchor={ toolbarAnchor( anchor ) } variant="unstyled" animate={ false } focusOnMount={ false } placement="bottom-start" resize={ false } flip={ false } shift offset={ 0 } className="evcert-element-toolbar-popover">
			<Toolbar label={ __( 'Selection tools', 'events-certificates' ) } className="evcert-element-toolbar">
				<ToolbarGroup className="block-editor-block-toolbar__block-controls">
					<ToolbarDropdownMenu
						icon={ type ? elementIcon( type.type as Element[ 'type' ], type.slot ) : copy }
						label={ label }
						controls={ [
							VARIATIONS.map( ( v ) => ( {
								title: v.label,
								icon: v.icon,
								isDisabled: ! canGroup,
								onClick: () => onGroup( v.arrange ),
							} ) ),
						] }
					/>
					<BlockStateButtons selectionKey={ els.map( ( el ) => el.id ).join( ',' ) } hidden={ els.some( ( el ) => !! el.hidden ) } locked={ false } withLock={ false } onHide={ () => onToggle( 'hidden' ) } onLock={ onLock } />
					<Mover canUp={ canUp } canDown={ canDown } onOrder={ onOrder } />
				</ToolbarGroup>
				{ onTextAlign && (
					<ToolbarGroup>
						<TextAlignControl value={ textAlign } onChange={ onTextAlign } />
					</ToolbarGroup>
				) }
				{ /* Group, Row, Stack and Grid are in the Options menu, as in the core's toolbar (and the first menu of this bar). */ }
				<ToolbarGroup>
					<ToolbarItem>
						{ ( toggleProps ) => (
							<DropdownMenu icon={ moreVertical } label={ __( 'Options', 'events-certificates' ) } popoverProps={ { placement: 'bottom-start' } } toggleProps={ toggleProps }>
								{ ( { onClose } ) => (
									<BlockOptionsMenu
										onClose={ onClose }
										input={ { mac: isMac( navigator.platform ), count: els.length, oneGroup: false, canGroup, allLocked: isLocked, hiddenAnywhere: allHidden, required } }
										handlers={ {
											copy: onCopy,
											cut: onCut,
											duplicate: onDuplicate,
											...( onAlign ? Object.fromEntries( ALIGNS().map( ( [ side ] ) => [ `align-${ side }`, () => onAlign( side ) ] ) ) : {} ),
											group: () => onGroup( undefined ),
											row: () => onGroup( 'row' ),
											stack: () => onGroup( 'stack' ),
											grid: () => onGroup( 'grid' ),
											lock: onLock,
											visibility: () => onToggle( 'hidden' ),
											delete: onRemove,
										} }
									/>
								) }
							</DropdownMenu>
						) }
					</ToolbarItem>
				</ToolbarGroup>
			</Toolbar>
		</Popover>
	);
}
