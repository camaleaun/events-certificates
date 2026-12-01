import type { APIRoute } from 'astro';
import { ordered } from '@libs/docs';

// Every doc page as Markdown at /docs/<group>/<page>.md, for agents.
export async function getStaticPaths() {
	return ( await ordered() ).map( ( doc ) => ( { params: { slug: doc.id }, props: { doc } } ) );
}

export const GET: APIRoute = ( { props } ) => {
	const { doc } = props as { doc: { title: string; description: string; entry: { body?: string } } };

	return new Response( `# ${ doc.title }\n\n> ${ doc.description }\n\n${ doc.entry.body ?? '' }\n`, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } } );
};
