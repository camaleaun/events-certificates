/** The units a size is typed in: px, and % where a share of the box makes sense (mm, cm and in are not offered; a file may still say them). Changing the unit keeps the number. */
export const SIZE_UNITS = [
	{ value: 'px', label: 'px', step: 0.01 },
	{ value: '%', label: '%', step: 0.1 },
];
