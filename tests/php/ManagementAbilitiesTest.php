<?php
/**
 * The abilities that let an agent manage what the screens manage: events in the Trash, a participant's data, a certificate's Trash and corrections, and the tools.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Certificates;
use EventsCertificate\Events;
use EventsCertificate\People;

/**
 * Management abilities.
 */
class ManagementAbilitiesTest extends Test_Case {

	/**
	 * The user before the test.
	 *
	 * @var int
	 */
	private $user = 0;

	/**
	 * Events made by the test.
	 *
	 * @var int[]
	 */
	private $events = array();

	/**
	 * As an administrator, with the events of the screens (the abilities exist only there).
	 */
	protected function set_up() {
		parent::set_up();
		if ( ! function_exists( 'wp_get_ability' ) || ! \EventsCertificate\Environment\own_events() ) {
			$this->markTestSkipped( 'Events exist only without CampTix and GatherPress.' );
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
	 * Clean up.
	 */
	protected function tear_down() {
		global $wpdb;

		foreach ( $this->events as $id ) {
			foreach ( People\query( $id, array( 'with_trashed' => true ) )['rows'] as $row ) {
				foreach ( array_filter( $row['roles'] ) as $certificate_id ) {
					$wpdb->delete( Certificates\table(), array( 'id' => (int) $certificate_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				}
			}
			$wpdb->delete( People\table(), array( 'event_id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
			wp_delete_post( $id, true );
		}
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
		// The Abilities API: read-only is GET, destructive and idempotent is DELETE, the rest POST.
		$method  = $annotations['readonly'] ? 'GET' : ( $annotations['destructive'] && $annotations['idempotent'] ? 'DELETE' : 'POST' );
		$request = new \WP_REST_Request( $method, '/wp-abilities/v1/abilities/' . $name . '/run' );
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
	 * An event with two people who attended, and their certificates.
	 *
	 * @return array<string, mixed> event, certificates.
	 */
	private function event_with_certificates() {
		$data           = $this->run_ability(
			'events-certificates/quick-issue',
			array(
				'title'        => 'Management Meetup',
				'start'        => '2026-11-01 19:00',
				'end'          => '2026-11-01 21:00',
				'participants' => array( array( 'name' => 'Ana Paz' ), array( 'name' => 'Beto Lima' ) ),
			)
		)->get_data();
		$this->events[] = $data['event']['id'];

		return $data;
	}

	/**
	 * An event goes to the Trash and comes back; it is deleted for good only from the Trash and with confirm, and its certificates stay.
	 */
	public function test_event_lifecycle() {
		$data  = $this->event_with_certificates();
		$id    = $data['event']['id'];
		$code  = $data['certificates'][0]['code'];
		$trash = $this->run_ability( 'events-certificates/trash-event', array( 'event_id' => $id ) );
		$this->assertSame( 200, $trash->get_status() );
		$this->assertSame( 'trash', get_post_status( $id ) );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/delete-event', array( 'event_id' => $id ) )->get_status(), 'It asks for confirm.' );
		$this->assertSame( 200, $this->run_ability( 'events-certificates/restore-event', array( 'event_id' => $id ) )->get_status() );
		$this->assertSame( 'publish', get_post_status( $id ) );
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/delete-event',
				array(
					'event_id' => $id,
					'confirm'  => true,
				)
			)->get_status(),
			'Only an event in the Trash.'
		);
		$this->run_ability( 'events-certificates/trash-event', array( 'event_id' => $id ) );
		$this->assertSame(
			200,
			$this->run_ability(
				'events-certificates/delete-event',
				array(
					'event_id' => $id,
					'confirm'  => true,
				)
			)->get_status()
		);
		$this->assertNull( get_post( $id ) );
		$this->assertNotNull( Certificates\get_by_code( $code ), 'A certificate stays valid for who has it.' );
		$this->assertSame( 404, $this->run_ability( 'events-certificates/trash-event', array( 'event_id' => 999999 ) )->get_status() );
	}

	/**
	 * A participant's name and e-mail change; a removed one comes back.
	 */
	public function test_participants() {
		$data   = $this->event_with_certificates();
		$id     = $data['event']['id'];
		$people = $this->run_ability( 'events-certificates/get-participants', array( 'event_id' => $id ) )->get_data()['participants'];
		$one    = $people[0]['id'];
		$done   = $this->run_ability(
			'events-certificates/update-participant',
			array(
				'event_id'       => $id,
				'participant_id' => $one,
				'name'           => 'Ana Maria Paz',
				'email'          => 'ana@example.com',
			)
		);
		$this->assertSame( 200, $done->get_status() );
		$this->assertSame( 'Ana Maria Paz', $done->get_data()['name'] );
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/update-participant',
				array(
					'event_id'       => $id,
					'participant_id' => $one,
					'name'           => '   ',
				)
			)->get_status(),
			'A name is required.'
		);
		$this->assertSame(
			404,
			$this->run_ability(
				'events-certificates/update-participant',
				array(
					'event_id'       => $id,
					'participant_id' => 999999,
					'name'           => 'X',
				)
			)->get_status()
		);

		$this->run_ability(
			'events-certificates/remove-participants',
			array(
				'event_id'        => $id,
				'participant_ids' => array( $one ),
			)
		);
		$left = $this->run_ability( 'events-certificates/get-participants', array( 'event_id' => $id ) )->get_data();
		$this->assertNotContains( $one, wp_list_pluck( $left['participants'], 'id' ) );
		$back = $this->run_ability(
			'events-certificates/restore-participants',
			array(
				'event_id'        => $id,
				'participant_ids' => array( $one ),
			)
		);
		$this->assertSame( 200, $back->get_status() );
		$this->assertSame( 1, $back->get_data()['restored'] );
		$this->assertContains( $one, wp_list_pluck( $this->run_ability( 'events-certificates/get-participants', array( 'event_id' => $id ) )->get_data()['participants'], 'id' ) );
	}

	/**
	 * A certificate: corrected (a new code when verification is on), put in the Trash, brought back and deleted with confirm.
	 */
	public function test_certificates() {
		$data = $this->event_with_certificates();
		$code = $data['certificates'][0]['code'];

		$fixed = $this->run_ability(
			'events-certificates/correct-certificate',
			array(
				'code' => $code,
				'name' => 'Ana Maria Paz',
			)
		);
		$this->assertSame( 200, $fixed->get_status() );
		$this->assertSame( 'Ana Maria Paz', $fixed->get_data()['name'] );
		$current = $fixed->get_data()['code'];
		$this->assertSame( 400, $this->run_ability( 'events-certificates/correct-certificate', array( 'code' => $current ) )->get_status(), 'Say what to change.' );

		$this->assertSame( 200, $this->run_ability( 'events-certificates/trash-certificate', array( 'code' => $current ) )->get_status() );
		$this->assertSame( 'trash', Certificates\get_by_code( $current, true )['status'] );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/delete-certificate', array( 'code' => $current ) )->get_status(), 'It asks for confirm.' );
		$this->assertSame( 200, $this->run_ability( 'events-certificates/restore-certificate', array( 'code' => $current ) )->get_status() );
		$this->assertNotSame( 'trash', Certificates\get_by_code( $current )['status'] );
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/delete-certificate',
				array(
					'code'    => $current,
					'confirm' => true,
				)
			)->get_status(),
			'Only one in the Trash.'
		);
		$this->run_ability( 'events-certificates/trash-certificate', array( 'code' => $current ) );
		$this->assertSame(
			200,
			$this->run_ability(
				'events-certificates/delete-certificate',
				array(
					'code'    => $current,
					'confirm' => true,
				)
			)->get_status()
		);
		$this->assertNull( Certificates\get_by_code( $current, true ) );
		$this->assertSame( 404, $this->run_ability( 'events-certificates/trash-certificate', array( 'code' => 'AAAA-AAAA-AAAA-AAAA' ) )->get_status() );
	}

	/**
	 * The tools of Settings > Tools: the ones that change nothing by themselves run; the ones that move a page to the Trash ask for confirm.
	 */
	public function test_run_tool() {
		$ok = $this->run_ability( 'events-certificates/run-tool', array( 'tool' => 'addresses' ) );
		$this->assertSame( 200, $ok->get_status() );
		$this->assertSame( 'done', $ok->get_data()['status'] );
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/run-tool',
				array(
					'tool'           => 'verify-page',
					'trash_existing' => true,
				)
			)->get_status(),
			'Moving a page to the Trash asks for confirm.'
		);
		$this->assertSame( 400, $this->run_ability( 'events-certificates/run-tool', array( 'tool' => 'quick-page' ) )->get_status(), 'Making the generator page again asks for confirm.' );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/run-tool', array( 'tool' => 'nope' ) )->get_status(), 'Only the tools there are.' );
	}

	/**
	 * The data of the site as a bundle (JSON): the sections asked for, and what they need; it can be imported again.
	 */
	public function test_export_and_import_data() {
		$data = $this->event_with_certificates();
		$id   = $data['event']['id'];

		$out = $this->run_ability(
			'events-certificates/export-data',
			array(
				'sections' => array( 'certificates' ),
				'event_id' => $id,
			)
		);
		$this->assertSame( 200, $out->get_status() );
		$bundle = $out->get_data()['bundle'];
		$this->assertSame( 'events-certificates/bundle/1', $bundle['$schema'] );
		$this->assertSame( array( 'events', 'people', 'certificates' ), $bundle['sections'], 'The sections it needs come along.' );
		$this->assertCount( 2, $bundle['certificates'] );
		$this->assertStringEndsWith( '.json', $out->get_data()['filename'] );
		$this->assertSame( 400, $this->run_ability( 'events-certificates/export-data', array( 'sections' => array() ) )->get_status(), 'Say what to export.' );

		// Imported again with the same data: nothing is added twice.
		$same = $this->run_ability(
			'events-certificates/import-data',
			array(
				'bundle'   => $bundle,
				'sections' => array( 'certificates' ),
			)
		);
		$this->assertSame( 200, $same->get_status() );
		$summary = $same->get_data()['summary'];
		$this->assertSame( 0, (int) ( $summary['certificates']['added'] ?? 0 ) );
		$this->assertSame( 2, (int) ( $summary['certificates']['skipped'] ?? 0 ) );

		// Rewriting what is there, or the settings, asks for confirm.
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/import-data',
				array(
					'bundle'   => $bundle,
					'sections' => array( 'certificates' ),
					'existing' => 'update',
				)
			)->get_status()
		);
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/import-data',
				array(
					'bundle'   => array(
						'sections' => array( 'settings' ),
						'$schema'  => 'events-certificates/bundle/1',
					),
					'sections' => array( 'settings' ),
				)
			)->get_status()
		);
		$this->assertSame(
			400,
			$this->run_ability(
				'events-certificates/import-data',
				array(
					'bundle'   => array( 'nope' => 1 ),
					'sections' => array( 'events' ),
				)
			)->get_status(),
			'That is not a bundle.'
		);
	}

	/**
	 * Export and Import of the data are off where the site switched them off (ADR 0044): the abilities say so and do nothing.
	 */
	public function test_data_export_and_import_follow_the_restrictions() {
		$this->event_with_certificates();
		add_filter( 'evcert_allow_export', '__return_false' );
		add_filter( 'evcert_allow_import', '__return_false' );
		$out = $this->run_ability( 'events-certificates/export-data', array( 'sections' => array( 'events' ) ) );
		$this->assertSame( 403, $out->get_status() );
		$this->assertSame(
			403,
			$this->run_ability(
				'events-certificates/import-data',
				array(
					'bundle'   => array(
						'$schema'  => 'events-certificates/bundle/1',
						'sections' => array(),
					),
					'sections' => array( 'events' ),
				)
			)->get_status()
		);
		remove_filter( 'evcert_allow_export', '__return_false' );
		remove_filter( 'evcert_allow_import', '__return_false' );
		$this->assertSame( 200, $this->run_ability( 'events-certificates/export-data', array( 'sections' => array( 'events' ) ) )->get_status() );
	}
}
