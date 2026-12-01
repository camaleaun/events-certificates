/**
 * A value that goes by steps, as the Block spacing of the block editor does: a slider that stops at each step (with its marks), and a small button (the settings icon) that
 * swaps it for the open field. A value that is not on a step opens the open field by itself (docs/decisions/0072); the button is never disabled, and going back to the steps from a value
 * that is off them writes the nearest step (docs/decisions/0099).
 */
import { BaseControl, Button, Flex, FlexItem, __experimentalHStack as HStack, RangeControl, __experimentalSpacer as Spacer } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import { useState } from '@wordpress/element';
import type { ReactNode } from 'react';
import { __ } from '@wordpress/i18n';
import { settings } from '@wordpress/icons';
import { stepToggle } from './steps';

type Props = {
	label: string;
	/** The index of the step the value is on, or -1 when it is off the steps (the open field shows). */
	index: number;
	/** The index of the step nearest to the value: what going back to the steps writes when the value is off them. */
	nearest: number;
	/** What each step is called (the slider's tooltip): "60%", "90°". */
	names: string[];
	/** The value of the step at a position. */
	onStep: ( index: number ) => void;
	/** The open field (what the owner types in when the value is not a step), and the slider beside it that goes by one. */
	field: ReactNode;
	open: { min: number; max: number; value: number; onChange: ( value: number ) => void };
};

export default function SteppedRange( { label, index, nearest, names, onStep, field, open: free }: Props ) {
	const id = useInstanceId( SteppedRange, 'evcert-stepped' );
	const [ open, setOpen ] = useState( index === -1 );
	const shown = open || index === -1;
	return (
		<fieldset className="evcert-stepped" aria-labelledby={ id }>
			<HStack className="evcert-stepped__header">
				<BaseControl.VisualLabel id={ id }>{ label }</BaseControl.VisualLabel>
				<Button
					className="evcert-stepped__toggle"
					label={ shown ? __( 'Use steps', 'events-certificates' ) : __( 'Set custom value', 'events-certificates' ) }
					icon={ settings }
					isPressed={ shown }
					size="small"
					// Never disabled (docs/decisions/0099): over a value that is off the steps, going back writes the nearest step.
					onClick={ () => {
						const next = stepToggle( shown, index, nearest );
						if ( next.step !== undefined ) {
							onStep( next.step );
						}
						setOpen( next.open );
					} }
				/>
			</HStack>
			{ shown ? (
				<Flex className="evcert-stepped__open">
					<FlexItem isBlock>{ field }</FlexItem>
					<FlexItem isBlock>
						<Spacer marginX={ 2 } marginBottom={ 0 }>
							<RangeControl
								__next40pxDefaultSize
								__nextHasNoMarginBottom
								label={ label }
								hideLabelFromVision
								withInputField={ false }
								min={ free.min }
								max={ free.max }
								step={ 1 }
								value={ free.value }
								onChange={ ( v ) => v !== undefined && free.onChange( v ) }
							/>
						</Spacer>
					</FlexItem>
				</Flex>
			) : (
				<RangeControl
					__next40pxDefaultSize
					__nextHasNoMarginBottom
					label={ label }
					hideLabelFromVision
					min={ 0 }
					max={ names.length - 1 }
					step={ 1 }
					marks={ names.map( ( _, value ) => ( { value } ) ) }
					withInputField={ false }
					value={ index }
					renderTooltipContent={ ( position ) => names[ Math.round( Number( position ?? 0 ) ) ] }
					onChange={ ( position ) => position !== undefined && onStep( position ) }
				/>
			) }
		</fieldset>
	);
}
