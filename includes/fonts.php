<?php
/**
 * Fonts: the two small ones the plugin ships (as subsets, for the Quick generator's Meetup WordPress template), the ones installed in
 * WordPress itself, in the Font Library (Site Editor > Styles > Typography > Fonts; only read), and the ones an Import brought, which
 * the plugin keeps in its own folder in uploads (uploads/events-certificates/fonts). The plugin ships no other font (docs/decisions/0042, 0106).
 *
 * The two shipped fonts are called Sans-serif and Serif everywhere a person or a file sees them (the picker, a design, the Export and Import);
 * their real names (IBM Plex Sans and Instrument Serif) are only in the readme's credits. The plugin keeps its own CSS and PDF names for them,
 * CertSans and CertSerif: the PDF engine already has a family called sans-serif, and it is Helvetica.
 *
 * A design names a font family; when that family is neither shipped nor installed (a template that asks for Inter on a site without it),
 * the page and the PDF use a shipped one (resolve()), so a template never breaks.
 *
 * The PDF engine reads TrueType, OpenType and WOFF files, not WOFF2, which is what the Font Library installs from Google Fonts: such a
 * family shows in the editor and on the page, and the PDF uses its shipped fallback.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Fonts;

defined( 'ABSPATH' ) || exit;

/**
 * The faces the plugin ships: family, weight and the file in fonts/ (without .ttf).
 */
const SHIPPED = array(
	array( 'CertSans', 400, 'CertSans-Regular' ),
	array( 'CertSans', 600, 'CertSans-Bold' ),
	array( 'CertSerif', 400, 'CertSerif-Regular' ),
);

/**
 * The names a design gives the shipped families (the plugin's own CSS and PDF names are the keys).
 */
const DESIGN_NAMES = array(
	'CertSans'  => 'Sans-serif',
	'CertSerif' => 'Serif',
);

/**
 * The plugin's own name of a family a design names: CertSans for Sans-serif and CertSerif for Serif; any other name as it is.
 *
 * @param string $name Family name as a design says it.
 * @return string
 */
function internal( $name ) {
	$found = array_search( $name, DESIGN_NAMES, true );

	return false === $found ? $name : (string) $found;
}

/**
 * The name a design gives a family: Sans-serif for CertSans and Serif for CertSerif; any other name as it is.
 *
 * @param string $family The plugin's own name of the family.
 * @return string
 */
function design_name( $family ) {
	return DESIGN_NAMES[ $family ] ?? $family;
}

/**
 * Whether a family is a serif by its name (the first templates asked for Lora by name), the same as in src/editor/fonts.ts.
 *
 * @param string $family Family name.
 * @return bool
 */
function looks_serif( $family ) {
	return 1 === preg_match( '/serif|lora|georgia|times|garamond/i', $family ) && 1 !== preg_match( '/sans/i', $family );
}

/**
 * Cache of the installed faces.
 */
const TRANSIENT = 'evcert_fonts_3';

/**
 * Option with the faces an import brought, kept with the plugin in uploads/events-certificates/fonts (keep_face()).
 */
const KEPT_OPTION = 'evcert_fonts';

/**
 * Hooks: the installed faces are remembered until a font is installed, changed or deleted.
 */
function bootstrap() {
	add_action( 'save_post', __NAMESPACE__ . '\forget' );
	add_action( 'deleted_post', __NAMESPACE__ . '\forget' );
}

/**
 * Forgets the installed faces when a font family or face is saved or deleted.
 *
 * @param int $post_id Post ID.
 */
function forget( $post_id ) {
	if ( in_array( get_post_type( $post_id ), array( 'wp_font_family', 'wp_font_face' ), true ) ) {
		flush();
	}
}

/**
 * Forgets the installed faces: the remembered list and the one read in this request.
 */
function flush() {
	delete_transient( TRANSIENT );
	$memory = &memory();
	$memory = null;
}

/**
 * The installed faces already read in this request (a reference, so saving a font can forget them).
 *
 * @return array<int, array<string, mixed>>|null
 */
function &memory() {
	static $memory = null;

	return $memory;
}

/**
 * A family name as a design and the CSS write it: letters, digits, spaces and hyphens.
 *
 * @param string $name Name.
 * @return string
 */
function clean_name( $name ) {
	return trim( (string) preg_replace( '/[^A-Za-z0-9 -]/', '', (string) $name ) );
}

/**
 * The faces the plugin ships.
 *
 * @return array<int, array<string, mixed>>
 */
function shipped() {
	$dir = dirname( __DIR__ ) . '/fonts/';
	$url = plugins_url( 'fonts/', dirname( __DIR__ ) . '/events-certificates.php' );
	$out = array();
	foreach ( SHIPPED as $face ) {
		$out[] = array(
			'family'  => $face[0],
			'label'   => 'CertSerif' === $face[0] ? __( 'Serif', 'events-certificates' ) : __( 'Sans-serif', 'events-certificates' ),
			'weight'  => $face[1],
			'url'     => $url . $face[2] . '.ttf',
			'file'    => $dir . $face[2] . '.ttf',
			'format'  => 'truetype',
			'pdf'     => true,
			'ttf'     => true,
			'shipped' => true,
			'generic' => 'CertSerif' === $face[0] ? 'serif' : 'sans-serif',
		);
	}

	return $out;
}

/**
 * The file in the fonts folder of WordPress a font's address points to, when it is there.
 *
 * @param string $url Address of the font file.
 * @return string Path, or '' when it is not a readable file of that folder.
 */
function file_of( $url ) {
	$dir  = wp_get_font_dir();
	$path = (string) wp_parse_url( $url, PHP_URL_PATH );
	$base = rtrim( (string) wp_parse_url( $dir['baseurl'], PHP_URL_PATH ), '/' );
	if ( '' === $base || 0 !== strpos( $path, $base . '/' ) ) {
		return '';
	}
	$file = realpath( rtrim( $dir['basedir'], '/' ) . '/' . rawurldecode( substr( $path, strlen( $base ) + 1 ) ) );
	$root = realpath( $dir['basedir'] );

	return $file && $root && 0 === strpos( $file, $root . DIRECTORY_SEPARATOR ) && is_readable( $file ) ? $file : '';
}

/**
 * The weights a face of the Font Library stands for: "400", "700", "normal", "bold", or a range of a variable font ("100 900"), for
 * which they are the weights a design uses (400, 500, 600, 700) inside the range.
 *
 * @param string $weight Weight as the Font Library keeps it.
 * @return int[]
 */
function weights_of( $weight ) {
	$weight = strtolower( trim( (string) $weight ) );
	if ( 'normal' === $weight || '' === $weight ) {
		return array( 400 );
	}
	if ( 'bold' === $weight ) {
		return array( 700 );
	}
	if ( preg_match( '/^(\d+)\s+(\d+)$/', $weight, $range ) ) {
		return array_values(
			array_filter(
				array( 400, 500, 600, 700 ),
				static fn ( $w ) => $w >= (int) $range[1] && $w <= (int) $range[2]
			)
		);
	}

	return ctype_digit( $weight ) ? array( (int) $weight ) : array( 400 );
}

/**
 * The faces installed in WordPress (the Font Library), upright ones only, and the ones an import brought (kept with the plugin).
 *
 * @return array<int, array<string, mixed>>
 */
function installed() {
	$memory = &memory();
	if ( null !== $memory ) {
		return $memory;
	}
	$kept = get_transient( TRANSIENT );
	if ( is_array( $kept ) ) {
		$memory = $kept;
		return $memory;
	}

	$out = array();
	if ( post_type_exists( 'wp_font_family' ) ) {
		$families = get_posts(
			array(
				'post_type'   => 'wp_font_family',
				'post_status' => 'publish',
				'numberposts' => -1,
				'orderby'     => 'title',
				'order'       => 'ASC',
			)
		);
		foreach ( $families as $family ) {
			$settings = json_decode( (string) $family->post_content, true );
			$settings = is_array( $settings ) ? $settings : array();
			$stack    = (string) ( $settings['fontFamily'] ?? $family->post_title );
			$name     = clean_name( trim( explode( ',', $stack )[0], " \t\"'" ) );
			if ( '' === $name || isset( DESIGN_NAMES[ $name ] ) || in_array( $name, DESIGN_NAMES, true ) ) {
				continue;
			}
			// The Font Library keeps a generic family ("Lora, serif") when it installed the font from a collection, and not when a file was
			// uploaded: then a serif by its name (Lora) is a serif and the others are sans.
			$has_generic = false !== stripos( $stack, 'serif' ) || false !== stripos( $stack, 'sans-serif' ) || false !== stripos( $stack, 'monospace' );
			if ( $has_generic ) {
				$generic = false !== stripos( $stack, 'serif' ) && false === stripos( $stack, 'sans-serif' ) ? 'serif' : 'sans-serif';
			} else {
				$generic = looks_serif( $name ) ? 'serif' : 'sans-serif';
			}
			$faces = get_posts(
				array(
					'post_type'   => 'wp_font_face',
					'post_status' => 'publish',
					'post_parent' => $family->ID,
					'numberposts' => -1,
					'orderby'     => 'ID',
					'order'       => 'ASC',
				)
			);
			foreach ( $faces as $face ) {
				$data = json_decode( (string) $face->post_content, true );
				$data = is_array( $data ) ? $data : array();
				if ( 'normal' !== strtolower( (string) ( $data['fontStyle'] ?? 'normal' ) ) ) {
					continue;
				}
				$src = $data['src'] ?? '';
				$src = is_array( $src ) ? (string) reset( $src ) : (string) $src;
				if ( '' === $src ) {
					continue;
				}
				$ext     = strtolower( pathinfo( (string) wp_parse_url( $src, PHP_URL_PATH ), PATHINFO_EXTENSION ) );
				$formats = array(
					'ttf'   => 'truetype',
					'otf'   => 'opentype',
					'woff'  => 'woff',
					'woff2' => 'woff2',
				);
				if ( ! isset( $formats[ $ext ] ) ) {
					continue;
				}
				$file = file_of( $src );
				foreach ( weights_of( (string) ( $data['fontWeight'] ?? '400' ) ) as $weight ) {
					$out[] = array(
						'family'  => $name,
						'label'   => (string) $family->post_title,
						'weight'  => $weight,
						'raw'     => (string) ( $data['fontWeight'] ?? '400' ),
						'url'     => $src,
						'file'    => $file,
						'format'  => $formats[ $ext ],
						'pdf'     => '' !== $file && in_array( $ext, array( 'ttf', 'otf', 'woff' ), true ),
						'ttf'     => '' !== $file && 'ttf' === $ext,
						'shipped' => false,
						'generic' => $generic,
					);
				}
			}
		}
	}

	$out = array_merge( $out, kept() );

	set_transient( TRANSIENT, $out, DAY_IN_SECONDS );
	$memory = $out;

	return $memory;
}

/**
 * Every face a certificate can use: the plugin's and the installed ones.
 *
 * @return array<int, array<string, mixed>>
 */
function faces() {
	return array_merge( shipped(), installed() );
}

/**
 * The families the editor offers (the font picker's list): the plugin's two, then the installed ones, each with whether the PDF can use it and what it uses when
 * it cannot.
 *
 * @return array<int, array{value: string, label: string, pdf: bool, fallback: string, weights: int[]}>
 */
function choices() {
	$out = array();
	foreach ( faces() as $face ) {
		$family = design_name( $face['family'] );
		if ( ! isset( $out[ $family ] ) ) {
			$out[ $family ] = array(
				'value'    => $family,
				'label'    => (string) $face['label'],
				'pdf'      => false,
				'fallback' => 'serif' === $face['generic'] ? 'Serif' : 'Sans-serif',
				'weights'  => array(),
			);
		}
		$out[ $family ]['pdf']       = $out[ $family ]['pdf'] || ! empty( $face['pdf'] );
		$out[ $family ]['weights'][] = (int) $face['weight'];
	}

	return array_values( $out );
}

/**
 * The shipped family that stands in for a family that is not there: its own kind when it is installed, a serif by its name (Lora), else the sans.
 *
 * @param string $family Family name.
 * @return string CertSans or CertSerif (the plugin's own names).
 */
function fallback( $family ) {
	$family = internal( clean_name( $family ) );
	foreach ( faces() as $face ) {
		if ( $face['family'] === $family ) {
			return 'serif' === $face['generic'] ? 'CertSerif' : 'CertSans';
		}
	}

	return looks_serif( $family ) ? 'CertSerif' : 'CertSans';
}

/**
 * The family to use for the one a design names: itself when it is shipped or installed, else its fallback.
 *
 * @param string $family Family name.
 * @return string
 */
function resolve( $family ) {
	$family = internal( clean_name( $family ) );
	foreach ( faces() as $face ) {
		if ( $face['family'] === $family ) {
			return $family;
		}
	}

	return fallback( $family );
}

/**
 * The family the PDF draws a design's font with: the family when the PDF can read it, else the shipped one that stands in for it.
 *
 * @param string $family Family the design names (empty is the default: the serif).
 * @return string
 */
function pdf_family( $family ) {
	$family = internal( clean_name( $family ) );
	$family = '' === $family ? 'CertSerif' : $family;

	return usable_in_pdf( $family ) ? $family : fallback( $family );
}

/**
 * Whether the PDF can use a family: a shipped one, or an installed one with a TrueType, OpenType or WOFF face.
 *
 * @param string $family Family name.
 * @return bool
 */
function usable_in_pdf( $family ) {
	$family = internal( clean_name( $family ) );
	foreach ( faces() as $face ) {
		if ( $face['family'] === $family && ! empty( $face['pdf'] ) ) {
			return true;
		}
	}

	return false;
}

/**
 * The weight a text is drawn with: the one asked for when the family has it, else the one CSS would pick among the ones it has, so a
 * stand-in font with fewer weights (the serif has only the regular) is not asked for one it lacks, which the PDF engine would answer with
 * another font.
 *
 * @param string $family  Family the design names.
 * @param int    $weight  Weight asked for.
 * @param bool   $for_pdf Whether it is for the PDF.
 * @return int
 */
function weight_for( $family, $weight, $for_pdf = false ) {
	$family = internal( clean_name( $family ) );
	$family = '' === $family ? 'CertSerif' : $family;
	$use    = $for_pdf ? pdf_family( $family ) : resolve( $family );
	$have   = array();
	foreach ( faces() as $face ) {
		if ( $face['family'] === $use && ( ! $for_pdf || ! empty( $face['pdf'] ) ) ) {
			$have[] = (int) $face['weight'];
		}
	}
	if ( ! $have || in_array( (int) $weight, $have, true ) ) {
		return (int) $weight;
	}
	// CSS's own order: 400 to 500 look up to 500 first, then lighter, then heavier; lighter than 400 look lighter first; heavier than 500
	// look heavier first. So 500 between a 400 and a 600 is the 400.
	sort( $have );
	$lighter = array_reverse( array_values( array_filter( $have, static fn ( $w ) => $w < $weight ) ) );
	$heavier = array_values( array_filter( $have, static fn ( $w ) => $w > $weight ) );
	if ( $weight >= 400 && $weight <= 500 ) {
		$between = array_values( array_filter( $heavier, static fn ( $w ) => $w <= 500 ) );
		$beyond  = array_values( array_filter( $heavier, static fn ( $w ) => $w > 500 ) );
		$order   = array_merge( $between, $lighter, $beyond );
	} elseif ( $weight < 400 ) {
		$order = array_merge( $lighter, $heavier );
	} else {
		$order = array_merge( $heavier, $lighter );
	}

	return (int) $order[0];
}

/**
 * The CSS font-family of a design's text: the family it names and, behind it, the shipped one that stands in for it, so a font that is
 * missing (or that the PDF cannot read) still draws.
 *
 * @param string $family  Family the design names (empty is the default).
 * @param bool   $for_pdf Whether it is for the PDF.
 * @return string E.g. 'Inter','CertSans'.
 */
function stack( $family, $for_pdf = false ) {
	$family = internal( clean_name( $family ) );
	$family = '' === $family ? 'CertSerif' : $family;
	$stand  = fallback( $family );
	if ( $for_pdf && ! usable_in_pdf( $family ) ) {
		return "'" . $stand . "'";
	}

	return $family === $stand ? "'" . $family . "'" : "'" . $family . "','" . $stand . "'";
}

/**
 * The @font-face rules of the faces.
 *
 * @param bool $for_pdf Files (the PDF engine; the faces it can read) or addresses (the browser; all of them).
 * @param bool $block   Whether the rules wait for the file (font-display: block), as the editor's canvas does.
 * @return string CSS.
 */
function css( $for_pdf, $block = false ) {
	$css = '';
	foreach ( faces() as $face ) {
		if ( $for_pdf && empty( $face['pdf'] ) ) {
			continue;
		}
		$css .= sprintf(
			"@font-face{font-family:'%s';font-weight:%d;font-style:normal;%ssrc:url(%s) format('%s');}",
			$face['family'],
			$face['weight'],
			$block ? 'font-display:block;' : '',
			\EventsCertificate\Assets\css_string( $for_pdf ? $face['file'] : esc_url_raw( $face['url'] ) ),
			$face['format']
		);
	}

	return $css;
}

/**
 * The faces a design uses (and the shipped family that stands in for each), for the browser to load: the share image embeds exactly these.
 *
 * @param array<string, mixed> $design Design.
 * @return array<int, array{family: string, weight: int, url: string, format: string}>
 */
function used_by( array $design ) {
	$wanted = array( 'CertSans' => true );
	foreach ( (array) ( $design['elements'] ?? array() ) as $element ) {
		if ( is_array( $element ) && ! empty( $element['font'] ) ) {
			$family                        = internal( clean_name( (string) $element['font'] ) );
			$wanted[ $family ]             = true;
			$wanted[ fallback( $family ) ] = true;
		}
	}
	$out = array();
	foreach ( faces() as $face ) {
		if ( isset( $wanted[ $face['family'] ] ) ) {
			$out[] = array(
				'family' => $face['family'],
				'weight' => (int) $face['weight'],
				'url'    => $face['url'],
				'format' => $face['format'],
			);
		}
	}

	return $out;
}

/**
 * The faces an import brought, kept with the plugin in uploads/events-certificates/fonts: in the shape installed() gives.
 *
 * @return array<int, array<string, mixed>>
 */
function kept() {
	$list = get_option( KEPT_OPTION, array() );
	if ( ! is_array( $list ) || ! $list ) {
		return array();
	}
	$dir     = \EventsCertificate\Storage\dir( 'fonts', false );
	$root    = realpath( $dir );
	$formats = array(
		'ttf'   => 'truetype',
		'otf'   => 'opentype',
		'woff'  => 'woff',
		'woff2' => 'woff2',
	);
	$out     = array();
	foreach ( $list as $entry ) {
		$name = clean_name( (string) ( $entry['family'] ?? '' ) );
		$base = sanitize_file_name( (string) ( $entry['file'] ?? '' ) );
		$ext  = strtolower( pathinfo( $base, PATHINFO_EXTENSION ) );
		$file = $root ? realpath( $dir . '/' . $base ) : false;
		if ( '' === $name || ! isset( $formats[ $ext ] ) || ! $file || 0 !== strpos( $file, $root . DIRECTORY_SEPARATOR ) || ! is_readable( $file ) ) {
			continue;
		}
		$raw = (string) ( $entry['weight'] ?? '400' );
		foreach ( weights_of( $raw ) as $weight ) {
			$out[] = array(
				'family'  => $name,
				'label'   => (string) ( $entry['label'] ?? $name ),
				'weight'  => $weight,
				'raw'     => $raw,
				'url'     => \EventsCertificate\Storage\url( 'fonts' ) . '/' . rawurlencode( $base ),
				'file'    => $file,
				'format'  => $formats[ $ext ],
				'pdf'     => in_array( $ext, array( 'ttf', 'otf', 'woff' ), true ),
				'ttf'     => 'ttf' === $ext,
				'shipped' => false,
				'generic' => 'serif' === ( $entry['generic'] ?? '' ) ? 'serif' : 'sans-serif',
			);
		}
	}

	return $out;
}

/**
 * Keeps a font face an import brought with the plugin, in uploads/events-certificates/fonts (never in the Font Library, which the
 * plugin only reads, nor in another folder of WordPress): the file is copied there and listed in an option. A face that is already
 * there (installed in the Font Library or kept, same family and weight) is left as it is, and a file is never written over another.
 * The fonts are removed when the plugin is deleted with "delete all data".
 *
 * Whoever calls it checks that the user may (`edit_theme_options`, as for the Font Library) and that the file is a font.
 *
 * @param string $family  Family name.
 * @param string $label   Name to show (the family's, by default).
 * @param string $generic serif or sans-serif.
 * @param string $weight  Weight as the Font Library keeps it ("400", "700", "100 900").
 * @param string $file    Path of the font file (it is copied).
 * @return string installed, present (there is a face of that weight) or failed.
 */
function keep_face( $family, $label, $generic, $weight, $file ) {
	$name   = clean_name( $family );
	$weight = preg_match( '/^(normal|bold|\d{3}( \d{3})?)$/', $weight ) ? $weight : '400';
	$ext    = strtolower( pathinfo( $file, PATHINFO_EXTENSION ) );
	if ( '' === $name || ! is_readable( $file ) || ! in_array( $ext, array( 'ttf', 'otf', 'woff', 'woff2' ), true ) || ! is_well_formed( $file, $ext ) ) {
		return 'failed';
	}
	$wanted = weights_of( $weight );
	foreach ( installed() as $face ) {
		if ( $face['family'] === $name && array_intersect( $wanted, array( (int) $face['weight'] ) ) ) {
			return 'present';
		}
	}
	$dir    = \EventsCertificate\Storage\dir( 'fonts' );
	$target = $dir . '/' . wp_unique_filename( $dir, sanitize_file_name( $name . '-' . str_replace( ' ', '-', $weight ) . '.' . $ext ) );
	if ( ! copy( $file, $target ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_copy -- a font file into the plugin's own folder in uploads.
		return 'failed';
	}
	chmod( $target, 0644 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.chmod_chmod, WordPress.WP.AlternativeFunctions.file_system_operations_chmod -- readable by the web server.
	$list   = get_option( KEPT_OPTION, array() );
	$list   = is_array( $list ) ? $list : array();
	$list[] = array(
		'family'  => $name,
		'label'   => '' !== trim( $label ) ? trim( $label ) : $name,
		'generic' => 'serif' === $generic ? 'serif' : 'sans-serif',
		'weight'  => $weight,
		'file'    => basename( $target ),
	);
	update_option( KEPT_OPTION, $list, false );
	flush();

	return 'installed';
}

/**
 * Whether a file is a font in the way it is built, not only in its first bytes: the table directory of a TrueType or OpenType font
 * (at most 64 tables, each inside the file after the directory), the sizes a WOFF says and the header of a WOFF2. A file that claims to
 * be a font and is not built like one is refused before it is installed.
 *
 * @param string $file Path.
 * @param string $ext  ttf, otf, woff or woff2.
 * @return bool
 */
function is_well_formed( $file, $ext ) {
	$size = (int) filesize( $file );
	$raw  = (string) file_get_contents( $file, false, null, 0, min( $size, 12 + 64 * 20 ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a font being checked.
	if ( $size < 12 || strlen( $raw ) < 12 ) {
		return false;
	}
	$tag = substr( $raw, 0, 4 );
	if ( 'wOF2' === $tag ) {
		$length = unpack( 'N', substr( $raw, 8, 4 ) )[1];
		$tables = unpack( 'n', substr( $raw, 12, 2 ) )[1];

		return 'woff2' === $ext && $length === $size && $tables >= 1 && $tables <= 64;
	}
	$tables = unpack( 'n', substr( $raw, 4, 2 ) )[1];
	if ( $tables < 1 || $tables > 64 ) {
		return false;
	}
	if ( 'wOFF' === $tag ) {
		$length = unpack( 'N', substr( $raw, 8, 4 ) )[1];
		if ( 'woff' !== $ext || $length !== $size || strlen( $raw ) < 44 + 20 * $tables ) {
			return false;
		}
		for ( $i = 0; $i < $tables; $i++ ) {
			$entry = unpack( 'Noffset/Ncomp/Norig', substr( $raw, 44 + 20 * $i, 12 ) );
			if ( $entry['offset'] < 44 + 20 * $tables || $entry['offset'] + $entry['comp'] > $size || $entry['comp'] > $entry['orig'] ) {
				return false;
			}
		}

		return true;
	}
	if ( ! in_array( $ext, array( 'ttf', 'otf' ), true ) || ! in_array( $tag, array( "\x00\x01\x00\x00", 'true', 'OTTO' ), true ) || strlen( $raw ) < 12 + 16 * $tables ) {
		return false;
	}
	for ( $i = 0; $i < $tables; $i++ ) {
		$entry = unpack( 'Noffset/Nlength', substr( $raw, 12 + 16 * $i + 8, 8 ) );
		if ( $entry['offset'] < 12 + 16 * $tables || $entry['offset'] + $entry['length'] > $size ) {
			return false;
		}
	}

	return true;
}
