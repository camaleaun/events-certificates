<?php
/**
 * Which stylesheet and script files load.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Assets;

/**
 * The built files load minified, except with SCRIPT_DEBUG or on a local environment.
 */
class AssetsTest extends Test_Case {

	/**
	 * Production loads .min files with the plugin's version.
	 */
	public function test_production_loads_min_files() {
		$this->assertSame(
			array(
				'suffix'  => '.min',
				'version' => 'plugin',
			),
			Assets\choose( false, false )
		);
	}

	/**
	 * SCRIPT_DEBUG loads the readable files; a local site also versions them by file time.
	 */
	public function test_debug_and_local_load_readable_files() {
		$this->assertSame( '', Assets\choose( true, false )['suffix'] );
		$this->assertSame( 'plugin', Assets\choose( true, false )['version'] );
		$this->assertSame( '', Assets\choose( false, true )['suffix'] );
		$this->assertSame( 'mtime', Assets\choose( false, true )['version'] );
	}

	/**
	 * A built entry has an address under assets/css or assets/js and a version.
	 */
	public function test_src_points_to_the_built_file() {
		if ( ! is_readable( dirname( __DIR__, 2 ) . '/assets/css/quick-generator.css' ) ) {
			$this->markTestSkipped( 'The assets are not built (npm run build).' );
		}
		$style  = Assets\src( 'quick-generator', 'css' );
		$script = Assets\src( 'quick-generator', 'js' );

		$this->assertMatchesRegularExpression( '#/assets/css/quick-generator(\.min)?\.css$#', $style['url'] );
		$this->assertMatchesRegularExpression( '#/assets/js/quick-generator(\.min)?\.js$#', $script['url'] );
		$this->assertNotSame( '', $style['version'] );
	}

	/**
	 * The page wp-build generates requires the boot asset file that bin/postbuild.mjs writes; it must load
	 * (a function it calls was once deleted as dead code and the template editor fataled).
	 */
	public function test_the_generated_boot_asset_loads() {
		$file = dirname( __DIR__, 2 ) . '/build/modules/boot/index.min.asset.php';
		if ( ! is_file( $file ) ) {
			$this->markTestSkipped( 'The editor is not built.' );
		}
		$asset = require $file;

		$this->assertIsArray( $asset );
		$this->assertArrayHasKey( 'dependencies', $asset );
		$this->assertArrayHasKey( 'version', $asset );
	}

	/**
	 * A text written into CSS (a url() of a font, a content: string) is a double-quoted CSS string: a quote, a backslash, a new line or
	 * an angle bracket cannot end the string or the <style> it is in (the plugin review asked for the font URLs).
	 */
	public function test_a_css_string_cannot_end_itself_or_the_style() {
		$this->assertSame( '"https://example.org/a.ttf?a=1&b=2"', Assets\css_string( 'https://example.org/a.ttf?a=1&b=2' ), 'An address stays as it is; & is not &#038;.' );
		$this->assertSame( '"a\\"b\\\\c\\a d\\3c /style\\3e "', Assets\css_string( "a\"b\\c\nd</style>" ) );
		$this->assertSame( "\"it's\"", Assets\css_string( "it's" ), 'A single quote is fine inside double quotes.' );
	}

	/**
	 * The generated pages print their JSON with wp_json_encode() and its default flags (bin/postbuild.mjs): no JSON_UNESCAPED_SLASHES
	 * (the plugin review flagged it in build/pages/evcert-editor/page-wp-admin.php).
	 */
	public function test_the_generated_pages_encode_json_with_the_default_flags() {
		$dir = dirname( __DIR__, 2 ) . '/build/pages';
		if ( ! is_dir( $dir ) ) {
			$this->markTestSkipped( 'The editor is not built.' );
		}
		$files = new \RecursiveIteratorIterator( new \RecursiveDirectoryIterator( $dir, \FilesystemIterator::SKIP_DOTS ) );
		foreach ( $files as $file ) {
			if ( 'php' !== $file->getExtension() ) {
				continue;
			}
			$php = (string) file_get_contents( $file->getPathname() ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a built file.
			$this->assertStringNotContainsString( 'JSON_UNESCAPED_SLASHES', $php, $file->getPathname() );
			$this->assertStringNotContainsString( 'JSON_HEX_TAG', $php, $file->getPathname() );
		}
	}
}
