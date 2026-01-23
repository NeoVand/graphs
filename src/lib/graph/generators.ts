/**
 * Graph generators for testing and demonstration
 * All graphs start with nodes in a random central disk
 */

import type { Graph, GraphNode, GraphEdge } from './types';

/** Place node randomly in a disk of given radius */
function randomDiskPosition(radius: number): { x: number; y: number } {
	const r = Math.sqrt(Math.random()) * radius;
	const angle = Math.random() * Math.PI * 2;
	return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}

/** Create node helper */
function createNode(id: number, cluster: number = 0, radius: number = 50): GraphNode {
	const pos = randomDiskPosition(radius);
	return { id, x: pos.x, y: pos.y, mass: 1, degree: 0, cluster };
}

/**
 * Random Erdős-Rényi graph
 */
export function generateRandomGraph(nodeCount: number, edgeCount: number): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	for (let i = 0; i < nodeCount; i++) nodes.push(createNode(i));

	let attempts = 0;
	while (edges.length < edgeCount && attempts < edgeCount * 10) {
		attempts++;
		const s = Math.floor(Math.random() * nodeCount);
		const t = Math.floor(Math.random() * nodeCount);
		if (s === t) continue;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) continue;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	return { nodes, edges };
}

/**
 * Clustered communities
 */
export function generateClusteredGraph(
	clusterCount: number,
	nodesPerCluster: number,
	intraEdgesPerNode: number = 4,
	interClusterEdges: number = 20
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

	for (let c = 0; c < clusterCount; c++) {
		for (let i = 0; i < nodesPerCluster; i++) {
			nodes.push(createNode(nodes.length, c + 1));
		}
	}

	for (let c = 0; c < clusterCount; c++) {
		const start = c * nodesPerCluster;
		// Ring
		for (let i = 0; i < nodesPerCluster; i++) {
			addEdge(start + i, start + ((i + 1) % nodesPerCluster));
		}
		// Random intra-cluster
		const target = nodesPerCluster * intraEdgesPerNode / 2;
		let added = 0, att = 0;
		while (added < target && att < target * 5) {
			att++;
			const a = start + Math.floor(Math.random() * nodesPerCluster);
			const b = start + Math.floor(Math.random() * nodesPerCluster);
			if (addEdge(a, b)) added++;
		}
	}

	// Inter-cluster
	for (let c = 0; c < clusterCount; c++) {
		const nextC = (c + 1) % clusterCount;
		for (let i = 0; i < interClusterEdges / clusterCount; i++) {
			const a = c * nodesPerCluster + Math.floor(Math.random() * nodesPerCluster);
			const b = nextC * nodesPerCluster + Math.floor(Math.random() * nodesPerCluster);
			addEdge(a, b);
		}
	}

	return { nodes, edges };
}

/**
 * Scale-free (Barabási-Albert)
 */
export function generateScaleFreeGraph(nodeCount: number, edgesPerNode: number = 2): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	for (let i = 0; i < nodeCount; i++) nodes.push(createNode(i));

	const initial = Math.max(edgesPerNode + 1, 3);
	for (let i = 0; i < initial; i++) {
		for (let j = i + 1; j < initial; j++) {
			edges.push({ source: i, target: j });
			nodes[i].degree++;
			nodes[j].degree++;
		}
	}

	for (let i = initial; i < nodeCount; i++) {
		const totalDeg = nodes.slice(0, i).reduce((s, n) => s + n.degree + 1, 0);
		const targets = new Set<number>();
		let att = 0;
		while (targets.size < edgesPerNode && att < edgesPerNode * 20) {
			att++;
			let r = Math.random() * totalDeg;
			for (let j = 0; j < i; j++) {
				r -= nodes[j].degree + 1;
				if (r <= 0) { targets.add(j); break; }
			}
		}
		for (const t of targets) {
			edges.push({ source: i, target: t });
			nodes[i].degree++;
			nodes[t].degree++;
		}
	}

	return { nodes, edges };
}

/**
 * Grid/Lattice
 */
export function generateGridGraph(rows: number, cols: number): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	for (let i = 0; i < rows * cols; i++) nodes.push(createNode(i));

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const i = r * cols + c;
			if (c < cols - 1) {
				edges.push({ source: i, target: i + 1 });
				nodes[i].degree++;
				nodes[i + 1].degree++;
			}
			if (r < rows - 1) {
				edges.push({ source: i, target: i + cols });
				nodes[i].degree++;
				nodes[i + cols].degree++;
			}
		}
	}

	return { nodes, edges };
}

/**
 * Small-world (Watts-Strogatz) - SPARSE version
 * k = neighbors on each side (k=1 means connect to 1 neighbor on each side = 2 edges per node)
 */
export function generateSmallWorldGraph(
	nodeCount: number,
	k: number = 2,  // Neighbors per side (sparse: 1-2)
	beta: number = 0.1
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	const numBands = Math.min(10, Math.ceil(nodeCount / 500));
	for (let i = 0; i < nodeCount; i++) {
		nodes.push(createNode(i, Math.floor(i / (nodeCount / numBands)) + 1));
	}

	function addEdge(s: number, t: number) {
		if (s === t) return;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	for (let i = 0; i < nodeCount; i++) {
		for (let j = 1; j <= k; j++) {
			const neighbor = (i + j) % nodeCount;
			if (Math.random() < beta) {
				let newTarget = Math.floor(Math.random() * nodeCount);
				let att = 0;
				while ((newTarget === i || edgeSet.has(i < newTarget ? `${i}-${newTarget}` : `${newTarget}-${i}`)) && att < 50) {
					newTarget = Math.floor(Math.random() * nodeCount);
					att++;
				}
				addEdge(i, newTarget);
			} else {
				addEdge(i, neighbor);
			}
		}
	}

	return { nodes, edges };
}

/**
 * Hierarchical tree with optional shortcuts
 */
export function generateTreeGraph(
	levels: number,
	branching: number,
	shortcutProb: number = 0.01
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	function addEdge(s: number, t: number) {
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	nodes.push(createNode(0, 1));
	let current = [0];
	
	for (let level = 1; level < levels; level++) {
		const next: number[] = [];
		for (const parent of current) {
			for (let b = 0; b < branching; b++) {
				const child = nodes.length;
				nodes.push(createNode(child, level + 1));
				addEdge(parent, child);
				next.push(child);
			}
		}
		current = next;
	}

	// Shortcuts
	const n = nodes.length;
	const numShortcuts = Math.floor(n * shortcutProb);
	for (let s = 0; s < numShortcuts; s++) {
		addEdge(Math.floor(Math.random() * n), Math.floor(Math.random() * n));
	}

	return { nodes, edges };
}

/**
 * Ring of sparse clusters (not fully connected cliques)
 * Each cluster is a ring with some random internal edges
 */
export function generateRingOfClusters(
	clusterCount: number,
	nodesPerCluster: number,
	internalEdgesPerNode: number = 3,
	bridgeEdges: number = 3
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

	// Create clusters
	for (let c = 0; c < clusterCount; c++) {
		const start = c * nodesPerCluster;
		for (let i = 0; i < nodesPerCluster; i++) {
			nodes.push(createNode(start + i, c + 1));
		}
		// Ring within cluster
		for (let i = 0; i < nodesPerCluster; i++) {
			addEdge(start + i, start + ((i + 1) % nodesPerCluster));
		}
		// Random internal edges
		const target = nodesPerCluster * internalEdgesPerNode / 2;
		let added = 0, att = 0;
		while (added < target && att < target * 5) {
			att++;
			const a = start + Math.floor(Math.random() * nodesPerCluster);
			const b = start + Math.floor(Math.random() * nodesPerCluster);
			if (addEdge(a, b)) added++;
		}
	}

	// Bridge edges between adjacent clusters
	for (let c = 0; c < clusterCount; c++) {
		const nextC = (c + 1) % clusterCount;
		const startA = c * nodesPerCluster;
		const startB = nextC * nodesPerCluster;
		for (let i = 0; i < bridgeEdges; i++) {
			addEdge(startA + Math.floor(Math.random() * nodesPerCluster),
			        startB + Math.floor(Math.random() * nodesPerCluster));
		}
	}

	return { nodes, edges };
}

/**
 * Core-periphery structure
 */
export function generateCorePeriphery(
	coreSize: number,
	peripherySize: number,
	coreDensity: number = 0.15,
	peripheryLinks: number = 2
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	function addEdge(s: number, t: number) {
		if (s === t) return;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	for (let i = 0; i < coreSize; i++) nodes.push(createNode(i, 1));
	for (let i = 0; i < coreSize; i++) {
		for (let j = i + 1; j < coreSize; j++) {
			if (Math.random() < coreDensity) addEdge(i, j);
		}
	}

	for (let i = 0; i < peripherySize; i++) {
		const id = coreSize + i;
		nodes.push(createNode(id, 2));
		const targets = new Set<number>();
		while (targets.size < peripheryLinks) {
			targets.add(Math.floor(Math.random() * coreSize));
		}
		for (const t of targets) addEdge(id, t);
	}

	return { nodes, edges };
}

/**
 * Binary tree
 */
export function generateBinaryTree(levels: number): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	const nodeCount = Math.pow(2, levels) - 1;
	for (let i = 0; i < nodeCount; i++) {
		nodes.push(createNode(i, Math.floor(Math.log2(i + 1)) + 1));
	}

	for (let i = 0; i < nodeCount; i++) {
		const left = 2 * i + 1;
		const right = 2 * i + 2;
		if (left < nodeCount) {
			edges.push({ source: i, target: left });
			nodes[i].degree++;
			nodes[left].degree++;
		}
		if (right < nodeCount) {
			edges.push({ source: i, target: right });
			nodes[i].degree++;
			nodes[right].degree++;
		}
	}

	return { nodes, edges };
}

/**
 * Barbell - two clusters connected by a path
 */
export function generateBarbell(clusterSize: number, pathLen: number): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	function addEdge(s: number, t: number) {
		if (s === t) return;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	// First cluster (ring + random)
	for (let i = 0; i < clusterSize; i++) nodes.push(createNode(i, 1));
	for (let i = 0; i < clusterSize; i++) addEdge(i, (i + 1) % clusterSize);
	for (let i = 0; i < clusterSize * 2; i++) {
		addEdge(Math.floor(Math.random() * clusterSize), Math.floor(Math.random() * clusterSize));
	}

	// Path
	const pathStart = clusterSize;
	for (let i = 0; i < pathLen; i++) {
		nodes.push(createNode(pathStart + i, 2));
		if (i === 0) addEdge(Math.floor(Math.random() * clusterSize), pathStart);
		else addEdge(pathStart + i - 1, pathStart + i);
	}

	// Second cluster
	const secondStart = clusterSize + pathLen;
	for (let i = 0; i < clusterSize; i++) nodes.push(createNode(secondStart + i, 3));
	for (let i = 0; i < clusterSize; i++) addEdge(secondStart + i, secondStart + ((i + 1) % clusterSize));
	for (let i = 0; i < clusterSize * 2; i++) {
		addEdge(secondStart + Math.floor(Math.random() * clusterSize), secondStart + Math.floor(Math.random() * clusterSize));
	}
	addEdge(pathStart + pathLen - 1, secondStart + Math.floor(Math.random() * clusterSize));

	return { nodes, edges };
}

/**
 * Polar/Radial grid with doubling - clean spoke pattern
 * Nodes double at specific rings to maintain angular alignment
 */
export function generatePolarGrid(
	rings: number,
	spokes: number = 8,
	doublingInterval: number = 3
): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	function addEdge(s: number, t: number) {
		if (s === t) return;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	// Track ring info: [startIndex, nodeCount, currentSpokes]
	const ringInfo: { start: number; count: number; spokes: number }[] = [];

	// Center node
	nodes.push({
		id: 0, x: Math.random() * 10 - 5, y: Math.random() * 10 - 5,
		mass: 1, degree: 0, cluster: 1
	});
	ringInfo.push({ start: 0, count: 1, spokes: 1 });

	// Build rings - spokes double every doublingInterval rings
	let currentSpokes = spokes;
	for (let r = 1; r <= rings; r++) {
		// Double spokes at intervals
		if (r > 1 && (r - 1) % doublingInterval === 0) {
			currentSpokes *= 2;
		}

		const start = nodes.length;
		ringInfo.push({ start, count: currentSpokes, spokes: currentSpokes });

		for (let i = 0; i < currentSpokes; i++) {
			nodes.push({
				id: nodes.length,
				x: Math.random() * 10 - 5,
				y: Math.random() * 10 - 5,
				mass: 1,
				degree: 0,
				cluster: (r % 8) + 1
			});
		}
	}

	// Connect within each ring (circular)
	for (let r = 1; r <= rings; r++) {
		const { start, count } = ringInfo[r];
		for (let i = 0; i < count; i++) {
			addEdge(start + i, start + ((i + 1) % count));
		}
	}

	// Connect center to first ring
	for (let i = 0; i < ringInfo[1].count; i++) {
		addEdge(0, ringInfo[1].start + i);
	}

	// Connect between adjacent rings (radial spokes)
	for (let r = 1; r < rings; r++) {
		const inner = ringInfo[r];
		const outer = ringInfo[r + 1];

		if (outer.spokes === inner.spokes) {
			// Same spoke count - 1:1 connections
			for (let i = 0; i < inner.count; i++) {
				addEdge(inner.start + i, outer.start + i);
			}
		} else {
			// Outer has 2x spokes - each inner connects to 2 outer
			for (let i = 0; i < inner.count; i++) {
				addEdge(inner.start + i, outer.start + i * 2);
				addEdge(inner.start + i, outer.start + i * 2 + 1);
			}
		}
	}

	return { nodes, edges };
}

/**
 * Hexagonal grid - triangular lattice that tiles the plane
 */
export function generateHexGrid(rows: number, cols: number): Graph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];
	const edgeSet = new Set<string>();

	function addEdge(s: number, t: number) {
		if (s === t) return;
		const key = s < t ? `${s}-${t}` : `${t}-${s}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source: s, target: t });
		nodes[s].degree++;
		nodes[t].degree++;
	}

	// Create nodes
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			nodes.push({
				id: nodes.length,
				x: Math.random() * 10 - 5,
				y: Math.random() * 10 - 5,
				mass: 1,
				degree: 0,
				cluster: ((r + c) % 6) + 1
			});
		}
	}

	const idx = (r: number, c: number) => r * cols + c;

	// Connect in hex pattern
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const i = idx(r, c);
			// Right neighbor
			if (c < cols - 1) addEdge(i, idx(r, c + 1));
			// Down neighbor
			if (r < rows - 1) addEdge(i, idx(r + 1, c));
			// Diagonal - depends on row parity for hex offset
			if (r < rows - 1) {
				if (r % 2 === 0 && c < cols - 1) {
					addEdge(i, idx(r + 1, c + 1));
				} else if (r % 2 === 1 && c > 0) {
					addEdge(i, idx(r + 1, c - 1));
				}
			}
		}
	}

	return { nodes, edges };
}

/**
 * Hyperbolic-style disk - tree structure with cross-links
 * Builds outward from center ensuring full connectivity
 */
export function generateHyperbolicDisk(
	totalNodes: number,
	branchFactor: number = 4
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

	// Create all nodes first
	for (let i = 0; i < totalNodes; i++) {
		nodes.push({
			id: i,
			x: Math.random() * 20 - 10,
			y: Math.random() * 20 - 10,
			mass: 1,
			degree: 0,
			cluster: 0 // Will set based on depth
		});
	}

	// Build tree structure: each node connects to ~branchFactor children
	// This guarantees connectivity
	const depth: number[] = new Array(totalNodes).fill(-1);
	depth[0] = 0;
	nodes[0].cluster = 1;
	
	let currentLevel = [0];
	let nextIdx = 1;
	let level = 1;

	while (nextIdx < totalNodes && currentLevel.length > 0) {
		const nextLevel: number[] = [];
		
		for (const parent of currentLevel) {
			// Each parent gets some children (varies for organic look)
			const numChildren = Math.floor(branchFactor * (0.5 + Math.random()));
			
			for (let c = 0; c < numChildren && nextIdx < totalNodes; c++) {
				const child = nextIdx++;
				depth[child] = level;
				nodes[child].cluster = (level % 8) + 1;
				addEdge(parent, child);
				nextLevel.push(child);
			}
		}
		
		currentLevel = nextLevel;
		level++;
	}

	// Add sibling connections within each level for richer structure
	// Group nodes by depth and connect nearby siblings
	const byDepth: number[][] = [];
	for (let i = 0; i < totalNodes; i++) {
		const d = depth[i];
		if (d >= 0) {
			if (!byDepth[d]) byDepth[d] = [];
			byDepth[d].push(i);
		}
	}

	for (const levelNodes of byDepth) {
		if (!levelNodes || levelNodes.length < 2) continue;
		// Connect some siblings (creates cycles, richer structure)
		const siblingEdges = Math.floor(levelNodes.length * 0.3);
		for (let i = 0; i < siblingEdges; i++) {
			const a = levelNodes[Math.floor(Math.random() * levelNodes.length)];
			const b = levelNodes[Math.floor(Math.random() * levelNodes.length)];
			addEdge(a, b);
		}
	}

	return { nodes, edges };
}

/**
 * Presets - all reasonable sizes that won't crash
 */
export const GRAPH_PRESETS = {
	// Basic
	small: () => generateRandomGraph(100, 200),
	medium: () => generateRandomGraph(500, 1200),
	large: () => generateRandomGraph(2000, 5000),
	
	// Clustered
	clusters: () => generateClusteredGraph(5, 1000, 3, 30),
	clusters20k: () => generateClusteredGraph(10, 2000, 3, 50),
	
	// Scale-free
	scaleFree: () => generateScaleFreeGraph(500, 2),
	scaleFree10k: () => generateScaleFreeGraph(10000, 2),
	
	// Lattice
	grid: () => generateGridGraph(20, 20),
	grid100: () => generateGridGraph(100, 100),
	
	// Small-world (sparse)
	smallWorld: () => generateSmallWorldGraph(5000, 2, 0.05),
	smallWorld20k: () => generateSmallWorldGraph(20000, 1, 0.03),
	
	// Trees
	tree: () => generateTreeGraph(7, 4, 0.005), // ~5k nodes
	binaryTree: () => generateBinaryTree(13), // ~8k nodes
	
	// Ring of clusters (sparse, not cliques)
	ring12: () => generateRingOfClusters(12, 400, 3, 4), // ~5k
	ring20: () => generateRingOfClusters(20, 1000, 2, 3), // 20k
	
	// Core-periphery
	corePeriphery: () => generateCorePeriphery(300, 2700, 0.1, 2),
	
	// Barbell
	barbell: () => generateBarbell(400, 30),
	
	// Polar grids (spokes double every N rings)
	polar: () => generatePolarGrid(12, 6, 3),     // ~1k nodes
	polar5k: () => generatePolarGrid(18, 8, 3),   // ~5k nodes
	polar20k: () => generatePolarGrid(22, 12, 3), // ~20k nodes
	
	// Hex grids (triangular lattice)
	hex: () => generateHexGrid(30, 30),           // ~900 nodes
	hex10k: () => generateHexGrid(100, 100),      // 10k nodes
	
	// Hyperbolic disk (tree + sibling links)
	hyperbolic: () => generateHyperbolicDisk(5000, 4),
	hyperbolic15k: () => generateHyperbolicDisk(15000, 3),
} as const;

export type GraphPreset = keyof typeof GRAPH_PRESETS;
