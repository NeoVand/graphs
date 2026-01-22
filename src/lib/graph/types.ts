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

export interface SimulationParams {
	gravity: number;
	gravityCenter: { x: number; y: number };
	repulsionStrength: number;
	attractionStrength: number;
	damping: number;
	maxDisplacement: number;
	edgeOpacity: number;
	nodeSize: number;
	speed: number;
}

// Balanced defaults
export const DEFAULT_PARAMS: SimulationParams = {
	gravity: 0.001,
	gravityCenter: { x: 0, y: 0 },
	repulsionStrength: 1.0,
	attractionStrength: 2.0,
	damping: 0.9,
	maxDisplacement: 5.0,
	edgeOpacity: 0.4,
	nodeSize: 0.3,
	speed: 1.0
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
