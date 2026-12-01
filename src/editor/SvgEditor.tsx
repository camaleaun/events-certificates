/**
 * The larger SVG editor, in a modal: the body is SvgFields (a big preview and the same rows as the sidebar, with more room).
 * Changes are a draft until Apply.
 */
import { Button, Modal } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import SvgSource from './SvgSource';
import type { SvgDraft } from './svg-draft';
import { svgPaths, type Design, type Mode, type SvgEl } from './model';
import { drawnLengthsPatch, sizeEmpty, sizeIn } from './size';
import { viewBoxOf } from './svg-file';

type Props = {
	el: SvgEl;
	design: Design;
	mode: Mode;
	onApply: ( patch: Partial< SvgEl > ) => void;
	onClose: () => void;
	// A stored drawing (a logo, a signature) has a size to show it at beside the viewBox: this gives the drawing back whole, with that
	// size. An element of a template has its own width and height on the page: its Size row is that size, and Apply changes it.
	preferred?: { w?: number; h?: number };
	onApplyDrawing?: ( draft: SvgDraft ) => void;
};

export default function SvgEditor( { el, design, mode, onApply, onClose, preferred, onApplyDrawing }: Props ) {
	// What there is to edit at first; with no path, the dialog starts as the SVG code box (a drawing that has none yet, the place of a signature).
	// The size of an element of a template is the length each side says, with its unit (none: the viewBox's); a picture (a signature, a logo) prefers a size in points.
	const lengthOf = ( side: 'w' | 'h' ) => {
		if ( sizeEmpty( el as never, side ) ) {
			return undefined;
		}
		const { value, unit } = sizeIn( el as never, side, design.page );
		return `${ value }${ unit }`;
	};
	const [ base ] = useState< SvgDraft >( () => ( { title: el.title || '', ...viewBoxOf( el ), ...( onApplyDrawing ? ( preferred?.w && preferred?.h ? preferred : {} ) : { width: lengthOf( 'w' ), height: lengthOf( 'h' ) } ), paths: svgPaths( el ) } ) );
	const [ draft, setDraft ] = useState< SvgDraft | null >( base.paths.some( ( p ) => p.d ) ? base : null );
	const usable = ( draft?.paths || [] ).filter( ( p ) => p.d );
	const title = draft?.title || '';

	return (
		<Modal title={ title.trim() ? sprintf( /* translators: %s: title of the SVG. */ __( 'Edit SVG: %s', 'events-certificates' ), title.trim() ) : __( 'Edit SVG', 'events-certificates' ) } size="large" onRequestClose={ onClose } className="evcert-svg-editor" overlayClassName="evcert-svg-editor-overlay">
			<SvgSource draft={ draft } onChange={ setDraft } design={ design } mode={ mode } current={ el.color || '$text' } element={ ! onApplyDrawing } base={ base } dropFiles />
			<div className="evcert-actions evcert-svg-editor__footer">
				<Button variant="tertiary" __next40pxDefaultSize onClick={ onClose }>
					{ __( 'Cancel', 'events-certificates' ) }
				</Button>
				<Button
					variant="primary"
					__next40pxDefaultSize
					disabled={ ! usable.length }
					accessibleWhenDisabled
					onClick={ () => {
						if ( ! draft ) {
							return;
						}
						if ( onApplyDrawing ) {
							onApplyDrawing( { ...draft, paths: usable } );
						} else {
							onApply( { title: draft.title.trim() || undefined, vx: draft.vx, vy: draft.vy, vw: draft.vw, vh: draft.vh, paths: usable, ...( drawnLengthsPatch( { ...el, vw: draft.vw ?? el.vw, vh: draft.vh ?? el.vh } as never, draft.width, draft.height, design.page ) as Partial< SvgEl > ) } );
						}
						onClose();
					} }
				>
					{ __( 'Apply', 'events-certificates' ) }
				</Button>
			</div>
		</Modal>
	);
}
