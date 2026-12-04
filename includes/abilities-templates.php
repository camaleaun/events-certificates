<?php
/**
 * Abilities for the templates (certificate designs): what an agent needs to read, write and see a design (docs/decisions/0064).
 * They sit in the namespace of the others and use the same helpers (meta(), can_manage(), register_for_mode()).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Abilities;

use EventsCertificate\Bundle;
use EventsCertificate\Designs;
use EventsCertificate\Verify;
use EventsCertificate\Vendor\Camaleaun\Draw\Clean;
use WP_Error;

defined( 'ABSPATH' ) || exit;

/**
 * How a design is written as block markup, the form it is kept and exported in: the blocks, the rules, and an example that is a design itself.
 *
 * @return array<string, mixed>
 */
function design_markup_guide() {
	$example = Designs\content(
		array(
			'page'     => array(
				'w'    => 841.89,
				'h'    => 595.28,
				'safe' => 28.35,
				'bg'   => '$background',
			),
			'colors'   => array(
				'background' => array(
					'name'  => 'Background',
					'light' => '#ffffff',
				),
				'text'       => array(
					'name'  => 'Text',
					'light' => '#1b1f2e',
				),
				'brand'      => array(
					'name'  => 'Brand',
					'light' => '#3858e9',
				),
			),
			'elements' => array(
				array(
					'id'   => 'band',
					'type' => 'rect',
					'name' => 'Band',
					'x'    => 0,
					'y'    => 0,
					'w'    => 841.89,
					'h'    => 24,
					'fill' => '$brand',
				),
				array(
					'id'     => 'name',
					'type'   => 'text',
					'name'   => 'Name',
					'x'      => 60,
					'y'      => 250,
					'w'      => 720,
					'h'      => 48,
					'runs'   => array( array( 'field' => 'name' ) ),
					'font'   => 'Sans-serif',
					'weight' => 600,
					'size'   => 36,
					'color'  => '$text',
				),
			),
		)
	);

	return array(
		'format'  => 'Block markup, the way WordPress keeps a page: HTML comments (<!-- wp:events-certificates/certificate {…attributes} --> … <!-- /wp:… -->) whose attributes are written in curly braces. It is what a template is saved as and what Export writes (certificate.<name>.html).',
		'root'    => 'events-certificates/certificate',
		'blocks'  => Designs\block_options()['blocks'],
		'rules'   => array(
			'One root block, events-certificates/certificate, holds the page (width, height, safe, backgroundColor) and the colors (color.palette, and color.elements as light-dark(light,dark)); inside it, one block for each element, in order from back to front. A group holds its elements as inner blocks.',
			'A length carries its unit ("297mm", "12px", "4.4mm", "50%"); the position and the size of a block are in `inline` (start, width) and `block` (start, height), lengths from the top left of the page (of the group for what is in a group); `start` is always the start edge from the start of the box (the page, its safe margin or the group); `inline.mode` / `block.mode` (start, center, end, inset) is only a label of how a tool shows the offset (an inset is the same distance from both edges: start is that distance and the size is calc(100% - twice it)); a block that fills is 100% wide or high; and `reference` (page, safe or parent; page is the default). The two ends of a line are inline1, block1, inline2 and block2. What is the default is not written: a text of 16px, line height 1.5, weight 400 and the serif font says none of them. The names are written in full: viewBox (minX minY width height, in px), lineHeight, letterSpacing, and in style.typography.align, `{ text, vertical }` (the content position of a text with a height: verticalAlign is center or bottom, none is top).',
			'A color of the design is written "var:preset|color|<slug>"; any other CSS color is written as it is.',
			'A text says its look as a core block does: style.typography (fontSize, fontWeight, lineHeight, letterSpacing, align { text: left|center|right, vertical: center|bottom }, textTransform; a text that says no align.text is centered), style.color.text and fontFamily (the slug of a font of the site: see fonts). Its words are the attribute `text`, with [[field]] for a field (see fields) and **bold** for a mark; the words in another language are `textVariants`, a list with one object of locale: words.',
			'An id that means something is the `anchor`, the name in the List is metadata.name, a block that is locked says it in `lock`, and one that is hidden in `metadata.blockVisibility` (`false`: in the editor and in the published content; `{ "editor": false }` or `{ "published": false }`: in one of them); an id that only counts and a name that is the default are not written.',
			'A group is a box (fill, stroke, radius) that holds other elements; arrange is row, stack or grid, and `layout` anchors an element to the page, its margin or its group. A group may also say a typography (fontFamily, style.typography fontSize, fontWeight, lineHeight, letterSpacing, textTransform and align.text, and style.color.text) that the texts in it, and the groups in it, take for what they do not say; a default is not written.',
			'What a design may not have is dropped when it is saved, and reported: blocks that are not these, attributes a block does not have, pictures that are not in the site\'s uploads, paths that are not filled.',
		),
		'example' => $example,
		'docs'    => 'https://github.com/camaleaun/draw/blob/main/docs/block-markup.md',
		'write'   => array( 'events-certificates/import-template', 'events-certificates/update-template', 'events-certificates/patch-template', 'events-certificates/create-template' ),
	);
}

/**
 * What get-design-schema answers: the schema and the lists a design points at.
 *
 * @return array<string, mixed>
 */
function read_design_schema() {
	return array(
		// A design is block markup (HTML comments with the attributes of a block): this says how it is written.
		'markup'     => design_markup_guide(),
		'fields'     => Designs\field_keys(),
		'fonts'      => array_map(
			static function ( $font ) {
				return array(
					'value'    => (string) $font['value'],
					'label'    => (string) $font['label'],
					'pdf'      => (bool) $font['pdf'],
					'weights'  => array_map( 'intval', (array) $font['weights'] ),
					'fallback' => (string) $font['fallback'],
				);
			},
			\EventsCertificate\Fonts\choices()
		),
		'roles'      => Designs\role_labels(),
		'locales'    => array_map(
			static function ( $locale ) {
				return array(
					'locale' => $locale,
					'name'   => Verify\locale_name( $locale ),
				);
			},
			Verify\locales()
		),
		'siteLocale' => Verify\locales()[0],
		'limits'     => array(
			'elements' => Clean::MAX_ELEMENTS,
			'depth'    => Clean::MAX_DEPTH,
			'bytes'    => Clean::MAX_BYTES,
			'colors'   => Clean::MAX_COLORS,
			'runs'     => Clean::MAX_RUNS,
		),
	);
}

/**
 * A template as a row of the list.
 *
 * @param \WP_Post        $post     Template.
 * @param array<int, int> $usage    Certificates by template.
 * @return array<string, mixed>
 */
function template_row( \WP_Post $post, array $usage ) {
	return array(
		'id'           => (int) $post->ID,
		'title'        => (string) $post->post_title,
		'slug'         => (string) $post->post_name,
		'roles'        => Designs\roles( $post->ID ),
		'is_default'   => Designs\site_design_id() === (int) $post->ID,
		'is_quick'     => Designs\quick_design_id() === (int) $post->ID,
		'order'        => (int) $post->menu_order,
		'certificates' => (int) ( $usage[ $post->ID ] ?? 0 ),
		'modified'     => gmdate( 'c', (int) strtotime( $post->post_modified_gmt . ' UTC' ) ),
		'edit_url'     => add_query_arg(
			array(
				'page'     => \EventsCertificate\Templates\SLUG,
				'template' => $post->ID,
				'action'   => 'edit',
			),
			admin_url( 'admin.php' )
		),
		'trashed'      => 'trash' === $post->post_status,
	);
}

/**
 * What get-templates answers.
 *
 * @param array<string, mixed>|null $input Input.
 * @return array<string, mixed>
 */
function read_templates( $input = null ) {
	// With no input the Abilities API gives an empty object.
	$input = (array) $input;
	$usage = \EventsCertificate\Templates\usage();
	$posts = Designs\templates();
	if ( ! empty( $input['include_trashed'] ) ) {
		$posts = array_merge( $posts, Designs\trashed_templates() );
	}

	return array(
		'templates' => array_map(
			static function ( $post ) use ( $usage ) {
				return template_row( $post, $usage );
			},
			$posts
		),
	);
}

/**
 * What get-template answers.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function read_template( $input ) {
	$post = (int) ( $input['id'] ?? 0 ) > 0 ? get_post( (int) $input['id'] ) : null;
	if ( ! $post || Designs\POST_TYPE !== $post->post_type ) {
		return rest_error( new WP_Error( 'evcert_invalid_template_id', __( 'That is not a template. List them with events-certificates/get-templates.', 'events-certificates' ) ) );
	}
	$out           = template_row( $post, \EventsCertificate\Templates\usage() );
	$out['markup'] = (string) $post->post_content;

	return $out;
}

/**
 * What a cleaning changed, as a list an agent can act on: what was given and is not kept, and what was given and is kept as something else. Elements are matched by id, so one that went does not shift the others.
 *
 * @param mixed  $given Given.
 * @param mixed  $kept  Kept.
 * @param string $path  Path of this place in the design (elements by id).
 * @param array  $out   The list so far.
 * @return array<int, array{path: string, issue: string, given: mixed, kept: mixed}>
 */
function design_differences( $given, $kept, $path = '', array $out = array() ) {
	if ( count( $out ) >= 60 ) {
		return $out;
	}
	if ( ! is_array( $given ) || ! is_array( $kept ) ) {
		if ( $given !== $kept && ( ! is_numeric( $given ) || ! is_numeric( $kept ) || (float) $given !== (float) $kept ) ) {
			$out[] = array(
				'path'  => $path,
				'issue' => 'changed',
				'given' => $given,
				'kept'  => $kept,
			);
		}

		return $out;
	}
	// A list of elements: by id.
	$by_id = static function ( $items ) {
		$map = array();
		foreach ( $items as $item ) {
			if ( is_array( $item ) && isset( $item['id'] ) && is_scalar( $item['id'] ) ) {
				$map[ (string) $item['id'] ] = $item;
			}
		}

		return $map;
	};
	if ( 'elements' === substr( $path, -8 ) || 'children' === substr( $path, -8 ) ) {
		$given_map = $by_id( $given );
		$kept_map  = $by_id( $kept );
		foreach ( $given_map as $id => $item ) {
			if ( ! isset( $kept_map[ $id ] ) ) {
				$out[] = array(
					'path'  => $path . '/' . $id,
					'issue' => 'removed',
					'given' => $item['type'] ?? null,
					'kept'  => null,
				);
				continue;
			}
			$out = design_differences( $item, $kept_map[ $id ], $path . '/' . $id, $out );
		}

		return $out;
	}
	foreach ( $given as $key => $value ) {
		if ( 'id' === $key && '' !== $path ) {
			continue;
		}
		if ( ! array_key_exists( $key, $kept ) ) {
			$out[] = array(
				'path'  => $path . '/' . $key,
				'issue' => 'removed',
				'given' => is_scalar( $value ) || null === $value ? $value : null,
				'kept'  => null,
			);
			continue;
		}
		$out = design_differences( $value, $kept[ $key ], $path . '/' . $key, $out );
	}

	return $out;
}

/**
 * Cleans the markup an agent gives the way the editor's save does: what is kept (as markup, and as the model the plugin works on), what was dropped and where.
 *
 * @param array<string, mixed> $input markup.
 * @return array{valid: bool, model: array<string, mixed>|null, markup: string, removed: array<string, mixed>, errors: string[], differences: array<int, array<string, mixed>>}|WP_Error
 */
function clean_given( array $input ) {
	if ( ! isset( $input['markup'] ) || ! is_string( $input['markup'] ) || '' === trim( $input['markup'] ) ) {
		return rest_error( new WP_Error( 'evcert_missing_markup', __( 'Give the "markup" of the design: block markup, the file the editor\'s Export writes (see events-certificates/get-design-schema).', 'events-certificates' ) ) );
	}
	$refused = static function ( $message ) {
		return array(
			'valid'       => false,
			'model'       => null,
			'markup'      => '',
			'removed'     => array(),
			'errors'      => array( $message ),
			'differences' => array(),
		);
	};
	$given   = \EventsCertificate\Vendor\Camaleaun\Draw\Design::is_markup( $input['markup'] ) ? Designs\decode( $input['markup'] ) : null;
	if ( ! is_array( $given ) ) {
		return $refused( __( 'That is not the block markup of a design.', 'events-certificates' ) );
	}
	$notes = array();
	$clean = Designs\clean( $given, $notes );
	if ( null === $clean ) {
		return $refused( __( 'Not a design: it needs a root block with its elements inside, at most 300 elements and 2 MB.', 'events-certificates' ) );
	}

	return array(
		'valid'       => true,
		'model'       => $clean,
		'markup'      => Designs\content( $clean ),
		'removed'     => $notes,
		'errors'      => array(),
		'differences' => design_differences( $given, $clean ),
	);
}

/**
 * What validate-design answers.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function validate_design( $input ) {
	$checked = clean_given( (array) $input );
	if ( is_wp_error( $checked ) ) {
		return $checked;
	}
	unset( $checked['model'] );

	return $checked;
}

/**
 * What update-template answers.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function update_template( $input ) {
	$input = (array) $input;
	$post  = get_post( (int) ( $input['id'] ?? 0 ) );
	if ( ! $post || Designs\POST_TYPE !== $post->post_type ) {
		return rest_error( new WP_Error( 'evcert_invalid_template_id', __( 'That is not a template. List them with events-certificates/get-templates.', 'events-certificates' ) ) );
	}
	// Someone changed it since the agent read it (the editor may be open): nothing is written.
	if ( ! empty( $input['if_modified'] ) && strtotime( (string) $input['if_modified'] ) !== strtotime( $post->post_modified_gmt . ' UTC' ) ) {
		return new WP_Error( 'evcert_conflict', __( 'The template changed since you read it. Read it again with events-certificates/get-template and apply your change to that.', 'events-certificates' ), array( 'status' => 409 ) );
	}
	$roles = null;
	if ( isset( $input['roles'] ) ) {
		$unknown = array_diff( (array) $input['roles'], array_keys( Designs\role_labels() ) );
		if ( $unknown ) {
			return new WP_Error( 'evcert_invalid_roles', sprintf( /* translators: %s: roles that do not exist. */ __( 'These roles do not exist: %s. See events-certificates/get-design-schema.', 'events-certificates' ), implode( ', ', $unknown ) ), array( 'status' => 400 ) );
		}
		$roles = Designs\sanitize_roles( $input['roles'] );
	}
	$cleaned = null;
	if ( isset( $input['markup'] ) ) {
		$cleaned = clean_given( $input );
		if ( is_wp_error( $cleaned ) ) {
			return $cleaned;
		}
		// What is not a design is never written: the save would keep the raw content.
		if ( ! $cleaned['valid'] ) {
			return new WP_Error( 'evcert_invalid_design', implode( ' ', $cleaned['errors'] ), array( 'status' => 400 ) );
		}
	}
	$save = empty( $input['dry_run'] );
	if ( $save ) {
		$post_data = array( 'ID' => $post->ID );
		if ( isset( $input['title'] ) ) {
			$post_data['post_title'] = sanitize_text_field( (string) $input['title'] );
		}
		if ( isset( $input['slug'] ) ) {
			$slug                   = sanitize_title( (string) $input['slug'] );
			$slug                   = '' !== $slug ? $slug : sanitize_title( (string) ( $post_data['post_title'] ?? $post->post_title ) );
			$post_data['post_name'] = '' !== $slug ? wp_unique_post_slug( $slug, $post->ID, 'publish', Designs\POST_TYPE, 0 ) : '';
		}
		if ( $cleaned ) {
			// The same save as the editor's: the markup cleaned (Designs\keep_markup cleans it again, the same).
			$post_data['post_content'] = $cleaned['markup'];
		}
		$result = wp_update_post( wp_slash( $post_data ), true );
		if ( is_wp_error( $result ) ) {
			return rest_error( $result );
		}
		if ( null !== $roles ) {
			update_post_meta( $post->ID, Designs\ROLES_META, $roles );
		}
	}
	$row = template_row( get_post( $post->ID ), \EventsCertificate\Templates\usage() );

	return $row + array(
		'saved'       => $save,
		'markup'      => $cleaned ? $cleaned['markup'] : (string) get_post( $post->ID )->post_content,
		'removed'     => $cleaned ? $cleaned['removed'] : array(),
		'differences' => $cleaned ? $cleaned['differences'] : array(),
	);
}

/**
 * A PNG of the first page of a PDF, when the host has Imagick with Ghostscript.
 *
 * @param string $pdf PDF bytes.
 * @return string|WP_Error PNG bytes.
 */
function pdf_to_png( $pdf ) {
	$no = new WP_Error( 'evcert_png_unavailable', __( 'This host cannot make a PNG (it needs Imagick with Ghostscript). Ask for the "pdf" format instead.', 'events-certificates' ), array( 'status' => 400 ) );
	if ( ! class_exists( '\Imagick' ) ) {
		return $no;
	}
	try {
		$image = new \Imagick();
		$image->setResolution( 96, 96 );
		$image->readImageBlob( $pdf );
		$image->setIteratorIndex( 0 );
		$image->setImageBackgroundColor( 'white' );
		$image = $image->mergeImageLayers( \Imagick::LAYERMETHOD_FLATTEN );
		$image->setImageFormat( 'png' );

		return (string) $image->getImageBlob();
	} catch ( \Exception $e ) {
		return $no;
	}
}

/**
 * What render-template answers: a template (or a design) drawn as a certificate in a language, on a side, with the preview data.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function render_template( $input ) {
	$input = (array) $input;
	if ( ! empty( $input['id'] ) ) {
		$post = get_post( (int) $input['id'] );
		if ( ! $post || Designs\POST_TYPE !== $post->post_type ) {
			return rest_error( new WP_Error( 'evcert_invalid_template_id', __( 'That is not a template. List them with events-certificates/get-templates.', 'events-certificates' ) ) );
		}
		$design = Designs\get( $post->ID );
	} elseif ( isset( $input['markup'] ) ) {
		$cleaned = clean_given( $input );
		if ( is_wp_error( $cleaned ) ) {
			return $cleaned;
		}
		if ( ! $cleaned['valid'] ) {
			return new WP_Error( 'evcert_invalid_design', implode( ' ', $cleaned['errors'] ), array( 'status' => 400 ) );
		}
		$design = \EventsCertificate\Render\with_palette( $cleaned['model'] );
	} else {
		return rest_error( new WP_Error( 'evcert_missing_template', __( 'Give a template "id" (events-certificates/get-templates) or the "markup" of a design.', 'events-certificates' ) ) );
	}
	$locale = (string) ( $input['locale'] ?? '' );
	$locale = '' === $locale ? Verify\locales()[0] : $locale;
	if ( ! in_array( $locale, Verify\locales(), true ) ) {
		return new WP_Error( 'evcert_invalid_locale', sprintf( /* translators: %s: the languages the site offers. */ __( 'The site does not offer that language. Choose one of: %s.', 'events-certificates' ), implode( ', ', Verify\locales() ) ), array( 'status' => 400 ) );
	}
	$format = (string) ( $input['format'] ?? 'html' );
	$side   = (string) ( $input['side'] ?? 'front' );
	$mode   = (string) ( $input['mode'] ?? 'light' );
	$notes  = array();
	if ( 'dark' === $mode && ! \EventsCertificate\Settings\dark_enabled() ) {
		$mode    = 'light';
		$notes[] = __( 'The site offers certificates in light colors only: drawn in light.', 'events-certificates' );
	}
	if ( 'dark' === $mode && 'html' !== $format ) {
		$mode    = 'light';
		$notes[] = __( 'A PDF and a PNG are always light.', 'events-certificates' );
	}

	// The preview data: the design's own, the role, and what the agent gives.
	$design['sample'] = (array) ( $design['sample'] ?? array() );
	$role             = (string) ( $input['role'] ?? '' );
	if ( isset( Designs\role_labels()[ $role ] ) ) {
		$design['sample']['role'] = Designs\role_labels()[ $role ];
	}
	foreach ( (array) ( $input['sample'] ?? array() ) as $key => $value ) {
		if ( is_string( $value ) ) {
			$design['sample'][ (string) $key ] = $value;
		}
	}
	$values = \EventsCertificate\Preview\values( $design );
	if ( 'back' === $side ) {
		$design = array( 'elements' => (array) ( $design['back']['elements'] ?? array() ) ) + $design;
	}
	$out = array(
		'format' => $format,
		'locale' => $locale,
		'mode'   => $mode,
		'side'   => $side,
		'page'   => array(
			'w' => (float) $design['page']['w'],
			'h' => (float) $design['page']['h'],
		),
		'notes'  => $notes,
	);
	if ( 'html' === $format ) {
		$out['html'] = \EventsCertificate\Render\with_locale(
			$locale,
			static function () use ( $design, $values, $mode ) {
				return \EventsCertificate\Render\kses_artwork(
					\EventsCertificate\Render\artwork(
						$design,
						$values,
						array(
							'mode'    => $mode,
							'preview' => true,
						)
					)
				);
			}
		);

		return $out;
	}
	$pdf = \EventsCertificate\Render\pdf(
		array( 'role' => $role ),
		$design,
		array(
			'values'          => $values,
			'locale'          => $locale,
			'no_verification' => true,
		)
	);
	if ( 'pdf' === $format ) {
		$out['pdf_base64'] = base64_encode( $pdf ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- the PDF travels as text in JSON.

		return $out;
	}
	$png = pdf_to_png( $pdf );
	if ( is_wp_error( $png ) ) {
		return $png;
	}
	$out['png_base64'] = base64_encode( $png ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- the PNG travels as text in JSON.

	return $out;
}

/**
 * The template an ability names, or the error to answer with.
 *
 * @param array<string, mixed> $input Input (id).
 * @return \WP_Post|WP_Error
 */
function template_of( array $input ) {
	$id = (int) ( $input['id'] ?? 0 );
	// get_post( 0 ) is the post of the page that is being shown: not an ID.
	$post = $id > 0 ? get_post( $id ) : null;
	if ( ! $post || Designs\POST_TYPE !== $post->post_type ) {
		return rest_error( new WP_Error( 'evcert_invalid_template_id', __( 'That is not a template. List them with events-certificates/get-templates.', 'events-certificates' ) ) );
	}

	return $post;
}

/**
 * What the lifecycle abilities answer: what was done, and the templates as they are now.
 *
 * @param string $done What was done.
 * @return array<string, mixed>
 */
function templates_after( $done ) {
	return array( 'done' => $done ) + read_templates();
}

/**
 * Makes a template: from the Basic design, a blank one, a copy, or a design the agent brings.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function create_template( $input ) {
	$input = (array) $input;
	$start = (string) ( $input['start'] ?? 'basic' );
	$bring = isset( $input['markup'] );
	// What is brought is checked before anything is made.
	if ( $bring ) {
		$given = clean_given( $input );
		if ( is_wp_error( $given ) ) {
			return $given;
		}
		if ( ! $given['valid'] ) {
			return new WP_Error( 'evcert_invalid_design', implode( ' ', $given['errors'] ), array( 'status' => 400 ) );
		}
	}
	$from = 0;
	if ( 'copy' === $start ) {
		$source = template_of( array( 'id' => $input['copy_of'] ?? 0 ) );
		if ( is_wp_error( $source ) ) {
			return new WP_Error( 'evcert_missing_copy_of', __( 'To copy, give "copy_of": the ID of the template to copy (events-certificates/get-templates).', 'events-certificates' ), array( 'status' => 400 ) );
		}
		$from = $source->ID;
	}
	$id = Designs\duplicate( $from, (string) ( $input['title'] ?? '' ), 'blank' === $start || $bring );
	if ( ! $id ) {
		return new WP_Error( 'evcert_not_created', __( 'The template could not be made.', 'events-certificates' ), array( 'status' => 500 ) );
	}
	$write = array( 'id' => $id );
	foreach ( array( 'roles', 'markup' ) as $key ) {
		if ( isset( $input[ $key ] ) ) {
			$write[ $key ] = $input[ $key ];
		}
	}

	return update_template( $write );
}

/**
 * Makes a template the one for everyone, or the Quick generator's.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function set_template_use( $input ) {
	$input = (array) $input;
	$post  = template_of( $input );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	$use = (string) ( $input['use'] ?? '' );
	$ok  = 'quick-generator' === $use ? Designs\set_quick( $post->ID ) : ( 'everyone' === $use ? Designs\set_default( $post->ID ) : false );
	if ( ! $ok ) {
		return new WP_Error( 'evcert_invalid_use', __( 'Only a template that is not in the Trash can be made "everyone" (the default) or "quick-generator".', 'events-certificates' ), array( 'status' => 400 ) );
	}

	return templates_after( 'quick-generator' === $use ? 'quick' : 'default' );
}

/**
 * Moves a template one place in the list.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function move_template( $input ) {
	$input = (array) $input;
	$post  = template_of( $input );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	if ( isset( $input['after'] ) ) {
		// The place a drag gives: after this template (0 for the first place).
		$after = absint( $input['after'] );
		Designs\reorder( $post->ID, $after, 0 );

		return templates_after( 'moved' );
	}
	$direction = 'down' === ( $input['direction'] ?? '' ) ? 'down' : 'up';
	Designs\move( $post->ID, $direction );

	return templates_after( 'moved' );
}

/**
 * Moves a template to the Trash (the default one stays).
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function trash_template( $input ) {
	$post = template_of( (array) $input );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	if ( Designs\site_design_id() === $post->ID ) {
		return new WP_Error( 'evcert_default_template', __( 'The default template cannot be deleted: make another one the default first.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	wp_trash_post( $post->ID );

	return templates_after( 'trashed' );
}

/**
 * Takes a template back from the Trash, as a template of its own.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function restore_template( $input ) {
	$post = template_of( (array) $input );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	if ( 'trash' !== $post->post_status ) {
		return new WP_Error( 'evcert_not_in_trash', __( 'That template is not in the Trash.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	wp_untrash_post( $post->ID );
	wp_update_post(
		array(
			'ID'          => $post->ID,
			'post_status' => 'publish',
		)
	);

	return templates_after( 'restored' );
}

/**
 * Deletes a template in the Trash for good; it asks for confirm.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function delete_template( $input ) {
	$input = (array) $input;
	$post  = template_of( $input );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	if ( 'trash' !== $post->post_status ) {
		return new WP_Error( 'evcert_not_in_trash', __( 'Only a template in the Trash is deleted: events-certificates/trash-template first.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	if ( empty( $input['confirm'] ) ) {
		return new WP_Error( 'evcert_confirm_required', sprintf( /* translators: %s: the template's name. */ __( 'This deletes the template "%s" for good; it cannot be undone. Send "confirm": true to do it.', 'events-certificates' ), $post->post_title ), array( 'status' => 400 ) );
	}
	wp_delete_post( $post->ID, true );

	return templates_after( 'deleted' );
}

/**
 * Makes the starter templates (Basic and Meetup) that are missing.
 *
 * @return array<string, mixed>
 */
function restore_starter_templates() {
	return Designs\restore_starters( false ) + read_templates();
}

/**
 * A template as a file: the block markup the editor's Export writes. (Not the data Export: a single template is not restricted, ADR 0044.)
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function export_template( $input ) {
	$input = (array) $input;
	$post  = template_of( $input );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	$slug = sanitize_title( $post->post_title ) ? sanitize_title( $post->post_title ) : 'template';
	if ( 'zip' === ( $input['format'] ?? 'html' ) ) {
		// The template with the pictures and installed fonts it uses (the ZIP of the data export, of this one template).
		$path = Bundle\template_zip( (int) $post->ID );
		if ( is_wp_error( $path ) ) {
			return rest_error( $path );
		}
		$zip = (string) file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a temporary file made here.
		wp_delete_file( $path );

		return array(
			'filename' => 'certificate.' . $slug . '.zip',
			'zip'      => base64_encode( $zip ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- a file in an answer.
			'files'    => Bundle\template_files( (int) $post->ID ),
		);
	}

	return array(
		'filename' => 'certificate.' . $slug . '.html',
		'markup'   => (string) $post->post_content,
		'files'    => Bundle\template_files( (int) $post->ID ),
	);
}

/**
 * The font families a design names that this site has neither shipped nor installed (they are drawn by the shipped one of their kind; they are
 * never fetched).
 *
 * @param array<string, mixed> $design Design.
 * @return string[]
 */
function missing_fonts( array $design ) {
	$have = array_column( \EventsCertificate\Fonts\choices(), 'value' );
	$used = array();
	foreach ( array_merge( (array) ( $design['elements'] ?? array() ), (array) ( $design['back']['elements'] ?? array() ) ) as $element ) {
		if ( is_array( $element ) && ! empty( $element['font'] ) && ! in_array( $element['font'], $have, true ) ) {
			$used[ (string) $element['font'] ] = true;
		}
		foreach ( (array) ( is_array( $element ) ? ( $element['children'] ?? array() ) : array() ) as $child ) {
			if ( is_array( $child ) && ! empty( $child['font'] ) && ! in_array( $child['font'], $have, true ) ) {
				$used[ (string) $child['font'] ] = true;
			}
		}
	}

	return array_keys( $used );
}

/**
 * A part of a template changed by the id of an element: set, insert, remove or move, all or nothing (camaleaun/draw Patch). The result is saved
 * as update-template saves a design (cleaned, with the same guards, dry run and if_modified).
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function patch_template( $input ) {
	$input = (array) $input;
	$post  = get_post( (int) ( $input['id'] ?? 0 ) );
	if ( ! $post || Designs\POST_TYPE !== $post->post_type ) {
		return rest_error( new WP_Error( 'evcert_invalid_template_id', __( 'That is not a template. List them with events-certificates/get-templates.', 'events-certificates' ), array( 'status' => 404 ) ) );
	}
	$ops = isset( $input['ops'] ) && is_array( $input['ops'] ) ? array_values( $input['ops'] ) : array();
	if ( ! $ops ) {
		return rest_error( new WP_Error( 'evcert_patch_empty', __( 'Give the "ops": a list of operations (set, insert, remove, move).', 'events-certificates' ), array( 'status' => 400 ) ) );
	}
	$design = Designs\get( (int) $post->ID );
	$result = \EventsCertificate\Vendor\Camaleaun\Draw\Patch::apply( is_array( $design ) ? $design : array(), $ops );
	if ( ! $result['ok'] ) {
		return rest_error(
			new WP_Error(
				'evcert_patch_failed',
				sprintf(
					/* translators: 1: the place of the operation in the list (from 0), 2: why (unknown_id, duplicate_id, cycle, not_a_group, bad_op, too_many). */
					__( 'The operation %1$d cannot be done (%2$s): nothing was changed.', 'events-certificates' ),
					$result['error']['op'],
					$result['error']['code']
				),
				array(
					'status' => 400,
					'op'     => $result['error']['op'],
					'code'   => $result['error']['code'],
				)
			)
		);
	}
	$write = array(
		'id'     => (int) $post->ID,
		'markup' => Designs\content( $result['design'] ),
	);
	foreach ( array( 'dry_run', 'if_modified' ) as $key ) {
		if ( isset( $input[ $key ] ) ) {
			$write[ $key ] = $input[ $key ];
		}
	}

	return update_template( $write );
}

/**
 * A file as a template: a new one, or the one named by `id` rewritten. The file is the .html of the editor's Export, or the ZIP of a template with
 * its files (their pictures come into the Media Library, their fonts are kept by the plugin in uploads/events-certificates/fonts); the families it names that the site lacks are told, never
 * fetched.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function import_template( $input ) {
	$input = (array) $input;
	if ( ! empty( $input['zip'] ) ) {
		return import_template_zip( $input );
	}
	if ( ! isset( $input['markup'] ) || '' === trim( (string) $input['markup'] ) ) {
		return rest_error( new WP_Error( 'evcert_missing_markup', __( 'Give the "markup" of the file the editor\'s Export wrote, or the "zip" of a template with its files.', 'events-certificates' ) ) );
	}
	$write = array( 'markup' => (string) $input['markup'] );
	if ( isset( $input['title'] ) ) {
		$write['title'] = (string) $input['title'];
	}
	$out = ! empty( $input['id'] ) ? update_template( $write + array( 'id' => (int) $input['id'] ) ) : create_template( $write + array( 'start' => 'blank' ) );
	if ( is_array( $out ) && ! empty( $out['id'] ) ) {
		$out['missing_fonts'] = missing_fonts( (array) Designs\get( (int) $out['id'] ) );
	}

	return $out;
}

/**
 * The ZIP of a template with its files, imported: the template (the same data import the screen does, for this one template), its pictures and fonts.
 *
 * @param array<string, mixed> $input Input (`zip`, base64).
 * @return array<string, mixed>|WP_Error
 */
function import_template_zip( array $input ) {
	$bytes = base64_decode( (string) $input['zip'], true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- a file in a request.
	if ( false === $bytes || "PK\x03\x04" !== substr( $bytes, 0, 4 ) ) {
		return rest_error( new WP_Error( 'evcert_invalid_zip', __( 'The "zip" is not a ZIP file in base64.', 'events-certificates' ), array( 'status' => 400 ) ) );
	}
	if ( ! \EventsCertificate\Restrictions\allows( 'zip' ) ) {
		return rest_error( new WP_Error( 'evcert_bundle_zip', \EventsCertificate\Restrictions\message( 'zip' ), array( 'status' => 403 ) ) );
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	$path = wp_tempnam( 'evcert-template.zip' );
	file_put_contents( $path, $bytes ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_put_contents_file_put_contents, WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- a temporary file.
	$dir    = Bundle\import_dir( wp_generate_password( 10, false ) );
	$bundle = Bundle\read( $path, $dir );
	wp_delete_file( $path );
	if ( is_wp_error( $bundle ) ) {
		Bundle\remove_dir( $dir );

		return rest_error( $bundle );
	}
	$before  = array_map( 'intval', wp_list_pluck( Designs\templates(), 'ID' ) );
	$summary = Bundle\import( $bundle, array( 'templates' ), 'skip' );
	Bundle\remove_dir( $dir );
	$after = array_map( 'intval', wp_list_pluck( Designs\templates(), 'ID' ) );
	$new   = array_values( array_diff( $after, $before ) );
	if ( ! $new ) {
		return rest_error( new WP_Error( 'evcert_template_exists', __( 'A template like the one in the ZIP is already here: nothing was made.', 'events-certificates' ), array( 'status' => 409 ) ) );
	}
	$id = (int) $new[0];
	if ( isset( $input['title'] ) && '' !== trim( (string) $input['title'] ) ) {
		wp_update_post(
			array(
				'ID'         => $id,
				'post_title' => sanitize_text_field( (string) $input['title'] ),
			)
		);
	}
	$out                  = template_row( get_post( $id ), \EventsCertificate\Templates\usage() );
	$out['saved']         = true;
	$out['files']         = (array) ( $summary['assets'] ?? array() );
	$out['missing_fonts'] = missing_fonts( (array) Designs\get( $id ) );

	return $out;
}

/**
 * The schema of a template row.
 *
 * @return array<string, mixed>
 */
function template_row_schema() {
	return array(
		'type'       => 'object',
		'properties' => array(
			'id'           => array( 'type' => 'integer' ),
			'title'        => array( 'type' => 'string' ),
			'slug'         => array( 'type' => 'string' ),
			'roles'        => array(
				'type'        => 'array',
				'items'       => array( 'type' => 'string' ),
				'description' => 'The roles the template applies to (none: everyone else).',
			),
			'is_default'   => array( 'type' => 'boolean' ),
			'is_quick'     => array( 'type' => 'boolean' ),
			'order'        => array( 'type' => 'integer' ),
			'certificates' => array(
				'type'        => 'integer',
				'description' => 'How many issued certificates it draws now.',
			),
			'modified'     => array( 'type' => 'string' ),
			'edit_url'     => array( 'type' => 'string' ),
			'trashed'      => array( 'type' => 'boolean' ),
		),
	);
}

/**
 * Registers the template abilities.
 */
function register_templates() {
	register_for_mode(
		'events-certificates/get-design-schema',
		array(
			'label'               => __( 'Get the design schema', 'events-certificates' ),
			'description'         => __( 'Start here to work with a certificate template. A design is block markup (HTML comments with the attributes of a block, the file the editor\'s Export writes): this gives how it is written (the blocks, the rules and an example that is a design itself), the field keys a text may use, the fonts, the roles, the languages (the site\'s first) and the limits. A design that does not fit is cleaned: what is not allowed is dropped and reported. Then events-certificates/get-templates.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => no_input(),
			'output_schema'       => array(
				'type'       => 'object',
				'properties' => array(
					'markup'     => array(
						'type'        => 'object',
						'description' => 'How a design is written as block markup: root, blocks, rules and an example that is a design itself.',
					),
					'fields'     => array(
						'type'        => 'array',
						'items'       => array( 'type' => 'string' ),
						'description' => 'The keys a text run may name as `field`.',
					),
					'fonts'      => array(
						'type'  => 'array',
						'items' => array( 'type' => 'object' ),
					),
					'roles'      => array( 'type' => 'object' ),
					'locales'    => array(
						'type'  => 'array',
						'items' => array( 'type' => 'object' ),
					),
					'siteLocale' => array( 'type' => 'string' ),
					'limits'     => array( 'type' => 'object' ),
				),
			),
			'execute_callback'    => __NAMESPACE__ . '\read_design_schema',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( true, false, true ),
		)
	);

	register_for_mode(
		'events-certificates/get-templates',
		array(
			'label'               => __( 'Get certificate templates', 'events-certificates' ),
			'description'         => __( 'Lists the certificate templates (the designs), in the Templates screen\'s order, with the roles each applies to, which one is the default and which the Quick generator draws, how many certificates each draws now, when it changed and where to edit it. Then events-certificates/get-template to read one whole.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'default'              => (object) array(),
				'properties'           => array(
					'include_trashed' => array(
						'type'        => 'boolean',
						'default'     => false,
						'description' => __( 'Also the templates in the Trash.', 'events-certificates' ),
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array(
				'type'       => 'object',
				'properties' => array(
					'templates' => array(
						'type'  => 'array',
						'items' => template_row_schema(),
					),
				),
			),
			'execute_callback'    => __NAMESPACE__ . '\read_templates',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( true, false, true ),
		)
	);

	register_for_mode(
		'events-certificates/get-template',
		array(
			'label'               => __( 'Get a certificate template', 'events-certificates' ),
			'description'         => __( 'Reads one certificate template whole as block markup (the form it is kept in and the file Export writes), with its roles, whether it is the default or the Quick generator\'s, and where to edit it. Shape a design with events-certificates/get-design-schema.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'required'             => array( 'id' ),
				'properties'           => array(
					'id' => array(
						'type'        => 'integer',
						'minimum'     => 1,
						'description' => __( 'The template\'s ID (events-certificates/get-templates).', 'events-certificates' ),
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array_replace_recursive(
				template_row_schema(),
				array(
					'properties' => array(
						'markup' => array( 'type' => 'string' ),
					),
				)
			),
			'execute_callback'    => __NAMESPACE__ . '\read_template',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( true, false, true ),
		)
	);

	$given  = array(
		'markup' => array(
			'type'        => 'string',
			'description' => __( 'The design as block markup: the form it is kept in and the file Export writes (see events-certificates/get-design-schema).', 'events-certificates' ),
		),
	);
	$report = array(
		'valid'       => array( 'type' => 'boolean' ),
		'markup'      => array(
			'type'        => 'string',
			'description' => 'The design as it would be kept (cleaned), as block markup; empty when it is not a design.',
		),
		'removed'     => array(
			'type'        => array( 'object', 'array' ),
			'description' => 'What was dropped, counted by kind: elements, pictures, paths.',
		),
		'errors'      => array(
			'type'  => 'array',
			'items' => array( 'type' => 'string' ),
		),
		'differences' => array(
			'type'        => 'array',
			'description' => 'Where what was given is not what is kept: a path in the design (elements by id), "removed" or "changed", what was given and what is kept.',
			'items'       => array( 'type' => 'object' ),
		),
	);

	register_for_mode(
		'events-certificates/validate-design',
		array(
			'label'               => __( 'Validate a certificate design', 'events-certificates' ),
			'description'         => __( 'Checks the markup of a design the way saving does and changes nothing: says whether it is a design, gives the markup that would be kept (cleaned), what was dropped (an unknown block, a picture outside the uploads, a path that is not filled, an attribute that is not allowed) and where. Fix what it reports, then events-certificates/update-template.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => $given,
				'additionalProperties' => false,
			),
			'output_schema'       => array(
				'type'       => 'object',
				'properties' => $report,
			),
			'execute_callback'    => __NAMESPACE__ . '\validate_design',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( true, false, true ),
		)
	);

	register_for_mode(
		'events-certificates/update-template',
		array(
			'label'               => __( 'Update a certificate template', 'events-certificates' ),
			'description'         => __( 'Changes a certificate template: its title, the roles it applies to and/or its whole design as block markup (replacing the one it has). The markup is cleaned as the editor\'s save does, and what was dropped is reported. Use dry_run to see the result without writing, and if_modified (the "modified" you read) so a change made meanwhile is not overwritten. Look at the result with events-certificates/render-template.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'required'             => array( 'id' ),
				'properties'           => array(
					'id'          => array(
						'type'        => 'integer',
						'minimum'     => 1,
						'description' => __( 'The template\'s ID (events-certificates/get-templates).', 'events-certificates' ),
					),
					'title'       => array( 'type' => 'string' ),
					'slug'        => array(
						'type'        => 'string',
						'description' => __( 'The slug (made unique; the title\'s when empty), as Quick Edit has it.', 'events-certificates' ),
					),
					'roles'       => array(
						'type'        => 'array',
						'items'       => array( 'type' => 'string' ),
						'description' => __( 'The roles it applies to (none: everyone else); see events-certificates/get-design-schema.', 'events-certificates' ),
					),
					'dry_run'     => array(
						'type'        => 'boolean',
						'default'     => false,
						'description' => __( 'Only report what would be saved.', 'events-certificates' ),
					),
					'if_modified' => array(
						'type'        => 'string',
						'description' => __( 'The "modified" of the template as you read it: with another, nothing is written (409).', 'events-certificates' ),
					),
				) + $given,
				'additionalProperties' => false,
			),
			'output_schema'       => array_replace_recursive(
				template_row_schema(),
				array(
					'properties' => array( 'saved' => array( 'type' => 'boolean' ) ) + $report,
				)
			),
			'execute_callback'    => __NAMESPACE__ . '\update_template',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( false, false, true ),
		)
	);

	register_for_mode(
		'events-certificates/patch-template',
		array(
			'label'               => __( 'Change a part of a certificate template', 'events-certificates' ),
			'description'         => __( 'Changes elements of a template by their id, without sending the design whole: "set" merges attributes (null takes one away), "insert" puts an element at an index of the page or of a group, "remove" and "move". All or nothing: if one operation cannot be done nothing is changed and the error says which (400, by its place in the list). Saved as events-certificates/update-template saves (cleaned; dry_run and if_modified work the same). Read the elements and their ids with events-certificates/get-template and look at the result with events-certificates/render-template.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'required'             => array( 'id', 'ops' ),
				'properties'           => array(
					'id'          => array(
						'type'        => 'integer',
						'minimum'     => 1,
						'description' => __( 'The template\'s ID (events-certificates/get-templates).', 'events-certificates' ),
					),
					'ops'         => array(
						'type'        => 'array',
						'minItems'    => 1,
						'maxItems'    => 200,
						'description' => __( 'The operations, in order: { op: "set", id, attrs }, { op: "insert", element, parent?, index? }, { op: "remove", id }, { op: "move", id, parent?, index? }. The attributes are those of the design model (x, y, w, h, fill, runs…), see events-certificates/get-design-schema.', 'events-certificates' ),
						'items'       => array( 'type' => 'object' ),
					),
					'dry_run'     => array(
						'type'        => 'boolean',
						'default'     => false,
						'description' => __( 'Only report what would be saved.', 'events-certificates' ),
					),
					'if_modified' => array(
						'type'        => 'string',
						'description' => __( 'The "modified" of the template as you read it: with another, nothing is written (409).', 'events-certificates' ),
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array_replace_recursive(
				template_row_schema(),
				array(
					'properties' => array( 'saved' => array( 'type' => 'boolean' ) ) + $report,
				)
			),
			'execute_callback'    => __NAMESPACE__ . '\patch_template',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( false, false, true ),
		)
	);

	register_for_mode(
		'events-certificates/render-template',
		array(
			'label'               => __( 'See a certificate template', 'events-certificates' ),
			'description'         => __( 'Draws a template (by id) or the markup of a design as a certificate with the preview data, in one of the site\'s languages, light or dark, front or declaration page: "html" (the certificate\'s markup), "pdf" (base64) or "png" (base64, only where the host has Imagick with Ghostscript). Use it after events-certificates/update-template to check the result, and give "sample" to try other words.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'     => array(
						'type'        => 'integer',
						'minimum'     => 1,
						'description' => __( 'The template\'s ID (events-certificates/get-templates).', 'events-certificates' ),
					),
					'format' => array(
						'type'    => 'string',
						'enum'    => array( 'html', 'pdf', 'png' ),
						'default' => 'html',
					),
					'locale' => array(
						'type'        => 'string',
						'description' => __( 'One of the site\'s languages (events-certificates/get-design-schema); the site\'s own when omitted.', 'events-certificates' ),
					),
					'mode'   => array(
						'type'        => 'string',
						'enum'        => array( 'light', 'dark' ),
						'default'     => 'light',
						'description' => __( 'Dark only in html, and only when the site offers certificates in dark.', 'events-certificates' ),
					),
					'side'   => array(
						'type'    => 'string',
						'enum'    => array( 'front', 'back' ),
						'default' => 'front',
					),
					'role'   => array(
						'type'        => 'string',
						'description' => __( 'The role shown (attendee, speaker, organizer, volunteer, sponsor).', 'events-certificates' ),
					),
					'sample' => array(
						'type'        => 'object',
						'description' => __( 'Preview data to use in place of the design\'s own: field key to text (name, event, hours, ...).', 'events-certificates' ),
					),
				) + $given,
				'additionalProperties' => false,
			),
			'output_schema'       => array(
				'type'       => 'object',
				'properties' => array(
					'format'     => array( 'type' => 'string' ),
					'locale'     => array( 'type' => 'string' ),
					'mode'       => array( 'type' => 'string' ),
					'side'       => array( 'type' => 'string' ),
					'page'       => array(
						'type'        => 'object',
						'description' => 'The page size in points.',
					),
					'html'       => array( 'type' => 'string' ),
					'pdf_base64' => array( 'type' => 'string' ),
					'png_base64' => array( 'type' => 'string' ),
					'notes'      => array(
						'type'  => 'array',
						'items' => array( 'type' => 'string' ),
					),
				),
			),
			'execute_callback'    => __NAMESPACE__ . '\render_template',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( true, false, true ),
		)
	);

	$id_only  = array(
		'type'                 => 'object',
		'required'             => array( 'id' ),
		'properties'           => array(
			'id' => array(
				'type'        => 'integer',
				'minimum'     => 1,
				'description' => __( 'The template\'s ID (events-certificates/get-templates).', 'events-certificates' ),
			),
		),
		'additionalProperties' => false,
	);
	$after    = array(
		'type'       => 'object',
		'properties' => array(
			'done'      => array( 'type' => 'string' ),
			'templates' => array(
				'type'  => 'array',
				'items' => template_row_schema(),
			),
		),
	);
	$register = static function ( $name, $label, $description, $input, $callback, $annotations, $output = null ) use ( $after ) {
		register_for_mode(
			'events-certificates/' . $name,
			array(
				'label'               => $label,
				'description'         => $description,
				'category'            => CATEGORY,
				'input_schema'        => $input,
				'output_schema'       => $output ? $output : $after,
				'execute_callback'    => __NAMESPACE__ . '\\' . $callback,
				'permission_callback' => __NAMESPACE__ . '\\can_manage',
				'meta'                => meta( $annotations[0], $annotations[1], $annotations[2] ),
			)
		);
	};

	$register(
		'create-template',
		__( 'Create a certificate template', 'events-certificates' ),
		__( 'Makes a certificate template, last in the list: from the Basic design (default), a blank one, a copy of another, or the block markup of a design you bring, which is cleaned and whose dropped parts are reported. Name it, say the roles it applies to, then refine it with events-certificates/update-template and look at it with events-certificates/render-template.', 'events-certificates' ),
		array(
			'type'                 => 'object',
			'properties'           => array(
				'title'   => array( 'type' => 'string' ),
				'start'   => array(
					'type'        => 'string',
					'enum'        => array( 'basic', 'blank', 'copy' ),
					'default'     => 'basic',
					'description' => __( 'Where it starts from; ignored when you bring a design.', 'events-certificates' ),
				),
				'copy_of' => array(
					'type'        => 'integer',
					'minimum'     => 1,
					'description' => __( 'The template to copy, with start "copy".', 'events-certificates' ),
				),
				'roles'   => array(
					'type'  => 'array',
					'items' => array( 'type' => 'string' ),
				),
			) + $given,
			'additionalProperties' => false,
		),
		'create_template',
		array( false, false, false ),
		array_replace_recursive(
			template_row_schema(),
			array( 'properties' => array( 'saved' => array( 'type' => 'boolean' ) ) + $report )
		)
	);
	$register(
		'set-template-use',
		__( 'Choose a template\'s use', 'events-certificates' ),
		__( 'Makes a template the default one, which applies to everyone left ("everyone"), or the one the Quick generator draws ("quick-generator"). A template in the Trash cannot.', 'events-certificates' ),
		array_replace_recursive(
			$id_only,
			array(
				'required'   => array( 'id', 'use' ),
				'properties' => array(
					'use' => array(
						'type' => 'string',
						'enum' => array( 'everyone', 'quick-generator' ),
					),
				),
			)
		),
		'set_template_use',
		array( false, false, true )
	);
	$register(
		'move-template',
		__( 'Move a template in the list', 'events-certificates' ),
		__( 'Moves a template in the Templates list: one place up or down, or after another template (the place a drag gives).', 'events-certificates' ),
		array_replace_recursive(
			$id_only,
			array(
				'properties' => array(
					'direction' => array(
						'type'    => 'string',
						'enum'    => array( 'up', 'down' ),
						'default' => 'up',
					),
					'after'     => array(
						'type'        => 'integer',
						'minimum'     => 0,
						'description' => __( 'Instead of a direction: the ID of the template it goes after (0 for the first place), as a drag in the list says it.', 'events-certificates' ),
					),
				),
			)
		),
		'move_template',
		array( false, false, false )
	);
	$register(
		'trash-template',
		__( 'Trash a template', 'events-certificates' ),
		__( 'Moves a template to the Trash (events-certificates/restore-template brings it back). The default template stays: make another one the default first.', 'events-certificates' ),
		$id_only,
		'trash_template',
		array( false, false, true )
	);
	$register(
		'restore-template',
		__( 'Restore a template', 'events-certificates' ),
		__( 'Takes a template out of the Trash, as a template of its own.', 'events-certificates' ),
		$id_only,
		'restore_template',
		array( false, false, true )
	);
	$register(
		'delete-template',
		__( 'Delete a template for good', 'events-certificates' ),
		__( 'Deletes a template that is in the Trash, for good: it cannot be undone. Send "confirm": true. The certificates already issued keep their code and verification page.', 'events-certificates' ),
		array_replace_recursive(
			$id_only,
			array(
				'properties' => array(
					'confirm' => array(
						'type'        => 'boolean',
						'description' => __( 'true to confirm the deletion.', 'events-certificates' ),
					),
				),
			)
		),
		'delete_template',
		array( false, true, true )
	);
	$register(
		'restore-starter-templates',
		__( 'Restore the starter templates', 'events-certificates' ),
		__( 'Makes the starter templates (Basic and Meetup) that are missing, and leaves the ones that are there as they are. Answers which were created and which were present.', 'events-certificates' ),
		no_input(),
		'restore_starter_templates',
		array( false, false, true ),
		array(
			'type'       => 'object',
			'properties' => array(
				'created'   => array( 'type' => 'array' ),
				'present'   => array( 'type' => 'array' ),
				'assigned'  => array( 'type' => 'boolean' ),
				'templates' => array( 'type' => 'array' ),
			),
		)
	);

	register_for_mode(
		'events-certificates/export-template',
		array(
			'label'               => __( 'Export a template as a file', 'events-certificates' ),
			'description'         => __( 'Gives a template as the file the editor\'s Export writes (block markup, certificate.<name>.html), to keep, share or bring to another site with events-certificates/import-template. Not the data export: a single template is always allowed.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'required'             => array( 'id' ),
				'properties'           => array(
					'id'     => array(
						'type'        => 'integer',
						'minimum'     => 1,
						'description' => __( 'The template\'s ID (events-certificates/get-templates).', 'events-certificates' ),
					),
					'format' => array(
						'type'        => 'string',
						'enum'        => array( 'html', 'zip' ),
						'default'     => 'html',
						'description' => __( '"html": the file the editor\'s Export writes. "zip": the template with the pictures of the Media Library and the installed fonts it uses (as base64), when it has any.', 'events-certificates' ),
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array(
				'type'       => 'object',
				'properties' => array(
					'filename' => array( 'type' => 'string' ),
					'markup'   => array( 'type' => 'string' ),
					'zip'      => array( 'type' => 'string' ),
					'files'    => array(
						'type'        => 'object',
						'description' => __( 'How many fonts and pictures the template takes along in a ZIP.', 'events-certificates' ),
					),
				),
			),
			'execute_callback'    => __NAMESPACE__ . '\export_template',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( true, false, true ),
		)
	);

	register_for_mode(
		'events-certificates/import-template',
		array(
			'label'               => __( 'Import a template from a file', 'events-certificates' ),
			'description'         => __( 'Makes a template from the file the editor\'s Export wrote (its block markup), last in the list; with "id" it rewrites that template instead. The design is cleaned as the editor\'s save does and what was dropped is reported. Then events-certificates/render-template to look at it.', 'events-certificates' ),
			'category'            => CATEGORY,
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'markup' => array(
						'type'        => 'string',
						'description' => __( 'The block markup of the file.', 'events-certificates' ),
					),
					'zip'    => array(
						'type'        => 'string',
						'description' => __( 'Instead of "markup": the ZIP of a template with its files (events-certificates/export-template, format zip), as base64.', 'events-certificates' ),
					),
					'title'  => array( 'type' => 'string' ),
					'id'     => array(
						'type'        => 'integer',
						'minimum'     => 1,
						'description' => __( 'A template to rewrite with the file, instead of making a new one.', 'events-certificates' ),
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array_replace_recursive(
				template_row_schema(),
				array(
					'properties' => array(
						'saved'         => array( 'type' => 'boolean' ),
						'missing_fonts' => array(
							'type'        => 'array',
							'items'       => array( 'type' => 'string' ),
							'description' => __( 'The font families the template names that this site does not have (they are drawn by the shipped one of their kind; they are never fetched).', 'events-certificates' ),
						),
						'files'         => array( 'type' => 'object' ),
					) + $report,
				)
			),
			'execute_callback'    => __NAMESPACE__ . '\import_template',
			'permission_callback' => __NAMESPACE__ . '\can_manage',
			'meta'                => meta( false, false, false ),
		)
	);
}
