/**
 * GPU-accelerated graph simulation
 */

import { createShaderModule } from './context';
import type { GraphBuffers, UniformBuffers } from './buffers';
import { updateSimulationUniforms } from './buffers';
import type { SimulationParams } from '../graph/types';

import forcesShader from './shaders/forces.wgsl?raw';
import integrateShader from './shaders/integrate.wgsl?raw';

export interface SimulationPipelines {
	forcesPipeline: GPUComputePipeline;
	integratePipeline: GPUComputePipeline;
	forceBindGroup: GPUBindGroup;
	integrateBindGroup: GPUBindGroup;
}

export function createSimulationPipelines(
	device: GPUDevice,
	graphBuffers: GraphBuffers,
	uniformBuffers: UniformBuffers
): SimulationPipelines {
	const forcesModule = createShaderModule(device, forcesShader, 'Forces');
	const integrateModule = createShaderModule(device, integrateShader, 'Integrate');

	// Force calculation bind group layout - now with adjacency list
	const forceLayout = device.createBindGroupLayout({
		entries: [
			{ binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, // pos
			{ binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, // vel
			{ binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },           // force
			{ binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, // adj_offsets
			{ binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, // adj_neighbors
			{ binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },           // params
		]
	});

	// Integration bind group layout
	const integrateLayout = device.createBindGroupLayout({
		entries: [
			{ binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
			{ binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
			{ binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
			{ binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
		]
	});

	const forcePipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [forceLayout] });
	const integratePipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [integrateLayout] });

	const forcesPipeline = device.createComputePipeline({
		layout: forcePipelineLayout,
		compute: { module: forcesModule, entryPoint: 'forces' }
	});

	const integratePipeline = device.createComputePipeline({
		layout: integratePipelineLayout,
		compute: { module: integrateModule, entryPoint: 'integrate' }
	});

	const forceBindGroup = device.createBindGroup({
		layout: forceLayout,
		entries: [
			{ binding: 0, resource: { buffer: graphBuffers.positions } },
			{ binding: 1, resource: { buffer: graphBuffers.velocities } },
			{ binding: 2, resource: { buffer: graphBuffers.forces } },
			{ binding: 3, resource: { buffer: graphBuffers.adjOffsets } },
			{ binding: 4, resource: { buffer: graphBuffers.adjNeighbors } },
			{ binding: 5, resource: { buffer: uniformBuffers.simulation } },
		]
	});

	const integrateBindGroup = device.createBindGroup({
		layout: integrateLayout,
		entries: [
			{ binding: 0, resource: { buffer: graphBuffers.positions } },
			{ binding: 1, resource: { buffer: graphBuffers.velocities } },
			{ binding: 2, resource: { buffer: graphBuffers.forces } },
			{ binding: 3, resource: { buffer: uniformBuffers.simulation } },
		]
	});

	return {
		forcesPipeline,
		integratePipeline,
		forceBindGroup,
		integrateBindGroup
	};
}

export function simulationStep(
	device: GPUDevice,
	pipelines: SimulationPipelines,
	graphBuffers: GraphBuffers,
	uniformBuffers: UniformBuffers,
	params: SimulationParams
): void {
	updateSimulationUniforms(device, uniformBuffers.simulation, {
		nodeCount: graphBuffers.nodeCount,
		edgeCount: graphBuffers.edgeCount,
		repulsion: params.repulsionStrength,
		repulsionRange: params.repulsionRange,
		attraction: params.attractionStrength,
		gravity: params.gravity,
		damping: params.damping,
		maxSpeed: params.maxDisplacement
	});

	// Workgroup size 256 for forces, 64 for integrate
	const forceWG = Math.ceil(graphBuffers.nodeCount / 256);
	const integrateWG = Math.ceil(graphBuffers.nodeCount / 64);

	const encoder = device.createCommandEncoder();

	// Forces pass
	const forcePass = encoder.beginComputePass();
	forcePass.setPipeline(pipelines.forcesPipeline);
	forcePass.setBindGroup(0, pipelines.forceBindGroup);
	forcePass.dispatchWorkgroups(forceWG);
	forcePass.end();

	// Integrate pass
	const intPass = encoder.beginComputePass();
	intPass.setPipeline(pipelines.integratePipeline);
	intPass.setBindGroup(0, pipelines.integrateBindGroup);
	intPass.dispatchWorkgroups(integrateWG);
	intPass.end();

	device.queue.submit([encoder.finish()]);
}
