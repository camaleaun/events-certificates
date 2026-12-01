<?php
/**
 * The command palette on the plugin's own screens (docs/decisions/0064): where it loads and what it is given.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\AdminCommands;
use EventsCertificate\Designs;

/**
 * Admin commands tests.
 */
class AdminCommandsTest extends Test_Case {

	/**
	 * It loads on the plugin's screens, but not where a screen has its own commands (the editor and the two generators).
	 */
	public function test_where_it_loads() {
		foreach ( array( 'evcert-certificate', 'evcert-options', 'evcert-event', 'evcert-people', 'evcert-export', 'evcert-import', 'evcert-template' ) as $page ) {
			$this->assertTrue( AdminCommands\loads_on( $page, array() ), $page );
		}
		$this->assertFalse( AdminCommands\loads_on( 'evcert-template', array( 'template' => '5' ) ), 'The editor has its own commands.' );
		$this->assertFalse( AdminCommands\loads_on( 'evcert-quick-generator', array() ) );
		$this->assertFalse( AdminCommands\loads_on( 'evcert-generator', array() ) );
		$this->assertFalse( AdminCommands\loads_on( 'options-general', array() ), 'Not a screen of the plugin.' );
		$this->assertFalse( AdminCommands\loads_on( '', array() ) );
	}

	/**
	 * What the script is given: where to go, the tabs of the settings and the templates.
	 */
	public function test_config() {
		wp_set_current_user( 1 );
		$config = AdminCommands\config();
		$this->assertNotEmpty( $config['urls']['certificates'] );
		$this->assertNotEmpty( $config['urls']['templates'] );
		$this->assertStringContainsString( 'evcert_do=new', $config['urls']['newTemplate'] );
		$this->assertStringContainsString( '_wpnonce=', $config['urls']['newTemplate'] );
		$this->assertNotEmpty( $config['urls']['settings'] );
		$slugs = wp_list_pluck( $config['tabs'], 'slug' );
		$this->assertContains( 'tools', $slugs );
		$this->assertStringContainsString( 'tab=tools', array_column( $config['tabs'], 'url', 'slug' )['tools'] );
		$ids = wp_list_pluck( $config['templates'], 'id' );
		$this->assertContains( Designs\site_design_id(), $ids );
		$row = array_column( $config['templates'], null, 'id' )[ Designs\site_design_id() ];
		$this->assertStringContainsString( 'template=' . Designs\site_design_id(), $row['url'] );
		$this->assertNotSame( '', $row['title'] );
	}
}
