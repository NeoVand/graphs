/**
 * GPU Buffer management for graph simulation
 * Uses Structure of Arrays (SoA) layout for optimal memory coalescing
 */

import type { Graph } from '../graph/types';

export interface GraphBuffers {
	positions: GPUBuffer;
	velocities: GPUBuffer;
	forces: GPUBuffer;
	edges: GPUBuffer;
	// Adjacency list for O(degree) attraction lookup
	adjOffsets: GPUBuffer;  // For each node: start index in adjNeighbors
	adjNeighbors: GPUBuffer; // Flattened list of neighbor IDs
	nodeCount: number;
	edgeCount: number;
}

export interface UniformBuffers {
	simulation: GPUBuffer;
	view: GPUBuffer;
}

/**
 * Build adjacency list from edge list
 */
function buildAdjacencyList(nodeCount: number, edges: { source: number; target: number }[]): {
	offsets: Uint32Array;
	neighbors: Uint32Array;
} {
	// Count degree for each node (edges are bidirectional)
	const degree = new Uint32Array(nodeCount);
	for (const edge of edges) {
		degree[edge.source]++;
		degree[edge.target]++;
	}

	// Build offset array (exclusive prefix sum)
	const offsets = new Uint32Array(nodeCount + 1);
	offsets[0] = 0;
	for (let i = 0; i < nodeCount; i++) {
		offsets[i + 1] = offsets[i] + degree[i];
	}

	// Total neighbor entries = 2 * edges (each edge appears twice)
	const totalNeighbors = offsets[nodeCount];
	const neighbors = new Uint32Array(totalNeighbors);

	// Current write position for each node
	const writePos = new Uint32Array(nodeCount);
	for (let i = 0; i < nodeCount; i++) {
		writePos[i] = offsets[i];
	}

	// Fill neighbor list
	for (const edge of edges) {
		const s = edge.source;
		const t = edge.target;
		neighbors[writePos[s]++] = t;
		neighbors[writePos[t]++] = s;
	}

	return { offsets, neighbors };
}

/**
 * Create GPU buffers for graph data
 */
export function createGraphBuffers(device: GPUDevice, graph: Graph): GraphBuffers {
	const nodeCount = graph.nodes.length;
	const edgeCount = graph.edges.length;

	// Position data: [x, y, z, mass]
	const positionData = new Float32Array(nodeCount * 4);
	for (let i = 0; i < nodeCount; i++) {
		const node = graph.nodes[i];
		positionData[i * 4 + 0] = node.x;
		positionData[i * 4 + 1] = node.y;
		positionData[i * 4 + 2] = 0;
		positionData[i * 4 + 3] = node.mass;
	}

	// Velocity data: [vx, vy, cluster, degree]
	const velocityData = new Float32Array(nodeCount * 4);
	for (let i = 0; i < nodeCount; i++) {
		velocityData[i * 4 + 2] = graph.nodes[i].cluster; // Cluster ID for coloring
		velocityData[i * 4 + 3] = graph.nodes[i].degree;
	}

	// Force accumulator
	const forceData = new Float32Array(nodeCount * 4);

	// Edge data: [source, target] - still needed for edge rendering
	const edgeData = new Uint32Array(edgeCount * 2);
	for (let i = 0; i < edgeCount; i++) {
		edgeData[i * 2 + 0] = graph.edges[i].source;
		edgeData[i * 2 + 1] = graph.edges[i].target;
	}

	// Build adjacency list
	const { offsets: adjOffsetsData, neighbors: adjNeighborsData } = buildAdjacencyList(nodeCount, graph.edges);

	const positions = device.createBuffer({
		label: 'Positions',
		size: positionData.byteLength,
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
		mappedAtCreation: true
	});
	new Float32Array(positions.getMappedRange()).set(positionData);
	positions.unmap();

	const velocities = device.createBuffer({
		label: 'Velocities',
		size: velocityData.byteLength,
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
		mappedAtCreation: true
	});
	new Float32Array(velocities.getMappedRange()).set(velocityData);
	velocities.unmap();

	const forces = device.createBuffer({
		label: 'Forces',
		size: forceData.byteLength,
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
		mappedAtCreation: true
	});
	new Float32Array(forces.getMappedRange()).set(forceData);
	forces.unmap();

	const edges = device.createBuffer({
		label: 'Edges',
		size: Math.max(edgeData.byteLength, 8),
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
		mappedAtCreation: true
	});
	new Uint32Array(edges.getMappedRange()).set(edgeData);
	edges.unmap();

	// Adjacency list buffers
	const adjOffsets = device.createBuffer({
		label: 'AdjOffsets',
		size: adjOffsetsData.byteLength,
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
		mappedAtCreation: true
	});
	new Uint32Array(adjOffsets.getMappedRange()).set(adjOffsetsData);
	adjOffsets.unmap();

	const adjNeighbors = device.createBuffer({
		label: 'AdjNeighbors',
		size: Math.max(adjNeighborsData.byteLength, 4),
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
		mappedAtCreation: true
	});
	new Uint32Array(adjNeighbors.getMappedRange()).set(adjNeighborsData);
	adjNeighbors.unmap();

	return { positions, velocities, forces, edges, adjOffsets, adjNeighbors, nodeCount, edgeCount };
}

/**
 * Create uniform buffers
 */
export function createUniformBuffers(device: GPUDevice): UniformBuffers {
	const simulation = device.createBuffer({
		label: 'Simulation Uniforms',
		size: 64,
		usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
	});

	const view = device.createBuffer({
		label: 'View Uniforms',
		size: 64,  // 10 floats, padded to 16
		usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
	});

	return { simulation, view };
}

/**
 * Update simulation uniforms
 */
export function updateSimulationUniforms(
	device: GPUDevice,
	buffer: GPUBuffer,
	params: {
		nodeCount: number;
		edgeCount: number;
		repulsion: number;
		repulsionRange: number;
		attraction: number;
		gravity: number;
		damping: number;
		maxSpeed: number;
	}
): void {
	const data = new Float32Array(16);
	data[0] = params.nodeCount;
	data[1] = params.edgeCount;
	data[2] = params.repulsion;
	data[3] = params.repulsionRange;
	data[4] = params.attraction;
	data[5] = params.gravity;
	data[6] = params.damping;
	data[7] = params.maxSpeed;
	device.queue.writeBuffer(buffer, 0, data);
}

/**
 * Update view uniforms
 */
export function updateViewUniforms(
	device: GPUDevice,
	buffer: GPUBuffer,
	params: {
		scale: number;
		offsetX: number;
		offsetY: number;
		aspect: number;
		width: number;
		height: number;
		edgeOpacity: number;
		nodeOpacity: number;
		nodeSize: number;
		nodeShape: number;    // 0=circle, 1=square, 2=triangle
		nodeColorMode: number; // 0=cluster, 1=velocity, 2=degree
		edgeColorMode: number; // 0=uniform, 1=tension
	}
): void {
	const data = new Float32Array(16);
	data[0] = params.scale;
	data[1] = params.offsetX;
	data[2] = params.offsetY;
	data[3] = params.aspect;
	data[4] = params.width;
	data[5] = params.height;
	data[6] = params.edgeOpacity;
	data[7] = params.nodeOpacity;
	data[8] = params.nodeSize;
	data[9] = params.nodeShape;
	data[10] = params.nodeColorMode;
	data[11] = params.edgeColorMode;
	device.queue.writeBuffer(buffer, 0, data);
}

export function destroyGraphBuffers(buffers: GraphBuffers): void {
	buffers.positions.destroy();
	buffers.velocities.destroy();
	buffers.forces.destroy();
	buffers.edges.destroy();
	buffers.adjOffsets.destroy();
	buffers.adjNeighbors.destroy();
}

export function destroyUniformBuffers(buffers: UniformBuffers): void {
	buffers.simulation.destroy();
	buffers.view.destroy();
}
