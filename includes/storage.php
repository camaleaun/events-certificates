<?php
/**
 * Where the plugin keeps files on the site: one folder named for it in the uploads folder, uploads/events-certificates/
 * (docs/decisions/0106). Never the plugin's own folder, wp-content or the core's folders.
 *
 * - tmp/          what an import is working on (private: denied to the web, files named by a keyed hash, read and written by PHP only);
 * - fonts/        the fonts an import brought (the browser loads them);
 * - share/        the share images of certificates (a cache);
 * - cache/fonts/  the PDF engine's font metrics (a cache).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Storage;

defined( 'ABSPATH' ) || exit;

/**
 * The plugin's folder in uploads.
 *
 * @return string Path, without the trailing slash.
 */
function base() {
	return untrailingslashit( wp_get_upload_dir()['basedir'] ) . '/events-certificates';
}

/**
 * A folder of the plugin's, made (with an empty index.php in it and in the plugin's folder, and the web denied in tmp/) when asked.
 *
 * @param string $sub    Folder inside the plugin's (tmp, fonts, share, cache/fonts).
 * @param bool   $create Make it if it is not there.
 * @return string Path, without the trailing slash.
 */
function dir( $sub, $create = true ) {
	$path = base() . '/' . trim( $sub, '/' );
	if ( $create && ! is_dir( $path ) ) {
		wp_mkdir_p( $path );
	}
	if ( $create ) {
		protect( base(), false );
		protect( $path, 'tmp' === strtok( trim( $sub, '/' ), '/' ) ); // phpcs:ignore WordPress.PHP.YodaConditions.NotYoda -- a comparison with a literal first already.
	}

	return $path;
}

/**
 * The address of a folder of the plugin's.
 *
 * @param string $sub Folder inside the plugin's.
 * @return string Address, without the trailing slash.
 */
function url( $sub ) {
	return untrailingslashit( wp_get_upload_dir()['baseurl'] ) . '/events-certificates/' . trim( $sub, '/' );
}

/**
 * Keeps a folder from being listed (an empty index.php) and, when private, from being read on the web (.htaccess; on other servers
 * the names of the files are what keeps them: a keyed hash no one can guess).
 *
 * @param string $path    Folder.
 * @param bool   $deny Whether the web is denied.
 */
function protect( $path, $deny ) {
	if ( ! is_dir( $path ) ) {
		return;
	}
	if ( ! file_exists( $path . '/index.php' ) ) {
		file_put_contents( $path . '/index.php', "<?php\n// Silence is golden.\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- an empty index in the plugin's uploads folder, as core writes them.
	}
	if ( $deny && ! file_exists( $path . '/.htaccess' ) ) {
		file_put_contents( $path . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- denies the web the plugin's private uploads folder.
	}
}

/**
 * A private file's name: a hash of its key with the site's secret, so the name gives nothing away and cannot be guessed.
 *
 * @param string $key What the file is for.
 * @return string
 */
function private_name( $key ) {
	return hash_hmac( 'sha256', (string) $key, wp_salt( 'auth' ) );
}
