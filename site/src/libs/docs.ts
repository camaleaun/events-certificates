import { execFileSync } from 'node:child_process';
import { getCollection, type CollectionEntry } from 'astro:content';
import { sidebar } from '@data/sidebar';
import { defaultLocale } from './i18n';

export type Doc = CollectionEntry< 'docs' >;

/** A page of the docs in a language: its text, whether that text is a translation, and whether the English page changed since. */
export interface LocalDoc {
	id: string;
	title: string;
	description: string;
	/** The entry whose body is shown: the translation, or the English page when there is none. */
	entry: CollectionEntry< 'docs' > | CollectionEntry< 'docsI18n' >;
	translated: boolean;
	outdated: boolean;
}

/** Whether a page is shown in English (a page with `locales` that leaves English out is translators' source only). */
export const shown = ( doc: Doc ) => ! doc.data.locales || doc.data.locales.includes( 'en' );

/** Whether the English page changed after the commit a translation says it was made from (when git cannot tell, it has not). */
const changedSince = ( id: string, commit?: string ): boolean => {
	if ( ! commit ) {
		return false;
	}
	try {
		execFileSync( 'git', [ 'diff', '--quiet', commit, 'HEAD', '--', `site/src/content/docs/${ id }.md` ], { cwd: process.cwd(), stdio: 'ignore' } );
		return false;
	} catch ( error ) {
		return ( error as { status?: number } ).status === 1;
	}
};

/** The docs in the sidebar's order, grouped, in a language; throws when the sidebar and the files disagree. A page with no translation is the English one. */
export async function groups( code: string = defaultLocale.code ) {
	const all = await getCollection( 'docs' );
	const byId = new Map( all.map( ( doc ) => [ doc.id, doc ] ) );
	const listed = sidebar.flatMap( ( group ) => group.pages );
	for ( const id of listed ) {
		if ( ! byId.has( id ) ) {
			throw new Error( `The sidebar lists "${ id }" but there is no such page.` );
		}
	}
	for ( const id of byId.keys() ) {
		if ( ! listed.includes( id ) ) {
			throw new Error( `The page "${ id }" is not in the sidebar (src/data/sidebar.ts).` );
		}
	}
	const translations = new Map(
		code === defaultLocale.code ? [] : ( await getCollection( 'docsI18n' ) ).filter( ( doc ) => doc.id.startsWith( `${ code }/docs/` ) ).map( ( doc ) => [ doc.id.slice( `${ code }/docs/`.length ), doc ] ),
	);

	return sidebar.map( ( group ) => ( {
		title: group.title,
		docs: group.pages
			.map( ( id ) => byId.get( id ) as Doc )
			.filter( shown )
			.map( ( doc ): LocalDoc => {
				const translation = translations.get( doc.id );
				return translation
					? { id: doc.id, title: translation.data.title, description: translation.data.description, entry: translation, translated: true, outdated: changedSince( doc.id, translation.data.translatedFrom ) }
					: { id: doc.id, title: doc.data.title, description: doc.data.description, entry: doc, translated: code === defaultLocale.code, outdated: false };
			} ),
	} ) );
}

export async function ordered( code: string = defaultLocale.code ) {
	return ( await groups( code ) ).flatMap( ( group ) => group.docs );
}
