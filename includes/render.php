<?php
/**
 * Renderer: a design (docs/decisions/0004) and a certificate's frozen values
 * to positioned HTML in points. The same markup is the certificate page's
 * artwork and dompdf's input for the PDF (docs/decisions/0002), so screen and
 * PDF draw the same thing. Shapes and SVG elements become small SVG images;
 * texts are absolutely positioned blocks with the design's fonts.
 *
 * Mirrors src/editor/model.ts (anchors, lengths, corner shapes, fields).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Render;

use EventsCertificate\Certificates;
use EventsCertificate\Environment;
use EventsCertificate\Settings;

defined( 'ABSPATH' ) || exit;

/**
 * The alignment a text takes when it says none: the plugin's own, not the page's (the design has no text alignment of its own).
 */
const TEXT_ALIGN = 'center';

/**
 * Length units in points.
 */
const UNITS = array(
	'pt' => 1,
	'px' => 1,
	'mm' => 2.83465,
	'cm' => 28.3465,
	'in' => 72,
);

/**
 * A length in points: "20pt", "10mm", "5%", "calc(100% - 40pt)" or a number.
 *
 * @param mixed $value Length.
 * @param float $total What 100% is.
 * @return float
 */
function parse_len( $value, $total ) {
	if ( is_int( $value ) || is_float( $value ) ) {
		return (float) $value;
	}
	$expr = strtolower( trim( (string) $value ) );
	if ( '' === $expr ) {
		return 0.0;
	}
	if ( preg_match( '/^calc\((.*)\)$/', $expr, $m ) ) {
		$expr = $m[1];
	}
	$sum = 0.0;
	if ( ! preg_match_all( '/([+-]?)\s*(-?\d*\.?\d+)\s*(pt|px|mm|cm|in|%)?/', $expr, $all, PREG_SET_ORDER ) ) {
		return 0.0;
	}
	foreach ( $all as $m ) {
		$n    = (float) $m[2] * ( '-' === $m[1] ? -1 : 1 );
		$unit = $m[3] ?? '';
		$sum += '%' === $unit ? $n * $total / 100 : $n * ( UNITS[ '' === $unit ? 'pt' : $unit ] ?? 1 );
	}

	return $sum;
}

/**
 * Resolves one axis of an anchor: the start edge is `start` from the start of the box, whatever the mode (the mode is only a label the editor shows the offset by, camaleaun/draw 0017).
 *
 * @param array<string, mixed> $axis   Axis (mode, start, size).
 * @param float                $origin Reference box start.
 * @param float                $total  Reference box size.
 * @param float|null           $forced Size to use instead of the axis's own (aspect ratio kept).
 * @return float[] Position and size.
 */
function resolve_axis( array $axis, $origin, $total, $forced = null ) {
	$start = parse_len( $axis['start'] ?? '', $total );
	$size  = null === $forced ? parse_len( $axis['size'] ?? '', $total ) : (float) $forced;

	return array( $origin + $start, $size );
}

/**
 * Whether an axis fills its box: its size is 100%.
 *
 * @param array<string, mixed> $axis Axis.
 * @return bool
 */
function axis_fills( array $axis ) {
	return 1 === preg_match( '/^\s*100(\.0+)?%\s*$/', (string) ( $axis['size'] ?? '' ) );
}

/**
 * An element with its anchors resolved to x, y, w, h.
 *
 * @param array<string, mixed> $el     Element.
 * @param array<string, mixed> $page   Page.
 * @param array<string, mixed> $group  The box (w, h) of the group the element is in; its corner is 0, 0 (ref "parent").
 * @return array<string, mixed>
 */
function resolve( array $el, array $page, array $group = array() ) {
	if ( empty( $el['layout'] ) || 'line' === ( $el['type'] ?? '' ) ) {
		// A text that says no height is as tall as its lines (camaleaun/draw's resolve() says the same).
		if ( empty( $el['layout'] ) && 'text' === ( $el['type'] ?? '' ) && ! isset( $el['h'] ) ) {
			$el['h'] = \EventsCertificate\Vendor\Camaleaun\Draw\Text::auto_height( $el );
		}
		// A block that says no position (a file that writes x and y, which a block no longer reads) is at the corner: drawn, never a warning.
		if ( empty( $el['layout'] ) && 'line' !== ( $el['type'] ?? '' ) ) {
			$el['x'] = (float) ( $el['x'] ?? 0 );
			$el['y'] = (float) ( $el['y'] ?? 0 );
		}

		return $el;
	}
	$layout = $el['layout'];
	$safe   = (float) ( $page['safe'] ?? 0 );
	$kind   = $layout['ref'] ?? 'page';
	if ( 'parent' === $kind && isset( $group['w'], $group['h'] ) ) {
		$ref = array( 0, 0, (float) $group['w'], (float) $group['h'] );
	} else {
		$ref = 'safe' === $kind
			? array( $safe, $safe, $page['w'] - $safe * 2, $page['h'] - $safe * 2 )
			: array( 0, 0, $page['w'], $page['h'] );
	}
	// A drawing (svg) that says no size on an axis is as big as its viewBox (a unit of it is a point): camaleaun/draw's resolve() says the same.
	$own                       = static function ( $axis, $size ) use ( $el ) {
		return 'svg' === ( $el['type'] ?? '' ) && ! isset( $axis['size'] ) && (float) $size > 0 ? (float) $size : null;
	};
	$h_axis                    = (array) ( $layout['h'] ?? array() );
	$v_axis                    = (array) ( $layout['v'] ?? array() );
	list( $el['x'], $el['w'] ) = resolve_axis( $h_axis, $ref[0], $ref[2], $own( $h_axis, $el['vw'] ?? 0 ) );
	// A text that says no size on the vertical axis is as tall as its lines (Auto): its anchors say where it is, not how tall.
	$own_v                     = 'text' === ( $el['type'] ?? '' ) && ! isset( $v_axis['size'] )
		? \EventsCertificate\Vendor\Camaleaun\Draw\Text::auto_height( $el )
		: $own( $v_axis, $el['vh'] ?? 0 );
	list( $el['y'], $el['h'] ) = resolve_axis( $v_axis, $ref[1], $ref[3], $own_v );

	// Aspect ratio kept (src/editor/model.ts resolve()): the height follows the width, unless only the height fills.
	$ratio  = locked_ratio( $el );
	$fill_h = axis_fills( $h_axis );
	$fill_v = axis_fills( $v_axis );
	if ( $ratio && ! ( $fill_h && $fill_v ) ) {
		if ( $fill_v ) {
			list( $el['x'], $el['w'] ) = resolve_axis( (array) ( $layout['h'] ?? array() ), $ref[0], $ref[2], $el['h'] * $ratio );
		} else {
			list( $el['y'], $el['h'] ) = resolve_axis( (array) ( $layout['v'] ?? array() ), $ref[1], $ref[3], $el['w'] / $ratio );
		}
	}

	return $el;
}

/**
 * The width ÷ height an element keeps: an image's aspect ratio setting, or
 * the lock of other elements.
 *
 * @param array<string, mixed> $el Element.
 * @return float 0 when free.
 */
function locked_ratio( array $el ) {
	if ( 'image' === ( $el['type'] ?? '' ) ) {
		$parts = array_map( 'floatval', explode( '/', (string) ( $el['ratio'] ?? 'auto' ) ) );
		return 2 === count( $parts ) && $parts[0] > 0 && $parts[1] > 0 ? $parts[0] / $parts[1] : 0.0;
	}

	return ! empty( $el['lock'] ) && (float) $el['lock'] > 0 ? (float) $el['lock'] : 0.0;
}

/**
 * The event a certificate names: the event's current name (the WordCamp, or
 * the site), like the design, so renaming the event shows on every
 * certificate; the name recorded at issue when there is no current one.
 *
 * @param array<string, mixed> $cert Certificate.
 * @return string
 */
function event_title( array $cert ) {
	// Events of the plugin's own: that event's current name.
	$event = \EventsCertificate\Events\of_certificate( $cert );
	if ( $event ) {
		return $event['title'];
	}
	$name = \EventsCertificate\Compat\CampTix\event_name();

	return '' !== $name ? $name : (string) ( $cert['event_title'] ?? '' );
}

/**
 * Where the event happens: the current place (the WordCamp's, or the
 * setting), like the event's name; the place recorded at issue when none is set.
 *
 * @param array<string, mixed> $cert Certificate.
 * @return string
 */
function event_location( array $cert ) {
	$event = \EventsCertificate\Events\of_certificate( $cert );
	if ( $event && '' !== trim( $event['location'] ) ) {
		return $event['location'];
	}
	$place = \EventsCertificate\Compat\CampTix\event_location();
	if ( '' !== trim( $place ) ) {
		return $place;
	}
	$data = json_decode( (string) ( $cert['data_json'] ?? '' ), true );

	return is_array( $data ) ? (string) ( $data['location'] ?? '' ) : '';
}

/**
 * The page background in a mode: one value for both, or one per mode
 * (src/editor/model.ts pageBg()); '' = none, the page's own color shows.
 *
 * @param array<string, mixed> $page Page.
 * @param string               $mode light|dark.
 * @return string
 */
function page_bg( array $page, $mode ) {
	$bg = $page['bg'] ?? '';

	return is_array( $bg ) ? (string) ( $bg[ $mode ] ?? '' ) : (string) $bg;
}

/**
 * A palette entry's value in a mode: Dark falls back to Light when the entry has no Dark value of its own.
 *
 * @param mixed  $entry A palette entry (name, light, dark?).
 * @param string $mode  light|dark.
 * @return string
 */
function palette_value( $entry, $mode ) {
	if ( ! is_array( $entry ) ) {
		return '';
	}
	if ( 'dark' === $mode && '' !== (string) ( $entry['dark'] ?? '' ) ) {
		return (string) $entry['dark'];
	}

	return (string) ( $entry['light'] ?? '' );
}

/**
 * What a color the design does not have is: the colors the code uses on its own (black text, a white page, lines and the hint as the text,
 * the blue of a shape) when the design has none of that name, as it may have none at all (src/editor/model.ts builtinColor(), kept the same).
 * Any other name is '' (none).
 *
 * @param string $key  The name, without the "$".
 * @param string $mode light|dark.
 * @return string
 */
function builtin_color( $key, $mode = 'light' ) {
	$dark = 'dark' === $mode;
	switch ( $key ) {
		case 'text':
		case 'muted':
		case 'line':
			return $dark ? '#ffffff' : '#000000';
		case 'background':
			return 'transparent';
		case 'primary':
			return '#3858e9';
	}

	return '';
}

/**
 * A color: "$name" reads the palette in the mode; anything else is literal.
 *
 * @param array<string, mixed> $design Design.
 * @param mixed                $value  Color.
 * @param string               $mode   light|dark.
 * @param int                  $depth  How many pointers were followed.
 * @return string
 */
function color( array $design, $value, $mode = 'light', $depth = 0 ) {
	$value = (string) $value;
	if ( '' === $value ) {
		return 'none';
	}
	// currentColor is the document's text color ($text): in an image the browser or the PDF would take it for black, whatever the mode.
	if ( 0 === strcasecmp( $value, 'currentColor' ) ) {
		return $depth < 5 ? color( $design, '$text', $mode, $depth + 1 ) : 'none';
	}
	if ( '$' === $value[0] ) {
		// One name for a color, in the Elements or in the Theme (a slug is never in both): the element's own Light and Dark values, the swatch's one
		// value, else the built-in one.
		$key   = substr( $value, 1 );
		$var   = $design['colors'][ $key ] ?? null;
		$value = null === $var ? builtin_color( $key, $mode ) : palette_value( $var, $mode );
		// A color may point at another (a color picked from the Theme is kept as "$slug"): followed a few steps, so a loop ends as none.
		if ( null !== $var && '' !== $value && '$' === $value[0] ) {
			return $depth < 5 ? color( $design, $value, $mode, $depth + 1 ) : 'none';
		}
		if ( null === $var ) {
			foreach ( (array) ( $design['palette'] ?? array() ) as $swatch ) {
				if ( is_array( $swatch ) && ( $swatch['slug'] ?? null ) === $key && isset( $swatch['color'] ) ) {
					$value = (string) $swatch['color'];
					break;
				}
			}
		}
	}

	// A fully transparent color (#00000000) paints nothing, as no color does.
	if ( 1 === preg_match( '/^#(?:[0-9a-f]{3}0|[0-9a-f]{6}00)$/i', $value ) ) {
		return 'none';
	}

	// Only color values: the result goes into CSS and SVG attributes.
	return preg_match( '/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|transparent|none|currentcolor|[a-z]+)$/i', $value ) ? $value : 'none';
}

/**
 * Whether a color is pure white, in any spelling: a PDF leaves such a page unpainted, the paper is white already.
 *
 * @param string $value Color.
 * @return bool
 */
function is_white( $value ) {
	$v = strtolower( (string) preg_replace( '/\s+/', '', (string) $value ) );

	return 1 === preg_match( '/^#(f{3,4}|f{6}|f{8})$/', $v ) || in_array( $v, array( 'white', 'rgb(255,255,255)', 'rgba(255,255,255,1)' ), true );
}

/**
 * A value with every "$from" color reference swapped for $to.
 *
 * @param mixed  $value Value.
 * @param string $from  Palette key.
 * @param string $to    New value.
 * @return mixed
 */
function replace_refs( $value, $from, $to ) {
	if ( is_string( $value ) ) {
		return '$' . $from === $value ? $to : $value;
	}
	if ( is_array( $value ) ) {
		foreach ( $value as $k => $v ) {
			$value[ $k ] = replace_refs( $v, $from, $to );
		}
	}

	return $value;
}

/**
 * Whether a text is a color value a swatch can have: a hex or rgb()/rgba().
 *
 * @param string $value Value.
 * @return bool
 */
function swatch_value( $value ) {
	return 1 === preg_match( '/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i', trim( (string) $value ) );
}

/**
 * The theme a design gets when it has none (src/editor/model.ts defaultPalette()): Base and Contrast, then one swatch for each color,
 * from its Light value (never its Dark one), each hex once.
 *
 * @param array<string, mixed> $colors The design's colors.
 * @return array<int, array<string, string>>
 */
function default_palette( array $colors ) {
	$list = array(
		array(
			'slug'  => 'base',
			'color' => '#ffffff',
		),
		array(
			'slug'  => 'contrast',
			'color' => '#000000',
		),
	);
	$seen = array( '#ffffff', '#000000' );
	$n    = 0;
	foreach ( $colors as $entry ) {
		if ( ! is_array( $entry ) ) {
			continue;
		}
		$color = trim( (string) ( $entry['light'] ?? '' ) );
		if ( swatch_value( $color ) && ! in_array( strtolower( $color ), $seen, true ) ) {
			$seen[] = strtolower( $color );
			++$n;
			$list[] = array(
				'slug'  => 'custom-' . $n,
				'name'  => (string) ( $entry['name'] ?? '' ),
				'color' => $color,
			);
		}
	}

	return $list;
}

/**
 * A theme as it is stored (src/editor/model.ts cleanPalette()): the entries that have a usable color, in order, none of them fixed (Base
 * and Contrast may be removed and renamed like any other). A slug that is invalid or repeated is made again; an entry with no name is
 * named by its color, except Base and Contrast, which are named when shown.
 *
 * @param array<int|string, mixed> $palette Palette.
 * @return array<int, array<string, string>>
 */
function clean_palette( array $palette ) {
	$out   = array();
	$taken = array();
	foreach ( $palette as $swatch ) {
		if ( ! is_array( $swatch ) || ! isset( $swatch['color'] ) || ! is_string( $swatch['color'] ) || ! swatch_value( $swatch['color'] ) ) {
			continue;
		}
		$slug = isset( $swatch['slug'] ) && is_string( $swatch['slug'] ) ? $swatch['slug'] : '';
		if ( 1 === preg_match( '/^[a-z0-9][a-z0-9-]*$/', $slug ) && ! in_array( $slug, $taken, true ) ) {
			$taken[] = $slug;
		} else {
			$slug = '';
		}
		$out[] = array(
			'slug'  => $slug,
			'name'  => isset( $swatch['name'] ) && is_string( $swatch['name'] ) ? trim( $swatch['name'] ) : '',
			'color' => trim( $swatch['color'] ),
		);
	}
	foreach ( $out as $i => $swatch ) {
		if ( '' === $swatch['slug'] ) {
			$max = 0;
			foreach ( $taken as $slug ) {
				if ( 1 === preg_match( '/^custom-(\d+)$/', $slug, $m ) ) {
					$max = max( $max, (int) $m[1] );
				}
			}
			$out[ $i ]['slug'] = 'custom-' . ( $max + 1 );
			$taken[]           = $out[ $i ]['slug'];
		}
		if ( '' === $out[ $i ]['name'] ) {
			if ( in_array( $out[ $i ]['slug'], array( 'base', 'contrast' ), true ) ) {
				unset( $out[ $i ]['name'] );
			} else {
				$out[ $i ]['name'] = $out[ $i ]['color'];
			}
		}
	}

	return $out;
}

/**
 * The page of a stored design (width, height, backgroundColor, safe as lengths with a unit, such as "297mm" and "10mm")
 * as the numbers in points every reader here uses (w, h, bg, safe). A design already in points is given back as it is. Safe to run again.
 *
 * @param array<string, mixed> $design Design.
 * @return array<string, mixed>
 */
function page_in_points( array $design ) {
	$design = \EventsCertificate\Vendor\Camaleaun\Draw\Page::in_points( $design );
	if ( isset( $design['page']['w'], $design['page']['h'] ) ) {
		list( $design['page']['w'], $design['page']['h'] ) = snap_paper( (float) $design['page']['w'], (float) $design['page']['h'] );
	}

	return $design;
}

/**
 * A page that is an A4 rounded to whole points (842 by 595) is the A4 (297 by 210 mm: 841.89 by 595.28), so it is kept in millimeters
 * (src/editor/model.ts snapPaper(), kept the same).
 *
 * @param float $w Width in points.
 * @param float $h Height in points.
 * @return array<int, float>
 */
function snap_paper( $w, $h ) {
	$a = 841.89;
	$b = 595.28;
	if ( abs( $w - $a ) <= 0.5 && abs( $h - $b ) <= 0.5 ) {
		return array( $a, $b );
	}
	if ( abs( $w - $b ) <= 0.5 && abs( $h - $a ) <= 0.5 ) {
		return array( $b, $a );
	}

	return array( $w, $h );
}

/**
 * The colors of a design as the code reads them (src/editor/model.ts normalizeColors(), kept the same): none is fixed, so none is added
 * or moved (a design may have no colors at all: a color it does not have is the built-in one, builtin_color()); the page is the color it says
 * (the Background by default: any color of the Theme or the Elements, or a literal); the theme is the one it has, cleaned, else made from the
 * colors; a slug is never in both the Theme and the Elements (a swatch that has the slug of a color gets another one, and the Element that points at its own slug follows it: docs/decisions/0098). Safe to run again.
 *
 * @param array<string, mixed> $design Design.
 * @return array<string, mixed>
 */
function with_palette( array $design ) {
	$design = page_in_points( $design );
	$page   = (array) ( $design['page'] ?? array() );
	$colors = (array) ( $design['colors'] ?? array() );
	if ( '' === page_bg( $page, 'light' ) ) {
		$page['bg'] = '$background';
	}
	$palette = isset( $design['palette'] ) && is_array( $design['palette'] ) ? clean_palette( $design['palette'] ) : default_palette( $colors );
	foreach ( $palette as $i => $swatch ) {
		if ( array_key_exists( $swatch['slug'], $colors ) ) {
			$max = 0;
			foreach ( array_merge( array_column( $palette, 'slug' ), array_keys( $colors ) ) as $slug ) {
				if ( 1 === preg_match( '/^custom-(\d+)$/', (string) $slug, $m ) ) {
					$max = max( $max, (int) $m[1] );
				}
			}
			$next                  = 'custom-' . ( $max + 1 );
			$palette[ $i ]['slug'] = $next;
			// An Element of the same slug that points at that slug can only have meant the swatch (pointing at itself is a loop): it follows the swatch (docs/decisions/0098).
			foreach ( array( 'light', 'dark' ) as $key ) {
				if ( isset( $colors[ $swatch['slug'] ][ $key ] ) && '$' . $swatch['slug'] === $colors[ $swatch['slug'] ][ $key ] ) {
					$colors[ $swatch['slug'] ][ $key ] = '$' . $next;
				}
			}
		}
	}

	$design['page']    = $page;
	$design['colors']  = $colors;
	$design['palette'] = $palette;

	return $design;
}

/**
 * The color of the page's paper: the Background in the mode, white (black in dark) when it has no color.
 *
 * @param array<string, mixed> $design Design.
 * @param string               $mode   light|dark.
 * @return string
 */
function page_color( array $design, $mode = 'light' ) {
	$bg = color( $design, page_bg( (array) ( $design['page'] ?? array() ), $mode ), $mode );

	return in_array( $bg, array( 'none', 'transparent' ), true ) ? ( 'dark' === $mode ? '#000000' : '#ffffff' ) : $bg;
}

/**
 * A rectangle's outline as SVG path data, corners shaped like CSS corner-shape.
 *
 * @param float                        $x      Left.
 * @param float                        $y      Top.
 * @param float                        $w      Width.
 * @param float                        $h      Height.
 * @param array                        $radius Radii: top-left, top-right, bottom-right, bottom-left.
 * @param string|array<string, string> $shape round|scoop|bevel|notch|squircle for all the corners, or one for each: topLeft, topRight, bottomRight, bottomLeft (a corner that is not named is round).
 * @return string
 */
function rect_path( $x, $y, $w, $h, $radius = array(), $shape = 'round' ) {
	$names   = array( 'topLeft', 'topRight', 'bottomRight', 'bottomLeft' );
	$f       = static function ( $n ) {
		return (string) round( $n, 2 );
	};
	$corners = array(
		array( array( $x, $y ), array( 0, 1 ), array( 1, 0 ) ),
		array( array( $x + $w, $y ), array( -1, 0 ), array( 0, 1 ) ),
		array( array( $x + $w, $y + $h ), array( 0, -1 ), array( -1, 0 ) ),
		array( array( $x, $y + $h ), array( 1, 0 ), array( 0, -1 ) ),
	);
	$d       = '';
	// A quarter circle from $a to $b bulging toward $toward, as a cubic Bézier (k = 0.5523).
	$quarter = static function ( $a, $b, $toward ) use ( $f ) {
		$k = 0.5523;
		return 'C' . $f( $a[0] + ( $toward[0] - $a[0] ) * $k ) . ' ' . $f( $a[1] + ( $toward[1] - $a[1] ) * $k )
			. ' ' . $f( $b[0] + ( $toward[0] - $b[0] ) * $k ) . ' ' . $f( $b[1] + ( $toward[1] - $b[1] ) * $k )
			. ' ' . $f( $b[0] ) . ' ' . $f( $b[1] );
	};
	foreach ( $corners as $i => $corner ) {
		list( $c, $in, $out ) = $corner;
		$rr                   = max( 0, min( (float) ( $radius[ $i ] ?? 0 ), $w / 2, $h / 2 ) );
		$start                = array( $c[0] + $in[0] * $rr, $c[1] + $in[1] * $rr );
		$end                  = array( $c[0] + $out[0] * $rr, $c[1] + $out[1] * $rr );
		$d                   .= ( 0 === $i ? 'M' : 'L' ) . $f( $start[0] ) . ' ' . $f( $start[1] );
		if ( ! $rr ) {
			continue;
		}
		switch ( is_array( $shape ) ? ( $shape[ $names[ $i ] ] ?? 'round' ) : $shape ) {
			case 'scoop':
				// Quarter circles as cubic curves (dompdf's SVG library draws arcs wrong): concave, around the inner point.
				$inner = array( $start[0] + $end[0] - $c[0], $start[1] + $end[1] - $c[1] );
				$d    .= $quarter( $start, $end, $inner );
				break;
			case 'bevel':
				$d .= 'L' . $f( $end[0] ) . ' ' . $f( $end[1] );
				break;
			case 'notch':
				$d .= 'L' . $f( $start[0] + $end[0] - $c[0] ) . ' ' . $f( $start[1] + $end[1] - $c[1] ) . 'L' . $f( $end[0] ) . ' ' . $f( $end[1] );
				break;
			case 'squircle':
				$k  = 0.18;
				$d .= 'C' . $f( $c[0] + ( $start[0] - $c[0] ) * $k ) . ' ' . $f( $c[1] + ( $start[1] - $c[1] ) * $k ) . ' ' . $f( $c[0] + ( $end[0] - $c[0] ) * $k ) . ' ' . $f( $c[1] + ( $end[1] - $c[1] ) * $k ) . ' ' . $f( $end[0] ) . ' ' . $f( $end[1] );
				break;
			default:
				$d .= $quarter( $start, $end, $c );
		}
	}

	return $d . 'Z';
}

/**
 * The most segments a path may have, and the largest number in it (a drawing is a few thousand units at most).
 */
const PATH_MAX_SEGMENTS = 5000;
const PATH_MAX_NUMBER   = 100000;

/**
 * Path data, read the way an SVG reader does: a move first, then commands with exactly the numbers each takes (and, for an arc, its two
 * flags as a 0 or a 1, which minified paths write without a space), the numbers finite and in range, nothing else: no letters but the
 * commands, no markup, no addresses. A command may repeat its numbers (an implicit line after a move).
 *
 * @param string $d Path data.
 * @return bool
 */
function is_path_data( $d ) {
	return \EventsCertificate\Vendor\Camaleaun\Draw\Paths::is_data( $d );
}

/**
 * Path data rewritten in absolute commands with every elliptical arc as cubic
 * Bézier curves (dompdf draws SVG arcs wrong; see rect_path() for the same in
 * the corner shapes). S and T become C and Q, so a curve after a converted
 * arc keeps the meaning it had.
 *
 * @param string $d Path data (is_path_data()).
 * @return string
 */
function without_arcs( $d ) {
	$counts = array(
		'M' => 2,
		'L' => 2,
		'H' => 1,
		'V' => 1,
		'C' => 6,
		'S' => 4,
		'Q' => 4,
		'T' => 2,
		'A' => 7,
		'Z' => 0,
	);
	$d      = (string) $d;
	$len    = strlen( $d );
	$pos    = 0;
	$out    = array();
	$x      = 0.0;
	$y      = 0.0;
	$sx     = 0.0;
	$sy     = 0.0;
	$cubic  = null; // Last cubic control point, for S.
	$quad   = null; // Last quadratic control point, for T.
	$f      = static function ( $n ) {
		$s = rtrim( rtrim( sprintf( '%.4F', $n ), '0' ), '.' );
		return '-0' === $s ? '0' : $s;
	};
	$skip   = static function () use ( $d, $len, &$pos ) {
		while ( $pos < $len && false !== strpos( " \t\r\n,", $d[ $pos ] ) ) {
			++$pos;
		}
	};
	$number = static function ( $flag = false ) use ( $d, &$pos, $skip ) {
		$skip();
		if ( $flag ) {
			return (float) $d[ $pos++ ];
		}
		if ( ! preg_match( '/\G[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/', $d, $m, 0, $pos ) ) {
			return null;
		}
		$pos += strlen( $m[0] );
		return (float) $m[0];
	};

	$cmd = '';
	while ( true ) {
		$skip();
		if ( $pos >= $len ) {
			break;
		}
		if ( ctype_alpha( $d[ $pos ] ) ) {
			$cmd = $d[ $pos++ ];
		} elseif ( '' === $cmd ) {
			break;
		}
		$upper = strtoupper( $cmd );
		$rel   = $cmd !== $upper;
		$args  = array();
		for ( $i = 0; $i < $counts[ $upper ]; $i++ ) {
			$n = $number( 'A' === $upper && ( 3 === $i || 4 === $i ) );
			if ( null === $n ) {
				return $d; // Malformed: leave it as it was.
			}
			$args[] = $n;
		}
		$ox = $rel ? $x : 0.0;
		$oy = $rel ? $y : 0.0;
		switch ( $upper ) {
			case 'M':
				$x     = $args[0] + $ox;
				$y     = $args[1] + $oy;
				$sx    = $x;
				$sy    = $y;
				$out[] = 'M' . $f( $x ) . ' ' . $f( $y );
				$cmd   = $rel ? 'l' : 'L'; // Further pairs are lines.
				$cubic = null;
				$quad  = null;
				break;
			case 'L':
			case 'H':
			case 'V':
				$x     = 'V' === $upper ? $x : $args[0] + $ox;
				$y     = 'H' === $upper ? $y : ( 'V' === $upper ? $args[0] + $oy : $args[1] + $oy );
				$out[] = 'L' . $f( $x ) . ' ' . $f( $y );
				$cubic = null;
				$quad  = null;
				break;
			case 'C':
			case 'S':
				if ( 'C' === $upper ) {
					$c1 = array( $args[0] + $ox, $args[1] + $oy );
					$c2 = array( $args[2] + $ox, $args[3] + $oy );
					$e  = array( $args[4] + $ox, $args[5] + $oy );
				} else {
					$c1 = $cubic ? array( 2 * $x - $cubic[0], 2 * $y - $cubic[1] ) : array( $x, $y );
					$c2 = array( $args[0] + $ox, $args[1] + $oy );
					$e  = array( $args[2] + $ox, $args[3] + $oy );
				}
				$out[] = 'C' . $f( $c1[0] ) . ' ' . $f( $c1[1] ) . ' ' . $f( $c2[0] ) . ' ' . $f( $c2[1] ) . ' ' . $f( $e[0] ) . ' ' . $f( $e[1] );
				$cubic = $c2;
				$quad  = null;
				$x     = $e[0];
				$y     = $e[1];
				break;
			case 'Q':
			case 'T':
				if ( 'Q' === $upper ) {
					$c = array( $args[0] + $ox, $args[1] + $oy );
					$e = array( $args[2] + $ox, $args[3] + $oy );
				} else {
					$c = $quad ? array( 2 * $x - $quad[0], 2 * $y - $quad[1] ) : array( $x, $y );
					$e = array( $args[0] + $ox, $args[1] + $oy );
				}
				$out[] = 'Q' . $f( $c[0] ) . ' ' . $f( $c[1] ) . ' ' . $f( $e[0] ) . ' ' . $f( $e[1] );
				$quad  = $c;
				$cubic = null;
				$x     = $e[0];
				$y     = $e[1];
				break;
			case 'A':
				$ex = $args[5] + $ox;
				$ey = $args[6] + $oy;
				foreach ( arc_to_cubics( $x, $y, $args[0], $args[1], $args[2], (bool) $args[3], (bool) $args[4], $ex, $ey ) as $c ) {
					$out[] = 'C' . implode( ' ', array_map( $f, $c ) );
				}
				$x     = $ex;
				$y     = $ey;
				$cubic = null;
				$quad  = null;
				break;
			case 'Z':
				$out[] = 'Z';
				$x     = $sx;
				$y     = $sy;
				$cubic = null;
				$quad  = null;
				break;
		}
	}

	return implode( '', $out );
}

/**
 * An SVG elliptical arc as cubic Béziers (SVG 1.1 appendix F.6.5 and F.6.6),
 * one per quarter turn at most.
 *
 * @param float $x1    Start x.
 * @param float $y1    Start y.
 * @param float $rx    Radius x.
 * @param float $ry    Radius y.
 * @param float $angle X-axis rotation, degrees.
 * @param bool  $large Large-arc flag.
 * @param bool  $sweep Sweep flag.
 * @param float $x2    End x.
 * @param float $y2    End y.
 * @return array<int, float[]> Each curve as [c1x, c1y, c2x, c2y, x, y].
 */
function arc_to_cubics( $x1, $y1, $rx, $ry, $angle, $large, $sweep, $x2, $y2 ) {
	if ( ( $x1 === $x2 && $y1 === $y2 ) ) {
		return array();
	}
	$rx = abs( $rx );
	$ry = abs( $ry );
	if ( 0.0 === (float) $rx || 0.0 === (float) $ry ) {
		return array( array( $x1, $y1, $x2, $y2, $x2, $y2 ) ); // A straight line.
	}
	$phi = deg2rad( fmod( $angle, 360 ) );
	$cos = cos( $phi );
	$sin = sin( $phi );
	$dx  = ( $x1 - $x2 ) / 2;
	$dy  = ( $y1 - $y2 ) / 2;
	$x1p = $cos * $dx + $sin * $dy;
	$y1p = -$sin * $dx + $cos * $dy;
	// Radii too small for the endpoints are scaled up.
	$lambda = ( $x1p * $x1p ) / ( $rx * $rx ) + ( $y1p * $y1p ) / ( $ry * $ry );
	if ( $lambda > 1 ) {
		$rx *= sqrt( $lambda );
		$ry *= sqrt( $lambda );
	}
	$num  = $rx * $rx * $ry * $ry - $rx * $rx * $y1p * $y1p - $ry * $ry * $x1p * $x1p;
	$den  = $rx * $rx * $y1p * $y1p + $ry * $ry * $x1p * $x1p;
	$coef = ( $large === $sweep ? -1 : 1 ) * sqrt( max( 0, $num / $den ) );
	$cxp  = $coef * ( $rx * $y1p / $ry );
	$cyp  = $coef * ( -$ry * $x1p / $rx );
	$cx   = $cos * $cxp - $sin * $cyp + ( $x1 + $x2 ) / 2;
	$cy   = $sin * $cxp + $cos * $cyp + ( $y1 + $y2 ) / 2;

	$vector = static function ( $ux, $uy, $vx, $vy ) {
		$a = atan2( $ux * $vy - $uy * $vx, $ux * $vx + $uy * $vy );
		return $a;
	};
	$theta  = $vector( 1, 0, ( $x1p - $cxp ) / $rx, ( $y1p - $cyp ) / $ry );
	$delta  = $vector( ( $x1p - $cxp ) / $rx, ( $y1p - $cyp ) / $ry, ( -$x1p - $cxp ) / $rx, ( -$y1p - $cyp ) / $ry );
	if ( ! $sweep && $delta > 0 ) {
		$delta -= 2 * M_PI;
	} elseif ( $sweep && $delta < 0 ) {
		$delta += 2 * M_PI;
	}

	$segments = max( 1, (int) ceil( abs( $delta ) / ( M_PI / 2 ) - 1e-7 ) );
	$step     = $delta / $segments;
	$k        = 4 / 3 * tan( $step / 4 );
	$point    = static function ( $t ) use ( $rx, $ry, $cos, $sin, $cx, $cy ) {
		return array( $cx + $rx * cos( $t ) * $cos - $ry * sin( $t ) * $sin, $cy + $rx * cos( $t ) * $sin + $ry * sin( $t ) * $cos );
	};
	$tangent  = static function ( $t ) use ( $rx, $ry, $cos, $sin ) {
		return array( -$rx * sin( $t ) * $cos - $ry * cos( $t ) * $sin, -$rx * sin( $t ) * $sin + $ry * cos( $t ) * $cos );
	};
	$curves   = array();
	for ( $i = 0; $i < $segments; $i++ ) {
		$t1       = $theta + $i * $step;
		$t2       = $t1 + $step;
		$p1       = $point( $t1 );
		$p2       = $point( $t2 );
		$d1       = $tangent( $t1 );
		$d2       = $tangent( $t2 );
		$curves[] = array( $p1[0] + $k * $d1[0], $p1[1] + $k * $d1[1], $p2[0] - $k * $d2[0], $p2[1] - $k * $d2[1], $p2[0], $p2[1] );
	}
	// End exactly where the arc ends.
	$curves[ $segments - 1 ][4] = $x2;
	$curves[ $segments - 1 ][5] = $y2;

	return $curves;
}

/**
 * The values a certificate's fields show, in the current locale.
 *
 * @param array<string, mixed> $cert Certificate.
 * @return array<string, string>
 */
function values( array $cert ) {
	$data   = json_decode( (string) ( $cert['data_json'] ?? '' ), true );
	$data   = is_array( $data ) ? $data : array();
	$issued = issued_ts( $cert );
	$event  = \EventsCertificate\Events\of_certificate( $cert );
	$begins = $event ? \EventsCertificate\Events\utc( $event['start'] ) : ( $cert['event_start'] ?? '' );
	$start  = ! empty( $begins ) ? strtotime( $begins . ' UTC' ) : $issued;
	$roles  = \EventsCertificate\Designs\role_labels();
	$hours  = isset( $cert['hours'] ) && '' !== (string) $cert['hours'] ? (float) $cert['hours'] : null;
	// The signer is part of the look, like the design: the current one; what was recorded at issue only when none is set.
	$signer = \EventsCertificate\Signer\for_certificate( $cert );

	$values = array(
		'name'            => (string) ( $cert['name'] ?? '' ),
		'event'           => event_title( $cert ),
		'location'        => event_location( $cert ),
		'community'       => $event ? $event['community'] : '',
		'speakers'        => $event ? $event['speakers'] : '',
		'issued_ts'       => (string) $issued,
		'event_ts'        => (string) $start,
		'hours'           => null === $hours ? '' : (string) ( floor( $hours ) === $hours ? (int) $hours : $hours ),
		'role'            => $roles[ $cert['role'] ?? '' ] ?? (string) ( $cert['role'] ?? '' ),
		'details'         => (string) ( $cert['details'] ?? '' ),
		'signer_name'     => (string) ( $signer ? $signer['name'] : ( $data['signer_name'] ?? '' ) ),
		'signer_role'     => \EventsCertificate\Signer\role_in( (array) ( $signer ? $signer['roles'] : ( $data['signer_roles'] ?? array() ) ), determine_locale() ),
		// A signature drawn for this event takes the place of the signer's.
		'signature'       => '' !== \EventsCertificate\Events\clean_vector( $data['signature_svg'] ?? '' ) ? \EventsCertificate\Events\clean_vector( $data['signature_svg'] ) : (string) wp_json_encode( $signer ? $signer['signature'] : ( $data['signature'] ?? null ) ),
		'code'            => (string) ( $cert['code'] ?? '' ),
		'logo_image'      => \EventsCertificate\Pictures\src( $data['logo'] ?? '' ),
		'logo_svg'        => \EventsCertificate\Events\clean_vector( $data['logo_svg'] ?? '' ),
		// The event's own picture first; the signer's (Settings) only when the event draws none and the signer has no paths.
		'signature_image' => '' !== \EventsCertificate\Pictures\src( $data['signature_image'] ?? '' ) ? \EventsCertificate\Pictures\src( $data['signature_image'] ) : ( '' === \EventsCertificate\Events\clean_vector( $data['signature_svg'] ?? '' ) && $signer && empty( $signer['signature'] ) ? (string) ( $signer['image'] ?? '' ) : '' ),
		'verify_url'      => untrailingslashit( (string) preg_replace( '#^https?://#', '', home_url( Settings\value( 'slug' ) ) ) ),
		'document'        => (string) ( $cert['doc_masked'] ?? '' ),
		'event_time'      => $event ? event_time( $event ) : '',
		'event_link'      => $event ? short_link( $event['link'] ) : '',
		// No speakers: no label either (a label with nothing under it).
		'speakers_label'  => $event && '' !== trim( (string) $event['speakers'] ) ? speakers_label( $event['speakers'] ) : '',
		/* translators: %s: a date. */
		'issued_on'       => sprintf( __( 'Issued on %s', 'events-certificates' ), format_date( $issued, 'long' ) ),
	) + declared( $data ) + phrases( (string) ( $cert['role'] ?? '' ) );
	// The declaration page's fields (a template's declaration sheet uses them).
	$values['activities']            = activities_text( $data );
	$values['declaration_statement'] = statement_text( $cert, $values, $data );

	return $values;
}

/**
 * The date a certificate shows as its date of issue: when it was issued, or,
 * when Settings say so, the event's last day (its days, else the date the
 * certificate recorded), like the event's name and place, the current one.
 *
 * @param array<string, mixed> $cert Certificate.
 * @return int Unix time.
 */
function issued_ts( array $cert ) {
	$issued = strtotime( ( $cert['issued_at'] ?? 'now' ) . ' UTC' );
	if ( 'event_end' !== Settings\value( 'issued_date' ) ) {
		return (int) $issued;
	}
	// An event of the plugin's own: its current end.
	$event = \EventsCertificate\Events\of_certificate( $cert );
	if ( $event ) {
		$end = \EventsCertificate\Events\utc( $event['end'] );
		return $end ? (int) strtotime( $end . ' UTC' ) : (int) $issued;
	}
	$days = \EventsCertificate\Days\all();
	if ( $days ) {
		$last = end( $days );
		return (int) strtotime( $last['date'] . ' 12:00:00 ' . wp_timezone_string() );
	}

	return ! empty( $cert['event_end'] ) ? (int) strtotime( $cert['event_end'] . ' UTC' ) : (int) $issued;
}

/**
 * The place with its country, unless the place already names it.
 *
 * @param string $place   Place.
 * @param string $country Country name.
 * @return string
 */
function place_with_country( $place, $country ) {
	if ( '' === $country || false !== stripos( $place, $country ) ) {
		return $place;
	}

	/* translators: 1: a place, 2: a country or a date, as in "Curitiba, November 18, 2026". */
	return sprintf( __( '%1$s, %2$s', 'events-certificates' ), $place, $country );
}

/**
 * The place and the date, as the declaration's footer says them ("Curitiba, November 18, 2026"); the date alone without a place.
 *
 * @param string $place Place.
 * @param string $date  Date.
 * @return string
 */
function place_and_date( $place, $date ) {
	if ( '' === trim( $place ) ) {
		return $date;
	}

	/* translators: 1: a place, 2: a country or a date, as in "Curitiba, November 18, 2026". */
	return sprintf( __( '%1$s, %2$s', 'events-certificates' ), $place, $date );
}

/**
 * A day's heading on the declaration: its date and its name.
 *
 * @param array<string, mixed>|null $day Day (Days\get()), or null when it no longer exists.
 * @param string                    $id  The day's ID, shown when it no longer exists.
 * @return string
 */
function day_heading( $day, $id ) {
	if ( ! $day ) {
		return $id;
	}

	/* translators: 1: a name, a label or a date, 2: its value or name (e.g. "Language: English", "Contributor Day", "Brazil: CPF"). */
	return sprintf( __( '%1$s — %2$s', 'events-certificates' ), \EventsCertificate\Days\short_date( $day ), \EventsCertificate\Days\name( $day ) );
}

/**
 * What a document is called, in the language being shown: its type's own
 * label (the one stored when it was issued is the fallback for a type that is gone).
 *
 * @param array<string, mixed> $cert Certificate.
 * @return string
 */
function document_label( array $cert ) {
	$type = (string) ( $cert['doc_type'] ?? '' );
	$name = '' !== $type ? \EventsCertificate\Documents\label( $type ) : '';

	return '' !== $name ? $name : (string) ( $cert['doc_label'] ?? '' );
}

/**
 * The declaration's statement as plain text (who, which document, event,
 * place, days, self-declared workload).
 *
 * @param array<string, mixed>  $cert   Certificate.
 * @param array<string, string> $values values() (document: the masked number, or the full one when issuing).
 * @param array<string, mixed>  $data   The certificate's data_json.
 * @return string
 */
function statement_text( array $cert, array $values, array $data ) {
	$who = $values['name'];
	if ( '' !== (string) $values['document'] ) {
		/* translators: 1: person's name, 2: document type (CPF), 3: document number. */
		$who = sprintf( __( '%1$s, %2$s %3$s,', 'events-certificates' ), $who, document_label( $cert ), $values['document'] );
	}
	$country = ! empty( $data['country'] ) ? \EventsCertificate\Countries\name( (string) $data['country'] ) : '';
	$hours   = field_value( 'hours', '', $values );

	return sprintf(
		/* translators: 1: person (name and document), 2: event, 3: place, 4: days, 5: workload. */
		__( 'We declare that %1$s took part in %2$s, held in %3$s, on %4$s, with a self-declared workload of %5$s, in the activities below.', 'events-certificates' ),
		$who,
		$values['event'],
		place_with_country( $values['location'], $country ),
		'' !== $values['day'] ? $values['day'] : format_date( (int) $values['event_ts'], 'long' ),
		'' !== $hours ? $hours : '—'
	);
}

/**
 * The declared activities as lines: each day, its table (with its time) or
 * its talks (time · title — speakers).
 *
 * @param array<string, mixed> $data The certificate's data_json.
 * @return string
 */
function activities_text( array $data ) {
	$time  = '\EventsCertificate\Dates\time_text';
	$lines = array();
	foreach ( (array) ( $data['days'] ?? array() ) as $id ) {
		$day = \EventsCertificate\Days\get( (string) $id );
		if ( $lines ) {
			$lines[] = '';
		}
		$lines[] = day_heading( $day, (string) $id );
		if ( isset( $data['table'][ $id ] ) ) {
			$span = (array) ( $data['table_time'][ $id ] ?? array() );
			/* translators: %s: table name (Contributor Day). */
			$lines[] = sprintf( __( 'Table: %s', 'events-certificates' ), (string) $data['table'][ $id ] ) . ( 2 === count( $span ) ? ' · ' . $time( $span[0] ) . '–' . $time( $span[1] ) : '' );
		}
		foreach ( (array) ( $data['sessions'] ?? array() ) as $session ) {
			if ( ( $session['day'] ?? '' ) === $id ) {
				$lines[] = $time( $session['start'] ) . '–' . $time( $session['end'] ) . ' · ' . $session['title'] . ( ! empty( $session['speakers'] ) ? ' — ' . implode( ', ', (array) $session['speakers'] ) : '' );
			}
		}
	}

	return implode( "\n", $lines );
}

/**
 * What the attendee declared (includes/compat/camptix-choices.php), as fields:
 * the days, the tables, the talks.
 *
 * @param array<string, mixed> $data The certificate's data_json.
 * @return array<string, string>
 */
function declared( array $data ) {
	$days = array();
	foreach ( (array) ( $data['days'] ?? array() ) as $id ) {
		$day    = \EventsCertificate\Days\get( (string) $id );
		$days[] = $day ? \EventsCertificate\Days\name( $day ) : (string) $id;
	}

	return array(
		'day'      => implode( ', ', $days ),
		'table'    => implode( ', ', array_map( 'strval', (array) ( $data['table'] ?? array() ) ) ),
		'sessions' => implode( '; ', array_map( 'strval', wp_list_pluck( (array) ( $data['sessions'] ?? array() ), 'title' ) ) ),
	);
}

/**
 * How a template shows verification on the first page: 'always', or
 * 'without-declaration' (left to the declaration page when there is one).
 *
 * @param array<string, mixed> $design Design.
 * @return string
 */
function verify_first_page( array $design ) {
	return 'without-declaration' === ( $design['verifyFirstPage'] ?? '' ) ? 'without-declaration' : 'always';
}

/**
 * Options for drawing a certificate's first page: without the QR code, code
 * and hint when its declaration page carries them and the template says so.
 *
 * @param array<string, mixed> $cert   Certificate.
 * @param array<string, mixed> $design Design.
 * @return array<string, bool>
 */
function first_page_options( array $cert, array $design ) {
	return array( 'no_verification' => has_declaration( $cert ) && 'without-declaration' === verify_first_page( $design ) );
}

/**
 * The signature as an image: the picture or the drawing of the signer (Signer\current(), as on the first page), and none when there is
 * none: the signature element of a template is a place, it has no drawing of its own (docs/decisions/0048).
 *
 * @param array<string, mixed>  $design Design.
 * @param array<string, string> $values values().
 * @param string                $color  Color of paths without their own.
 * @return string Image source, or '' when there is none.
 */
function signature_src( array $design, array $values, $color ) {
	// A picture (the event's or Settings'): as it is.
	if ( ! empty( $values['signature_image'] ) ) {
		return (string) $values['signature_image'];
	}
	$signature = json_decode( $values['signature'] ?? 'null', true );
	if ( ! is_array( $signature ) || empty( $signature['paths'] ) ) {
		return '';
	}
	$paths = '';
	foreach ( (array) $signature['paths'] as $path ) {
		if ( ! is_path_data( $path['d'] ?? '' ) ) {
			continue;
		}
		$fill   = isset( $path['fill'] ) && '$' !== substr( (string) $path['fill'], 0, 1 ) ? (string) $path['fill'] : $color;
		$paths .= sprintf( '<path d="%s" fill="%s"%s/>', esc_attr( without_arcs( $path['d'] ) ), esc_attr( $fill ), 'evenodd' === ( $path['rule'] ?? '' ) ? ' fill-rule="evenodd"' : '' );
	}

	// A drawing that prefers a size (w and h beside its viewBox) is a picture of that proportion, with the drawing centered in it.
	$size = ! empty( $signature['w'] ) && ! empty( $signature['h'] ) ? sprintf( ' width="%s" height="%s"', (float) $signature['w'], (float) $signature['h'] ) : '';

	return '' === $paths ? '' : svg_src( sprintf( '<svg xmlns="http://www.w3.org/2000/svg"%s viewBox="0 0 %s %s">%s</svg>', $size, (float) $signature['vw'], (float) $signature['vh'], $paths ) );
}

/**
 * Whether a certificate has the declaration page.
 *
 * @param array<string, mixed> $cert Certificate.
 * @return bool
 */
function has_declaration( array $cert ) {
	$data = json_decode( (string) ( $cert['data_json'] ?? '' ), true );

	// The participant's own account of their days and talks: not a speaker's or an organizer's.
	return in_array( (string) ( $cert['role'] ?? '' ), array( '', 'attendee' ), true ) && is_array( $data ) && ! empty( $data['page2'] );
}

/**
 * The declaration page (decision 0014): a standard text, not a design — who,
 * which document, which event, which days, the workload they declared and
 * the activities — in the design's fonts and colors, the size of its page.
 *
 * @param array<string, mixed>  $cert    Certificate.
 * @param array<string, mixed>  $design  Design.
 * @param array<string, string> $values  values().
 * @param array<string, mixed>  $options mode; document (the full number, only right after issuing).
 * @return string HTML.
 */
function declaration( array $cert, array $design, array $values, array $options = array() ) {
	// The template's own declaration sheet (designed in the editor), else the standard page below.
	if ( ! empty( $design['back']['elements'] ) && is_array( $design['back']['elements'] ) ) {
		$sheet             = $design;
		$sheet['elements'] = $design['back']['elements'];
		if ( '' !== (string) ( $options['document'] ?? '' ) ) {
			$values['document']              = (string) $options['document'];
			$values['declaration_statement'] = statement_text( $cert, $values, (array) json_decode( (string) ( $cert['data_json'] ?? '' ), true ) );
		}
		return artwork( $sheet, $values, $options + array( 'page_break' => ! empty( $options['for_pdf'] ) ) );
	}
	$mode   = (string) ( $options['mode'] ?? 'light' );
	$design = with_palette( $design );
	$page   = (array) $design['page'];
	$data   = (array) json_decode( (string) ( $cert['data_json'] ?? '' ), true );
	$text   = color( $design, '$text', $mode );
	$muted  = isset( $design['colors']['muted'] ) ? color( $design, '$muted', $mode ) : $text;
	$bg     = page_color( $design, $mode );
	$pad    = max( 36.0, (float) ( $page['safe'] ?? 0 ) + 24 );
	$doc    = '' !== (string) ( $options['document'] ?? '' ) ? (string) $options['document'] : (string) ( $cert['doc_masked'] ?? '' );
	$hours  = field_value( 'hours', '', $values );

	$who = '<strong>' . esc_html( $values['name'] ) . '</strong>';
	if ( '' !== $doc ) {
		/* translators: 1: person's name, 2: document type (CPF), 3: document number. */
		$who = sprintf( __( '%1$s, %2$s %3$s,', 'events-certificates' ), $who, esc_html( document_label( $cert ) ), '<strong>' . esc_html( $doc ) . '</strong>' );
	}
	$country  = ! empty( $data['country'] ) ? \EventsCertificate\Countries\name( (string) $data['country'] ) : '';
	$sentence = sprintf(
		/* translators: 1: person (name and document), 2: event, 3: place, 4: days, 5: workload. */
		__( 'We declare that %1$s took part in %2$s, held in %3$s, on %4$s, with a self-declared workload of %5$s, in the activities below.', 'events-certificates' ),
		$who,
		'<strong>' . esc_html( $values['event'] ) . '</strong>',
		esc_html( place_with_country( $values['location'], $country ) ),
		esc_html( '' !== $values['day'] ? $values['day'] : format_date( (int) $values['event_ts'], 'long' ) ),
		'<strong>' . esc_html( '' !== $hours ? $hours : '—' ) . '</strong>'
	);

	$list = '';
	foreach ( (array) ( $data['days'] ?? array() ) as $id ) {
		$day   = \EventsCertificate\Days\get( (string) $id );
		$list .= sprintf( '<h2 style="font-family:\'CertSans\';font-weight:600;font-size:10.5pt;margin:10pt 0 3pt;color:%s">%s</h2>', esc_attr( $text ), esc_html( day_heading( $day, (string) $id ) ) );
		if ( isset( $data['table'][ $id ] ) ) {
			$span = (array) ( $data['table_time'][ $id ] ?? array() );
			$time = 2 === count( $span ) ? ' · ' . \EventsCertificate\Dates\time_text( (int) $span[0] ) . '–' . \EventsCertificate\Dates\time_text( (int) $span[1] ) : '';
			/* translators: %s: table name (Contributor Day). */
			$list .= '<p style="margin:0 0 2pt">' . esc_html( sprintf( __( 'Table: %s', 'events-certificates' ), (string) $data['table'][ $id ] ) . $time ) . '</p>';
		}
		$items = '';
		foreach ( (array) ( $data['sessions'] ?? array() ) as $session ) {
			if ( ( $session['day'] ?? '' ) !== $id ) {
				continue;
			}
			$items .= sprintf(
				'<li style="margin:0 0 1pt">%s · %s%s</li>',
				esc_html( \EventsCertificate\Dates\time_text( (int) $session['start'] ) . '–' . \EventsCertificate\Dates\time_text( (int) $session['end'] ) ),
				esc_html( (string) $session['title'] ),
				! empty( $session['speakers'] ) ? sprintf( ' <span style="color:%s">— %s</span>', esc_attr( $muted ), esc_html( implode( ', ', (array) $session['speakers'] ) ) ) : ''
			);
		}
		$list .= '' !== $items ? '<ul style="margin:0;padding-left:14pt">' . $items . '</ul>' : '';
	}

	$signature = signature_src( $design, $values, $text );
	$footer    = sprintf(
		'<p style="margin:0">%s</p>%s<p style="margin:%s 0 0;line-height:1.3"><strong>%s</strong><br><span style="color:%s">%s</span></p>',
		esc_html( place_and_date( $values['location'], format_date( (int) $values['issued_ts'], 'long' ) ) ),
		'' !== $signature ? sprintf( '<img alt="" src="%s" style="display:block;height:34pt;max-width:150pt;margin:6pt 0 0">', esc_attr( $signature ) ) : '',
		'' !== $signature ? '1pt' : '10pt',
		esc_html( $values['signer_name'] ),
		esc_attr( $muted ),
		esc_html( $values['signer_role'] )
	);
	// Always on the declaration: the QR code, the code and the hint (on sites others can reach, decision 0010).
	$verification = '';
	if ( verifiable() || ! empty( $options['preview'] ) ) {
		$qr_back      = 'none' === $bg ? ( 'dark' === $mode ? '#000000' : '#ffffff' ) : $bg;
		$verification = sprintf(
			// Two columns, all to the right: the code and the hint, then the QR code (less height than stacked).
			'<table style="margin:0 0 0 auto;border-collapse:collapse;font-size:7pt;line-height:1.35;color:%2$s"><tr>'
			. '<td style="text-align:right;vertical-align:middle;padding:0 8pt 0 0"><div style="font-family:\'CertSans\';font-weight:400;font-size:8pt;color:%4$s">%5$s</div><div>%6$s<br>%7$s</div></td>'
			. '<td style="vertical-align:middle;padding:0"><img alt="" src="%3$s" style="width:52pt;height:52pt;display:block"></td>'
			. '</tr></table>',
			0,
			esc_attr( $muted ),
			esc_attr( qr_src( \EventsCertificate\Certificates\url( $values['code'] ), $text, $qr_back, ! empty( $options['preview'] ) ) ),
			esc_attr( $text ),
			esc_html( $values['code'] ),
			esc_html( $values['verify_hint'] ),
			esc_html( $values['verify_url'] )
		);
	}

	return sprintf(
		// An inner box with its own width: dompdf ignores box-sizing with padding (the text wouldn't wrap).
		'<div class="evcert-page evcert-page--declaration" style="%10$sposition:relative;overflow:hidden;width:%1$.2Fpt;height:%2$.2Fpt;background:%4$s;color:%5$s;font-family:\'CertSans\';font-size:9.5pt;line-height:1.38">'
		. '<div style="position:absolute;left:%3$.2Fpt;top:%3$.2Fpt;width:%11$.2Fpt">'
		. '<h1 style="font-family:\'CertSerif\';font-weight:400;font-size:17pt;margin:0 0 10pt">%6$s</h1><p style="margin:0">%7$s</p>%8$s</div>'
		// A bottom band: place, date and signer on the left; code, hint and QR code on the right; under it the
		// footnote: the activities are self-declared, the event only confirms presence per day (decision 0014).
		. '<div style="position:absolute;left:%3$.2Fpt;bottom:%3$.2Fpt;width:%11$.2Fpt">'
		. '<table style="width:100%%;border-collapse:collapse"><tr><td style="vertical-align:bottom;padding:0">%9$s</td><td style="vertical-align:bottom;padding:0;text-align:right">%12$s</td></tr></table>'
		. '<p style="margin:8pt 0 0;font-size:6.5pt;line-height:1.35;color:%14$s">%15$s</p></div></div>',
		(float) $page['w'],
		(float) $page['h'],
		$pad,
		esc_attr( ! empty( $options['for_pdf'] ) && ( 'none' === $bg || is_white( $bg ) ) ? 'transparent' : ( 'none' === $bg ? '#ffffff' : $bg ) ),
		esc_attr( $text ),
		esc_html__( 'Declaration of participation', 'events-certificates' ),
		$sentence,
		$list,
		$footer,
		! empty( $options['for_pdf'] ) ? 'page-break-before:always;' : '',
		max( 100.0, (float) $page['w'] - 2 * $pad ),
		$verification,
		0,
		esc_attr( $muted ),
		esc_html__( 'Activities and workload declared by the participant. The event confirms only their presence on each day; sessions are chosen freely and are not checked one by one.', 'events-certificates' )
	);
}

/**
 * The standard texts of a certificate, as fields: a design holds the field,
 * not the words, so the text comes from the plugin's translation in the
 * language the certificate is shown in. A speaker's, an organizer's, a volunteer's
 * and a sponsor's say their own title and "gave a talk at", "organized"…
 *
 * @param string $role Role of the certificate (attendee by default).
 * @return array<string, string> Field key => text in the current locale.
 */
function phrases( $role = 'attendee' ) {
	$role    = isset( \EventsCertificate\Designs\role_labels()[ $role ] ) ? $role : 'attendee';
	$phrases = array(
		'title_text'        => __( 'Certificate of participation', 'events-certificates' ),
		// The same word for every role (the Basic template's title): what the person did is in the sentence below it.
		'title_plain'       => __( 'Certificate', 'events-certificates' ),
		'intro_text'        => __( 'This is to certify that', 'events-certificates' ),
		'issued_label'      => __( 'Date of emission', 'events-certificates' ),
		// The band's text is the site's to give (a Base design filter, or the template): nothing by default.
		'band_text'         => '',
		'took_part_text'    => __( 'took part in', 'events-certificates' ),
		'hours_label'       => __( 'Workload', 'events-certificates' ),
		'date_label'        => __( 'DATE', 'events-certificates' ),
		'time_label'        => __( 'TIME', 'events-certificates' ),
		'venue_label'       => __( 'VENUE', 'events-certificates' ),
		'place_date_label'  => __( 'Place and date', 'events-certificates' ),
		'verify_hint'       => __( 'Use the code above to verify at:', 'events-certificates' ),
		'declaration_title' => __( 'Declaration of participation', 'events-certificates' ),
		'declaration_note'  => __( 'Activities and workload declared by the participant. The event confirms only their presence on each day; sessions are chosen freely and are not checked one by one.', 'events-certificates' ),
	);
	// What a certificate of another role says in place of "Certificate of participation" and "took part in".
	$by_role = array(
		'speaker'   => array(
			'title_text'     => __( 'Speaker certificate', 'events-certificates' ),
			'took_part_text' => __( 'gave a talk at', 'events-certificates' ),
		),
		'organizer' => array(
			'title_text'     => __( 'Organizer certificate', 'events-certificates' ),
			'took_part_text' => __( 'organized', 'events-certificates' ),
		),
		'volunteer' => array(
			'title_text'     => __( 'Volunteer certificate', 'events-certificates' ),
			'took_part_text' => __( 'volunteered at', 'events-certificates' ),
		),
		'sponsor'   => array(
			'title_text'     => __( 'Sponsor certificate', 'events-certificates' ),
			'took_part_text' => __( 'sponsored', 'events-certificates' ),
		),
	);
	if ( isset( $by_role[ $role ] ) ) {
		$phrases = array_merge( $phrases, $by_role[ $role ] );
	}

	/**
	 * Filters the standard texts of a certificate (title, introduction, labels…) for a role.
	 *
	 * @param array<string, string> $phrases Texts by field.
	 * @param string                $role    Role: attendee, speaker, organizer, volunteer or sponsor.
	 */
	return apply_filters( 'evcert_phrases', $phrases, $role );
}

/**
 * The time of an event as its certificate says it: "from 7pm to 10pm (3 hours)",
 * "starting at 7pm", or nothing for an event without times.
 *
 * @param array<string, string> $event Event (Events\get()).
 * @return string
 */
function event_time( array $event ) {
	$start = date_create_immutable_from_format( 'Y-m-d H:i', $event['start'], wp_timezone() );
	$end   = date_create_immutable_from_format( 'Y-m-d H:i', $event['end'], wp_timezone() );
	if ( ! $start || ( '00:00' === $start->format( 'H:i' ) && $event['end'] === $event['start'] ) ) {
		return '';
	}
	$clock = static function ( $time ) {
		return \EventsCertificate\Dates\time_text( $time->getTimestamp() );
	};
	if ( ! $end || $end <= $start ) {
		/* translators: %s: start time. */
		return sprintf( __( 'starting at %s', 'events-certificates' ), $clock( $start ) );
	}
	/* translators: 1: start time, 2: end time. */
	$text = sprintf( __( 'from %1$s to %2$s', 'events-certificates' ), $clock( $start ), $clock( $end ) );
	if ( '0' !== ( $event['show_hours'] ?? '1' ) ) {
		$minutes = (int) round( ( $end->getTimestamp() - $start->getTimestamp() ) / 60 );
		$h       = intdiv( $minutes, 60 );
		$m       = $minutes % 60;
		if ( ! $m ) {
			/* translators: %d: number of hours. */
			$span = sprintf( _n( '%d hour', '%d hours', $h, 'events-certificates' ), $h );
		} elseif ( $h ) {
			/* translators: 1: hours, 2: minutes (two digits), as in 1h30. */
			$span = sprintf( __( '%1$dh%2$02d', 'events-certificates' ), $h, $m );
		} else {
			/* translators: %d: number of minutes. */
			$span = sprintf( _n( '%d minute', '%d minutes', $m, 'events-certificates' ), $m );
		}
		/* translators: 1: the event's hours (from 7pm to 10pm), 2: how long it lasts (3 hours). */
		$text = sprintf( __( '%1$s (%2$s)', 'events-certificates' ), $text, $span );
	}

	return $text;
}

/**
 * An address as a short link: no scheme, "www.", query or trailing slash.
 *
 * @param string $url Address.
 * @return string
 */
function short_link( $url ) {
	return untrailingslashit( (string) preg_replace( array( '#^https?://(www\.)?#', '#\?.*$#' ), '', (string) $url ) );
}

/**
 * "SPEAKER" or "SPEAKERS", by how many people the field lists.
 *
 * @param string $speakers The speakers field.
 * @return string
 */
function speakers_label( $speakers ) {
	// The field is typed in any language: a list with a comma, a semicolon, "&" or a common "and" word.
	$many = preg_match( '/[,;&]/', $speakers ) || preg_match( '/\s(and|e|y|et|und|en|och)\s/iu', $speakers ) || preg_match( '/\s' . preg_quote( __( 'and', 'events-certificates' ), '/' ) . '\s/iu', $speakers );

	return $many ? __( 'SPEAKERS', 'events-certificates' ) : __( 'SPEAKER', 'events-certificates' );
}

/**
 * A date in a format of the date field.
 *
 * @param int    $ts     Timestamp.
 * @param string $format site|long|medium|short|month|iso.
 * @return string
 */
function format_date( $ts, $format ) {
	if ( 'iso' === $format ) {
		return wp_date( 'Y-m-d', $ts );
	}
	// Any other format that is not one of the named ones is a date pattern (the letters of Settings → General: "d/m/Y"); the date of emission writes its own.
	if ( is_string( $format ) && '' !== $format && ! in_array( $format, array( 'site', 'long', 'medium', 'short', 'month' ), true ) ) {
		return wp_date( $format, $ts );
	}
	if ( ! $format || 'site' === $format || ! class_exists( 'IntlDateFormatter' ) ) {
		return \EventsCertificate\Dates\date_text( $ts );
	}
	$styles = array(
		'long'   => \IntlDateFormatter::LONG,
		'medium' => \IntlDateFormatter::MEDIUM,
		'short'  => \IntlDateFormatter::SHORT,
	);
	// ICU knows zone names and "GMT+03:00", not the bare "+03:00" WordPress keeps for a UTC offset.
	$zone = wp_timezone_string();
	$zone = preg_match( '/^[+-]\d{2}:\d{2}$/', $zone ) ? 'GMT' . $zone : $zone;
	try {
		$intl = new \IntlDateFormatter( determine_locale(), $styles[ $format ] ?? \IntlDateFormatter::LONG, \IntlDateFormatter::NONE, $zone );
		if ( 'month' === $format ) {
			$intl->setPattern( 'LLLL y' );
		}
		$out = $intl->format( $ts );
	} catch ( \Throwable $e ) {
		$out = false;
	}

	return false === $out ? \EventsCertificate\Dates\date_text( $ts ) : $out;
}

/**
 * A number of points as CSS says it: up to eight decimals and no zeros at the end ("12.5", "12", "12.12345679"), so a size typed in the editor reaches the page as it was typed.
 *
 * @param float|int|string $points Points.
 * @return string
 */
function points_css( $points ) {
	$text = rtrim( rtrim( sprintf( '%.8F', (float) $points ), '0' ), '.' );

	return '' === $text ? '0' : $text;
}

/**
 * A text element's font size: its own, or smaller when it must fit its width.
 *
 * @param array<string, mixed>  $el      Text element.
 * @param array<string, string> $values  values().
 * @param array<string, mixed>  $options Options (measure).
 * @return float
 */
function text_size( array $el, array $values, array $options ) {
	// Points, or a length with its unit ("4.4mm"): camaleaun/draw reads both.
	$size = \EventsCertificate\Vendor\Camaleaun\Draw\Text::font_size( $el['size'] ?? null );
	if ( ! empty( $el['fit'] ) && isset( $options['measure'] ) ) {
		$width = (float) call_user_func( $options['measure'], runs_text( $el, $values ), \EventsCertificate\Fonts\pdf_family( (string) ( $el['font'] ?? '' ) ), \EventsCertificate\Fonts\weight_for( (string) ( $el['font'] ?? '' ), (int) ( $el['weight'] ?? 400 ), true ), $size );
		if ( $width > $el['w'] && $width > 0 ) {
			$size = max( (float) ( $el['min'] ?? 8 ), $size * $el['w'] / $width );
		}
	}

	return $size;
}

/**
 * The letter-spacing a text has, as CSS ("letter-spacing:3.40pt;"), or nothing when it has none: its points (it may have been said as a percentage of the size or with a unit),
 * to three decimals and without the zeros at the end.
 *
 * @param mixed $value Value of `ls`.
 * @param float $size  Font size.
 * @return string
 */
function letter_spacing_css( $value, $size ) {
	$points = \EventsCertificate\Vendor\Camaleaun\Draw\Text::letter_spacing( $value, (float) $size );
	if ( 0.0 === $points ) {
		return '';
	}
	// Without the zeros at the end (3.4, 0.425), as the workload is said.
	return 'letter-spacing:' . rtrim( rtrim( sprintf( '%.3F', $points ), '0' ), '.' ) . 'pt;';
}

/**
 * How far up the PDF moves a text of the generator's fonts, in font sizes, so
 * its first line sits where the browser puts it: the browser's baseline is
 * ((line height - 1.3) / 2 + ascent) below the top of the box, and dompdf's
 * measured on these fonts is 0.004 + 1.146 × line height.
 *
 * @param array<string, mixed> $el   Text element.
 * @param float                $size Its font size (a line height in px or % is of it).
 * @return float
 */
function pdf_baseline_shift( array $el, $size = 14.0 ) {
	$ascent = array(
		'CertSans'  => 1.025,
		'CertSerif' => 0.99,
	);
	$font   = \EventsCertificate\Fonts\pdf_family( (string) ( $el['font'] ?? '' ) );
	if ( ! isset( $ascent[ $font ] ) ) {
		return 0.0;
	}
	$lh = \EventsCertificate\Vendor\Camaleaun\Draw\Text::line_height( $el['lh'] ?? null, (float) $size );

	return ( ( $lh - 1.3 ) / 2 + $ascent[ $font ] ) - ( 0.004 + 1.146 * $lh );
}

/**
 * One field's text.
 *
 * @param string                $field  Field key.
 * @param string                $format Format.
 * @param array<string, string> $values values().
 * @return string
 */
function field_value( $field, $format, array $values ) {
	if ( 'issued_date' === $field || 'event_date' === $field ) {
		return format_date( (int) $values[ 'issued_date' === $field ? 'issued_ts' : 'event_ts' ], (string) $format );
	}
	if ( 'hours' === $field ) {
		if ( '' === $values['hours'] ) {
			return '';
		}
		if ( 'short' === $format ) {
			/* translators: %s: number of hours, short (3h). */
			return sprintf( _x( '%sh', 'hours, short', 'events-certificates' ), $values['hours'] );
		}
		/* translators: %s: number of hours, e.g. "1 hour" or "8 hours". */
		return sprintf( _n( '%s hour', '%s hours', (int) ceil( (float) $values['hours'] ), 'events-certificates' ), number_format_i18n( (float) $values['hours'], floor( (float) $values['hours'] ) === (float) $values['hours'] ? 0 : 1 ) );
	}

	return (string) ( $values[ $field ] ?? '' );
}

/**
 * Words that stand for a field in designs made before the field existed (the
 * standard texts, and the Base's sample signer role), in English and in each
 * of the site's languages: they render as the field, so certificates already
 * issued show them in the page's language and with the real signer.
 *
 * @param string $text Text of a run, trimmed.
 * @return string Field key, or ''.
 */
function phrase_field( $text ) {
	static $keys = null;
	if ( null === $keys ) {
		$english = array(
			'Certificate of participation'     => 'title_text',
			'This is to certify that'          => 'intro_text',
			'Date of issue'                    => 'issued_label',
			'Date of emission'                 => 'issued_label',
			'Place and date'                   => 'place_date_label',
			'Use the code above to verify at:' => 'verify_hint',
			'Event Coordinator'                => 'signer_role',
		);
		$keys    = array();
		$locales = \EventsCertificate\Verify\locales();
		foreach ( $locales as $locale ) {
			$switched = switch_to_locale( $locale );
			foreach ( $english as $words => $key ) {
				$keys[ mb_strtolower( translate( $words, 'events-certificates' ) ) ] = $key; // phpcs:ignore WordPress.WP.I18n.LowLevelTranslationFunction, WordPress.WP.I18n.NonSingularStringLiteralText -- the same strings as phrases(), looked up by their words.
			}
			if ( $switched ) {
				restore_previous_locale();
			}
		}
		foreach ( $english as $words => $key ) {
			$keys[ mb_strtolower( $words ) ] = $key;
		}
	}

	return $keys[ mb_strtolower( $text ) ] ?? '';
}

/**
 * A text element's runs as HTML.
 *
 * @param array<string, mixed>  $el     Text element.
 * @param array<string, string> $values values().
 * @return string
 */
function runs_html( array $el, array $values ) {
	$runs = date_of_emission_runs( $el, element_runs( $el ) );
	$html = '';
	$gap  = true; // At the start, or right after an empty field.
	foreach ( $runs as $run ) {
		$text = isset( $run['field'] ) ? field_value( (string) $run['field'], (string) ( $run['format'] ?? '' ), $values ) : (string) ( $run['text'] ?? '' );
		// A separator (", ", " · ") next to an empty field goes with it: "Recife, May 5" without a place is "May 5".
		if ( ! isset( $run['field'] ) && $gap && preg_match( '/^[\s,;·•–—|-]+$/u', $text ) ) {
			continue;
		}
		$gap = isset( $run['field'] ) && '' === trim( $text );
		if ( ! isset( $run['field'] ) && preg_match( '/^(\s*)(.+?)(\s*)$/su', $text, $m ) && '' !== phrase_field( $m[2] ) ) {
			$text = $m[1] . field_value( phrase_field( $m[2] ), '', $values ) . $m[3];
		}
		if ( ! empty( $el['upper'] ) ) {
			$text = function_exists( 'mb_strtoupper' ) ? mb_strtoupper( $text ) : strtoupper( $text );
		}
		$part = nl2br( esc_html( $text ), false );
		if ( ! empty( $run['i'] ) ) {
			$part = '<em>' . $part . '</em>';
		}
		if ( ! empty( $run['b'] ) ) {
			$part = '<strong>' . $part . '</strong>';
		}
		$html .= $part;
	}

	return $html;
}

/**
 * The runs a text shows: the variant of the language in force when it has one
 * (a full list, as the order of the fields changes between languages), else its own.
 *
 * @param array<string, mixed> $el Text element.
 * @return array<int, array<string, mixed>>
 */
function element_runs( array $el ) {
	$variants = isset( $el['variants'] ) && is_array( $el['variants'] ) ? $el['variants'] : array();
	$locale   = determine_locale();
	if ( ! empty( $variants[ $locale ] ) && is_array( $variants[ $locale ] ) ) {
		return $variants[ $locale ];
	}

	if ( isset( $el['runs'] ) && is_array( $el['runs'] ) ) {
		return $el['runs'];
	}

	return array();
}

/**
 * The runs of the date of emission (a text with that slot): its words are the format of the date, and while they are empty the date is in the format of the site. Each word
 * of the text becomes the field `issued_date` in that format (keeping its marks); the rest is drawn as it is. Only for drawing: what is saved is the words.
 *
 * @param array<string, mixed>             $el   Text element.
 * @param array<int, array<string, mixed>> $runs Its runs.
 * @return array<int, array<string, mixed>>
 */
function date_of_emission_runs( array $el, array $runs ) {
	if ( 'text' !== ( $el['type'] ?? '' ) || 'date-of-emission' !== ( $el['slot'] ?? '' ) ) {
		return $runs;
	}
	$blank = true;
	foreach ( $runs as $run ) {
		if ( isset( $run['field'] ) || '' !== trim( (string) ( $run['text'] ?? '' ) ) ) {
			$blank = false;
		}
	}
	if ( $blank ) {
		return array( array( 'field' => 'issued_date' ) );
	}
	$out = array();
	foreach ( $runs as $run ) {
		$text = (string) ( $run['text'] ?? '' );
		if ( isset( $run['field'] ) || '' === trim( $text ) ) {
			$out[] = $run;
			continue;
		}
		$out[] = array(
			'field'  => 'issued_date',
			'format' => $text,
		) + array_intersect_key(
			$run,
			array(
				'b' => true,
				'i' => true,
			)
		);
	}

	return $out;
}

/**
 * Plain text of a text element (to measure it).
 *
 * @param array<string, mixed>  $el     Text element.
 * @param array<string, string> $values values().
 * @return string
 */
function runs_text( array $el, array $values ) {
	return html_entity_decode( wp_strip_all_tags( str_replace( '<br>', ' ', runs_html( $el, $values ) ) ), ENT_QUOTES, 'UTF-8' );
}

/**
 * An SVG document as an image source.
 *
 * @param string $svg SVG markup.
 * @return string
 */
function svg_src( $svg ) {
	return 'data:image/svg+xml;base64,' . base64_encode( $svg ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- a data URI for dompdf and the browser, not obfuscation.
}

/**
 * The authenticity mark: the real QR code on public sites, the placeholder
 * elsewhere (docs/decisions/0010).
 *
 * The QR code keeps its quiet zone (4 modules), which readers need to find
 * it; in the dark mode it is inverted (light modules on the dark page), which
 * current readers handle.
 *
 * @param string $url   Verification address.
 * @param string $color Color of the modules.
 * @param string $back  Color of the quiet zone and the light modules.
 * @param bool   $placeholder Draw the placeholder anyway (previews).
 * @return string Image source.
 */
function qr_src( $url, $color, $back = 'none', $placeholder = false ) {
	if ( ! $placeholder && verifiable() && ! \EventsCertificate\Environment\missing_requirements() ) {
		$options = new \EventsCertificate\Vendor\chillerlan\QRCode\QROptions(
			array(
				'outputType'    => \EventsCertificate\Vendor\chillerlan\QRCode\QRCode::OUTPUT_MARKUP_SVG,
				'eccLevel'      => \EventsCertificate\Vendor\chillerlan\QRCode\QRCode::ECC_M,
				'addQuietzone'  => true,
				'quietzoneSize' => 4,
				'imageBase64'   => true,
				'markupDark'    => $color,
				'markupLight'   => $back,
			)
		);
		return ( new \EventsCertificate\Vendor\chillerlan\QRCode\QRCode( $options ) )->render( $url );
	}
	$svg = (string) file_get_contents( dirname( __DIR__ ) . '/assets/qr-placeholder.svg' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- the plugin's own asset.

	return svg_src( str_replace( 'currentColor', $color, $svg ) );
}

/**
 * An image source dompdf can read: data URIs as they are, this site's media
 * as files (dompdf doesn't fetch URLs).
 *
 * @param string $src    Source.
 * @param bool   $for_pdf Whether dompdf reads it.
 * @return string
 */
function image_src( $src, $for_pdf ) {
	$src = (string) $src;
	// Raster images inline (the editor's uploads), or addresses on the web.
	if ( preg_match( '#^data:image/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$#', $src ) ) {
		return $src;
	}
	if ( ! $for_pdf ) {
		return esc_url_raw( $src, array( 'http', 'https' ) );
	}
	// dompdf reads only this site's media, as files inside the uploads folder.
	$uploads = wp_get_upload_dir();
	if ( 0 === strpos( $src, $uploads['baseurl'] . '/' ) ) {
		$file = realpath( $uploads['basedir'] . '/' . rawurldecode( substr( $src, strlen( $uploads['baseurl'] ) + 1 ) ) );
		$base = realpath( $uploads['basedir'] );
		return $file && $base && 0 === strpos( $file, $base . DIRECTORY_SEPARATOR ) && is_readable( $file ) ? $file : '';
	}

	return '';
}

/**
 * The parts of a verification element, as elements placed on the page: the QR code, the code and the hint.
 *
 * `arrange` is `stack` (the code under the QR code, the hint under the code; the default) or `row` (the text beside
 * the QR code); `align` is `left`, `center` (the default) or `right`: of each line in a stack, and of the group in a row.
 * The same arithmetic is in the editor (src/editor/verification.ts).
 *
 * @param array<string, mixed> $el Element (type verification).
 * @return array<int, array<string, mixed>>
 */
function verification_parts( array $el ) {
	$id         = (string) ( $el['id'] ?? 'verification' );
	$x          = (float) ( $el['x'] ?? 0 );
	$y          = (float) ( $el['y'] ?? 0 );
	$w          = max( 20.0, (float) ( $el['w'] ?? 220 ) );
	$q          = max( 8.0, (float) ( $el['qr'] ?? 44 ) );
	$gap        = max( 0.0, (float) ( $el['gap'] ?? 2 ) );
	$arr        = 'row' === ( $el['arrange'] ?? '' ) ? 'row' : 'stack';
	$align      = in_array( $el['align'] ?? '', array( 'left', 'right' ), true ) ? (string) $el['align'] : 'center';
	$code       = (array) ( $el['code'] ?? array() );
	$hint       = (array) ( $el['hint'] ?? array() );
	$font       = (string) ( $el['font'] ?? 'Serif' );
	$cs         = (float) ( $code['size'] ?? 6.5 );
	$hs         = (float) ( $hint['size'] ?? 6 );
	$hlh        = (float) ( $hint['lh'] ?? 1.3 );
	$ch         = $cs * 1.3;
	$hh         = $hs * $hlh * 2;
	$text       = static function ( $suffix, $runs, $size, $weight, $color, $lh, $tx, $ty, $tw, $th, $talign ) use ( $id, $font ) {
		return array(
			'id'     => $id . '-' . $suffix,
			'type'   => 'text',
			'runs'   => $runs,
			'font'   => $font,
			'weight' => $weight,
			'size'   => $size,
			'color'  => $color,
			'align'  => $talign,
			'lh'     => $lh,
			'x'      => $tx,
			'y'      => $ty,
			'w'      => $tw,
			'h'      => $th,
		);
	};
	$code_runs  = array( array( 'field' => 'code' ) );
	$hint_runs  = array(
		array( 'field' => 'verify_hint' ),
		array( 'text' => "\n" ),
		array( 'field' => 'verify_url' ),
	);
	$code_color = (string) ( $code['color'] ?? '$muted' );
	$hint_color = (string) ( $hint['color'] ?? '$muted' );
	$code_wt    = (int) ( $code['weight'] ?? 600 );
	$hint_wt    = (int) ( $hint['weight'] ?? 400 );

	if ( 'stack' === $arr ) {
		$qx = 'left' === $align ? $x : ( 'right' === $align ? $x + $w - $q : $x + ( $w - $q ) / 2 );

		return array(
			array(
				'id'   => $id . '-qr',
				'type' => 'qr',
				'x'    => $qx,
				'y'    => $y,
				'w'    => $q,
				'h'    => $q,
			),
			$text( 'code', $code_runs, $cs, $code_wt, $code_color, 1.0, $x, $y + $q + $gap, $w, $ch, $align ),
			$text( 'hint', $hint_runs, $hs, $hint_wt, $hint_color, $hlh, $x, $y + $q + $gap + $ch + $gap, $w, $hh, $align ),
		);
	}
	$space = max( 8.0, $gap * 4 );
	$tw    = max( 20.0, $w - $q - $space );
	$bh    = $ch + $gap + $hh;
	$ty    = $y + max( 0.0, ( $q - $bh ) / 2 );
	if ( 'right' === $align ) {
		$qx = $x + $w - $q;
		$tx = $x;
		$ta = 'right';
	} elseif ( 'left' === $align ) {
		$qx = $x;
		$tx = $x + $q + $space;
		$ta = 'left';
	} else {
		$tw = min( $tw, 150.0 );
		$sx = $x + ( $w - ( $q + $space + $tw ) ) / 2;
		$qx = $sx;
		$tx = $sx + $q + $space;
		$ta = 'left';
	}

	return array(
		array(
			'id'   => $id . '-qr',
			'type' => 'qr',
			'x'    => $qx,
			'y'    => $y,
			'w'    => $q,
			'h'    => $q,
		),
		$text( 'code', $code_runs, $cs, $code_wt, $code_color, 1.0, $tx, $ty, $tw, $ch, $ta ),
		$text( 'hint', $hint_runs, $hs, $hint_wt, $hint_color, $hlh, $tx, $ty + $ch + $gap, $tw, $hh, $ta ),
	);
}

/**
 * A drawing that prefers a size (its `w` and `h`, beside the viewBox) takes the shape of it inside the box of its element: the same
 * place, centered, as large as fits with that proportion. A drawing with no preferred size keeps the whole box.
 *
 * @param array<string, mixed> $el      The element (x, y, w, h).
 * @param array<string, mixed> $drawing The drawing (maybe w and h).
 * @return array<string, mixed>
 */
function fit_preferred( array $el, array $drawing ) {
	$w = (float) ( $drawing['w'] ?? 0 );
	$h = (float) ( $drawing['h'] ?? 0 );
	if ( $w <= 0 || $h <= 0 || ( $el['w'] ?? 0 ) <= 0 || ( $el['h'] ?? 0 ) <= 0 ) {
		return $el;
	}
	$ratio = $w / $h;
	if ( $ratio < $el['w'] / $el['h'] ) {
		$new      = $el['h'] * $ratio;
		$el['x'] += ( $el['w'] - $new ) / 2;
		$el['w']  = $new;
	} else {
		$new      = $el['w'] / $ratio;
		$el['y'] += ( $el['h'] - $new ) / 2;
		$el['h']  = $new;
	}

	return $el;
}

/**
 * Whether an element is the place of the community's logo.
 *
 * @param array<string, mixed> $el Element.
 * @return bool
 */
function is_logo( array $el ) {
	return 'image' === ( $el['type'] ?? '' ) && ( 'logo' === ( $el['slot'] ?? '' ) || 'logo' === ( $el['id'] ?? '' ) );
}

/**
 * Whether a shape's opacity is folded into its colors: it has an opacity below 1 and a color with an alpha below 1. dompdf draws the picture of an SVG with the opacity of the picture, and php-svg-lib
 * then replaces it with the alpha of a color instead of multiplying (the PDF drew `#3858E926` at 0.2 as 0.15, not 0.03): so the colors say the product and the picture says none (docs/decisions/0095).
 *
 * @param array<int, string> $colors  The colors the shape draws with (resolved).
 * @param float              $opacity The block's opacity.
 * @return bool
 */
function alpha_folds( array $colors, $opacity ) {
	if ( $opacity >= 1.0 ) {
		return false;
	}
	foreach ( $colors as $one ) {
		$paint = \EventsCertificate\Vendor\Camaleaun\Draw\Svg::paint( $one, 1.0 );
		if ( 'none' !== $paint['color'] && $paint['opacity'] < 1.0 ) {
			return true;
		}
	}

	return false;
}

/**
 * The attributes of a color of an SVG shape (` fill="…"` and, when folding, ` fill-opacity="…"`): the color as it is, or the opaque color and its alpha times the opacity.
 *
 * @param string $prop    `fill` or `stroke`.
 * @param string $color   The resolved color.
 * @param float  $opacity The block's opacity.
 * @param bool   $fold    Whether the opacity is folded (alpha_folds()).
 * @return string
 */
function paint_attrs( $prop, $color, $opacity, $fold ) {
	if ( ! $fold ) {
		return sprintf( ' %s="%s"', $prop, esc_attr( $color ) );
	}
	$paint = \EventsCertificate\Vendor\Camaleaun\Draw\Svg::paint( $color, $opacity );
	if ( 'none' === $paint['color'] ) {
		return sprintf( ' %s="none"', $prop );
	}

	return sprintf( ' %1$s="%2$s" %1$s-opacity="%3$s"', $prop, esc_attr( $paint['color'] ), rtrim( rtrim( sprintf( '%.4F', $paint['opacity'] ), '0' ), '.' ) );
}

/**
 * A block turned around a point with the group it is in (a group that does not clip has no container to turn, so each block is moved and turned by itself): its center goes around the
 * point and its `turn` grows by the angle; a line has its two ends turned.
 *
 * @param array<string, mixed> $el    Element, in page points.
 * @param float                $cx    Center x of the group.
 * @param float                $cy    Center y of the group.
 * @param int                  $angle Degrees, clockwise.
 * @return array<string, mixed>
 */
function turn_around( array $el, $cx, $cy, $angle ) {
	$cos  = cos( deg2rad( $angle ) );
	$sin  = sin( deg2rad( $angle ) );
	$spin = static function ( $x, $y ) use ( $cx, $cy, $cos, $sin ) {
		return array( $cx + ( $x - $cx ) * $cos - ( $y - $cy ) * $sin, $cy + ( $x - $cx ) * $sin + ( $y - $cy ) * $cos );
	};
	if ( 'line' === ( $el['type'] ?? '' ) ) {
		list( $el['x1'], $el['y1'] ) = $spin( (float) $el['x1'], (float) $el['y1'] );
		list( $el['x2'], $el['y2'] ) = $spin( (float) $el['x2'], (float) $el['y2'] );

		return $el;
	}
	$w               = (float) ( $el['w'] ?? 0 );
	$h               = (float) ( $el['h'] ?? 0 );
	list( $mx, $my ) = $spin( (float) ( $el['x'] ?? 0 ) + $w / 2, (float) ( $el['y'] ?? 0 ) + $h / 2 );
	$el['x']         = $mx - $w / 2;
	$el['y']         = $my - $h / 2;
	$el['turn']      = (int) ( $el['turn'] ?? 0 ) + $angle;

	return $el;
}

/**
 * One element as HTML.
 *
 * @param array<string, mixed>  $el      Element (resolved).
 * @param array<string, mixed>  $design  Design.
 * @param array<string, string> $values  values().
 * @param array<string, mixed>  $options Options (mode, for_pdf, measure).
 * @return string
 */
function element_html( array $el, array $design, array $values, array $options ) {
	$mode    = $options['mode'];
	$type    = (string) ( $el['type'] ?? '' );
	$opacity = isset( $el['opacity'] ) ? (float) $el['opacity'] : 1.0;
	// The turn of a block is its own rotation and the one it takes from the groups it is in (`turn`, added by a group that does not clip, docs/decisions/0103).
	$turned = (int) ( $el['rotation'] ?? 0 ) + (int) ( $el['turn'] ?? 0 );
	$rotate = 0 !== $turned && 'line' !== $type ? sprintf( 'transform:rotate(%ddeg);transform-origin:50%% 50%%;', $turned ) : '';
	if ( 'text' === $type && ! empty( $options['for_pdf'] ) ) {
		$size    = text_size( $el, $values, $options );
		$el['y'] = (float) ( $el['y'] ?? 0 ) + pdf_baseline_shift( $el, $size ) * $size;
	}
	$box   = 'line' === $type ? '' : sprintf( 'position:absolute;left:%.2Fpt;top:%.2Fpt;width:%.2Fpt;height:%.2Fpt;%s', (float) ( $el['x'] ?? 0 ), (float) ( $el['y'] ?? 0 ), max( 0, $el['w'] ), max( 0, ( $el['h'] ?? 0 ) ), $rotate );
	$alpha = $opacity < 1 ? sprintf( 'opacity:%.3F;', $opacity ) : '';
	$img   = static function ( $src, $style, $alt = '' ) {
		return '' === $src ? '' : sprintf( '<img alt="%s" src="%s" style="%s">', esc_attr( $alt ), esc_attr( $src ), esc_attr( $style ) );
	};

	// The logo's place shows the logo given for the event (a picture or paths), else nothing, as the editor shows its sample.
	if ( is_logo( $el ) ) {
		if ( ! empty( $values['logo_svg'] ) ) {
			$drawing = json_decode( $values['logo_svg'], true );
			$el      = fit_preferred(
				array_merge(
					$el,
					array(
						'type'  => 'svg',
						'vw'    => (float) $drawing['vw'],
						'vh'    => (float) $drawing['vh'],
						'paths' => $drawing['paths'],
						'color' => '$text',
					)
				),
				$drawing
			);
			$type    = 'svg';
		} elseif ( ! empty( $values['logo_image'] ) ) {
			$el['src'] = $values['logo_image'];
		} elseif ( empty( $options['preview'] ) ) {
			return '';
		}
	}
	// A preview (includes/preview.php) shows the verification parts with placeholders, on any site.
	// The declaration page carries it when the template says so (first_page_options()).
	if ( is_verification( $el ) && ( ! empty( $options['no_verification'] ) || ( ! verifiable() && empty( $options['preview'] ) ) ) ) {
		return '';
	}

	switch ( $type ) {
		case 'text':
			$size  = text_size( $el, $values, $options );
			$style = $box . sprintf(
				'height:auto;font-family:%s;font-weight:%d;font-size:%spt;line-height:%s;color:%s;text-align:%s;%s%s%s',
				// The font the design names and, behind it, the shipped one that stands in for it.
				\EventsCertificate\Fonts\stack( (string) ( $el['font'] ?? '' ), ! empty( $options['for_pdf'] ) ),
				\EventsCertificate\Fonts\weight_for( (string) ( $el['font'] ?? '' ), (int) ( $el['weight'] ?? 400 ), ! empty( $options['for_pdf'] ) ),
				points_css( $size ),
				\EventsCertificate\Vendor\Camaleaun\Draw\Text::line_height( $el['lh'] ?? null, $size ),
				color( $design, $el['color'] ?? '$text', $mode ),
				// Its own alignment, else its page's, else left.
				\EventsCertificate\Vendor\Camaleaun\Draw\Text::align( $el, TEXT_ALIGN ),
				// A letter spacing is points whatever unit it was said in (a percentage is of the font size): two decimals, three when the third is not a zero.
				letter_spacing_css( $el['ls'] ?? null, $size ),
				! empty( $el['fit'] ) ? 'white-space:nowrap;' : '',
				$alpha
			);
			$words = runs_html( $el, $values );
			// A text with no words draws nothing: the editor shows a placeholder, the certificate never does.
			if ( '' === trim( wp_strip_all_tags( $words ) ) ) {
				return '';
			}

			// A text with a height says where its content goes in the box (camaleaun/draw 0.39, docs/decisions/0075): a table cell as tall as the box, so the browser and the PDF (dompdf) both
			// put the lines (wrapped as they are) at the middle or at the bottom. A content taller than the box has no room: it stays at the top, as in the editor.
			$vertical = \EventsCertificate\Vendor\Camaleaun\Draw\Text::vertical_align( $el );
			if ( 'top' !== $vertical && ! \EventsCertificate\Vendor\Camaleaun\Draw\Text::is_auto_height( $el ) && isset( $el['h'] ) ) {
				$outer = str_replace( 'height:auto;', sprintf( 'height:%.2Fpt;display:table;', (float) $el['h'] ), $style );
				$cell  = sprintf( 'display:table-cell;vertical-align:%s;', 'center' === $vertical ? 'middle' : 'bottom' );

				return sprintf( '<div class="evcert-t" style="%s"><div style="%s">%s</div></div>', esc_attr( $outer ), esc_attr( $cell ), $words );
			}

			return sprintf( '<div class="evcert-t" style="%s">%s</div>', esc_attr( $style ), $words );

		case 'rect':
			// A radius is points or a percentage of the shorter side ("25%": camaleaun/draw's Svg::radius()).
			$radius = array_map(
				static function ( $r ) use ( $el ) {
					return \EventsCertificate\Vendor\Camaleaun\Draw\Svg::radius( $r, (float) $el['w'], (float) $el['h'] );
				},
				array_slice( array_values( (array) ( $el['radius'] ?? array() ) ), 0, 4 )
			);
			$d      = rect_path( 0, 0, $el['w'], $el['h'], $radius, is_array( $el['corner'] ?? null ) ? $el['corner'] : (string) ( $el['corner'] ?? 'round' ) );
			$sw     = (float) ( $el['strokeWidth'] ?? 0 );
			$fill   = color( $design, $el['fill'] ?? '', $mode );
			$stroke = color( $design, $el['stroke'] ?? '', $mode );
			$fold   = alpha_folds( array( $fill, $stroke ), $opacity );
			$svg    = sprintf(
				'<svg xmlns="http://www.w3.org/2000/svg" width="%1$.2F" height="%2$.2F" viewBox="%3$.2F %3$.2F %4$.2F %5$.2F"><path d="%6$s"%7$s%8$s stroke-width="%9$.2F"/></svg>',
				$el['w'] + $sw,
				$el['h'] + $sw,
				-$sw / 2,
				$el['w'] + $sw,
				$el['h'] + $sw,
				$d,
				paint_attrs( 'fill', $fill, $opacity, $fold ),
				paint_attrs( 'stroke', $stroke, $opacity, $fold ),
				$sw
			);
			return $img( svg_src( $svg ), sprintf( 'position:absolute;left:%.2Fpt;top:%.2Fpt;width:%.2Fpt;height:%.2Fpt;%s%s', $el['x'] - $sw / 2, $el['y'] - $sw / 2, $el['w'] + $sw, $el['h'] + $sw, $rotate, $fold ? '' : $alpha ) );

		case 'ellipse':
			// The outline is centered on the edge, as the editor draws it: the picture is a little bigger than the box, by half the width on each side.
			$sw     = (float) ( $el['strokeWidth'] ?? 0 );
			$fill   = color( $design, $el['fill'] ?? '', $mode );
			$stroke = color( $design, $el['stroke'] ?? '', $mode );
			$fold   = alpha_folds( array( $fill, $stroke ), $opacity );
			$svg    = sprintf(
				'<svg xmlns="http://www.w3.org/2000/svg" width="%1$.2F" height="%2$.2F" viewBox="%6$.2F %6$.2F %1$.2F %2$.2F"><ellipse cx="%3$.2F" cy="%4$.2F" rx="%3$.2F" ry="%4$.2F"%5$s%7$s stroke-width="%8$.2F"/></svg>',
				$el['w'] + $sw,
				$el['h'] + $sw,
				$el['w'] / 2,
				$el['h'] / 2,
				paint_attrs( 'fill', $fill, $opacity, $fold ),
				-$sw / 2,
				paint_attrs( 'stroke', $stroke, $opacity, $fold ),
				$sw
			);
			return $img( svg_src( $svg ), sprintf( 'position:absolute;left:%.2Fpt;top:%.2Fpt;width:%.2Fpt;height:%.2Fpt;%s%s', $el['x'] - $sw / 2, $el['y'] - $sw / 2, $el['w'] + $sw, $el['h'] + $sw, $rotate, $fold ? '' : $alpha ) );

		case 'group':
			// A group is a rectangle with other elements in it: its own box drawn as a rectangle, then what is in it, placed from the corner of the group.
			$frame         = $el;
			$frame['type'] = 'rect';
			unset( $frame['children'] );
			$back = element_html( $frame, $design, $values, $options );
			$own  = array(
				'w'    => (float) $el['w'],
				'h'    => (float) $el['h'],
				'safe' => 0,
			);
			// In a row, a stack or a grid the flow places what is in it (camaleaun/draw's Flow); in a free group each is placed by its own anchors, to the size of the group.
			$flowed = in_array( $el['arrange'] ?? '', array( 'row', 'stack', 'grid' ), true );
			$kids   = array();
			if ( $flowed ) {
				// The flow places by the size of what is in it: a block that says its size in its anchors (a center offset, from the end, a percentage) has the size they say in the box of the
				// group, not 0 by 0 (camaleaun/draw's placeChildren does the same).
				$el['children'] = array_map(
					static function ( $child ) use ( $own ) {
						return is_array( $child ) && ! empty( $child['layout'] ) ? resolve( $child, $own, $own ) : $child;
					},
					(array) ( $el['children'] ?? array() )
				);
			}
			foreach ( \EventsCertificate\Vendor\Camaleaun\Draw\Svg::place_children( $el ) as $child ) {
				if ( empty( $child['hidden'] ) ) {
					$kids[] = $flowed ? $child : resolve( $child, $own, $own );
				}
			}
			// The group's opacity multiplies into each block in it (nested groups go all the way down, each one's own is already the product): the container that clips does not fade, so the
			// colors with an alpha keep the one number (docs/decisions/0094 and 0095).
			if ( $opacity < 1.0 ) {
				foreach ( $kids as $i => $child ) {
					$kids[ $i ]['opacity'] = ( isset( $child['opacity'] ) ? (float) $child['opacity'] : 1.0 ) * $opacity;
				}
			}
			if ( ! empty( $el['clip'] ) ) {
				// A group that clips is a container at the same place that cuts what goes out of it; what is in it is placed from its corner.
				$inner = '';
				foreach ( $kids as $child ) {
					$inner .= element_html( $child, $design, $values, $options );
				}

				return $back . sprintf( '<div style="%soverflow:hidden;">%s</div>', esc_attr( $box ), $inner );
			}
			// One that does not clip puts them on the page after its own rectangle, each moved to where the group is: a container that shows what goes out of it makes the PDF send
			// what is in it to the next page.
			$out   = $back;
			$theta = $turned;
			foreach ( $kids as $child ) {
				foreach ( array( 'x', 'x1', 'x2' ) as $key ) {
					if ( isset( $child[ $key ] ) ) {
						$child[ $key ] += (float) $el['x'];
					}
				}
				foreach ( array( 'y', 'y1', 'y2' ) as $key ) {
					if ( isset( $child[ $key ] ) ) {
						$child[ $key ] += (float) $el['y'];
					}
				}
				if ( 0 !== $theta % 360 ) {
					$child = turn_around( $child, (float) $el['x'] + (float) $el['w'] / 2, (float) $el['y'] + (float) $el['h'] / 2, $theta );
				}
				$out .= element_html( $child, $design, $values, $options );
			}

			return $out;

		case 'line':
			$sw          = max( 0.25, (float) ( $el['strokeWidth'] ?? 1 ) );
			$x           = min( $el['x1'], $el['x2'] );
			$y           = min( $el['y1'], $el['y2'] );
			$w           = abs( $el['x2'] - $el['x1'] );
			$h           = abs( $el['y2'] - $el['y1'] );
			$dash        = array(
				'dashed' => '6 4',
				'dotted' => '1 3',
			)[ $el['dash'] ?? '' ] ?? '';
			$line_stroke = color( $design, $el['stroke'] ?? '$line', $mode );
			$fold        = alpha_folds( array( $line_stroke ), $opacity );
			$svg         = sprintf(
				'<svg xmlns="http://www.w3.org/2000/svg" width="%1$.2F" height="%2$.2F" viewBox="%3$.2F %4$.2F %1$.2F %2$.2F"><line x1="%5$.2F" y1="%6$.2F" x2="%7$.2F" y2="%8$.2F"%9$s stroke-width="%10$.2F" stroke-linecap="round"%11$s/></svg>',
				$w + $sw * 2,
				$h + $sw * 2,
				$x - $sw,
				$y - $sw,
				$el['x1'],
				$el['y1'],
				$el['x2'],
				$el['y2'],
				paint_attrs( 'stroke', $line_stroke, $opacity, $fold ),
				$sw,
				$dash ? ' stroke-dasharray="' . $dash . '"' : ''
			);
			return $img( svg_src( $svg ), sprintf( 'position:absolute;left:%.2Fpt;top:%.2Fpt;width:%.2Fpt;height:%.2Fpt;%s', $x - $sw, $y - $sw, $w + $sw * 2, $h + $sw * 2, $fold ? '' : $alpha ) );

		case 'signature':
		case 'svg':
			// The signature element is a place for the signer's signature: it draws it when there is one, and nothing when there is not.
			$signature = json_decode( $values['signature'] ?? 'null', true );
			$is_slot   = 'signature' === $el['type'];
			// A picture of the signature, given for this event, takes the place of the drawn one.
			if ( $is_slot && ! empty( $values['signature_image'] ) ) {
				return $img( $values['signature_image'], $box . $alpha . 'object-fit:contain;' );
			}
			// No one's signature to draw: nothing (the place has no drawing of its own).
			if ( $is_slot && ( ! is_array( $signature ) || empty( $signature['paths'] ) ) ) {
				return '';
			}
			if ( $is_slot && is_array( $signature ) && ! empty( $signature['paths'] ) ) {
				// Upright, filling the box the element shows on the page (a design may rotate its own art by 90°).
				if ( in_array( (int) ( $el['rotation'] ?? 0 ) % 180, array( 90, -90 ), true ) ) {
					$cx                        = (float) ( $el['x'] ?? 0 ) + $el['w'] / 2;
					$cy                        = (float) ( $el['y'] ?? 0 ) + $el['h'] / 2;
					list( $el['w'], $el['h'] ) = array( $el['h'], $el['w'] );
					$el['x']                   = $cx - $el['w'] / 2;
					$el['y']                   = $cy - $el['h'] / 2;
				}
				$el['rotation'] = 0;
				$el             = fit_preferred( array_merge( $el, array_intersect_key( $signature, array_flip( array( 'vw', 'vh', 'paths' ) ) ) ), $signature );
			}
			$box = sprintf( 'position:absolute;left:%.2Fpt;top:%.2Fpt;width:%.2Fpt;height:%.2Fpt;%s', (float) ( $el['x'] ?? 0 ), (float) ( $el['y'] ?? 0 ), max( 0, $el['w'] ), max( 0, $el['h'] ), ( (int) ( $el['rotation'] ?? 0 ) + (int) ( $el['turn'] ?? 0 ) ) ? sprintf( 'transform:rotate(%ddeg);transform-origin:50%% 50%%;', (int) ( $el['rotation'] ?? 0 ) + (int) ( $el['turn'] ?? 0 ) ) : '' );
			// A drawing that says no color of its own (nothing, empty, currentColor) is the color it took from its group, else the text color; a path with no fill, or currentColor, is that color (docs/decisions/0101).
			$own_color = (string) ( $el['color'] ?? '' );
			$current   = color( $design, '' === $own_color || 0 === strcasecmp( $own_color, 'currentColor' ) ? '$text' : $own_color, $mode );
			$fills     = array();
			foreach ( (array) ( $el['paths'] ?? array() ) as $key => $path ) {
				$fill          = (string) ( $path['fill'] ?? '' );
				$fills[ $key ] = '' === $fill || 0 === strcasecmp( $fill, 'currentColor' ) ? $current : color( $design, $fill, $mode );
			}
			$fold  = alpha_folds( $fills, $opacity );
			$paths = '';
			foreach ( (array) ( $el['paths'] ?? array() ) as $key => $path ) {
				if ( ! is_path_data( $path['d'] ?? '' ) ) {
					continue;
				}
				$paths .= sprintf(
					'<path d="%s"%s%s/>',
					// dompdf draws SVG arcs wrong: the PDF gets them as Bézier curves.
					esc_attr( empty( $options['for_pdf'] ) ? $path['d'] : without_arcs( $path['d'] ) ),
					paint_attrs( 'fill', $fills[ $key ], $opacity, $fold ),
					'evenodd' === ( $path['rule'] ?? '' ) ? ' fill-rule="evenodd"' : ''
				);
			}
			// The title names the drawing: the image's alt text and the SVG's <title>.
			$title = trim( (string) ( $el['title'] ?? '' ) );
			// The viewBox: its origin (0 when not said), and its size (the size of the element when it says none).
			$vx  = (float) ( $el['vx'] ?? 0 );
			$vy  = (float) ( $el['vy'] ?? 0 );
			$vw  = (float) ( $el['vw'] ?? $el['w'] );
			$vh  = (float) ( $el['vh'] ?? $el['h'] );
			$svg = sprintf( '<svg xmlns="http://www.w3.org/2000/svg" width="%1$.2F" height="%2$.2F" viewBox="%7$s %8$s %3$s %4$s">%5$s%6$s</svg>', $el['w'], $el['h'], $vw, $vh, '' === $title ? '' : '<title>' . esc_html( $title ) . '</title>', $paths, $vx + 0, $vy + 0 );
			if ( ! empty( $options['for_pdf'] ) && $vw > 0 && $vh > 0 ) {
				// dompdf draws an SVG at its viewBox size and does not fit it to the box: the PDF gets the same fit (centered, "meet") as a transform; the origin of the viewBox moves the drawing back.
				$scale = min( $el['w'] / $vw, $el['h'] / $vh );
				$svg   = sprintf(
					'<svg xmlns="http://www.w3.org/2000/svg" width="%1$.2F" height="%2$.2F"><g transform="translate(%3$.4F %4$.4F) scale(%5$.6F)">%6$s</g></svg>',
					$el['w'],
					$el['h'],
					( $el['w'] - $scale * $vw ) / 2 - $scale * $vx,
					( $el['h'] - $scale * $vh ) / 2 - $scale * $vy,
					$scale,
					$paths
				);
			}
			return $img( svg_src( $svg ), $box . ( $fold ? '' : $alpha ), $title );

		case 'image':
			$src = image_src( (string) ( $el['src'] ?? '' ), ! empty( $options['for_pdf'] ) );
			return $img( $src, $box . $alpha . 'object-fit:' . ( 'contain' === ( $el['fit'] ?? 'cover' ) ? 'contain' : 'cover' ) . ';' . ( is_logo( $el ) ? 'object-position:right center;' : '' ) );

		case 'verification':
			// The QR code, the code and the hint as one element: laid out in a stack or a row, aligned left, center or right.
			$html = '';
			foreach ( verification_parts( $el ) as $part ) {
				$html .= element_html( $part, $design, $values, $options );
			}
			return $html;

		case 'qr':
			// Modules in the text color on the page color (so the dark mode inverts it), with a solid quiet zone.
			$page_bg = page_color( $design, $mode );
			return $img( qr_src( Certificates\url( $values['code'] ), color( $design, '$text', $mode ), $page_bg, ! empty( $options['preview'] ) ), $box . $alpha );
	}

	return '';
}

/**
 * Whether certificates here can be checked by others: verification is on (it is off by default, docs/decisions/0028)
 * and the site is public. On a site that isn't public (localhost, Playground…) nobody else can open the verification
 * address, so certificates carry no QR code, code, address or hint (docs/decisions/0010).
 *
 * @return bool
 */
function verifiable() {
	return Environment\verification_enabled() && Environment\is_public();
}

/**
 * Whether an element only serves verification: the QR code, the code, the
 * verification hint, or a text that shows the code or the verification address.
 *
 * @param array<string, mixed> $el Element.
 * @return bool
 */
function is_verification( array $el ) {
	if ( in_array( $el['type'] ?? '', array( 'qr', 'verification' ), true ) || in_array( $el['slot'] ?? '', array( 'verify', 'code' ), true ) ) {
		return true;
	}
	foreach ( element_runs( $el ) as $run ) {
		if ( in_array( $run['field'] ?? '', array( 'code', 'verify_url', 'verify_hint' ), true ) ) {
			return true;
		}
	}

	return false;
}

/**
 * The @font-face rules for the design fonts: the plugin's and the ones installed in WordPress (includes/fonts.php).
 *
 * @param bool $for_pdf Files (dompdf, the faces it can read) or URLs (browser).
 * @return string
 */
function fonts_css( $for_pdf ) {
	return \EventsCertificate\Fonts\css( $for_pdf );
}

/**
 * The certificate's artwork: a page-sized box with the positioned elements.
 *
 * @param array<string, mixed>  $design  Design.
 * @param array<string, string> $values  values().
 * @param array<string, mixed>  $options mode (light|dark), for_pdf, measure (callable).
 * @return string
 */
function artwork( array $design, array $values, array $options = array() ) {
	$options = array_merge(
		array(
			'mode'    => 'light',
			'for_pdf' => false,
		),
		$options
	);
	$design  = with_palette( $design );
	// The certificate is the published content: what is hidden there (in both places, or in the published content only) is out, and takes no room in a flow;
	// what is hidden in the editor only is in (camaleaun/draw 0.41, docs/decisions/0078).
	$design['elements'] = \EventsCertificate\Vendor\Camaleaun\Draw\Visibility::in_context( (array) ( $design['elements'] ?? array() ), 'view' );
	$page               = (array) $design['page'];
	$bg                 = page_color( $design, (string) $options['mode'] );
	$html               = '';
	$orphans            = orphan_labels( (array) $design['elements'], $values );
	// The community's logo, given for this event, goes where the design has its logo element; a design with none gets it in the
	// top right corner, over the title's right edge (as the page's generator does).
	$has_logo = false;
	foreach ( (array) $design['elements'] as $el ) {
		$has_logo = $has_logo || ( is_array( $el ) && is_logo( $el ) );
	}
	if ( ! $has_logo && ( ! empty( $values['logo_image'] ) || ! empty( $values['logo_svg'] ) ) ) {
		$title = array();
		foreach ( (array) $design['elements'] as $el ) {
			if ( is_array( $el ) && ( 'title' === ( $el['id'] ?? '' ) || 'title' === ( $el['slot'] ?? '' ) ) ) {
				$title = resolve( $el, $page );
			}
		}
		$right = $title ? (float) $title['x'] + (float) $title['w'] : (float) $page['w'] - (float) ( $page['safe'] ?? 28.35 );
		$html .= element_html(
			array(
				'id'   => 'logo',
				'type' => 'image',
				'slot' => 'logo',
				'x'    => $right - 120.0,
				'y'    => 20.0,
				'w'    => 120.0,
				'h'    => 36.0,
				'fit'  => 'contain',
			),
			$design,
			$values,
			$options
		);
	}
	foreach ( (array) $design['elements'] as $el ) {
		if ( ! is_array( $el ) || ! empty( $el['hidden'] ) || in_array( $el['id'] ?? '', $orphans, true ) ) {
			continue;
		}
		$html .= element_html( resolve( $el, $page ), $design, $values, $options );
	}

	return sprintf(
		'<div class="evcert-page" style="%s position:relative;overflow:hidden;width:%.2Fpt;height:%.2Fpt;background:%s;">%s</div>',
		! empty( $options['page_break'] ) ? 'page-break-before:always;' : '',
		$page['w'],
		$page['h'],
		esc_attr( in_array( $bg, array( 'none', 'transparent' ), true ) || ( ! empty( $options['for_pdf'] ) && is_white( $bg ) ) ? 'transparent' : $bg ),
		$html
	);
}

/**
 * The labels with nothing under them: a text element "x-label" whose "x-value" says nothing (no speakers,
 * no time on a WordCamp that runs for days) is not drawn, so the column goes with its value.
 *
 * @param array<int, mixed>     $elements Design elements.
 * @param array<string, string> $values   values().
 * @return string[] Ids of the labels to leave out.
 */
function orphan_labels( array $elements, array $values ) {
	$by_id = array();
	foreach ( $elements as $el ) {
		if ( is_array( $el ) && isset( $el['id'] ) && 'text' === ( $el['type'] ?? '' ) ) {
			$by_id[ $el['id'] ] = $el;
		}
	}
	$orphans = array();
	foreach ( $by_id as $id => $el ) {
		$value = '-label' === substr( (string) $id, -6 ) ? ( $by_id[ substr( (string) $id, 0, -6 ) . '-value' ] ?? null ) : null;
		if ( $value && empty( $value['hidden'] ) && '' === trim( wp_strip_all_tags( runs_html( $value, $values ) ) ) ) {
			$orphans[] = $id;
		}
	}

	return $orphans;
}

/**
 * The tags and attributes artwork() and declaration() make: what wp_kses()
 * lets through when they are printed. Their CSS (position, transform,
 * opacity, object-fit…) is in WordPress's own safe list.
 *
 * @return array<string, array<string, bool>>
 */
function allowed_html() {
	$style = array( 'style' => true );

	return array(
		'div'    => array(
			'class' => true,
			'style' => true,
		),
		'img'    => array(
			'alt'   => true,
			'src'   => true,
			'style' => true,
		),
		'strong' => array(),
		'em'     => array(),
		'br'     => array(),
		'ul'     => $style,
		'li'     => $style,
		'span'   => $style,
		'p'      => $style,
		'h1'     => $style,
		'h2'     => $style,
		'table'  => $style,
		'tr'     => array(),
		'td'     => $style,
	);
}

/**
 * The URL protocols of artwork images: the site's, and data: (the drawings
 * and QR codes are SVG data URIs, shown in <img>, where no script runs).
 *
 * @return string[]
 */
function allowed_protocols() {
	return array_merge( wp_allowed_protocols(), array( 'data' ) );
}

/**
 * Artwork markup escaped for output (what the certificate pages print).
 *
 * @param string $html Markup.
 * @return string
 */
function kses_artwork( $html ) {
	return wp_kses( $html, allowed_html(), allowed_protocols() );
}

/**
 * The certificate as a PDF (always in the light mode).
 *
 * @param array<string, mixed> $cert    Certificate.
 * @param array<string, mixed> $design  Design.
 * @param array<string, mixed> $extra   document: the full number, only in the PDF downloaded when issuing.
 * @return string PDF bytes.
 */
function pdf( array $cert, array $design, array $extra = array() ) {
	return pdf_many( array( array( $cert, $design, $extra ) ) );
}

/**
 * A landscape A4 page, in points (when there is nothing to take it from).
 *
 * @return array<string, float>
 */
function base_page() {
	return array(
		'w' => 842.0,
		'h' => 595.0,
	);
}

/**
 * The language a certificate is shown in by default: the one it was issued in
 * (a certificate is a document, the same whoever opens it), the site's when that
 * one is no longer installed.
 *
 * @param array<string, mixed> $cert Certificate.
 * @return string
 */
function certificate_locale( array $cert ) {
	$stored = (string) ( $cert['locale'] ?? '' );

	return '' !== $stored && in_array( $stored, \EventsCertificate\Verify\locales(), true ) ? $stored : \EventsCertificate\Dates\site_locale();
}

/**
 * Runs something with WordPress in a language, then puts it back.
 *
 * @param string   $locale   Locale, e.g. pt_BR ('' or the current one: nothing is switched).
 * @param callable $callback What to run.
 * @return mixed What it returns.
 */
function with_locale( $locale, callable $callback ) {
	$switched = '' !== $locale && determine_locale() !== $locale && switch_to_locale( $locale );
	try {
		return $callback();
	} finally {
		if ( $switched ) {
			restore_previous_locale();
		}
	}
}

/**
 * The markup of the pages of a PDF: each certificate's artwork, and its
 * declaration page when chosen. Apart from pdf_many() so it can be read
 * (and tested) without making a PDF.
 *
 * @param array<int, array{0: array<string, mixed>, 1: array<string, mixed>, 2?: array<string, mixed>}> $items   Certificate, design and extra (as in pdf()) of each.
 * @param callable                                                                                      $measure Text width: ( text, family, weight, size ).
 * @return string
 */
function pdf_body( array $items, callable $measure ) {
	$body = '';
	foreach ( array_values( $items ) as $i => $item ) {
		list( $cert, $design ) = $item;
		$extra                 = (array) ( $item[2] ?? array() );
		// A certificate that is not a record (the quick generator's) brings its values, and has no verification.
		$given = (array) ( $extra['values'] ?? array() );
		$first = first_page_options( $cert, $design );
		if ( ! empty( $extra['no_verification'] ) ) {
			$first['no_verification'] = true;
		}
		// In the language it was issued in, unless the caller chose one (the page's language switch).
		$locale = (string) ( $extra['locale'] ?? '' );
		$locale = in_array( $locale, \EventsCertificate\Verify\locales(), true ) ? $locale : certificate_locale( $cert );
		$body  .= with_locale(
			$locale,
			static function () use ( $cert, $design, $extra, $measure, $i, $given, $first ) {
				return artwork(
					$design,
					$given + values( $cert ),
					array(
						'mode'       => 'light',
						'for_pdf'    => true,
						'measure'    => $measure,
						'page_break' => $i > 0,
					) + $first
				)
				// The declaration page, when chosen (decision 0014).
				. ( has_declaration( $cert ) ? declaration(
					$cert,
					$design,
					$given + values( $cert ),
					array(
						'document' => (string) ( $extra['document'] ?? '' ),
						'for_pdf'  => true,
						'mode'     => 'light',
						'measure'  => $measure,
					)
				) : '' );
			}
		);
	}

	return $body;
}

/**
 * Several certificates in one PDF, one after the other (the page size is
 * the first one's).
 *
 * @param array<int, array{0: array<string, mixed>, 1: array<string, mixed>, 2?: array<string, mixed>}> $items Certificate, design and extra (as in pdf()) of each.
 * @return string PDF bytes.
 */
function pdf_many( array $items ) {
	$missing = \EventsCertificate\Environment\missing_requirements();
	if ( $missing ) {
		wp_die( esc_html( \EventsCertificate\Environment\requirements_message( $missing ) ), '', array( 'response' => 500 ) );
	}
	$cache = \EventsCertificate\Storage\dir( 'cache/fonts' );

	$options = new \EventsCertificate\Vendor\Dompdf\Options();
	$options->setChroot( array( dirname( __DIR__ ), wp_get_upload_dir()['basedir'] ) );
	$options->setFontDir( $cache );
	$options->setFontCache( $cache );
	$options->setIsRemoteEnabled( false );
	$options->setDefaultFont( 'CertSans' );
	$options->setDpi( 72 );
	$dompdf  = new \EventsCertificate\Vendor\Dompdf\Dompdf( $options );
	$metrics = $dompdf->getFontMetrics();
	// The faces the PDF can read: the plugin's and the installed TrueType, OpenType and WOFF ones.
	foreach ( \EventsCertificate\Fonts\faces() as $face ) {
		if ( empty( $face['pdf'] ) ) {
			continue;
		}
		$metrics->registerFont(
			array(
				'family' => $face['family'],
				'weight' => (string) $face['weight'],
				'style'  => 'normal',
			),
			$face['file']
		);
	}
	$measure = static function ( $text, $family, $weight, $size ) use ( $metrics ) {
		$font = $metrics->getFont( $family, (string) $weight );
		return $font ? $metrics->getTextWidth( $text, $font, $size ) : 0;
	};

	$body  = pdf_body( $items, $measure );
	$first = $items ? reset( $items ) : null;
	$page  = $first ? (array) $first[1]['page'] : base_page();
	$dompdf->loadHtml( '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' . $body . '</body></html>', 'UTF-8' );
	// The page's CSS, a file of the plugin; the size comes from setPaper().
	$dompdf->getCss()->load_css_file( dirname( __DIR__ ) . '/assets/pdf.css' );
	$dompdf->setPaper( array( 0, 0, (float) $page['w'], (float) $page['h'] ) );
	$dompdf->render();

	return (string) $dompdf->output();
}
