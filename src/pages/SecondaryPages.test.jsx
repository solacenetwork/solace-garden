import { describe, expect, it } from 'vitest';
import { About } from './About/index.jsx';
import { BuildInformation } from './About/BuildInformation.jsx';
import { Harvest } from './Harvest/index.jsx';
import { Help } from './Help/index.jsx';
import { PageHeader } from '../components/PageHeader.jsx';

function nodes(node) {
	if (node === null || node === undefined || typeof node === 'boolean') return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (typeof node !== 'object') return [node];
	if (node.type === PageHeader) return nodes(node.type(node.props));
	return [node, ...nodes(node.props?.children)];
}

function text(tree) {
	return nodes(tree).filter((node) => typeof node === 'string').join(' ').replace(/\s+/g, ' ').trim();
}

describe('secondary information pages', () => {
	it('provides a modest Help landing page with one functional Welcome action', () => {
		const tree = Help();
		const links = nodes(tree).filter((node) => node.type === 'a');
		const buttons = nodes(tree).filter((node) => node.type === 'button');

		expect(nodes(tree).filter((node) => node.type === 'h1').map(text)).toEqual(['Help']);
		expect(nodes(tree).filter((node) => node.type === 'h2').map(text)).toEqual([
			'Getting Started', 'Documentation', 'Support',
		]);
		expect(links.map(({ props }) => props.href)).toEqual(['/welcome']);
		expect(buttons).toHaveLength(0);
		expect(text(tree).match(/Planned for a future release\./g)).toHaveLength(2);
	});

	it('renders a semantic About page with project links and build information', () => {
		const tree = About();
		const heading = nodes(tree).find((node) => node.type === 'h1');
		const buildInformation = nodes(tree).filter((node) => node.type === BuildInformation);
		const links = nodes(tree).filter((node) => node.type === 'a');

		expect(heading.props).toMatchObject({ id: 'about-title', children: 'About SOLACE Garden' });
		expect(tree.props['aria-labelledby']).toBe('about-title');
		expect(buildInformation).toHaveLength(1);
		expect(links.map(({ props }) => props.href)).toEqual([
			'/dev/',
			'https://solace.network',
			'https://github.com/solacenetwork/solace-garden',
		]);
		expect(text(tree)).toContain('local-first data storage and offline use');

	});

	it('keeps Harvest contextual, nonfunctional, and linked back to Gardens', () => {
		const tree = Harvest();
		expect(text(nodes(tree).find((node) => node.type === 'h1'))).toBe('Harvest');
		expect(text(tree)).toContain('through your Gardens and Plant Groups in a future release');
		expect(nodes(tree).filter((node) => node.type === 'a').map(({ props }) => props.href))
			.toEqual(['/gardens']);
		expect(nodes(tree).some((node) => ['button', 'form', 'input'].includes(node.type))).toBe(false);
	});
});
