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
			{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
			{ binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
			{ binding: 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
		]
	});

	const edgesLayout = device.createBindGroupLayout({
		entries: [
			{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
			{ binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
			{ binding: 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
		]
	});

	// Standard alpha blending for edges
	const edgeBlendState: GPUBlendState = {
		color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
		alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }
	};

	// Additive blending for nodes - overlapping nodes accumulate brightness
	const nodeBlendState: GPUBlendState = {
		color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
		alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }
	};

	const nodesPipeline = device.createRenderPipeline({
		layout: device.createPipelineLayout({ bindGroupLayouts: [nodesLayout] }),
		vertex: { module: nodesModule, entryPoint: 'vs' },
		fragment: { module: nodesModule, entryPoint: 'fs', targets: [{ format, blend: nodeBlendState }] },
		primitive: { topology: 'triangle-list' }
	});

	const edgesPipeline = device.createRenderPipeline({
		layout: device.createPipelineLayout({ bindGroupLayouts: [edgesLayout] }),
		vertex: { module: edgesModule, entryPoint: 'vs' },
		fragment: { module: edgesModule, entryPoint: 'fs', targets: [{ format, blend: edgeBlendState }] },
		primitive: { topology: 'line-list' }
	});

	const nodesBindGroup = device.createBindGroup({
		layout: nodesLayout,
		entries: [
			{ binding: 0, resource: { buffer: graphBuffers.positions } },
			{ binding: 1, resource: { buffer: graphBuffers.velocities } },
			{ binding: 2, resource: { buffer: uniformBuffers.view } },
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

	const aspect = canvas.width / canvas.height;
	updateViewUniforms(device, uniformBuffers.view, {
		scale: view.scale,
		offsetX: view.offsetX,
		offsetY: view.offsetY,
		aspect,
		width: canvas.width,
		height: canvas.height,
		edgeOpacity: params.edgeOpacity,
		nodeSize: params.nodeSize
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

	// Then nodes
	pass.setPipeline(pipelines.nodesPipeline);
	pass.setBindGroup(0, pipelines.nodesBindGroup);
	pass.draw(6, graphBuffers.nodeCount);

	pass.end();
	device.queue.submit([encoder.finish()]);
}
