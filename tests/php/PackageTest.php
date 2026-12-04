<?php
/**
 * What the release zip carries: no hidden file (Plugin Check reports one as an error, and no option skips it).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

/**
 * The zip has no hidden file (docs/decisions/0107).
 */
class PackageTest extends Test_Case {

	/**
	 * Every hidden file or folder of the repository stays out of the zip (export-ignore in .gitattributes), and bin/package.sh
	 * writes none and stops when one is there.
	 */
	public function test_no_hidden_file_ships() {
		$root  = dirname( __DIR__, 2 );
		$files = array_filter( explode( "\n", (string) shell_exec( 'git -C ' . escapeshellarg( $root ) . ' ls-files 2>/dev/null' ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.system_calls_shell_exec
		if ( ! $files ) {
			$this->markTestSkipped( 'Not a git checkout.' );
		}
		$hidden = array();
		foreach ( $files as $file ) {
			$parts = explode( '/', $file );
			foreach ( $parts as $i => $part ) {
				if ( '.' === substr( $part, 0, 1 ) ) {
					$hidden[ implode( '/', array_slice( $parts, 0, $i + 1 ) ) ] = true;
					break;
				}
			}
		}
		foreach ( array_keys( $hidden ) as $path ) {
			// The path or a folder above it is export-ignored (a folder's attribute covers what is in it).
			$ignored = false;
			$parts   = explode( '/', $path );
			$depth   = count( $parts );
			for ( $i = 1; $i <= $depth && ! $ignored; $i++ ) {
				$attr    = trim( (string) shell_exec( 'git -C ' . escapeshellarg( $root ) . ' check-attr export-ignore -- ' . escapeshellarg( implode( '/', array_slice( $parts, 0, $i ) ) ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.system_calls_shell_exec
				$ignored = ': set' === substr( $attr, -5 );
			}
			$this->assertTrue( $ignored, "$path is export-ignored" );
		}
		$package = (string) file_get_contents( $root . '/bin/package.sh' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$this->assertStringNotContainsString( '.pcpignore', $package );
		$this->assertStringContainsString( "-name '.*'", $package, 'The zip is checked for hidden files.' );
	}
}
