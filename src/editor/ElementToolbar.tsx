/**
 * The selected element's toolbar, floating above it like the block toolbar
 * (block-editor/src/components/block-toolbar + block-popover): element icon,
 * movers, lock, and an Options menu with Delete in its own last group.
 */
import TextAlignControl from './TextAlignControl';
import { DropdownMenu, MenuGroup, MenuItem, Popover, Toolbar, ToolbarButton, ToolbarDropdownMenu, ToolbarGroup, ToolbarItem } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import { copy, formatBold, formatItalic, lock, moreVertical, pencil, plus } from '@wordpress/icons';
import { fields } from './FieldText';
import { ReplaceImage } from './ImageSource';
import { toolbarAnchor } from './toolbar-place';
import type { Picked } from './media';
import { cut, elementIcon } from './icons';
import { TEXT_ALIGN, type Element } from './model';
import { isLocked, isMoveLocked } from './tree';
import { stockName } from './base';
import { groupLabel } from './group-name';
import { layoutOptions } from './GroupPanel';
import { anchorIcons } from './icons';
import Mover from './Mover';
import BlockOptionsMenu from './BlockOptionsMenu';
import BlockStateButtons from './BlockStateButtons';
import { isMac } from './shortcuts';
import ContentPositionControl from './ContentPositionControl';
import { hasContentPosition } from './text-box';
import { transformPatch, transformsOf, type Target } from './transform';


// What the Transform to list calls each kind.
const TARGET_LABELS: Record< Target, () => string > = {
	svg: () => __( 'SVG', 'events-certificates' ),
	signature: () => __( 'Signature', 'events-certificates' ),
	text: () => __( 'Text', 'events-certificates' ),
	'date-of-emission': () => __( 'Date of emission', 'events-certificates' ),
};

type Props = {
	anchor: globalThis.Element | null;
	el: Element;
	required: boolean;
	onSelectParent: () => void;
	/** What the block is in (a group): a box before the toolbar selects it, as the core's parent selector. */
	parent?: { label: string; icon: JSX.Element; onSelect: () => void };
	onOrder: ( to: 'up' | 'down' | 'top' | 'bottom' ) => void;
	/** Whether sending it forward (or back) would change anything: the movers are off at the ends of its list. */
	canUp?: boolean;
	canDown?: boolean;
	onToggle: ( key: 'hidden' ) => void;
	/** Opens the lock dialog (movement, removal, both) for this block, as the core's Lock does. */
	onLock: () => void;
	onDuplicate: () => void;
	/** Add a block before or after this one (the post editor's Add before and Add after), and rename it. */
	onAddBefore?: () => void;
	onAddAfter?: () => void;
	onRename?: () => void;
	/** Whether the block is hidden in the editor, in the published content or in both (`el` is how it is in the editor, which has lost the second). */
	isHidden?: boolean;
	/** The block as the file says it (`el` is resolved: it has lost the layout that says whether its height is Auto, Fixed or Fill). */
	stored?: Element;
	onCopy?: () => void;
	onCut?: () => void;
	/** Puts the element in a group (as the core's toolbar does with a block), or takes a group apart. */
	onGroup?: () => void;
	onUngroup?: () => void;
	onRemove: () => void;
	editing?: boolean;
	marks?: { b: boolean; i: boolean };
	onBold?: () => void;
	onItalic?: () => void;
	onInsertField?: ( field: string ) => void;
	onToggleEdit?: () => void;
	/** The alignment of a text (left, center, right; nothing is the page's): the control of the block toolbar. */
	onAlign?: ( align: 'left' | 'center' | 'right' | undefined ) => void;
	/** A change of the block's own attributes (the justification and the alignment of a group's items, in the toolbar as the core's). */
	onPatch?: ( patch: Partial< Element > ) => void;
	/** The row, stack or grid the block is in: its Justification and Alignment are in the block's toolbar too. */
	parentLayout?: { arrange: 'row' | 'stack' | 'grid'; justify?: string; align?: string; onPatch: ( patch: Partial< Element > ) => void };
	onImage?: ( picked: Picked ) => void;
	onEditDrawing?: () => void;
};

export default function ElementToolbar( { anchor, el, required, onSelectParent, parent, onOrder, canUp = true, canDown = true, onToggle, onLock, onDuplicate, onAddBefore, onAddAfter, onRename, isHidden, stored, onCopy, onCut, onGroup, onUngroup, onRemove, editing, marks, onBold, onItalic, onInsertField, onToggleEdit, onAlign, onPatch, parentLayout, onImage, onEditDrawing }: Props ) {
	const info = fields();
	if ( ! anchor ) {
		return null;
	}
	return (
		<Popover
			anchor={ toolbarAnchor( anchor ) }
			variant="unstyled"
			animate={ false }
			focusOnMount={ false }
			placement="bottom-start"
			resize={ false }
			flip={ false }
			shift
			offset={ 0 }
			className="evcert-element-toolbar-popover"
		>
			<div className="evcert-toolbar-row">
				{ parent && (
					<Toolbar label={ __( 'Parent block tools', 'events-certificates' ) } className="evcert-parent-toolbar">
						<ToolbarButton icon={ parent.icon } label={ sprintf( /* translators: %s: the name of the block the selected one is in. */ __( 'Select parent block: %s', 'events-certificates' ), parent.label ) } onClick={ parent.onSelect } />
					</Toolbar>
				) }
			<Toolbar label={ __( 'Block tools', 'events-certificates' ) } className="evcert-element-toolbar">
				{ /* As the core's: the block's icon, its Hidden and lock buttons and its movers are one group. */ }
				<ToolbarGroup className="block-editor-block-toolbar__block-controls">
					{ ( () => {
						const targets = onPatch ? transformsOf( el ) : [];
						if ( ! targets.length ) {
							return <ToolbarButton icon={ elementIcon( el.type, el.slot, ( el as { arrange?: string } ).arrange ) } label={ el.type === 'group' ? groupLabel( el, stockName ) : stockName( el.name || '' ) || el.type } onClick={ onSelectParent } />;
						}
						// As the core's block switcher: the icon of the block opens a "Transform to" list of what it can become.
						return (
							<ToolbarDropdownMenu
								icon={ elementIcon( el.type, el.slot, ( el as { arrange?: string } ).arrange ) }
								label={ __( 'Change block type or style', 'events-certificates' ) }
								popoverProps={ { placement: 'bottom-start' } }
							>
								{ ( { onClose } ) => (
									<MenuGroup label={ __( 'Transform to', 'events-certificates' ) }>
										{ targets.map( ( to ) => (
											<MenuItem
												key={ to }
												icon={ elementIcon( to === 'date-of-emission' ? 'text' : to, to === 'date-of-emission' ? to : undefined ) }
												onClick={ () => {
													const patch = transformPatch( el, to );
													if ( patch && onPatch ) {
														onPatch( patch );
													}
													onClose();
												} }
											>
												{ TARGET_LABELS[ to ]() }
											</MenuItem>
										) ) }
									</MenuGroup>
								) }
							</ToolbarDropdownMenu>
						);
					} )() }
					<BlockStateButtons selectionKey={ el.id } hidden={ !! ( isHidden ?? el.hidden ) } locked={ isLocked( el ) } onHide={ () => onToggle( 'hidden' ) } onLock={ onLock } />
					{ ! editing && ! isMoveLocked( el ) && <Mover canUp={ canUp } canDown={ canDown } onOrder={ onOrder } /> }
				</ToolbarGroup>
				{ el.type === 'text' && (
					<ToolbarGroup>
						<ToolbarButton
							icon={ pencil }
							isPressed={ !! editing }
							label={ __( 'Edit text', 'events-certificates' ) }
							shortcut="↵"
							onMouseDown={ ( e: { preventDefault: () => void } ) => e.preventDefault() }
							onClick={ onToggleEdit }
						/>
					</ToolbarGroup>
				) }
				{ /* Inserting a field (a value of the certificate) is its own group, right after Edit, while the text is being edited. */ }
				{ el.type === 'text' && editing && el.slot !== 'date-of-emission' && (
					<ToolbarGroup>
						<ToolbarDropdownMenu
							icon={ plus }
							label={ __( 'Insert a field', 'events-certificates' ) }
							popoverProps={ { placement: 'bottom-start', flip: true, shift: true, resize: true, className: 'evcert-field-menu' } }
							controls={ [ false, true ].map( ( isText ) => Object.entries( info ).filter( ( [ , f ] ) => ( f.group === 'text' ) === isText ).map( ( [ key, f ] ) => ( { title: f.label, onClick: () => onInsertField?.( key ) } ) ) ) }
						/>
					</ToolbarGroup>
				) }
				{ /* The group's own items (its justification and alignment), and, in a block of a row, a stack or a grid, the same ones: the block shares them with the group, as the core's blocks do. */ }
				{ ( () => {
					const target = el.type === 'group' && ( el as { arrange?: string } ).arrange && onPatch ? { arrange: ( el as { arrange: 'row' | 'stack' | 'grid' } ).arrange, justify: ( el as { justify?: string } ).justify, align: ( el as { align?: string } ).align, patch: onPatch } : parentLayout ? { arrange: parentLayout.arrange, justify: parentLayout.justify, align: parentLayout.align, patch: parentLayout.onPatch } : null;
					if ( ! target ) {
						return null;
					}
					return (
						<ToolbarGroup>
							{ ( [ [ 'justification', __( 'Change items justification', 'events-certificates' ) ], [ 'alignment', __( 'Change vertical alignment', 'events-certificates' ) ] ] as const ).map( ( [ role, label ] ) => {
								const control = layoutOptions( target.arrange )[ role ];
								if ( ! control ) {
									return null;
								}
								const { key, options } = control;
								const value = target[ key ] || 'start';
								return (
									<ToolbarDropdownMenu
										key={ role }
										icon={ ( options.find( ( o ) => o.value === value ) || options[ 0 ] ).icon }
										label={ label }
										popoverProps={ { placement: 'bottom-start', className: 'evcert-menu-fill' } }
										controls={ options.map( ( o ) => ( { title: o.label, icon: o.icon, isActive: o.value === value, onClick: () => target.patch( { [ key ]: o.value === 'start' ? undefined : o.value } as Partial< Element > ) } ) ) }
									/>
								);
							} ) }
						</ToolbarGroup>
					);
				} )() }
				{ /* What edits the block (the picture, the drawing) comes before where it is placed. */ }
				{ el.type === 'image' && el.slot !== 'logo' && onImage && (
					<ToolbarGroup>
						<ToolbarItem>{ ( toggleProps ) => <ReplaceImage src={ el.src } attachment={ el.attachment } onPick={ onImage } toggleProps={ toggleProps as any } /> }</ToolbarItem>
					</ToolbarGroup>
				) }
				{ el.type === 'svg' && onEditDrawing && (
					<ToolbarGroup>
						<ToolbarButton onClick={ onEditDrawing } label={ __( 'Edit SVG', 'events-certificates' ) } showTooltip>{ __( 'Edit', 'events-certificates' ) }</ToolbarButton>
					</ToolbarGroup>
				) }
				{ el.type === 'text' && onAlign && (
					<ToolbarGroup>
						{ /* A text with a height (Fixed or Fill) has room for its content: the Cover's 3 x 3 matrix says the alignment and the vertical position, so the control of the alignment alone would repeat it (docs/decisions/0075, 0079). */ }
						{ onPatch && hasContentPosition( ( stored || el ) as never ) ? (
							<ContentPositionControl el={ el } onPatch={ onPatch } />
						) : (
							<TextAlignControl value={ ( el as { align?: 'left' | 'center' | 'right' } ).align } onChange={ onAlign } />
						) }
					</ToolbarGroup>
				) }
				{ /* The community's logo is a place for the logo that comes with the form, not a picture to pick. */ }
				{ editing && (
					<ToolbarGroup>
						<ToolbarButton icon={ formatBold } isPressed={ !! marks?.b } label={ __( 'Bold', 'events-certificates' ) } shortcut="⌘B" onMouseDown={ ( e: { preventDefault: () => void } ) => e.preventDefault() } onClick={ onBold } />
						<ToolbarButton icon={ formatItalic } isPressed={ !! marks?.i } label={ __( 'Italic', 'events-certificates' ) } shortcut="⌘I" onMouseDown={ ( e: { preventDefault: () => void } ) => e.preventDefault() } onClick={ onItalic } />
					</ToolbarGroup>
				) }
				<ToolbarGroup>
					<ToolbarItem>
						{ ( toggleProps ) => (
					<DropdownMenu icon={ moreVertical } label={ __( 'Options', 'events-certificates' ) } popoverProps={ { placement: 'bottom-start' } } toggleProps={ toggleProps }>
						{ ( { onClose } ) => (
							<BlockOptionsMenu
								onClose={ onClose }
								input={ { mac: isMac( navigator.platform ), count: 1, oneGroup: el.type === 'group', canGroup: !! ( onGroup || onUngroup ), allLocked: isLocked( el ), hiddenAnywhere: !! ( isHidden ?? el.hidden ), required } }
								handlers={ {
									copy: onCopy,
									cut: onCut,
									duplicate: onDuplicate,
									'add-before': onAddBefore,
									'add-after': onAddAfter,
									group: onGroup,
									ungroup: onUngroup,
									lock: onLock,
									rename: onRename,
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
			</div>
		</Popover>
	);
}
