/**
 * Core types for the graph embedding system
 */

export interface GraphNode {
	id: number;
	x: number;
	y: number;
	mass: number;
	degree: number;
	cluster: number; // Cluster ID for coloring (0 = no cluster)
}

export interface GraphEdge {
	source: number;
	target: number;
}

export interface Graph {
	nodes: GraphNode[];
	edges: GraphEdge[];
}

export type NodeShape = 'circle' | 'square' | 'triangle';
export type NodeColorMode = 'cluster' | 'velocity' | 'degree';
export type EdgeColorMode = 'uniform' | 'tension';

export interface SimulationParams {
	gravity: number;           // UI: 0-1, scaled down in shader
	gravityCenter: { x: number; y: number };
	repulsionStrength: number;
	repulsionRange: number;    // Cutoff distance for repulsion (higher = more global)
	attractionStrength: number;
	damping: number;           // Friction: 0=none, 1=high
	maxDisplacement: number;
	edgeOpacity: number;
	nodeOpacity: number;       // Node transparency
	nodeSize: number;
	nodeShape: NodeShape;
	nodeColor: NodeColorMode;  // How to color nodes
	edgeColor: EdgeColorMode;  // How to color edges
	speed: number;
}

// Balanced defaults
export const DEFAULT_PARAMS: SimulationParams = {
	gravity: 0.1,              // UI shows 0-1, shader scales by 0.0001
	gravityCenter: { x: 0, y: 0 },
	repulsionStrength: 1.0,
	repulsionRange: 500,       // Distance cutoff for repulsion (UI: 100-2000)
	attractionStrength: 2.0,
	damping: 0.5,              // Friction: gentler curve now
	maxDisplacement: 5.0,
	edgeOpacity: 0.4,
	nodeOpacity: 1.0,          // Fully opaque by default
	nodeSize: 0.3,
	nodeShape: 'circle',
	nodeColor: 'cluster',      // Default: color nodes by cluster
	edgeColor: 'uniform',      // Default: uniform gray edges
	speed: 4.0                 // Faster default for quicker convergence
};

export interface ViewTransform {
	scale: number;
	offsetX: number;
	offsetY: number;
}

export const DEFAULT_VIEW: ViewTransform = {
	scale: 0.002,
	offsetX: 0,
	offsetY: 0
};
