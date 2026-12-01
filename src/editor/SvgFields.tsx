/**
 * The body of the SVG editor: a big preview on the left (the path under the pointer or being edited highlighted) and on the
 * right the viewBox and one row per path. Used by the editor's Edit SVG dialog and by the signature chooser's Edit SVG tab;
 * the draft is the parent's, so each decides what Apply does.
 */
import { useState } from '@wordpress/element';
import type { ReactNode } from 'react';
import { __ } from '@wordpress/i18n';
import { color, PICTURE_PATH_DATA, type Design, type Mode } from './model';
import SvgGroups, { ViewBoxRow } from './SvgGroups';
import { ContentPanel, DimensionsPanel, ViewBoxPanel } from './SvgPanels';
import { autoSizes, viewBoxOf, viewBoxText } from './svg-file';
import { refilled, type SvgDraft } from './svg-draft';
export type { SvgDraft };

type Props = {
	draft: SvgDraft;
	onChange: ( next: SvgDraft ) => void;
	design: Design;
	mode: Mode;
	// The color of paths without their own ('$text' by default).
	current?: string;
	// The Size row is the element's own width and height on the page, in points (an element of a template), not a drawing's preferred size.
	element?: boolean;
	// What goes at the top of the column of fields, above the groups (the button to paste another SVG).
	before?: ReactNode;
};

// A width or a height typed: the other follows the viewBox's proportion when it is empty; emptying one empties both (an element
// always has a size, so for it an empty field changes nothing).
function sized( draft: SvgDraft, side: 'w' | 'h', raw: string | number | undefined, element?: boolean, locked?: boolean ): SvgDraft {
	const value = parseFloat( String( raw ) );
	if ( ! ( value > 0 ) ) {
		return element ? draft : { ...draft, w: undefined, h: undefined };
	}
	// Locked, the other side keeps the ratio the two have (the viewBox's when one is empty); free, only an empty other side follows the viewBox's proportion.
	const box = viewBoxOf( draft );
	const ratio = draft.w && draft.h ? draft.w / draft.h : box.vw / box.vh;
	const other = 'w' === side ? Math.round( ( value / ratio ) * 100 ) / 100 : Math.round( value * ratio * 100 ) / 100;
	const next = { ...draft, [ side ]: value } as SvgDraft;
	const opposite = 'w' === side ? 'h' : 'w';
	return locked || ! next[ opposite ] ? { ...next, [ opposite ]: other } : next;
}

export default function SvgFields( { draft, onChange, design, mode, current = '$text', element, before }: Props ) {
	const [ focus, setFocus ] = useState< number | null >( null );
	// The aspect ratio is locked by default, as a new SVG on the page.
	const [ locked, setLocked ] = useState( true );
	const { title, paths } = draft;
	const { vw, vh } = viewBoxOf( draft );
	// The side that says none is as big as the viewBox keeps its proportion when the other says a size: that is the placeholder it shows.
	const [ autoW, autoH ] = element ? autoSizes( viewBoxOf( draft ), draft.width, draft.height, design.page.w ) : [ undefined, undefined ];
	return (
		<div className="evcert-svg-editor__body">
			<div className="evcert-svg-editor__preview">
				{ /* The checkerboard is the drawing's own area: its viewBox's aspect ratio, centred. */ }
				<svg viewBox={ viewBoxText( draft ) } role="img" aria-label={ title.trim() || __( 'Preview', 'events-certificates' ) } style={ { '--evcert-ratio': vw / vh } as React.CSSProperties }>
					{ paths.map( ( p, i ) =>
						p.d ? <path key={ i } d={ p.d } fill={ color( design, p.fill || current, mode ) } fillRule={ p.rule } opacity={ focus === null || focus === i ? 1 : 0.25 } /> : null
					) }
				</svg>
			</div>
			<div className="evcert-svg-editor__fields">
				{ before }
				<SvgGroups
					viewBox={ <ViewBoxPanel view={ draft } size={ { w: draft.w, h: draft.h } } sizeEmpty={ { w: ! draft.w, h: ! draft.h } } menu={ { popoverProps: { placement: 'bottom-end' } } } onChange={ ( patch ) => onChange( { ...draft, ...patch } ) } /> }
					size={
						<DimensionsPanel
							w={ draft.w }
							h={ draft.h }
							lengths={ element ? { width: draft.width, height: draft.height } : undefined }
							placeholder={ [ autoW ?? vw, autoH ?? vh ] }
							locked={ locked }
							onLock={ () => setLocked( ! locked ) }
							onChange={ ( side, value ) => onChange( element ? { ...draft, [ side === 'w' ? 'width' : 'height' ]: value || undefined } : sized( draft, side, value, element, locked ) ) }
							note={ element ? undefined : __( 'The size to show it at, e.g. an icon of 24 × 24 shown at 512 × 512. Empty, it is the viewBox’s; the certificate fits it in its place with this proportion.', 'events-certificates' ) }
						/>
					}
					paths={
						<ContentPanel
							drawing={ draft }
							design={ design }
							mode={ mode }
							current={ current }
							placement="bottom-start"
							pathLimit={ element ? undefined : PICTURE_PATH_DATA }
							menu={ { popoverProps: { placement: 'bottom-end' } } }
							onPatch={ ( patch ) => onChange( { ...draft, ...patch } ) }
							onPaths={ ( next ) => onChange( { ...draft, paths: next } ) }
							onFocus={ setFocus }
							onEmpty={ () => { setFocus( null ); onChange( refilled( draft, element ) ); } }
							onImport={ ( svg ) => onChange( { ...draft, vx: svg.vx, vy: svg.vy, vw: svg.vw, vh: svg.vh, w: element ? undefined : svg.w, h: element ? undefined : svg.h, width: element ? svg.width : undefined, height: element ? svg.height : undefined, paths: svg.paths } ) }
						/>
					}
				/>
			</div>
		</div>
	);
}
