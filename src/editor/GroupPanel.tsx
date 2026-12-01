/**
 * The layout of a group, as the core's Group block says it: the variation (Group, Row, Stack, Grid, in that order), the space between what is in it and
 * around it, how it spreads along and across, and the columns of a grid. A group that is not a row, a stack or a grid is free: what is in it has its own place.
 */
import {
	Button,
	__experimentalHStack as HStack,
	CheckboxControl,
	RangeControl,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOptionIcon as ToggleGroupControlOptionIcon,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalToolsPanelItem as ToolsPanelItem,
} from '@wordpress/components';
import { useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	grid,
	group as groupIcon,
	justifyBottom,
	justifyCenter,
	justifyCenterVertical,
	justifyLeft,
	justifyRight,
	justifySpaceBetween,
	justifySpaceBetweenVertical,
	justifyStretch,
	justifyStretchVertical,
	justifyTop,
	arrowDown,
	arrowRight,
	row,
	stack,
} from '@wordpress/icons';
import type { Element, GroupEl } from './model';
import { layoutRoles, orientationPatch, type Role } from './layout-roles';
import { PANEL_MENU } from './panels';

type Arrange = GroupEl[ 'arrange' ];
export type Option = { value: string; label: string; icon: JSX.Element };

/** The variations of the core's Group, in its order. */
export const VARIATIONS: Array< { arrange: Arrange; label: string; icon: JSX.Element } > = [
	{ arrange: undefined, label: __( 'Group', 'events-certificates' ), icon: groupIcon },
	{ arrange: 'row', label: __( 'Row', 'events-certificates' ), icon: row },
	{ arrange: 'stack', label: __( 'Stack', 'events-certificates' ), icon: stack },
	{ arrange: 'grid', label: __( 'Grid', 'events-certificates' ), icon: grid },
];

/** The icons and the titles of the horizontal choices (Justification) and of the vertical ones (Alignment): the same value is a left or a top, a right or a bottom. */
const HORIZONTAL: Record< string, { label: string; icon: JSX.Element } > = {
	start: { label: __( 'Justify items left', 'events-certificates' ), icon: justifyLeft },
	center: { label: __( 'Justify items center', 'events-certificates' ), icon: justifyCenter },
	end: { label: __( 'Justify items right', 'events-certificates' ), icon: justifyRight },
	between: { label: __( 'Space between items', 'events-certificates' ), icon: justifySpaceBetween },
	stretch: { label: __( 'Stretch items', 'events-certificates' ), icon: justifyStretch },
};
const VERTICAL: Record< string, { label: string; icon: JSX.Element } > = {
	start: { label: __( 'Align items top', 'events-certificates' ), icon: justifyTop },
	center: { label: __( 'Align items center', 'events-certificates' ), icon: justifyCenterVertical },
	end: { label: __( 'Align items bottom', 'events-certificates' ), icon: justifyBottom },
	between: { label: __( 'Space between items', 'events-certificates' ), icon: justifySpaceBetweenVertical },
	stretch: { label: __( 'Stretch items', 'events-certificates' ), icon: justifyStretchVertical },
};
export type LayoutControl = { key: 'justify' | 'align'; options: Option[] };

/** The Justification (horizontal) and the Alignment (vertical) a group offers, as the core's Layout has them, with the key of the group each writes. The panel and the toolbar share them. */
export function layoutOptions( arrange: Arrange ): { justification: LayoutControl | null; alignment: LayoutControl | null } {
	const roles = layoutRoles( arrange );
	const make = ( role: Role | null, icons: typeof HORIZONTAL ): LayoutControl | null => ( role ? { key: role.key, options: role.values.map( ( value ) => ( { value, ...icons[ value ] } ) ) } : null );
	return { justification: make( roles.justification, HORIZONTAL ), alignment: make( roles.alignment, VERTICAL ) };
}

export default function GroupPanel( { el, onChange, children }: { el: GroupEl; onChange: ( patch: Partial< Element > ) => void; children?: React.ReactNode } ) {
	// The panels ask whether an item has a value with the function they got when the item was first drawn: it reads the latest element through this ref.
	const liveRef = useRef< { el: GroupEl } >( { el } );
	liveRef.current = { el };
	const arrange = el.arrange;
	const flowed = !! arrange;
	const vertical = arrange === 'stack';
	const set = ( patch: Partial< GroupEl > ) => onChange( patch as Partial< Element > );
	// The core's Layout: Justification (horizontal) and, for a row or a stack, Orientation on a line; Alignment (vertical) below. Each is the core's toggle group of icons.
	const { justification, alignment } = layoutOptions( arrange );
	const toggle = ( label: string, control: LayoutControl, fallback = 'start' ) => (
		<ToolsPanelItem label={ label } hasValue={ () => !! liveRef.current.el[ control.key ] && liveRef.current.el[ control.key ] !== fallback } onDeselect={ () => set( { [ control.key ]: undefined } ) } isShownByDefault>
			<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom label={ label } value={ el[ control.key ] || fallback } onChange={ ( v ) => set( { [ control.key ]: v === fallback ? undefined : v } as Partial< GroupEl > ) }>
				{ control.options.map( ( o ) => (
					<ToggleGroupControlOptionIcon key={ o.value } value={ o.value } icon={ o.icon } label={ o.label } />
				) ) }
			</ToggleGroupControl>
		</ToolsPanelItem>
	);
	const orientation = arrange === 'row' || arrange === 'stack' ? (
		<ToolsPanelItem label={ __( 'Orientation', 'events-certificates' ) } hasValue={ () => liveRef.current.el.arrange === 'stack' } onDeselect={ () => set( orientationPatch( liveRef.current.el, 'row' ) as Partial< GroupEl > ) } isShownByDefault>
			<ToggleGroupControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Orientation', 'events-certificates' ) } value={ arrange } onChange={ ( v ) => set( orientationPatch( el, v as 'row' | 'stack' ) as Partial< GroupEl > ) }>
				<ToggleGroupControlOptionIcon value="row" icon={ arrowRight } label={ __( 'Horizontal', 'events-certificates' ) } />
				<ToggleGroupControlOptionIcon value="stack" icon={ arrowDown } label={ __( 'Vertical', 'events-certificates' ) } />
			</ToggleGroupControl>
		</ToolsPanelItem>
	) : null;
	return (
		<ToolsPanel dropdownMenuProps={ PANEL_MENU } label={ __( 'Layout', 'events-certificates' ) } resetAll={ () => set( { arrange: undefined, justify: undefined, align: undefined, columns: undefined, clip: undefined } ) } className="evcert-group-panel">
			{ ( justification || orientation ) && (
				<div className="evcert-layout-controls">
					{ justification && toggle( __( 'Justification', 'events-certificates' ), justification ) }
					{ orientation }
				</div>
			) }
			{ arrange === 'grid' && (
				<ToolsPanelItem label={ __( 'Columns', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.columns && liveRef.current.el.columns !== 2 } onDeselect={ () => set( { columns: undefined } ) }>
					<RangeControl __next40pxDefaultSize __nextHasNoMarginBottom label={ __( 'Columns', 'events-certificates' ) } min={ 1 } max={ 12 } value={ el.columns ?? 2 } onChange={ ( v ) => set( { columns: v && v !== 2 ? v : undefined } ) } />
				</ToolsPanelItem>
			) }
			{ alignment && toggle( __( 'Alignment', 'events-certificates' ), alignment ) }
			<ToolsPanelItem label={ __( 'Clip content', 'events-certificates' ) } hasValue={ () => !! liveRef.current.el.clip } onDeselect={ () => set( { clip: undefined } ) }>
				<CheckboxControl __nextHasNoMarginBottom label={ __( 'Clip content', 'events-certificates' ) } help={ __( 'Cut what goes out of the group’s box.', 'events-certificates' ) } checked={ !! el.clip } onChange={ ( v ) => set( { clip: v ? true : undefined } ) } />
			</ToolsPanelItem>
			{ children }
		</ToolsPanel>
	);
}
