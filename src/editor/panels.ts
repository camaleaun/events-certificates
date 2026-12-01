/**
 * The panels of the Block tab, as pure data (docs/decisions/0062): when an item of a panel has a value (so the options menu shows it by itself), and what several elements share.
 */
import { radiusNumber } from './size';

/** Whether the width of a stroke is set: a line is 1 wide when it says none, anything else has none. */
export const strokeWidthSet = ( el: { type?: string; strokeWidth?: number } ): boolean => ( el.type === 'line' ? ( el.strokeWidth ?? 1 ) !== 1 : !! el.strokeWidth );

/** Whether a corner has a radius: `0%` is none. */
export const radiusSet = ( el: { radius?: Array< number | string > } ): boolean => ( el.radius || [] ).some( ( r ) => radiusNumber( r as number | string ) !== 0 );

/** Whether a text has a color of its own: a new one has none, it inherits the text color of the template (black when the template says none). */
/** A weight is set when it is not regular (400): a new text has none, and regular is not written to the file. */
export const weightSet = ( el: { weight?: number } ): boolean => ( el.weight ?? 400 ) !== 400;

export const textColorSet = ( el: { color?: string } ): boolean => el.color !== undefined;

/** The alignment control of a text: its icon is the alignment it has, or the page's (center) when it says none; only an alignment that is said is selected. */
export const alignState = ( align?: 'left' | 'center' | 'right' ): { icon: 'left' | 'center' | 'right'; active?: 'left' | 'center' | 'right' } => ( { icon: align ?? 'center', active: align } );

/** Whether the details mode of a list of colors is open: it closes by itself when the list has nothing left (the Done button goes with it). */
export const detailsOpen = ( open: boolean, count: number ): boolean => open && count > 0;

/** The items of each panel of the Block tab that are shown before anything is added (the others wait in the panel's + menu, as the core's tools panels do). */
export const shownByDefault = ( panel: 'typography' | 'layout' | 'position' | 'dimensions' ): string[] => ( { typography: [], layout: [], position: [ 'position' ], dimensions: [ 'size' ] } )[ panel ];

/** The alignment several texts share, or nothing when they say different things (or nothing). */
export function commonAlign( els: Array< { align?: 'left' | 'center' | 'right' } > ): 'left' | 'center' | 'right' | undefined {
	const first = els[ 0 ]?.align;
	return first && els.every( ( el ) => el.align === first ) ? first : undefined;
}

/** The menu of a panel (the three dots) opens to the left of the sidebar, as the post editor's: placed beside the button, 259px away (the sidebar is 280px wide). */
export const PANEL_MENU = { popoverProps: { placement: 'left-start' as const, offset: 259 } };

/** Whether a block is turned: a whole turn (360, 720) is the same angle as none. */
export const rotationSet = ( el: { rotation?: number } ): boolean => ( ( ( ( el.rotation ?? 0 ) % 360 ) + 360 ) % 360 ) !== 0;

/** Whether a block has an opacity of its own: a new one is fully opaque. */
export const opacitySet = ( el: { opacity?: number } ): boolean => ( el.opacity ?? 1 ) !== 1;

/**
 * The items of the Appearance panel a block has: a line is not turned. Opacity is shown from the start; Rotation waits in the panel's menu until it is turned on (or the block already has one).
 * A group has both (its Opacity is multiplied into what is in it, docs/decisions/0094).
 */
export const appearanceItems = ( el: { type?: string } ): { rotation: boolean; opacity: boolean } => ( {
	rotation: el.type !== 'line',
	opacity: true,
} );

/** Whether a drawing has a color of its own: none, empty and currentColor follow its group (docs/decisions/0101); an explicit none (#00000000) is its own. */
export const drawingColorSet = ( el: { color?: string } ): boolean => !! el.color && el.color.toLowerCase() !== 'currentcolor';
