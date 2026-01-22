/**
 * Graph generators for testing and demonstration
 * All graphs start with nodes in a random central disk
 */

import type { Graph, GraphNode, GraphEdge } from './types';

/** Place node randomly in a disk of given radius */
function randomDiskPosition(radius: number): { x: number; y: number } {
	const r = Math.sqrt(Math.random()) * radius;
	const angle = Math.random() * Math.PI * 2;
	return {
		x: Math.cos(angle) * r,
		y: Math.sin(angle) * r
	};
}

/**
 * Generate a random graph
 */
export function generateRandomGraph(
	nodeCount: number,
	edgeCount: number,
	initialRadius: number = 50
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	for (let i = 0; i < nodeCount; i++) {
		const pos = randomDiskPosition(initialRadius);
		nodes.push({
			id: i,
			x: pos.x,
			y: pos.y,
			mass: 1,
			degree: 0,
			cluster: 0 // No cluster
		});
	}

	const edgeSet = new Set<string>();
	let attempts = 0;
	const maxAttempts = edgeCount * 10;

	while (edges.length < edgeCount && attempts < maxAttempts) {
		attempts++;
		const source = Math.floor(Math.random() * nodeCount);
		const target = Math.floor(Math.random() * nodeCount);

		if (source === target) continue;

		const key = source < target ? `${source}-${target}` : `${target}-${source}`;
		if (edgeSet.has(key)) continue;

		edgeSet.add(key);
		edges.push({ source, target });
		nodes[source].degree++;
		nodes[target].degree++;
	}

	return { nodes, edges };
}

/**
 * Generate a clustered graph with distinct cluster IDs for coloring
 */
export function generateClusteredGraph(
	clusterCount: number,
	nodesPerCluster: number,
	intraClusterDensity: number = 4,
	interClusterEdges: number = 20,
	initialRadius: number = 50
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	function addEdge(s: number, t: number) {
		if (s === t) return false;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return false;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
		return true;
	}

	// Create nodes with cluster IDs
	for (let c = 0; c < clusterCount; c++) {
		for (let i = 0; i < nodesPerCluster; i++) {
			const pos = randomDiskPosition(initialRadius);
			nodes.push({
				id: nodes.length,
				x: pos.x,
				y: pos.y,
				mass: 1,
				degree: 0,
				cluster: c + 1 // Cluster IDs start at 1
			});
		}
	}

	// Add intra-cluster edges
	for (let c = 0; c < clusterCount; c++) {
		const startIdx = c * nodesPerCluster;
		
		// Ring for connectivity
		for (let i = 0; i < nodesPerCluster; i++) {
			const next = (i + 1) % nodesPerCluster;
			addEdge(startIdx + i, startIdx + next);
		}

		// Random edges for density
		const targetEdges = Math.floor(nodesPerCluster * intraClusterDensity / 2);
		let added = 0;
		let attempts = 0;
		while (added < targetEdges && attempts < targetEdges * 5) {
			attempts++;
			const a = startIdx + Math.floor(Math.random() * nodesPerCluster);
			const b = startIdx + Math.floor(Math.random() * nodesPerCluster);
			if (addEdge(a, b)) added++;
		}
	}

	// Add inter-cluster edges
	for (let c = 0; c < clusterCount; c++) {
		const nextC = (c + 1) % clusterCount;
		const edgesPerPair = Math.floor(interClusterEdges / clusterCount);
		
		for (let i = 0; i < edgesPerPair; i++) {
			const a = c * nodesPerCluster + Math.floor(Math.random() * nodesPerCluster);
			const b = nextC * nodesPerCluster + Math.floor(Math.random() * nodesPerCluster);
			addEdge(a, b);
		}
	}

	return { nodes, edges };
}

/**
 * Generate a scale-free graph
 */
export function generateScaleFreeGraph(
	nodeCount: number,
	edgesPerNewNode: number = 2,
	initialRadius: number = 50
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	for (let i = 0; i < nodeCount; i++) {
		const pos = randomDiskPosition(initialRadius);
		nodes.push({
			id: i,
			x: pos.x,
			y: pos.y,
			mass: 1,
			degree: 0,
			cluster: 0
		});
	}

	const initialNodes = Math.max(edgesPerNewNode + 1, 3);
	for (let i = 0; i < initialNodes; i++) {
		for (let j = i + 1; j < initialNodes; j++) {
			edges.push({ source: i, target: j });
			nodes[i].degree++;
			nodes[j].degree++;
		}
	}

	for (let i = initialNodes; i < nodeCount; i++) {
		const totalDegree = nodes.slice(0, i).reduce((sum, n) => sum + n.degree + 1, 0);
		const targets = new Set<number>();
		let attempts = 0;
		
		while (targets.size < edgesPerNewNode && attempts < edgesPerNewNode * 20) {
			attempts++;
			let r = Math.random() * totalDegree;
			for (let j = 0; j < i; j++) {
				r -= nodes[j].degree + 1;
				if (r <= 0) {
					targets.add(j);
					break;
				}
			}
		}

		for (const target of targets) {
			edges.push({ source: i, target });
			nodes[i].degree++;
			nodes[target].degree++;
		}
	}

	return { nodes, edges };
}

/**
 * Generate a grid graph
 */
export function generateGridGraph(
	rows: number,
	cols: number,
	initialRadius: number = 50
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	for (let i = 0; i < rows * cols; i++) {
		const pos = randomDiskPosition(initialRadius);
		nodes.push({
			id: i,
			x: pos.x,
			y: pos.y,
			mass: 1,
			degree: 0,
			cluster: 0
		});
	}

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const idx = r * cols + c;
			if (c < cols - 1) {
				edges.push({ source: idx, target: idx + 1 });
				nodes[idx].degree++;
				nodes[idx + 1].degree++;
			}
			if (r < rows - 1) {
				edges.push({ source: idx, target: idx + cols });
				nodes[idx].degree++;
				nodes[idx + cols].degree++;
			}
		}
	}

	return { nodes, edges };
}

/**
 * Preset configurations
 */
export const GRAPH_PRESETS = {
	small: () => generateRandomGraph(100, 250),
	medium: () => generateRandomGraph(500, 1500),
	large: () => generateRandomGraph(2000, 6000),
	clusters: () => generateClusteredGraph(5, 1000, 4, 50),
	clusters20k: () => generateClusteredGraph(10, 2000, 4, 100), // 10 clusters × 2000 = 20k nodes
	scaleFree: () => generateScaleFreeGraph(500, 2),
	grid: () => generateGridGraph(20, 20)
} as const;

export type GraphPreset = keyof typeof GRAPH_PRESETS;
