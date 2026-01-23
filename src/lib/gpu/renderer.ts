/**
 * WebGPU renderer for graph visualization
 */

import { createShaderModule, resizeCanvas } from './context';
import type { GPUContext } from './context';
import type { GraphBuffers, UniformBuffers } from './buffers';
import { updateViewUniforms } from './buffers';
import type { ViewTransform, SimulationParams } from '../graph/types';

import nodesShader from './shaders/nodes.wgsl?raw';
import edgesShader from './shaders/edges.wgsl?raw';

export interface RenderPipelines {
	nodesPipeline: GPURenderPipeline;
	edgesPipeline: GPURenderPipeline;
	nodesBindGroup: GPUBindGroup;
	edgesBindGroup: GPUBindGroup;
}

export function createRenderPipelines(
	gpuContext: GPUContext,
	graphBuffers: GraphBuffers,
	uniformBuffers: UniformBuffers
): RenderPipelines {
	const { device, format } = gpuContext;

	const nodesModule = createShaderModule(device, nodesShader, 'Nodes');
	const edgesModule = createShaderModule(device, edgesShader, 'Edges');

	const nodesLayout = device.createBindGroupLayout({
		entries: [
			{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } }, // positions
			{ binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } }, // velocities
			{ binding: 2, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } }, // forces
			{ binding: 3, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }, // view
		]
	});

	const edgesLayout = device.createBindGroupLayout({
		entries: [
			{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
			{ binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
			{ binding: 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
		]
	});

	// Standard alpha blending for all elements
	const blendState: GPUBlendState = {
		color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
		alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }
	};

	const nodesPipeline = device.createRenderPipeline({
		layout: device.createPipelineLayout({ bindGroupLayouts: [nodesLayout] }),
		vertex: { module: nodesModule, entryPoint: 'vs' },
		fragment: { module: nodesModule, entryPoint: 'fs', targets: [{ format, blend: blendState }] },
		primitive: { topology: 'triangle-list' }
	});

	const edgesPipeline = device.createRenderPipeline({
		layout: device.createPipelineLayout({ bindGroupLayouts: [edgesLayout] }),
		vertex: { module: edgesModule, entryPoint: 'vs' },
		fragment: { module: edgesModule, entryPoint: 'fs', targets: [{ format, blend: blendState }] },
		primitive: { topology: 'line-list' }
	});

	const nodesBindGroup = device.createBindGroup({
		layout: nodesLayout,
		entries: [
			{ binding: 0, resource: { buffer: graphBuffers.positions } },
			{ binding: 1, resource: { buffer: graphBuffers.velocities } },
			{ binding: 2, resource: { buffer: graphBuffers.forces } },
			{ binding: 3, resource: { buffer: uniformBuffers.view } },
		]
	});

	const edgesBindGroup = device.createBindGroup({
		layout: edgesLayout,
		entries: [
			{ binding: 0, resource: { buffer: graphBuffers.positions } },
			{ binding: 1, resource: { buffer: graphBuffers.edges } },
			{ binding: 2, resource: { buffer: uniformBuffers.view } },
		]
	});

	return { nodesPipeline, edgesPipeline, nodesBindGroup, edgesBindGroup };
}

// Map shape name to numeric value
const SHAPE_MAP: Record<string, number> = {
	'circle': 0,
	'square': 1,
	'triangle': 2
};

// Map node color mode name to numeric value
const NODE_COLOR_MAP: Record<string, number> = {
	'cluster': 0,
	'velocity': 1,
	'degree': 2
};

// Map edge color mode name to numeric value
const EDGE_COLOR_MAP: Record<string, number> = {
	'uniform': 0,
	'tension': 1
};

export function render(
	gpuContext: GPUContext,
	pipelines: RenderPipelines,
	graphBuffers: GraphBuffers,
	uniformBuffers: UniformBuffers,
	view: ViewTransform,
	params: SimulationParams
): void {
	const { device, context, canvas } = gpuContext;

	resizeCanvas(canvas);

	const nodeShape = SHAPE_MAP[params.nodeShape] ?? 0;
	const nodeColorMode = NODE_COLOR_MAP[params.nodeColor] ?? 0;
	const edgeColorMode = EDGE_COLOR_MAP[params.edgeColor] ?? 0;
	const aspect = canvas.width / canvas.height;
	updateViewUniforms(device, uniformBuffers.view, {
		scale: view.scale,
		offsetX: view.offsetX,
		offsetY: view.offsetY,
		aspect,
		width: canvas.width,
		height: canvas.height,
		edgeOpacity: params.edgeOpacity,
		nodeOpacity: params.nodeOpacity,
		nodeSize: params.nodeSize,
		nodeShape,
		nodeColorMode,
		edgeColorMode
	});

	const textureView = context.getCurrentTexture().createView();
	const encoder = device.createCommandEncoder();

	const pass = encoder.beginRenderPass({
		colorAttachments: [{
			view: textureView,
			clearValue: { r: 0.04, g: 0.04, b: 0.06, a: 1.0 },
			loadOp: 'clear',
			storeOp: 'store'
		}]
	});

	// Edges first
	if (graphBuffers.edgeCount > 0) {
		pass.setPipeline(pipelines.edgesPipeline);
		pass.setBindGroup(0, pipelines.edgesBindGroup);
		pass.draw(2, graphBuffers.edgeCount);
	}

	// Then nodes - triangles use 3 vertices, circles/squares use 6
	const verticesPerNode = nodeShape === 2 ? 3 : 6;
	pass.setPipeline(pipelines.nodesPipeline);
	pass.setBindGroup(0, pipelines.nodesBindGroup);
	pass.draw(verticesPerNode, graphBuffers.nodeCount);

	pass.end();
	device.queue.submit([encoder.finish()]);
}
