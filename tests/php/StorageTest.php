<?php
/**
 * The plugin's files on the site live in one folder named for it, in the uploads folder: uploads/events-certificates/.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Storage;

/**
 * Where the plugin writes (the plugin review: never its own folder, wp-content or the core's folders; a folder with the
 * plugin's slug in uploads, protected when what is in it is private).
 */
class StorageTest extends Test_Case {

	/**
	 * Every folder is under uploads/events-certificates, made when asked for, with an empty index.php; only tmp/ is denied to the web.
	 */
	public function test_the_folders_are_under_uploads_events_certificates() {
		$base = wp_get_upload_dir()['basedir'] . '/events-certificates';
		$this->assertSame( $base, Storage\base() );

		$tmp = Storage\dir( 'tmp', true );
		$this->assertSame( $base . '/tmp', $tmp );
		$this->assertDirectoryExists( $tmp );
		$this->assertFileExists( $tmp . '/index.php' );
		$this->assertStringContainsString( 'Require all denied', (string) file_get_contents( $tmp . '/.htaccess' ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file of the test.
		$this->assertFileExists( $base . '/index.php' );

		$fonts = Storage\dir( 'fonts', true );
		$this->assertFileExists( $fonts . '/index.php' );
		$this->assertFileDoesNotExist( $fonts . '/.htaccess', 'The browser loads the fonts.' );
		$this->assertSame( wp_get_upload_dir()['baseurl'] . '/events-certificates/fonts', Storage\url( 'fonts' ) );

		$this->assertSame( $base . '/cache/fonts', Storage\dir( 'cache/fonts', false ) );
	}

	/**
	 * Uninstalling always removes the temporary files and the caches; the fonts an import brought go only with "delete all data".
	 */
	public function test_uninstall_removes_the_plugin_files() {
		require_once dirname( __DIR__, 2 ) . '/includes/uninstall-site.php';
		$base = Storage\base();
		foreach ( array( 'tmp', 'share', 'cache/fonts', 'fonts' ) as $sub ) {
			file_put_contents( Storage\dir( $sub ) . '/evcert-test.txt', 'x' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- a file of the test.
		}

		evcert_uninstall_files( false );
		$this->assertDirectoryDoesNotExist( $base . '/tmp' );
		$this->assertDirectoryDoesNotExist( $base . '/share' );
		$this->assertDirectoryDoesNotExist( $base . '/cache' );
		$this->assertFileExists( $base . '/fonts/evcert-test.txt', 'Imported fonts stay unless all data is deleted.' );

		update_option( 'evcert_fonts', array( array( 'family' => 'X' ) ), false );
		evcert_uninstall_files( true );
		$this->assertDirectoryDoesNotExist( $base );
		$this->assertFalse( get_option( 'evcert_fonts' ) );
	}
}
