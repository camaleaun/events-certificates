<?php
/**
 * The names of the languages, in their own language, come from what the site already has: nothing is asked of WordPress.org.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Verify;

/**
 * Language names with no request to another server (the plugin review, Guideline 7).
 */
class LocaleNamesTest extends Test_Case {

	/**
	 * Requests made while a test runs.
	 *
	 * @var string[]
	 */
	private $requests = array();

	/**
	 * Records every HTTP request and answers it, so none leaves.
	 */
	protected function set_up() {
		parent::set_up();
		$this->requests = array();
		add_filter( 'pre_http_request', array( $this, 'record' ), 10, 3 );
	}

	/**
	 * Stops recording.
	 */
	protected function tear_down() {
		remove_filter( 'pre_http_request', array( $this, 'record' ), 10 );
		delete_site_transient( 'available_translations' );
		parent::tear_down();
	}

	/**
	 * Records a request.
	 *
	 * @param false|array<string, mixed> $pre  Short-circuit.
	 * @param array<string, mixed>       $args Arguments.
	 * @param string                     $url  Address.
	 * @return array<string, mixed>
	 */
	public function record( $pre, $args, $url ) {
		// Only what the plugin asks (core checks for updates on admin_init too, as it always does).
		// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_debug_backtrace -- to tell the plugin's requests from core's.
		foreach ( debug_backtrace( DEBUG_BACKTRACE_IGNORE_ARGS ) as $frame ) {
			if ( isset( $frame['file'] ) && false !== strpos( $frame['file'], '/events-certificates/includes/' ) ) {
				$this->requests[] = $url;
				break;
			}
		}

		return array(
			'headers'  => array(),
			'body'     => '',
			'response' => array(
				'code'    => 200,
				'message' => 'OK',
			),
			'cookies'  => array(),
		);
	}

	/**
	 * Nothing of the plugin asks another server: no language names fetched in the admin, and no code that could (the functions of
	 * WordPress that make a request are not called anywhere in the plugin's PHP).
	 */
	public function test_the_plugin_asks_no_server() {
		$this->assertFalse( has_action( 'admin_init', 'EventsCertificate\\Verify\\store_locale_names' ) );
		$this->assertFalse( function_exists( 'EventsCertificate\\Verify\\store_locale_names' ) );

		$root  = dirname( __DIR__, 2 );
		$found = array();
		$files = new \RecursiveIteratorIterator( new \RecursiveDirectoryIterator( $root . '/includes', \FilesystemIterator::SKIP_DOTS ) );
		foreach ( $files as $file ) {
			if ( 'php' !== $file->getExtension() || false !== strpos( $file->getPathname(), '/includes/third-party/' ) ) {
				continue;
			}
			$php = (string) file_get_contents( $file->getPathname() ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- the plugin's own code.
			if ( preg_match( '/\\b(wp_remote_\\w+|wp_safe_remote_\\w+|download_url|wp_get_available_translations|translations_api|wp_download_language_pack)\\s*\\(/', $php, $call ) ) {
				$found[] = basename( $file->getPathname() ) . ': ' . $call[1];
			}
		}
		$this->assertSame( array(), $found );
	}

	/**
	 * The name is the one WordPress already has (the list core keeps after it updates translations), else the PHP's own (Intl), else the code.
	 */
	public function test_a_language_is_named_from_local_data() {
		$this->assertSame( 'English (United States)', Verify\locale_name( 'en_US' ) );

		set_site_transient( 'available_translations', array( 'pt_BR' => array( 'native_name' => 'Português do Brasil' ) ), HOUR_IN_SECONDS );
		$this->assertSame( 'Português do Brasil', Verify\locale_name( 'pt_BR' ) );

		delete_site_transient( 'available_translations' );
		if ( class_exists( 'Locale' ) && \Locale::getDisplayName( 'pt_BR', 'pt_BR' ) ) {
			// Intl names it in its own language when the PHP has the data for it ("Português (Brasil)"), else in English.
			$this->assertStringStartsWith( 'Portugu', Verify\locale_name( 'pt_BR' ) );
		} else {
			$this->assertSame( 'pt_BR', Verify\locale_name( 'pt_BR' ) );
		}
		$this->assertSame( array(), $this->requests );
	}
}
