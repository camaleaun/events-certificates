<?php
/**
 * Writes the templates the site offers to download (site/public/templates/certificate.<name>.html): the file the editor's Export writes.
 *
 *   studio wp eval-file wp-content/plugins/events-certificates/bin/gallery.php
 *
 * - Basic and Meetup WordPress come from the plugin (what a new site starts with), in English.
 * - WordCamp Brasil 2026 and WordPress Campus Connect come from the templates of that name on the site where this runs (the owner's): the file is
 *   what is published, so the run says what it wrote. WordCamp Brasil 2026 is the template for the wcbr26 site: no Verification block, and the
 *   signer's name and signature drawing are anonymized (the signature of Campus Connect is public and stays).
 *
 * tests/php/TemplateGalleryTest.php fails when what the editor writes is no longer what a file says: run this again, then `node scripts/templates.mjs` in
 * site/ for the pictures and PDFs.
 *
 * @package EventsCertificate
 */

use EventsCertificate\Designs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$dir = dirname( __DIR__ ) . '/site/public/templates';
if ( ! is_dir( $dir ) ) {
	mkdir( $dir, 0755, true ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_mkdir
}

/**
 * Takes elements named like this out of a list of elements, at any depth.
 *
 * @param array<int, array<string, mixed>> $elements Elements.
 * @param callable                         $drop     Whether to drop an element.
 * @return array<int, array<string, mixed>>
 */
$prune = function ( array $elements, callable $drop ) use ( &$prune ) {
	$kept = array();
	foreach ( $elements as $element ) {
		if ( $drop( $element ) ) {
			continue;
		}
		if ( ! empty( $element['children'] ) ) {
			$element['children'] = $prune( $element['children'], $drop );
		}
		$kept[] = $element;
	}

	return $kept;
};

$write = function ( $slug, array $design ) use ( $dir ) {
	$markup = Designs\content( $design );
	$path   = $dir . '/certificate.' . $slug . '.html';
	file_put_contents( $path, $markup ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
	echo $slug . ': ' . strlen( $markup ) . " bytes\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
};

$english = function_exists( 'switch_to_locale' ) ? switch_to_locale( 'en_US' ) : false;
$write( 'basic', Designs\basic() );
$write( 'meetup-wordpress', Designs\meetup() );
if ( $english ) {
	restore_previous_locale();
}

$find = function ( $title ) {
	foreach ( Designs\templates() as $post ) {
		if ( $post->post_title === $title ) {
			return (int) $post->ID;
		}
	}

	return 0;
};

$id = $find( 'WordPress Campus Connect' );
if ( $id ) {
	$write( 'wordpress-campus-connect', Designs\get( $id ) );
} else {
	echo "wordpress-campus-connect: no template of that name here, the file is left as it is\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

$id = $find( 'WordCamp Brasil 2026' );
if ( $id ) {
	$design = Designs\get( $id );
	// For the wcbr26 site: no Verification block (the site does not check certificates).
	$design['elements'] = $prune(
		$design['elements'],
		static function ( $element ) {
			return 'verification' === ( $element['type'] ?? '' );
		}
	);
	// The drawn signature of a person is theirs: the place stays, empty, and the name in the preview data is a placeholder.
	$design['elements'] = $prune(
		$design['elements'],
		static function ( $element ) {
			return 'svg' === ( $element['type'] ?? '' ) && 'signature' === ( $element['slot'] ?? '' );
		}
	);
	$empty = function ( array $elements ) use ( &$empty ) {
		foreach ( $elements as $i => $element ) {
			if ( 'add your signature' === ( $element['name'] ?? '' ) ) {
				$elements[ $i ]['children'] = array();
			} elseif ( ! empty( $element['children'] ) ) {
				$elements[ $i ]['children'] = $empty( $element['children'] );
			}
		}

		return $elements;
	};
	$design['elements']              = $empty( $design['elements'] );
	$design['sample']['signer_name'] = 'Nome do assinante';
	$write( 'wordcamp-brasil-2026', $design );
} else {
	echo "wordcamp-brasil-2026: no template of that name here, the file is left as it is\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}
