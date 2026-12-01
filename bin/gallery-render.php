<?php
/**
 * Draws a template file as an agent would, through the abilities, and writes the PDFs (used by site/scripts/templates.mjs).
 *
 *   studio wp eval-file wp-content/plugins/events-certificates/bin/gallery-render.php <file.html> <out-a.pdf> <out-b.pdf>
 *
 * A: the file imported with `import-template`, then `render-template` (pdf). B: the markup read back with `get-template` and written with `create-template`
 * (the way an agent that reads a template and writes another does), then `render-template`. Both templates are deleted after.
 *
 * @package EventsCertificate
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

list( $file, $out_a, $out_b ) = array_pad( array_slice( (array) ( $args ?? array() ), 0, 3 ), 3, '' ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
if ( '' === $out_b || ! is_readable( $file ) ) {
	fwrite( STDERR, "usage: eval-file bin/gallery-render.php <file.html> <out-a.pdf> <out-b.pdf>\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite
	exit( 1 );
}
wp_set_current_user( (int) get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) )[0] );

$run = function ( $name, array $input ) {
	$ability = wp_get_ability( 'events-certificates/' . $name );
	$meta    = $ability->get_meta()['annotations'];
	$method  = $meta['readonly'] ? 'GET' : ( $meta['destructive'] && $meta['idempotent'] ? 'DELETE' : 'POST' );
	$request = new WP_REST_Request( $method, '/wp-abilities/v1/abilities/events-certificates/' . $name . '/run' );
	if ( 'POST' === $method ) {
		$request->set_header( 'content-type', 'application/json' );
		$request->set_body( wp_json_encode( array( 'input' => $input ) ) );
	} else {
		$request->set_query_params( array( 'input' => $input ) );
	}
	$response = rest_do_request( $request );
	if ( 200 !== $response->get_status() ) {
		fwrite( STDERR, $name . ' failed: ' . wp_json_encode( $response->get_data() ) . "\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite
		exit( 1 );
	}

	return $response->get_data();
};

$markup = (string) file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
$a      = $run( 'import-template', array( 'markup' => $markup, 'title' => 'gallery A' ) );
$read = $run( 'get-template', array( 'id' => $a['id'] ) )['markup'];
$b    = $run( 'create-template', array( 'title' => 'gallery B', 'markup' => $read ) );
foreach ( array( array( $a, $out_a ), array( $b, $out_b ) ) as $pair ) {
	$pdf = $run( 'render-template', array( 'id' => $pair[0]['id'], 'format' => 'pdf' ) );
	file_put_contents( $pair[1], base64_decode( $pdf['pdf_base64'] ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents, WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
}
wp_delete_post( $a['id'], true );
wp_delete_post( $b['id'], true );
echo "ok\n";
