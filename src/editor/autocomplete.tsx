/**
 * The list a "/" or a "[[" opens in a text, shaped as the post editor's autocomplete (components/autocomplete/autocompleter-ui and block-editor/autocompleters/block): its popover, its listbox
 * and its options with the core's class names, so the block editor's own style sheet draws them as it does a post's. A block has its icon; a field is its name only (docs/decisions/0081, 0082).
 */
import { Button, Popover } from '@wordpress/components';
import { BlockIcon } from '@wordpress/block-editor';
import { optionId } from './slash';

export type SlashOption = { key: string; label: string; icon?: JSX.Element };

type Props = {
	/** Where the caret is: the list is placed by it. */
	rect: DOMRect;
	listId: string;
	options: SlashOption[];
	/** The option the arrows are on. */
	index: number;
	/** Blocks have icons and the core's block class; fields are text only. */
	kind: 'blocks' | 'fields';
	onChoose: ( key: string ) => void;
	onHover: ( index: number ) => void;
};

export default function SlashList( { rect, listId, options, index, kind, onChoose, onHover }: Props ) {
	return (
		<Popover
			anchor={ { getBoundingClientRect: () => rect, ownerDocument: document } as unknown as Element }
			// Below the caret (the core's opens above, where its toolbar is not: ours is, over the text).
			placement="bottom-start"
			offset={ 8 }
			focusOnMount={ false }
			animate={ false }
			className="components-autocomplete__popover evcert-slash-menu"
		>
			<div id={ listId } role="listbox" className="components-autocomplete__results">
				{ options.map( ( option, i ) => (
					<Button
						key={ option.key }
						id={ optionId( listId, option.key ) }
						role="option"
						title={ kind === 'fields' ? option.label : undefined }
						aria-selected={ i === index }
						__next40pxDefaultSize
						variant={ i === index ? 'primary' : undefined }
						className={ [ 'components-autocomplete__result', kind === 'blocks' ? 'block-editor-autocompleters__block' : 'evcert-autocompleters__field', i === index ? 'is-selected' : '' ].filter( Boolean ).join( ' ' ) }
						// The text keeps its focus (and so stays in edit): the pointer only chooses.
						onMouseDown={ ( event: React.MouseEvent ) => event.preventDefault() }
						onMouseMove={ () => onHover( i ) }
						onClick={ () => onChoose( option.key ) }
					>
						{ option.icon && <BlockIcon icon={ option.icon } showColors /> }
						{ kind === 'fields' ? <span className="evcert-autocompleters__label">{ option.label }</span> : option.label }
					</Button>
				) ) }
			</div>
		</Popover>
	);
}
