<?php
/**
 * Draws a template of the site as a PDF through the `render-template` ability.
 *
 *   studio wp eval-file wp-content/plugins/events-certificates/bin/gallery-pdf.php <template id> <out.pdf>
 *
 * @package EventsCertificate
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

list( $id, $out ) = array_pad( array_slice( (array) ( $args ?? array() ), 0, 2 ), 2, '' ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
if ( (int) $id < 1 || '' === $out ) {
	fwrite( STDERR, "usage: eval-file bin/gallery-pdf.php <template id> <out.pdf>\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite
	exit( 1 );
}
wp_set_current_user( (int) get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) )[0] );
$request = new WP_REST_Request( 'GET', '/wp-abilities/v1/abilities/events-certificates/render-template/run' );
$request->set_query_params( array( 'input' => array( 'id' => (int) $id, 'format' => 'pdf' ) ) );
$response = rest_do_request( $request );
if ( 200 !== $response->get_status() ) {
	fwrite( STDERR, 'render-template failed: ' . wp_json_encode( $response->get_data() ) . "\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite
	exit( 1 );
}
file_put_contents( $out, base64_decode( $response->get_data()['pdf_base64'] ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents, WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
echo "ok\n";
