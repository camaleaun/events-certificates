<?php
/**
 * The abilities that let an agent work with the templates (certificate designs).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Designs;

/**
 * Template abilities.
 */
class TemplateAbilitiesTest extends Test_Case {

	/**
	 * The user before the test.
	 *
	 * @var int
	 */
	private $user = 0;

	/**
	 * As an administrator.
	 */
	protected function set_up() {
		parent::set_up();
		if ( ! function_exists( 'wp_get_ability' ) ) {
			$this->markTestSkipped( 'No Abilities API.' );
		}
		$this->user = get_current_user_id();
		wp_set_current_user(
			(int) get_users(
				array(
					'role'   => 'administrator',
					'number' => 1,
					'fields' => 'ID',
				)
			)[0]
		);
	}

	/**
	 * Back to who it was.
	 */
	protected function tear_down() {
		wp_set_current_user( $this->user );
		parent::tear_down();
	}

	/**
	 * Runs an ability through REST, with the method its annotations ask for.
	 *
	 * @param string     $name  Ability.
	 * @param array|null $input Input.
	 * @return \WP_REST_Response
	 */
	private function run_ability( $name, $input = null ) {
		$annotations = wp_get_ability( $name )->get_meta()['annotations'];
		$method      = $annotations['readonly'] ? 'GET' : ( $annotations['destructive'] ? 'DELETE' : 'POST' );
		$request     = new \WP_REST_Request( $method, '/wp-abilities/v1/abilities/' . $name . '/run' );
		if ( null !== $input ) {
			if ( 'POST' === $method ) {
				$request->set_header( 'content-type', 'application/json' );
				$request->set_body( wp_json_encode( array( 'input' => $input ) ) );
			} else {
				$request->set_query_params( array( 'input' => $input ) );
			}
		}

		return rest_do_request( $request );
	}

	/**
	 * What Quick Edit and a drag do in the list, an agent does too: the slug through update-template, a place through move-template.
	 */
	public function test_slug_and_place() {
		$a   = $this->run_ability(
			'events-certificates/create-template',
			array(
				'title' => 'Slug A',
				'start' => 'blank',
			)
		)->get_data()['id'];
		$b   = $this->run_ability(
			'events-certificates/create-template',
			array(
				'title' => 'Slug B',
				'start' => 'blank',
			)
		)->get_data()['id'];
		$row = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'   => $b,
				'slug' => 'My Own Slug',
			)
		)->get_data();
		$this->assertSame( 'my-own-slug', $row['template']['slug'] ?? $row['slug'] ?? '' );
		$this->assertSame( 'my-own-slug', get_post_field( 'post_name', $b ) );
		$this->run_ability(
			'events-certificates/move-template',
			array(
				'id'    => $b,
				'after' => 0,
			)
		);
		$order = array_map( 'intval', wp_list_pluck( Designs\templates(), 'ID' ) );
		$this->assertSame( $b, $order[0], 'After 0 is the first place.' );
		$this->run_ability(
			'events-certificates/move-template',
			array(
				'id'    => $b,
				'after' => $a,
			)
		);
		$order = array_map( 'intval', wp_list_pluck( Designs\templates(), 'ID' ) );
		$this->assertSame( $a + 0, $order[ array_search( $b, $order, true ) - 1 ] );
		wp_delete_post( $a, true );
		wp_delete_post( $b, true );
	}

	/**
	 * An agent changes a part of a template by the id of an element, without sending the whole design: all or nothing, with a dry run, and
	 * the same guards as update-template.
	 */
	public function test_patch_template() {
		$design             = Designs\blank();
		$design['elements'] = array(
			array(
				'id'   => 'a',
				'type' => 'rect',
				'x'    => 1,
				'y'    => 2,
				'w'    => 10,
				'h'    => 10,
			),
			array(
				'id'   => 'b',
				'type' => 'rect',
				'x'    => 20,
				'y'    => 2,
				'w'    => 10,
				'h'    => 10,
			),
		);
		$id                 = (int) wp_insert_post(
			array(
				'post_type'    => Designs\POST_TYPE,
				'post_status'  => 'publish',
				'post_title'   => 'Patched',
				'post_content' => wp_slash( Designs\content( $design ) ),
			)
		);
		$before             = get_post( $id )->post_content;

		$dry = $this->run_ability(
			'events-certificates/patch-template',
			array(
				'id'      => $id,
				'ops'     => array(
					array(
						'op'    => 'set',
						'id'    => 'a',
						'attrs' => array( 'x' => 50 ),
					),
				),
				'dry_run' => true,
			)
		)->get_data();
		$this->assertFalse( $dry['saved'] );
		$this->assertSame( $before, get_post( $id )->post_content, 'A dry run writes nothing.' );
		$this->assertStringContainsString( '"inline":{"start":"50px"', $dry['markup'] );

		$done = $this->run_ability(
			'events-certificates/patch-template',
			array(
				'id'  => $id,
				'ops' => array(
					array(
						'op'    => 'set',
						'id'    => 'a',
						'attrs' => array( 'x' => 50 ),
					),
					array(
						'op' => 'remove',
						'id' => 'b',
					),
					array(
						'op'      => 'insert',
						'element' => array(
							'id'   => 'c',
							'type' => 'ellipse',
							'x'    => 5,
							'y'    => 5,
							'w'    => 4,
							'h'    => 4,
						),
					),
				),
			)
		);
		$this->assertSame( 200, $done->get_status() );
		$this->assertTrue( $done->get_data()['saved'] );
		$kept = Designs\get( $id );
		$this->assertSame( array( 'a', 'c' ), array_column( $kept['elements'], 'id' ) );
		$this->assertEquals( 50, $kept['elements'][0]['x'] );

		// One operation that cannot be done: nothing is written, and the error says which and why.
		$content = get_post( $id )->post_content;
		$bad     = $this->run_ability(
			'events-certificates/patch-template',
			array(
				'id'  => $id,
				'ops' => array(
					array(
						'op'    => 'set',
						'id'    => 'a',
						'attrs' => array( 'x' => 1 ),
					),
					array(
						'op' => 'remove',
						'id' => 'nope',
					),
				),
			)
		);
		$this->assertSame( 400, $bad->get_status() );
		$this->assertSame( 'evcert_patch_failed', $bad->as_error()->get_error_code() );
		$this->assertSame( 1, $bad->as_error()->get_error_data()['op'] );
		$this->assertSame( 'unknown_id', $bad->as_error()->get_error_data()['code'] );
		$this->assertSame( $content, get_post( $id )->post_content );

		// Changed since it was read: 409.
		$late = $this->run_ability(
			'events-certificates/patch-template',
			array(
				'id'          => $id,
				'if_modified' => '2000-01-01T00:00:00+00:00',
				'ops'         => array(
					array(
						'op' => 'remove',
						'id' => 'a',
					),
				),
			)
		);
		$this->assertSame( 409, $late->get_status() );
		wp_delete_post( $id, true );
	}

	/**
	 * An agent starts from the schema: what a design is, and what it may point at (fields, fonts, roles, languages, limits).
	 */
	public function test_the_design_schema() {
		$this->assertNotNull( wp_get_ability( 'events-certificates/get-design-schema' ), 'The ability exists in every mode.' );
		$response = $this->run_ability( 'events-certificates/get-design-schema' );
		$this->assertSame( 200, $response->get_status() );
		$out = $response->get_data();

		$this->assertSame( Designs\field_keys(), $out['fields'] );
		$this->assertSame( array_keys( Designs\role_labels() ), array_keys( $out['roles'] ) );
		$this->assertSame( \EventsCertificate\Verify\locales()[0], $out['siteLocale'] );
		$this->assertSame( 300, $out['limits']['elements'] );
		$this->assertSame( 3, $out['limits']['depth'] );
		$this->assertNotEmpty( $out['fonts'] );
		$this->assertArrayHasKey( 'value', $out['fonts'][0] );
		$this->assertStringContainsString( 'block-markup', $out['markup']['docs'] );
	}

	/**
	 * Without the capability nothing is given.
	 */
	public function test_the_design_schema_needs_the_capability() {
		wp_set_current_user( 0 );
		$this->assertGreaterThanOrEqual( 401, $this->run_ability( 'events-certificates/get-design-schema' )->get_status() );
	}

	/**
	 * The list: every template with what the Templates screen shows (roles, default, Quick, certificates, where to edit it).
	 */
	public function test_get_templates() {
		$default = Designs\site_design_id();
		$other   = wp_insert_post(
			array(
				'post_type'    => Designs\POST_TYPE,
				'post_status'  => 'publish',
				'post_title'   => 'Volunteers',
				'post_content' => Designs\content( Designs\basic() ),
			)
		);
		update_post_meta( $other, Designs\ROLES_META, array( 'volunteer' ) );

		$out = $this->run_ability( 'events-certificates/get-templates' )->get_data();
		$ids = wp_list_pluck( $out['templates'], 'id' );
		$this->assertContains( $default, $ids );
		$this->assertContains( $other, $ids );
		$rows = array_column( $out['templates'], null, 'id' );
		$this->assertTrue( $rows[ $default ]['is_default'] );
		$this->assertFalse( $rows[ $other ]['is_default'] );
		$this->assertSame( 'Volunteers', $rows[ $other ]['title'] );
		$this->assertSame( array( 'volunteer' ), $rows[ $other ]['roles'] );
		$this->assertStringContainsString( 'template=' . $other, $rows[ $other ]['edit_url'] );
		$this->assertIsInt( $rows[ $other ]['certificates'] );
		$this->assertFalse( $rows[ $other ]['trashed'] );

		wp_trash_post( $other );
		$this->assertNotContains( $other, wp_list_pluck( $this->run_ability( 'events-certificates/get-templates' )->get_data()['templates'], 'id' ), 'The Trash is not listed.' );
		$trashed = $this->run_ability( 'events-certificates/get-templates', array( 'include_trashed' => true ) )->get_data()['templates'];
		$this->assertTrue( array_column( $trashed, null, 'id' )[ $other ]['trashed'] );
		wp_delete_post( $other, true );
	}

	/**
	 * One template whole, as block markup: the form it is kept in and the file Export writes.
	 */
	public function test_get_template() {
		$id  = Designs\site_design_id();
		$out = $this->run_ability( 'events-certificates/get-template', array( 'id' => $id ) )->get_data();
		$this->assertSame( $id, $out['id'] );
		$this->assertTrue( $out['is_default'] );
		$this->assertStringStartsWith( '<!-- wp:events-certificates/certificate ', $out['markup'] );
		$this->assertArrayNotHasKey( 'design', $out );
		$this->assertNotEmpty( Designs\decode( $out['markup'] )['elements'] );

		$missing = $this->run_ability( 'events-certificates/get-template', array( 'id' => 999999 ) );
		$this->assertSame( 404, $missing->get_status() );
		$post = wp_insert_post( array( 'post_title' => 'A page' ) );
		$this->assertSame( 404, $this->run_ability( 'events-certificates/get-template', array( 'id' => $post ) )->get_status(), 'Only a template.' );
		wp_delete_post( $post, true );
	}
	/**
	 * A small design an agent could write, as block markup, with what a save drops: an attribute that is not allowed, a block that is not ours and a picture outside the uploads.
	 *
	 * @return string
	 */
	private function sketch() {
		$markup = Designs\content(
			array(
				'page'     => array(
					'w' => 400,
					'h' => 300,
				),
				'colors'   => array(
					'ink' => array(
						'name'  => 'Ink',
						'light' => '#112233',
					),
				),
				'elements' => array(
					array(
						'id'    => 't1',
						'type'  => 'text',
						'x'     => 10,
						'y'     => 20,
						'w'     => 200,
						'runs'  => array( array( 'field' => 'name' ) ),
						'font'  => 'Sans-serif',
						'color' => '$ink',
					),
					array(
						'id'   => 'i1',
						'type' => 'image',
						'x'    => 0,
						'y'    => 0,
						'w'    => 10,
						'h'    => 10,
						'src'  => '',
					),
				),
			)
		);
		$markup = str_replace( '"anchor":"t1",', '"anchor":"t1","bogus":1,', $markup );
		$markup = str_replace( '"url":""', '"url":"https://evil.example/a.png"', $markup );

		return str_replace( '<!-- /wp:events-certificates/certificate -->', "<!-- wp:events-certificates/certificate-hologram {\"anchor\":\"x1\"} /-->\n<!-- /wp:events-certificates/certificate -->", $markup );
	}

	/**
	 * Validating says what a write would keep, and what it would drop and why.
	 */
	public function test_validate_design() {
		$out = $this->run_ability( 'events-certificates/validate-design', array( 'markup' => $this->sketch() ) )->get_data();
		$this->assertTrue( $out['valid'] );
		$this->assertSame( array(), $out['errors'] );
		$kept = Designs\decode( $out['markup'] );
		$this->assertContains( 't1', wp_list_pluck( $kept['elements'], 'id' ) );
		$this->assertArrayNotHasKey( 'bogus', array_column( $kept['elements'], null, 'id' )['t1'], 'An attribute that is not allowed is dropped.' );
		$this->assertStringNotContainsString( 'hologram', $out['markup'], 'A block that is not ours is dropped.' );
		$this->assertSame( 1, $out['removed']['pictures'], 'A picture that is not in the uploads.' );
		$paths = wp_list_pluck( $out['differences'], 'path' );
		$this->assertContains( '/elements/t1/bogus', $paths );
		$this->assertContains( '/elements/i1/src', $paths );

		$bad = $this->run_ability( 'events-certificates/validate-design', array( 'markup' => 'not markup' ) )->get_data();
		$this->assertFalse( $bad['valid'] );
		$this->assertNotEmpty( $bad['errors'] );

		$markup = $this->run_ability( 'events-certificates/get-template', array( 'id' => Designs\site_design_id() ) )->get_data()['markup'];
		$again  = $this->run_ability( 'events-certificates/validate-design', array( 'markup' => $markup ) )->get_data();
		$this->assertTrue( $again['valid'], 'The markup of a template is a design.' );
		$this->assertSame( $markup, $again['markup'], 'A template is kept as it is: nothing changes.' );

		$neither = $this->run_ability( 'events-certificates/validate-design', array() );
		$this->assertSame( 400, $neither->get_status() );
	}
	/**
	 * Updating a template writes it cleaned, with the same cleaner as the editor; a dry run writes nothing; a conflict or a design that is not one writes nothing either.
	 */
	public function test_update_template() {
		$id     = wp_insert_post(
			array(
				'post_type'    => Designs\POST_TYPE,
				'post_status'  => 'publish',
				'post_title'   => 'Draft',
				'post_content' => Designs\content( Designs\basic() ),
			)
		);
		$before = get_post( $id )->post_content;

		$dry = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'      => $id,
				'markup'  => $this->sketch(),
				'dry_run' => true,
			)
		)->get_data();
		$this->assertFalse( $dry['saved'] );
		$this->assertSame( $before, get_post( $id )->post_content, 'A dry run writes nothing.' );

		$done = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'     => $id,
				'title'  => 'Volunteers',
				'roles'  => array( 'volunteer' ),
				'markup' => $this->sketch(),
			)
		);
		$this->assertSame( 200, $done->get_status() );
		$out = $done->get_data();
		$this->assertTrue( $out['saved'] );
		$this->assertSame( 'Volunteers', get_post( $id )->post_title );
		$this->assertSame( array( 'volunteer' ), Designs\roles( $id ) );
		$this->assertContains( '/elements/t1/bogus', wp_list_pluck( $out['differences'], 'path' ) );
		$read  = $this->run_ability( 'events-certificates/get-template', array( 'id' => $id ) )->get_data();
		$model = Designs\decode( $read['markup'] );
		$ids   = wp_list_pluck( $model['elements'], 'id' );
		// An unknown type goes; a picture outside the uploads stays as a place with no address.
		$this->assertSame( array( 't1', 'i1' ), array_values( array_intersect( $ids, array( 't1', 'x1', 'i1' ) ) ) );
		$this->assertSame( '', array_column( $model['elements'], null, 'id' )['i1']['src'] ?? '' );

		$stale = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'          => $id,
				'title'       => 'Late',
				'if_modified' => '2000-01-01T00:00:00+00:00',
			)
		);
		$this->assertSame( 409, $stale->get_status(), 'The template changed since it was read.' );
		$this->assertSame( 'Volunteers', get_post( $id )->post_title );
		$fresh = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'          => $id,
				'title'       => 'On time',
				'if_modified' => $out['modified'],
			)
		);
		$this->assertSame( 200, $fresh->get_status() );

		$kept = get_post( $id )->post_content;
		$none = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'     => $id,
				'markup' => 'nope',
			)
		);
		$this->assertSame( 400, $none->get_status(), 'A design that is not one is refused.' );
		$this->assertSame( $kept, get_post( $id )->post_content );

		$from_markup = $this->run_ability(
			'events-certificates/update-template',
			array(
				'id'     => $id,
				'markup' => $before,
			)
		);
		$this->assertSame( 200, $from_markup->get_status() );
		$this->assertContains( 'title', wp_list_pluck( Designs\decode( $this->run_ability( 'events-certificates/get-template', array( 'id' => $id ) )->get_data()['markup'] )['elements'], 'id' ) );

		$this->assertSame(
			404,
			$this->run_ability(
				'events-certificates/update-template',
				array(
					'id'    => 999999,
					'title' => 'x',
				)
			)->get_status()
		);
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/update-template',
				array(
					'id'    => $id,
					'roles' => array( 'wizard' ),
				)
			)->get_status(),
			'Only the roles that exist.'
		);
		wp_delete_post( $id, true );
	}

	/**
	 * A design with one text that says the person's name, in two languages.
	 *
	 * @return array<string, mixed>
	 */
	private function nameplate() {
		return Designs\content(
			array(
				'page'     => array(
					'w' => 400,
					'h' => 300,
				),
				'sample'   => array( 'name' => 'Test Person' ),
				'elements' => array(
					array(
						'id'       => 'who',
						'type'     => 'text',
						'x'        => 10,
						'y'        => 20,
						'w'        => 300,
						'runs'     => array( array( 'field' => 'name' ) ),
						'variants' => array( 'pt_BR' => array( array( 'text' => 'Olá, ' ), array( 'field' => 'name' ) ) ),
						'font'     => 'Sans-serif',
						'color'    => '#000000',
					),
				),
				'back'     => array(
					'elements' => array(
						array(
							'id'    => 'decl',
							'type'  => 'text',
							'x'     => 10,
							'y'     => 20,
							'w'     => 300,
							'runs'  => array( array( 'text' => 'Declaration page' ) ),
							'font'  => 'Sans-serif',
							'color' => '#000000',
						),
					),
				),
			)
		);
	}

	/**
	 * An agent sees a template: the HTML a certificate is drawn as, in a language and a side, with the preview data, and the PDF; PNG when the host can.
	 */
	public function test_render_template() {
		add_filter(
			'evcert_installed_languages',
			static function () {
				return array( 'pt_BR' );
			}
		);
		$only = static function () {
			return array( 'languages' => array( 'pt_BR' ) ) + \EventsCertificate\Settings\defaults();
		};
		add_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, $only, 2 );

		$html = $this->run_ability( 'events-certificates/render-template', array( 'markup' => $this->nameplate() ) );
		$this->assertSame( 200, $html->get_status() );
		$out = $html->get_data();
		$this->assertSame( 'html', $out['format'] );
		$this->assertStringContainsString( 'Test Person', $out['html'], 'The preview data of the design.' );
		$this->assertStringNotContainsString( 'Olá', $out['html'], 'The site language shows the text itself.' );
		$this->assertEquals( 400, $out['page']['w'] );

		$pt = $this->run_ability(
			'events-certificates/render-template',
			array(
				'markup' => $this->nameplate(),
				'locale' => 'pt_BR',
			)
		)->get_data();
		// WordPress switches only to a language that is installed: where Portuguese is not (a CI image), the text stays the site's.
		if ( in_array( 'pt_BR', get_available_languages(), true ) ) {
			$this->assertStringContainsString( 'Olá', $pt['html'], 'A language shows its variant.' );
		}

		$back = $this->run_ability(
			'events-certificates/render-template',
			array(
				'markup' => $this->nameplate(),
				'side'   => 'back',
			)
		)->get_data();
		$this->assertStringContainsString( 'Declaration page', $back['html'] );
		$this->assertStringNotContainsString( 'Test Person', $back['html'] );

		$pdf = $this->run_ability(
			'events-certificates/render-template',
			array(
				'markup' => $this->nameplate(),
				'format' => 'pdf',
			)
		)->get_data();
		$this->assertSame( 'pdf', $pdf['format'] );
		$this->assertStringStartsWith( '%PDF', (string) base64_decode( $pdf['pdf_base64'] ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- reading what the ability gave.

		$png = $this->run_ability(
			'events-certificates/render-template',
			array(
				'markup' => $this->nameplate(),
				'format' => 'png',
			)
		);
		if ( 200 === $png->get_status() ) {
			$this->assertStringStartsWith( "\x89PNG", (string) base64_decode( $png->get_data()['png_base64'] ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- reading what the ability gave.
		} else {
			$this->assertSame( 'evcert_png_unavailable', $png->get_data()['code'], 'No Imagick with Ghostscript: say so, and point to the PDF.' );
		}

		$by_id = $this->run_ability( 'events-certificates/render-template', array( 'id' => Designs\site_design_id() ) )->get_data();
		$this->assertNotSame( '', $by_id['html'], 'A template by its ID.' );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/render-template', array( 'markup' => 'nope' ) )->get_status(), 'A design that is not one.' );
		$this->assertSame( 404, $this->run_ability( 'events-certificates/render-template', array( 'id' => 999999 ) )->get_status() );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/render-template', array() )->get_status(), 'Needs a template or a design.' );
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/render-template',
				array(
					'markup' => $this->nameplate(),
					'locale' => 'xx_XX',
				)
			)->get_status(),
			'A language the site does not offer.'
		);

		remove_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, $only, 2 );
		remove_all_filters( 'evcert_installed_languages' );
	}

	/**
	 * Making a template: from the Basic design, from a blank one, as a copy, or from a design the agent brings; then it can be told where it applies.
	 */
	public function test_create_template() {
		$basic = $this->run_ability(
			'events-certificates/create-template',
			array(
				'title' => 'From Basic',
				'start' => 'basic',
			)
		);
		$this->assertSame( 200, $basic->get_status() );
		$basic_out = $basic->get_data();
		$this->assertSame( 'From Basic', $basic_out['title'] );
		$this->assertNotEmpty( Designs\decode( $basic_out['markup'] )['elements'] );
		$this->assertFalse( $basic_out['is_default'] );

		$blank = $this->run_ability(
			'events-certificates/create-template',
			array(
				'start' => 'blank',
				'roles' => array( 'sponsor' ),
			)
		)->get_data();
		$this->assertSame( array(), Designs\decode( $blank['markup'] )['elements'] );
		$this->assertSame( array( 'sponsor' ), $blank['roles'] );

		$copy = $this->run_ability(
			'events-certificates/create-template',
			array(
				'start'   => 'copy',
				'copy_of' => $basic_out['id'],
				'title'   => 'The copy',
			)
		)->get_data();
		$this->assertSame( wp_list_pluck( Designs\decode( $basic_out['markup'] )['elements'], 'id' ), wp_list_pluck( Designs\decode( $copy['markup'] )['elements'], 'id' ) );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/create-template', array( 'start' => 'copy' ) )->get_status(), 'A copy needs copy_of.' );

		$own = $this->run_ability(
			'events-certificates/create-template',
			array(
				'title'  => 'Mine',
				'markup' => $this->sketch(),
			)
		)->get_data();
		$this->assertContains( 't1', wp_list_pluck( Designs\decode( $own['markup'] )['elements'], 'id' ), 'A design the agent brings.' );
		$this->assertNotEmpty( $own['differences'], 'What was dropped is reported.' );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/create-template', array( 'markup' => 'nope' ) )->get_status() );

		foreach ( array( $basic_out['id'], $blank['id'], $copy['id'], $own['id'] ) as $id ) {
			wp_delete_post( $id, true );
		}
	}

	/**
	 * The default one and the Quick generator's, the order, the Trash and the starters.
	 */
	public function test_template_lifecycle() {
		$default = Designs\site_design_id();
		$quick   = Designs\quick_design_id();
		$a       = $this->run_ability(
			'events-certificates/create-template',
			array(
				'title' => 'A',
				'start' => 'blank',
			)
		)->get_data()['id'];
		$b       = $this->run_ability(
			'events-certificates/create-template',
			array(
				'title' => 'B',
				'start' => 'blank',
			)
		)->get_data()['id'];

		$order = static function () {
			return wp_list_pluck( Designs\templates(), 'ID' );
		};
		$at    = array_search( $b, $order(), true );
		$this->run_ability(
			'events-certificates/move-template',
			array(
				'id'        => $b,
				'direction' => 'up',
			)
		);
		$this->assertSame( $at - 1, array_search( $b, $order(), true ), 'Up one place.' );

		$this->run_ability(
			'events-certificates/set-template-use',
			array(
				'id'  => $a,
				'use' => 'quick-generator',
			)
		);
		$this->assertSame( $a, Designs\quick_design_id() );
		$this->run_ability(
			'events-certificates/set-template-use',
			array(
				'id'  => $a,
				'use' => 'everyone',
			)
		);
		$this->assertSame( $a, Designs\site_design_id() );
		$this->assertSame( array(), Designs\roles( $a ), 'The default applies to everyone left.' );

		$this->assertSame( 400, $this->run_ability( 'events-certificates/trash-template', array( 'id' => $a ) )->get_status(), 'The default stays.' );
		$this->assertSame( 200, $this->run_ability( 'events-certificates/trash-template', array( 'id' => $b ) )->get_status() );
		$this->assertSame( 'trash', get_post_status( $b ) );
		$this->assertSame( 200, $this->run_ability( 'events-certificates/restore-template', array( 'id' => $b ) )->get_status() );
		$this->assertSame( 'publish', get_post_status( $b ) );

		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/delete-template',
				array(
					'id'      => $b,
					'confirm' => true,
				)
			)->get_status(),
			'Only a template in the Trash is deleted.'
		);
		$this->run_ability( 'events-certificates/trash-template', array( 'id' => $b ) );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/delete-template', array( 'id' => $b ) )->get_status(), 'It asks for confirm.' );
		$this->assertSame(
			200,
			$this->run_ability(
				'events-certificates/delete-template',
				array(
					'id'      => $b,
					'confirm' => true,
				)
			)->get_status()
		);
		$this->assertNull( get_post( $b ) );

		$starters = $this->run_ability( 'events-certificates/restore-starter-templates' );
		$this->assertSame( 200, $starters->get_status() );
		$this->assertArrayHasKey( 'created', $starters->get_data() );

		update_option( Designs\SITE_DESIGN_OPTION, $default, false );
		update_option( Designs\QUICK_DESIGN_OPTION, $quick, false );
		wp_delete_post( $a, true );
	}

	/**
	 * Every setting an agent may want is in get-settings and, but for the one that deletes data, in update-settings; a wrong value is refused and says what is allowed.
	 */
	public function test_settings_are_complete() {
		// The base case pins the defaults; here the settings are really written (the transaction is rolled back after).
		remove_all_filters( 'pre_option_' . \EventsCertificate\Settings\OPTION );
		// The settings screen's sanitizer (registered by admin_init in an earlier test) keeps what is saved when nothing is posted: a REST request does not run it.
		remove_all_filters( 'sanitize_option_' . \EventsCertificate\Settings\OPTION );
		// And what another test left to hold the saving back.
		remove_all_filters( 'pre_update_option_' . \EventsCertificate\Settings\OPTION );
		delete_option( \EventsCertificate\Settings\OPTION );
		$read = $this->run_ability( 'events-certificates/get-settings' )->get_data();
		foreach ( array( 'slug', 'self_issue', 'certificate_modes', 'email_auth', 'email_auth_link', 'languages', 'delete_data' ) as $key ) {
			$this->assertArrayHasKey( $key, $read, $key );
		}
		$this->assertIsArray( $read['languages'] );

		add_filter(
			'evcert_installed_languages',
			static function () {
				return array( 'pt_BR', 'es_ES' );
			}
		);
		$out = $this->run_ability(
			'events-certificates/update-settings',
			array(
				'slug'              => 'my-certificate',
				'self_issue'        => 'confirmed',
				'certificate_modes' => 'both',
				'email_auth'        => 'digits4',
				'email_auth_link'   => true,
				'languages'         => array( 'pt_BR', 'es_ES' ),
			)
		);
		$this->assertSame( 200, $out->get_status() );
		$data = $out->get_data();
		$this->assertSame( 'my-certificate', $data['slug'] );
		$this->assertSame( 'confirmed', $data['self_issue'] );
		$this->assertSame( 'both', $data['certificate_modes'] );
		$this->assertSame( 'digits4', $data['email_auth'] );
		$this->assertTrue( $data['email_auth_link'] );
		$this->assertSame( array( 'pt_BR', 'es_ES' ), $data['languages'] );

		foreach ( array(
			array( 'self_issue' => 'sometimes' ),
			array( 'certificate_modes' => 'neon' ),
			array( 'email_auth' => 'telepathy' ),
			array( 'languages' => array( 'xx_XX' ) ),
			array( 'slug' => '   ' ),
		) as $bad ) {
			$this->assertSame( 400, $this->run_ability( 'events-certificates/update-settings', $bad )->get_status(), wp_json_encode( $bad ) );
		}
		$this->assertSame( 400, $this->run_ability( 'events-certificates/update-settings', array( 'delete_data' => true ) )->get_status(), 'Deleting the data on uninstall is for a person to choose.' );

		$this->assertSame( 'my-certificate', $this->run_ability( 'events-certificates/get-settings' )->get_data()['slug'], 'A refused change leaves the rest as it was.' );
		remove_all_filters( 'evcert_installed_languages' );
		add_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, '\EventsCertificate\Settings\defaults', 1 );
	}

	/**
	 * A template as a file, and a file as a template: what the editor's Export and Import do. The restrictions of the data Export and Import (ADR 0044) do not reach a single template.
	 */
	public function test_export_and_import_a_template() {
		add_filter( 'evcert_allow_export', '__return_false' );
		add_filter( 'evcert_allow_import', '__return_false' );
		$id  = Designs\site_design_id();
		$out = $this->run_ability( 'events-certificates/export-template', array( 'id' => $id ) );
		$this->assertSame( 200, $out->get_status() );
		$file = $out->get_data();
		$this->assertMatchesRegularExpression( '/^certificate\.[a-z0-9-]+\.html$/', $file['filename'] );
		$this->assertStringContainsString( 'wp:events-certificates/certificate', $file['markup'] );

		$made = $this->run_ability(
			'events-certificates/import-template',
			array(
				'markup' => $file['markup'],
				'title'  => 'From a file',
			)
		);
		$this->assertSame( 200, $made->get_status() );
		$row = $made->get_data();
		$this->assertSame( 'From a file', $row['title'] );
		$this->assertNotSame( $id, $row['id'] );
		$this->assertSame( wp_list_pluck( Designs\get( $id )['elements'], 'type' ), wp_list_pluck( Designs\decode( $row['markup'] )['elements'], 'type' ) );

		$again = $this->run_ability(
			'events-certificates/import-template',
			array(
				'markup' => $file['markup'],
				'id'     => $row['id'],
			)
		);
		$this->assertSame( $row['id'], $again->get_data()['id'], 'With an id it replaces that template.' );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/import-template', array( 'markup' => 'not a template' ) )->get_status() );
		$this->assertSame( 404, $this->run_ability( 'events-certificates/export-template', array( 'id' => 999999 ) )->get_status() );
		wp_delete_post( $row['id'], true );
		remove_filter( 'evcert_allow_export', '__return_false' );
		remove_filter( 'evcert_allow_import', '__return_false' );
	}
}
