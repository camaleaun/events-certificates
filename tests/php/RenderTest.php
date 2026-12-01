<?php
/**
 * The renderer mirrors the editor's model.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Render;

/**
 * Lengths, anchors, corner shapes and fields.
 */
class RenderTest extends Test_Case {

	/**
	 * Lengths in units, percentages and calc().
	 */
	public function test_parse_len() {
		$this->assertSame( 20.0, Render\parse_len( '20pt', 100 ) );
		$this->assertEqualsWithDelta( 28.3465, Render\parse_len( '10mm', 100 ), 0.0001 );
		$this->assertSame( 50.0, Render\parse_len( '50%', 100 ) );
		$this->assertSame( 60.0, Render\parse_len( 'calc(100% - 40pt)', 100 ) );
		$this->assertSame( 12.0, Render\parse_len( 12, 100 ) );
		$this->assertSame( 0.0, Render\parse_len( '', 100 ) );
	}

	/**
	 * Anchors resolve against the page or the safe margin.
	 */
	public function test_resolve_anchors() {
		$page = array(
			'w'    => 842,
			'h'    => 595,
			'safe' => 28,
		);
		$el   = Render\resolve(
			array(
				'type'   => 'text',
				'layout' => array(
					'ref' => 'safe',
					'h'   => array(
						'mode'  => 'center',
						'start' => '293pt',
						'size'  => '200pt',
					),
					'v'   => array(
						'mode'  => 'end',
						'start' => '509pt',
						'size'  => '20pt',
					),
				),
			),
			$page
		);
		$this->assertEqualsWithDelta( 321.0, $el['x'], 0.001 );
		$this->assertEqualsWithDelta( 200.0, $el['w'], 0.001 );
		$this->assertEqualsWithDelta( 595 - 28 - 10 - 20, $el['y'], 0.001 );
	}

	/**
	 * Corner shapes become path data, radii clamped to half the side.
	 */
	/**
	 * A kept aspect ratio: the height follows the width, or the width follows a filled height.
	 */
	public function test_resolve_locked_ratio() {
		$page = array(
			'w'    => 800,
			'h'    => 600,
			'safe' => 20,
		);
		$el   = array(
			'type'   => 'svg',
			'lock'   => 2,
			'layout' => array(
				'ref' => 'page',
				'h'   => array(
					'mode'  => 'start',
					'start' => '0pt',
					'size'  => '100%',
				),
				'v'   => array(
					'mode'  => 'center',
					'start' => '100pt',
					'size'  => '50pt',
				),
			),
		);
		$r    = Render\resolve( $el, $page );
		$this->assertEqualsWithDelta( 400, $r['h'], 0.01 );
		$this->assertEqualsWithDelta( 100, $r['y'], 0.01 );

		$el['layout']['h']   = array(
			'mode'  => 'end',
			'start' => '-360pt',
			'size'  => '10pt',
		);
		$el['layout']['v']   = array(
			'mode'  => 'start',
			'start' => '0pt',
			'size'  => '100%',
		);
		$el['layout']['ref'] = 'safe';
		$r                   = Render\resolve( $el, $page );
		$this->assertEqualsWithDelta( 1120, $r['w'], 0.01 );
		$this->assertEqualsWithDelta( 780 - 1120, $r['x'], 0.01 );

		$image = array(
			'type'   => 'image',
			'ratio'  => '4/3',
			'layout' => $el['layout'],
		);
		$this->assertEqualsWithDelta( 560 * 4 / 3, Render\resolve( $image, $page )['w'], 0.01 );
	}

	/**
	 * Arcs become cubic curves for dompdf, relative commands absolute, compact flags read.
	 */
	public function test_without_arcs() {
		$d = Render\without_arcs( 'M10 10 a5 5 0 1 0 10 0 a5 5 0 01-10 0z m2 2h3v3H12z' );
		$this->assertStringNotContainsString( 'A', strtoupper( $d ) );
		$this->assertStringContainsString( '15 15', $d ); // Both half circles pass through the bottom.
		$this->assertStringEndsWith( 'M12 12L15 12L15 15L12 15Z', $d );
		$this->assertSame( 'M0 0L5 5', Render\without_arcs( 'M0 0 L5 5' ) );
	}

	/**
	 * The signer follows the current one, like the design; the recorded one only when nobody signs.
	 */
	public function test_signer_follows_current() {
		$cert    = array(
			'code'      => '2611-04K7-M29Q-XAP3',
			'data_json' => wp_json_encode(
				array(
					'signer_name'  => 'Recorded Signer',
					'signer_roles' => array( 'en_US' => 'Old role' ),
				)
			),
		);
		$current = \EventsCertificate\Signer\current();
		$values  = Render\values( $cert );
		$this->assertSame( $current ? $current['name'] : 'Recorded Signer', $values['signer_name'] );
		if ( ! $current ) {
			$this->assertSame( 'Old role', $values['signer_role'] );
		}
	}

	/**
	 * A signature in a group is drawn where the group puts it (ADR 0053).
	 */
	public function test_a_signature_in_a_group_is_drawn() {
		$design = array(
			'page'     => array(
				'w'    => 200,
				'h'    => 100,
				'bg'   => '#fff',
				'safe' => 0,
			),
			'colors'   => array(
				'text' => array(
					'light' => '#000',
					'dark'  => '#fff',
				),
			),
			'elements' => array(),
		);
		$group  = array(
			'id'       => 'g',
			'type'     => 'group',
			'x'        => 20,
			'y'        => 10,
			'w'        => 160,
			'h'        => 80,
			'fill'     => '',
			'stroke'   => '',
			'children' => array(
				array(
					'id'    => 'signature',
					'type'  => 'signature',
					'x'     => 5,
					'y'     => 5,
					'w'     => 120,
					'h'     => 40,
					'color' => '$text',
				),
			),
		);
		$signer = (string) wp_json_encode(
			array(
				'vw'    => 600,
				'vh'    => 200,
				'paths' => array( array( 'd' => 'M0 0L600 200L0 200Z' ) ),
			)
		);
		$html   = Render\element_html( $group, $design, array( 'signature' => $signer ), array( 'mode' => 'light' ) );
		$this->assertStringContainsString( '<img', $html, 'The signer\'s signature is drawn inside the group.' );
		$this->assertSame( 2, substr_count( $html, '<img' ), 'The frame of the group and the signature.' );
	}

	/**
	 * The signature element is a place for the signer's signature (docs/decisions/0048): it draws it, upright, and has no drawing of its own.
	 */
	public function test_the_signature_is_a_place_for_the_signers_signature() {
		$design = array(
			'page'     => array(
				'w'    => 200,
				'h'    => 100,
				'bg'   => '#fff',
				'safe' => 0,
			),
			'colors'   => array(
				'text' => array(
					'light' => '#000',
					'dark'  => '#fff',
				),
			),
			'elements' => array(),
		);
		$place  = array(
			'id'    => 'signature',
			'type'  => 'signature',
			'x'     => 10,
			'y'     => 10,
			'w'     => 120,
			'h'     => 40,
			'color' => '$text',
		);
		$opts   = array( 'mode' => 'light' );
		$signer = (string) wp_json_encode(
			array(
				'vw'    => 600,
				'vh'    => 200,
				'paths' => array( array( 'd' => 'M0 0L600 200L0 200Z' ) ),
			)
		);
		$with   = Render\element_html( $place, $design, array( 'signature' => $signer ), $opts );
		$this->assertStringContainsString( '<img', $with, 'The signer\'s signature is drawn in the place.' );
		$this->assertSame( '', Render\element_html( $place, $design, array(), $opts ), 'No signature: nothing, not even in a preview.' );
		$this->assertSame(
			'',
			Render\element_html(
				$place,
				$design,
				array(),
				array(
					'mode'    => 'light',
					'preview' => true,
				)
			)
		);
		$picture = Render\element_html( $place, $design, array( 'signature_image' => 'data:image/png;base64,AAAA' ), $opts );
		$this->assertStringContainsString( 'object-fit:contain', $picture, 'A picture of the signature fills the place.' );
		$own = array_merge(
			$place,
			array(
				'paths' => array( array( 'd' => 'M0 0L9 9Z' ) ),
				'vw'    => 10,
				'vh'    => 10,
			)
		);
		$this->assertSame( '', Render\element_html( $own, $design, array(), $opts ), 'A drawing of its own is not drawn.' );
	}

	/**
	 * Sites that aren't public draw no QR code, code, verification hint or address.
	 */
	public function test_non_public_sites_drop_verification() {
		$design = array(
			'page'   => array(
				'w'  => 100,
				'h'  => 100,
				'bg' => '#fff',
			),
			'colors' => array(
				'text' => array(
					'light' => '#000',
					'dark'  => '#fff',
				),
			),
		);
		$values = Render\values( array( 'code' => '2611-04K7-M29Q-XAP3' ) );
		$opts   = array( 'mode' => 'light' );
		$qr     = array(
			'type' => 'qr',
			'x'    => 0,
			'y'    => 0,
			'w'    => 10,
			'h'    => 10,
		);
		$hint   = array(
			'type' => 'text',
			'slot' => 'verify',
			'x'    => 0,
			'y'    => 0,
			'w'    => 10,
			'h'    => 10,
			'runs' => array( array( 'field' => 'verify_url' ) ),
		);
		$code   = array(
			'type' => 'text',
			'slot' => 'code',
			'x'    => 0,
			'y'    => 0,
			'w'    => 10,
			'h'    => 10,
			'runs' => array( array( 'field' => 'code' ) ),
		);

		add_filter( 'evcert_is_public_site', '__return_false' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- the plugin's own hook.
		$this->assertSame( '', Render\element_html( $qr, $design, $values, $opts ) );
		$this->assertSame( '', Render\element_html( $hint, $design, $values, $opts ) );
		$this->assertSame( '', Render\element_html( $code, $design, $values, $opts ) );
		remove_filter( 'evcert_is_public_site', '__return_false' );

		add_filter( 'evcert_is_public_site', '__return_true' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- the plugin's own hook.
		$this->assertNotSame( '', Render\element_html( $qr, $design, $values, $opts ) );
		$this->assertNotSame( '', Render\element_html( $hint, $design, $values, $opts ) );
		remove_filter( 'evcert_is_public_site', '__return_true' );
	}

	public function test_rect_path() {
		$this->assertSame( 'M0 0L10 0L10 10L0 10Z', Render\rect_path( 0, 0, 10, 10 ) );
		// Round corners are cubic curves bulging toward the corner (dompdf draws SVG arcs wrong).
		$this->assertSame( 'M0 5C0 2.24 2.24 0 5 0L10 0L10 10L0 10Z', Render\rect_path( 0, 0, 10, 10, array( 50, 0, 0, 0 ) ) );
		$this->assertStringNotContainsString( 'A', Render\rect_path( 0, 0, 10, 10, array( 2, 2, 2, 2 ), 'scoop' ) );
	}

	public function test_a_text_in_a_group_has_the_typography_of_the_group() {
		$text   = array(
			'id'   => 't',
			'type' => 'text',
			'x'    => 0,
			'y'    => 0,
			'w'    => 200,
			'runs' => array( array( 'text' => 'Hello' ) ),
		);
		$own    = array(
			'id'   => 'o',
			'type' => 'text',
			'x'    => 0,
			'y'    => 50,
			'w'    => 200,
			'size' => 12,
			'runs' => array( array( 'text' => 'Mine' ) ),
		);
		$group  = array(
			'id'        => 'g',
			'type'      => 'group',
			'x'         => 0,
			'y'         => 0,
			'w'         => 300,
			'h'         => 200,
			'size'      => 40,
			'color'     => '#3858e9',
			'textAlign' => 'right',
			'children'  => array( $text, $own ),
		);
		$design = array(
			'page'     => array(
				'width'  => 300,
				'height' => 200,
			),
			'elements' => array( $group ),
		);
		$html   = Render\artwork( $design, array(), array() );
		$this->assertMatchesRegularExpression( '~font-size:40(\.0+)?pt[^"]*"[^>]*>Hello~', $html, 'The text says no size: the group\'s.' );
		$this->assertMatchesRegularExpression( '~font-size:12(\.0+)?pt[^"]*"[^>]*>Mine~', $html, 'What a text says stays.' );
		$this->assertStringContainsString( 'text-align:right', $html );
	}

	public function test_a_block_anchored_by_a_layout_has_its_size_in_a_row() {
		$layout = array(
			'ref' => 'parent',
			'h'   => array(
				'mode'  => 'center',
				'start' => '0px',
				'size'  => '120px',
			),
			'v'   => array(
				'mode' => 'end',
				'end'  => '8px',
				'size' => '120px',
			),
		);
		$child  = array(
			'id'     => 'k',
			'type'   => 'rect',
			'fill'   => '#3858e9',
			'layout' => $layout,
		);
		$group  = array(
			'id'       => 'g',
			'type'     => 'group',
			'x'        => 0,
			'y'        => 0,
			'w'        => 300,
			'h'        => 200,
			'arrange'  => 'row',
			'children' => array( $child ),
		);
		$design = array(
			'page'     => array(
				'width'  => 300,
				'height' => 200,
			),
			'elements' => array( $group ),
		);
		$html   = Render\artwork( $design, array(), array() );
		$this->assertSame( 1, preg_match_all( '~data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)~', $html, $m ) >= 1 ? 1 : 0 );
		$svg = '';
		foreach ( $m[1] as $one ) {
			$svg .= (string) base64_decode( $one ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- Reads the pictures the page embeds.
		}
		$this->assertStringContainsString( 'M0 0L120 0L120 120L0 120Z', $svg, 'The child is 120 by 120 (not 0 by 0): the flow puts it at the start of the row.' );
	}

	public function test_each_corner_has_its_own_shape_and_a_radius_in_rem_is_16_points_each() {
		$all = Render\rect_path( 0, 0, 100, 100, array( 10, 10, 10, 10 ), 'bevel' );
		$this->assertSame(
			$all,
			Render\rect_path(
				0,
				0,
				100,
				100,
				array( 10, 10, 10, 10 ),
				array(
					'topLeft'     => 'bevel',
					'topRight'    => 'bevel',
					'bottomRight' => 'bevel',
					'bottomLeft'  => 'bevel',
				)
			),
			'The same shape in every corner is the shape for all.'
		);
		$this->assertSame( Render\rect_path( 0, 0, 100, 100, array( 10, 10, 10, 10 ) ), Render\rect_path( 0, 0, 100, 100, array( 10, 10, 10, 10 ), array() ), 'An object that says nothing is round.' );
		$mixed = Render\rect_path( 0, 0, 100, 100, array( 10, 10, 10, 10 ), array( 'bottomRight' => 'bevel' ) );
		$this->assertStringContainsString( 'L100 90L90 100', $mixed, 'The bottom right is a bevel.' );
		$this->assertStringContainsString( 'C', $mixed, 'The others are round.' );
		$design = array(
			'page'     => array(
				'width'  => 200,
				'height' => 100,
			),
			'elements' => array(
				array(
					'id'     => 'r',
					'type'   => 'rect',
					'x'      => 0,
					'y'      => 0,
					'w'      => 200,
					'h'      => 100,
					'fill'   => '#000000',
					'radius' => array( 0, 0, '1rem', '1rem' ),
				),
			),
		);
		$html   = Render\artwork( $design, array(), array() );
		$this->assertSame( 1, preg_match( '~data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)~', $html, $m ) );
		$svg = (string) base64_decode( $m[1] ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- Reads the picture the page embeds.
		$this->assertStringContainsString( 'L200 84C', $svg, 'A radius of 1rem is 16 points: the bottom right corner starts 16 above the bottom edge.' );
	}

	/**
	 * Fields read the certificate's frozen values; the event's name is the current one (the site's when it has one).
	 */
	public function test_fields() {
		$values = Render\values(
			array(
				'name'        => 'Ana Lima',
				'event_title' => 'WordCamp Test',
				'hours'       => '8.00',
				'role'        => 'attendee',
				'code'        => '2611-04K7-M29Q-XAP3',
				'issued_at'   => '2026-10-31 15:00:00',
			)
		);
		$this->assertSame( 'Ana Lima', Render\field_value( 'name', '', $values ) );
		$this->assertSame( '8 hours', Render\field_value( 'hours', '', $values ) );
		$this->assertSame( '8h', Render\field_value( 'hours', 'short', $values ) );
		$this->assertSame( 'Attendee', Render\field_value( 'role', '', $values ) );
		$this->assertSame( '2026-10-31', Render\field_value( 'issued_date', 'iso', $values ) );
		$this->assertSame(
			'<strong>' . esc_html( Render\event_title( array( 'event_title' => 'WordCamp Test' ) ) ) . '</strong> &amp; more',
			Render\runs_html(
				array(
					'runs' => array(
						array(
							'field' => 'event',
							'b'     => true,
						),
						array( 'text' => ' & more' ),
					),
				),
				$values
			)
		);
	}

	/**
	 * A rectangle's corner radius may be a percentage of its shorter side: 50% is a pill (the same path as half the shorter side in points).
	 */
	public function test_a_rect_radius_may_be_a_percentage() {
		$design                          = array(
			'page'     => array(
				'w'  => 200,
				'h'  => 100,
				'bg' => '$background',
			),
			'colors'   => array(),
			'elements' => array(
				array(
					'id'     => 'pill',
					'type'   => 'rect',
					'x'      => 10,
					'y'      => 10,
					'w'      => 100,
					'h'      => 40,
					'fill'   => '#112233',
					'radius' => array( '50%', '50%', '50%', '50%' ),
				),
			),
		);
		$percent                         = Render\artwork( $design, array(), array() );
		$design['elements'][0]['radius'] = array( 20, 20, 20, 20 );
		$points                          = Render\artwork( $design, array(), array() );

		$this->assertSame( $points, $percent, '50% of the shorter side (40) is 20 points.' );
		$design['elements'][0]['radius'] = array( '25%', '25%', '25%', '25%' );
		$quarter                         = Render\artwork( $design, array(), array() );
		$design['elements'][0]['radius'] = array( 10, 10, 10, 10 );
		$this->assertSame( Render\artwork( $design, array(), array() ), $quarter, '25% of the shorter side (40) is 10 points.' );
		$this->assertNotSame( $points, $quarter );
	}

	/**
	 * A margin may be kept in any unit: the page reads it as points.
	 */
	public function test_a_margin_may_be_in_any_unit() {
		$design = \EventsCertificate\Vendor\Camaleaun\Draw\Page::in_points(
			array(
				'page' => array(
					'width'  => '297mm',
					'height' => '210mm',
					'safe'   => '28.35pt',
				),
			)
		);
		$page   = $design['page'];

		$this->assertEqualsWithDelta( 28.35, $page['safe'], 0.01 );
		$this->assertArrayNotHasKey( 'bleed', $page );
	}

	/**
	 * A group: its own box, and what is in it placed from its corner and anchored to its size, shown even where it goes out of the box unless the group clips.
	 */
	public function test_a_group_holds_its_elements_from_its_corner() {
		$group  = array(
			'id'       => 'box',
			'type'     => 'group',
			'x'        => 100,
			'y'        => 50,
			'w'        => 200,
			'h'        => 80,
			'fill'     => '#eeeeee',
			'children' => array(
				array(
					'id'     => 'box-rect-1',
					'type'   => 'rect',
					'fill'   => '#ff0000',
					'layout' => array(
						'ref' => 'parent',
						'h'   => array(
							'mode'  => 'start',
							'start' => '10pt',
							'size'  => '180pt',
						),
						'v'   => array(
							'mode'  => 'start',
							'start' => '5pt',
							'size'  => '20pt',
						),
					),
				),
			),
		);
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array( $group ),
		);
		$html   = Render\artwork( $design, array(), array() );
		// It shows what goes out of it by default, so there is no container: its child is on the page at the corner of the group plus 10, 5, with the width of the group less the two margins.
		$this->assertStringNotContainsString( 'overflow:visible', $html );
		$this->assertMatchesRegularExpression( '/left:110\.00pt;top:55\.00pt;width:180\.00pt;height:20\.00pt/', $html );
		$group['clip']      = true;
		$design['elements'] = array( $group );
		$clipped            = Render\artwork( $design, array(), array() );
		$this->assertMatchesRegularExpression( '/left:100\.00pt;top:50\.00pt;width:200\.00pt;height:80\.00pt;[^"]*overflow:hidden;/', $clipped, 'A group that clips cuts what goes out of it.' );
		$this->assertMatchesRegularExpression( '/left:10\.00pt;top:5\.00pt;width:180\.00pt;height:20\.00pt/', $clipped, 'and places what is in it from its corner.' );
		// Out of a group the same start and size are the page's: the anchor says a size, not margins.
		$loose = Render\resolve( $group['children'][0], $design['page'] );
		$this->assertEqualsWithDelta( 180.0, $loose['w'], 0.001 );
		$this->assertEqualsWithDelta( 10.0, $loose['x'], 0.001 );
	}

	/**
	 * An ellipse is drawn with its outline, centered on the edge.
	 */
	public function test_an_ellipse_has_its_outline() {
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array(
				array(
					'id'          => 'ring',
					'type'        => 'ellipse',
					'x'           => 10,
					'y'           => 10,
					'w'           => 80,
					'h'           => 80,
					'fill'        => '',
					'stroke'      => '#ff0000',
					'strokeWidth' => 4,
				),
			),
		);
		$html   = Render\artwork( $design, array(), array() );
		$this->assertStringContainsString( 'left:8.00pt;top:8.00pt;width:84.00pt;height:84.00pt', $html, 'The picture is bigger by half the outline on each side.' );
		$this->assertStringContainsString( 'src="data:image/svg+xml', $html );
	}

	/**
	 * A group that is a row places what is in it one after the other, a stack one under the other.
	 */
	public function test_a_row_group_places_its_elements_in_a_row() {
		$kids   = array(
			array(
				'id'   => 'a',
				'type' => 'rect',
				'fill' => '#111111',
				'w'    => 40,
				'h'    => 10,
			),
			array(
				'id'   => 'b',
				'type' => 'rect',
				'fill' => '#222222',
				'w'    => 30,
				'h'    => 10,
			),
		);
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array(
				array(
					'id'       => 'row',
					'type'     => 'group',
					'x'        => 100,
					'y'        => 50,
					'w'        => 200,
					'h'        => 60,
					'arrange'  => 'row',
					'gap'      => 10,
					'padding'  => 5,
					'children' => $kids,
				),
			),
		);
		$html   = Render\artwork( $design, array(), array() );
		$this->assertMatchesRegularExpression( '/left:105\.00pt;top:55\.00pt;width:40\.00pt;height:10\.00pt/', $html );
		$this->assertMatchesRegularExpression( '/left:155\.00pt;top:55\.00pt;width:30\.00pt;height:10\.00pt/', $html );
		$design['elements'][0]['arrange'] = 'stack';
		$this->assertMatchesRegularExpression( '/left:105\.00pt;top:75\.00pt;width:30\.00pt;height:10\.00pt/', Render\artwork( $design, array(), array() ) );
	}

	/**
	 * A design with a group is kept as blocks and read back the same: the group, what is in it (down the levels) and the places, with no id twice.
	 */
	public function test_a_group_survives_being_kept_and_read() {
		$design = array(
			'page'     => array(
				'w'    => 842,
				'h'    => 595,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array(
				array(
					'id'       => 'box',
					'type'     => 'group',
					'x'        => 100,
					'y'        => 50,
					'w'        => 300,
					'h'        => 120,
					'arrange'  => 'row',
					'gap'      => 10,
					'padding'  => 8,
					'justify'  => 'between',
					'clip'     => true,
					'children' => array(
						array(
							'id'   => 'box-rect-1',
							'type' => 'rect',
							'w'    => 40,
							'h'    => 20,
							'fill' => '#112233',
							'grow' => 1,
						),
						array(
							'id'       => 'box-group-2',
							'type'     => 'group',
							'x'        => 0,
							'y'        => 0,
							'w'        => 60,
							'h'        => 60,
							'children' => array(
								array(
									'id'   => 'box-group-2-rect-1',
									'type' => 'rect',
									'x'    => 5,
									'y'    => 5,
									'w'    => 10,
									'h'    => 10,
								),
							),
						),
					),
				),
			),
		);
		$markup = \EventsCertificate\Designs\content( $design );
		$this->assertStringContainsString( '<!-- wp:events-certificates/certificate-group ', $markup );
		$this->assertStringNotContainsString( '"children"', $markup );
		$back = \EventsCertificate\Designs\decode( $markup );
		$box  = $back['elements'][0];
		$this->assertSame( 'group', $box['type'] );
		$this->assertSame( 'row', $box['arrange'] );
		$this->assertTrue( $box['clip'] );
		$this->assertSame( 2, count( $box['children'] ) );
		$this->assertSame( 'group', $box['children'][1]['type'] );
		$this->assertEquals( 10, $box['children'][1]['children'][0]['w'] );
		$ids  = array();
		$walk = static function ( $items ) use ( &$walk, &$ids ) {
			foreach ( $items as $el ) {
				$ids[] = $el['id'];
				$walk( $el['children'] ?? array() );
			}
		};
		$walk( $back['elements'] );
		$this->assertSame( count( $ids ), count( array_unique( $ids ) ), implode( ',', $ids ) );
		// And it draws, the same after the trip as before.
		$this->assertSame( Render\artwork( $design, array(), array() ), Render\artwork( $back, array(), array() ) );
	}

	/**
	 * The PDF of a design with a group is made (the group draws as a rectangle and a container, which the PDF reads).
	 */
	public function test_a_design_with_a_group_has_a_pdf() {
		$design = array(
			'page'     => array(
				'w'    => 842,
				'h'    => 595,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array(
				array(
					'id'       => 'box',
					'type'     => 'group',
					'x'        => 100,
					'y'        => 50,
					'w'        => 300,
					'h'        => 120,
					'fill'     => '#eeeeee',
					'arrange'  => 'stack',
					'gap'      => 6,
					'clip'     => true,
					'children' => array(
						array(
							'id'   => 'a',
							'type' => 'rect',
							'w'    => 100,
							'h'    => 20,
							'fill' => '#ff0000',
						),
						array(
							'id'   => 'b',
							'type' => 'rect',
							'w'    => 100,
							'h'    => 20,
							'fill' => '#0000ff',
						),
					),
				),
			),
		);
		$pdf    = Render\pdf( array( 'id' => 0 ), $design );
		$this->assertIsString( $pdf );
		$this->assertSame( '%PDF', substr( $pdf, 0, 4 ) );
	}

	/**
	 * A font size with decimals reaches the page as it was written (the editor takes 12.5 or 9.75 pt, with up to eight decimals).
	 */
	public function test_a_font_size_with_decimals_is_kept() {
		$el = array(
			'size'   => 12.5,
			'font'   => 'inter',
			'weight' => 400,
			'w'      => 100,
		);
		$this->assertSame( 12.5, Render\text_size( $el, array(), array() ) );
		$this->assertSame( 9.75, Render\text_size( array( 'size' => 9.75 ) + $el, array(), array() ) );
		$this->assertSame( 12.123, Render\text_size( array( 'size' => '12.123' ) + $el, array(), array() ) );
		// A size with its unit is read in points: 4.4mm is 12.47246 pt.
		$this->assertSame( 12.47246, Render\text_size( array( 'size' => '4.4mm' ) + $el, array(), array() ) );
		$this->assertSame( 36.0, Render\text_size( array( 'size' => '0.5in' ) + $el, array(), array() ) );
		$this->assertSame( 16.0, Render\text_size( array( 'size' => 'abc' ) + $el, array(), array() ), 'what is not a size is the default' );
	}

	/**
	 * A text with no words draws nothing (the editor shows a placeholder, the certificate never does); one with words is drawn.
	 */
	public function test_a_text_with_no_words_draws_nothing() {
		$design = array(
			'page'     => array(
				'w'    => 200,
				'h'    => 100,
				'safe' => 0,
				'bg'   => '',
			),
			'colors'   => array(),
			'elements' => array(),
		);
		$text   = array(
			'id'     => 't',
			'type'   => 'text',
			'x'      => 0,
			'y'      => 0,
			'w'      => 100,
			'font'   => 'inter',
			'weight' => 400,
		);
		$opts   = array( 'mode' => 'light' );
		$this->assertSame( '', Render\element_html( $text, $design, array(), $opts ), 'No words: nothing.' );
		$this->assertSame( '', Render\element_html( $text + array( 'runs' => array( array( 'text' => '  ' ) ) ), $design, array(), $opts ), 'Only spaces: nothing.' );
		$this->assertStringContainsString( 'Hello', Render\element_html( $text + array( 'runs' => array( array( 'text' => 'Hello' ) ) ), $design, array(), $opts ) );
	}

	/**
	 * A text that says no height is as tall as its lines (Auto): resolve() gives it the height of its lines, and a center or end anchor uses it; a height or a Fill (100%) is what it was.
	 */
	public function test_a_text_with_no_height_is_as_tall_as_its_lines() {
		$page = array(
			'w'    => 100,
			'h'    => 100,
			'safe' => 0,
		);
		$text = array(
			'type' => 'text',
			'x'    => 1,
			'y'    => 2,
			'w'    => 50,
		);
		$this->assertSame( 24.0, Render\resolve( $text, $page )['h'] );
		$this->assertSame( 20, Render\resolve( $text + array( 'h' => 20 ), $page )['h'], 'A height is kept.' );
		$layout   = static function ( $v ) {
			return array(
				'h'   => array(
					'mode'  => 'start',
					'start' => '0pt',
					'size'  => '50pt',
				),
				'v'   => $v,
				'ref' => 'page',
			);
		};
		$centered = Render\resolve(
			array(
				'type'   => 'text',
				'layout' => $layout(
					array(
						'mode'  => 'center',
						'start' => '38pt',
					)
				),
			),
			$page
		);
		$this->assertSame( array( 38.0, 24.0 ), array( round( $centered['y'], 2 ), $centered['h'] ) );
		$this->assertSame(
			20.0,
			(float) Render\resolve(
				array(
					'type'   => 'text',
					'layout' => $layout(
						array(
							'mode'  => 'start',
							'start' => '0pt',
							'size'  => '20pt',
						)
					),
				),
				$page
			)['h']
		);
		$this->assertSame(
			100.0,
			(float) Render\resolve(
				array(
					'type'   => 'text',
					'layout' => $layout(
						array(
							'mode'  => 'start',
							'start' => '0pt',
							'size'  => '100%',
						)
					),
				),
				$page
			)['h'],
			'Fill.'
		);
		$bottom = Render\resolve(
			array(
				'type'   => 'text',
				'size'   => 20,
				'lh'     => 1.5,
				'layout' => $layout(
					array(
						'mode'  => 'end',
						'start' => '70pt',
					)
				),
			),
			$page
		);
		$this->assertSame( array( 70.0, 30.0 ), array( (float) $bottom['y'], (float) $bottom['h'] ) );
	}

	/**
	 * A text with a height puts its content at the middle or at the bottom of the box (a table cell as tall as the box); with none, or at the top, nothing changes.
	 */
	public function test_a_text_with_a_height_has_a_vertical_position() {
		$text   = array(
			'id'     => 't',
			'type'   => 'text',
			'x'      => 0,
			'y'      => 0,
			'w'      => 100,
			'h'      => 40,
			'runs'   => array( array( 'text' => 'Hello' ) ),
			'font'   => 'inter',
			'weight' => 400,
		);
		$design = array(
			'page'     => array(
				'w'    => 200,
				'h'    => 100,
				'safe' => 0,
				'bg'   => '',
			),
			'colors'   => array(),
			'elements' => array(),
		);
		$opts   = array( 'mode' => 'light' );
		$middle = Render\element_html( array_merge( $text, array( 'verticalAlign' => 'center' ) ), $design, array(), $opts );
		$this->assertStringContainsString( 'height:40.00pt;display:table', $middle );
		$this->assertStringContainsString( 'display:table-cell;vertical-align:middle', $middle );
		$this->assertStringContainsString( 'vertical-align:bottom', Render\element_html( array_merge( $text, array( 'verticalAlign' => 'bottom' ) ), $design, array(), $opts ) );
		$this->assertStringNotContainsString( 'table-cell', Render\element_html( $text, $design, array(), $opts ), 'No vertical position: nothing changes.' );
		$this->assertStringNotContainsString( 'table-cell', Render\element_html( array_merge( $text, array( 'verticalAlign' => 'top' ) ), $design, array(), $opts ) );
		$auto = $text;
		unset( $auto['h'] );
		$this->assertStringNotContainsString( 'table-cell', Render\element_html( array_merge( $auto, array( 'verticalAlign' => 'center' ) ), $design, array(), $opts ), 'A text with no height has no room.' );
	}

	/**
	 * A text with no alignment takes its page's (center when the page says it, left when it says nothing); a text that says one keeps it.
	 */
	public function test_a_text_takes_the_alignment_of_its_page() {
		$text   = array(
			'id'     => 't',
			'type'   => 'text',
			'x'      => 0,
			'y'      => 0,
			'w'      => 100,
			'h'      => 20,
			'runs'   => array( array( 'text' => 'Hello' ) ),
			'font'   => 'inter',
			'weight' => 400,
		);
		$design = static function ( $page_extra ) {
			return array(
				'page'     => array_merge(
					array(
						'w'    => 200,
						'h'    => 100,
						'safe' => 0,
						'bg'   => '',
					),
					$page_extra
				),
				'colors'   => array(),
				'elements' => array(),
			);
		};
		$opts   = array( 'mode' => 'light' );
		$this->assertStringContainsString( 'text-align:center', Render\element_html( $text, $design( array() ), array(), $opts ), 'A text that says none is centered by the plugin.' );
		$this->assertStringContainsString( 'text-align:left', Render\element_html( array_merge( $text, array( 'align' => 'left' ) ), $design( array() ), array(), $opts ), 'A text that says left is left.' );
		$this->assertStringContainsString( 'text-align:right', Render\element_html( array_merge( $text, array( 'align' => 'right' ) ), $design( array() ), array(), $opts ) );
	}

	/**
	 * A size is written in CSS with up to eight decimals and no zeros at the end: 12.5pt, 12pt, 12.12345679pt, not 12.500pt.
	 */
	public function test_a_size_in_points_is_written_with_up_to_eight_decimals() {
		$this->assertSame( '12.5', Render\points_css( 12.5 ) );
		$this->assertSame( '12', Render\points_css( 12 ) );
		$this->assertSame( '14', Render\points_css( '14' ) );
		$this->assertSame( '6.5', Render\points_css( 6.5 ) );
		$this->assertSame( '12.47246', Render\points_css( 12.47246 ) );
		$this->assertSame( '12.12345679', Render\points_css( 12.123456789 ) );
		$this->assertSame( '0.1', Render\points_css( 0.1 + 0.2 - 0.2 ) );
	}

	/**
	 * A drawing that says no size on an axis is as big as its viewBox, like camaleaun/draw's resolve() says; one that says it has it.
	 */
	public function test_an_svg_with_no_size_is_as_big_as_its_viewbox() {
		$page = array(
			'w'    => 800,
			'h'    => 600,
			'safe' => 0,
		);
		$svg  = array(
			'type'   => 'svg',
			'vw'     => 24,
			'vh'     => 12,
			'layout' => array(
				'h' => array(
					'mode'  => 'start',
					'start' => '10pt',
				),
				'v' => array(
					'mode'  => 'center',
					'start' => '294pt',
				),
			),
		);
		$out  = Render\resolve( $svg, $page );
		$this->assertEqualsWithDelta( 24.0, $out['w'], 0.001 );
		$this->assertEqualsWithDelta( 12.0, $out['h'], 0.001 );
		$this->assertEqualsWithDelta( 294.0, $out['y'], 0.001, 'Centered with its own height.' );
		$svg['layout']['h']['size'] = '50pt';
		$this->assertEqualsWithDelta( 50.0, Render\resolve( $svg, $page )['w'], 0.001 );
		$rect = array(
			'type'   => 'rect',
			'vw'     => 24,
			'layout' => array(
				'h' => array(
					'mode'  => 'start',
					'start' => '0pt',
				),
				'v' => array(
					'mode'  => 'start',
					'start' => '0pt',
				),
			),
		);
		$this->assertEqualsWithDelta( 0.0, Render\resolve( $rect, $page )['w'], 0.001, 'Only a drawing has a size of its own.' );
	}

	/**
	 * A line height and a letter spacing may have a unit: the page says them in points and a multiplier, whatever unit they were written in.
	 */
	public function test_a_line_height_and_a_letter_spacing_with_a_unit() {
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array(
				array(
					'id'   => 't',
					'type' => 'text',
					'x'    => 10,
					'y'    => 10,
					'w'    => 300,
					'h'    => 40,
					'runs' => array( array( 'text' => 'Hello' ) ),
					'size' => 20,
					'lh'   => '150%',
					'ls'   => '5%',
				),
			),
		);
		$html   = Render\artwork( $design, array(), array() );
		$this->assertStringContainsString( 'line-height:1.5;', $html, '150% of the size is a multiplier of 1.5.' );
		$this->assertStringContainsString( 'letter-spacing:1pt;', $html, '5% of 20 is one point.' );
		$design['elements'][0]['lh'] = '30px';
		$design['elements'][0]['ls'] = '2px';
		$html                        = Render\artwork( $design, array(), array() );
		$this->assertStringContainsString( 'line-height:1.5;', $html, '30 points of a 20 point text.' );
		$this->assertStringContainsString( 'letter-spacing:2pt;', $html );
		$design['elements'][0]['lh'] = 1.4;
		$design['elements'][0]['ls'] = 0.5;
		$html                        = Render\artwork( $design, array(), array() );
		$this->assertStringContainsString( 'line-height:1.4;', $html, 'A number is what files wrote before.' );
		$this->assertStringContainsString( 'letter-spacing:0.5pt;', $html );
	}

	/**
	 * An element with no position (a file that says x and y, which a block no longer reads) is drawn at the corner, with no PHP warning in the preview.
	 */
	public function test_an_element_with_no_position_makes_no_warning() {
		$design   = array(
			'page'     => array(
				'w' => 842,
				'h' => 595,
			),
			'elements' => array(),
		);
		$signer   = (string) wp_json_encode(
			array(
				'vw'    => 200,
				'vh'    => 100,
				'paths' => array( array( 'd' => 'M0 0L200 100L0 100Z' ) ),
			)
		);
		$elements = array(
			array(
				'type'  => 'rect',
				'w'     => 100,
				'h'     => 40,
				'color' => '$text',
			),
			array(
				'type' => 'image',
				'w'    => 100,
				'h'    => 40,
				'src'  => 'https://example.test/a.png',
			),
			array(
				'type' => 'signature',
				'slot' => 'signature',
				'w'    => 100,
				'h'    => 40,
			),
		);
		$warnings = array();
		// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_set_error_handler -- the test catches the warnings the preview would print.
		set_error_handler(
			static function ( $no, $message ) use ( &$warnings ) {
				$warnings[] = $message;
				return true;
			}
		);
		$html = '';
		foreach ( $elements as $el ) {
			$design['elements'] = array( $el );
			$html              .= Render\artwork( $design, array( 'signature' => $signer ), array( 'mode' => 'light' ) );
		}
		restore_error_handler();
		$this->assertSame( array(), $warnings );
		$this->assertStringContainsString( 'left:0.00pt;top:0.00pt', $html );
	}

	/**
	 * A text that says no color inherits the text color of the template, which is black when the template says none.
	 */
	public function test_a_text_with_no_color_is_black() {
		$design = array(
			'page'     => array(
				'w' => 842,
				'h' => 595,
			),
			'elements' => array(
				array(
					'id'     => 't1',
					'type'   => 'text',
					'x'      => 10,
					'y'      => 10,
					'w'      => 200,
					'h'      => 30,
					'runs'   => array( array( 'text' => 'Hello' ) ),
					'font'   => 'Sans-serif',
					'weight' => 400,
				),
			),
		);
		$html   = Render\artwork( $design, array(), array( 'mode' => 'light' ) );
		$this->assertMatchesRegularExpression( '/color:#000000/i', $html );
	}

	/**
	 * An svg with an origin in its viewBox is drawn with it, the PDF too (the fit subtracts the origin); with none the viewBox is as before.
	 */
	public function test_an_svg_is_drawn_with_the_origin_of_its_viewbox() {
		$svg    = array(
			'id'    => 's',
			'type'  => 'svg',
			'x'     => 0,
			'y'     => 0,
			'w'     => 48,
			'h'     => 48,
			'vx'    => -2,
			'vy'    => -3,
			'vw'    => 24,
			'vh'    => 24,
			'paths' => array( array( 'd' => 'M0 0L10 10Z' ) ),
		);
		$design = array(
			'page'     => array(
				'w'    => 200,
				'h'    => 100,
				'bg'   => '#ffffff',
				'safe' => 0,
			),
			'colors'   => array(),
			'elements' => array( $svg ),
		);
		$decode = static function ( $html ) {
			preg_match( '#src="data:image/svg\+xml;base64,([^"]+)"#', $html, $m );
			return base64_decode( $m[1] ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- a test reads the drawing it made.
		};
		$screen = $decode( Render\element_html( $svg, $design, array(), array( 'mode' => 'light' ) ) );
		$this->assertStringContainsString( 'viewBox="-2 -3 24 24"', $screen );
		$pdf = $decode(
			Render\element_html(
				$svg,
				$design,
				array(),
				array(
					'mode'    => 'light',
					'for_pdf' => true,
				)
			)
		);
		// Scale 2: the origin moves the drawing by 2 x 2 and 2 x 3 points.
		$this->assertStringContainsString( 'translate(4.0000 6.0000) scale(2.000000)', $pdf );
		unset( $svg['vx'], $svg['vy'] );
		$plain = $decode( Render\element_html( $svg, $design, array(), array( 'mode' => 'light' ) ) );
		$this->assertStringContainsString( 'viewBox="0 0 24 24"', $plain );
	}

	/**
	 * A block hidden in the published content is not rendered, and one hidden only in the editor is: the render is the published content (camaleaun/draw 0.41).
	 */
	public function test_what_is_hidden_in_the_published_content_is_not_rendered() {
		$text   = static fn ( $id, $label, $hidden = null ) => array_filter(
			array(
				'id'     => $id,
				'type'   => 'text',
				'x'      => 10,
				'y'      => 10,
				'w'      => 300,
				'h'      => 30,
				'runs'   => array( array( 'text' => $label ) ),
				'hidden' => $hidden,
			),
			static fn ( $v ) => null !== $v
		);
		$group  = array(
			'id'       => 'g',
			'type'     => 'group',
			'x'        => 0,
			'y'        => 100,
			'w'        => 400,
			'h'        => 100,
			'children' => array( $text( 'k1', 'Kid in the editor only', array( 'edit' => true ) ), $text( 'k2', 'Kid in the view only', array( 'view' => true ) ) ),
		);
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
				'bg'   => '$background',
			),
			'colors'   => array(),
			'elements' => array( $text( 'a', 'Shown', null ), $text( 'b', 'Hidden everywhere', true ), $text( 'c', 'Hidden in the editor only', array( 'edit' => true ) ), $text( 'd', 'Hidden in the view only', array( 'view' => true ) ), $group ),
		);
		$html   = Render\artwork( $design, array(), array() );

		$this->assertStringContainsString( 'Shown', $html );
		$this->assertStringContainsString( 'Hidden in the editor only', $html, 'Hidden in the editor, it is still in the certificate.' );
		$this->assertStringContainsString( 'Kid in the editor only', $html, 'also what is in a group.' );
		$this->assertStringNotContainsString( 'Hidden everywhere', $html );
		$this->assertStringNotContainsString( 'Hidden in the view only', $html, 'Hidden in the published content, it is not in the certificate.' );
		$this->assertStringNotContainsString( 'Kid in the view only', $html );
	}

	/**
	 * An inset (the same distance from both edges, docs/decisions/0096) resolves to the box less the distance twice, in the page and in a group, and is kept in the file.
	 */
	public function test_an_inset_follows_its_box() {
		$page   = array(
			'w'    => 842,
			'h'    => 595,
			'safe' => 0,
		);
		$layout = static function ( $ref ) {
			return array(
				'ref' => $ref,
				'h'   => array(
					'mode'  => 'inset',
					'start' => '16px',
					'size'  => 'calc(100% - 32px)',
				),
				'v'   => array(
					'mode'  => 'start',
					'start' => '0px',
					'size'  => '10px',
				),
			);
		};
		$on     = Render\resolve(
			array(
				'type'   => 'rect',
				'layout' => $layout( 'page' ),
			),
			$page
		);
		$this->assertEqualsWithDelta( 16.0, $on['x'], 0.001 );
		$this->assertEqualsWithDelta( 810.0, $on['w'], 0.001 );
		$in = Render\resolve(
			array(
				'type'   => 'rect',
				'layout' => $layout( 'parent' ),
			),
			$page,
			array(
				'w' => 300,
				'h' => 200,
			)
		);
		$this->assertEqualsWithDelta( 268.0, $in['w'], 0.001 );
		$design = array(
			'page'     => array(
				'width'  => '297mm',
				'height' => '210mm',
			),
			'elements' => array(
				array(
					'id'     => 'r',
					'type'   => 'rect',
					'layout' => $layout( 'page' ),
				),
			),
		);
		$back   = \EventsCertificate\Designs\decode( \EventsCertificate\Designs\content( $design ) );
		$this->assertSame( 'inset', $back['elements'][0]['layout']['h']['mode'] );
		$this->assertSame( 'calc(100% - 32px)', $back['elements'][0]['layout']['h']['size'] );
	}
}
