<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { initWebGPU, type GPUContext, WebGPUError } from '../gpu/context';
	import { createGraphBuffers, createUniformBuffers, destroyGraphBuffers, destroyUniformBuffers, type GraphBuffers, type UniformBuffers } from '../gpu/buffers';
	import { createSimulationPipelines, simulationStep, type SimulationPipelines } from '../gpu/simulation';
	import { createRenderPipelines, render, type RenderPipelines } from '../gpu/renderer';
	import type { Graph } from '../graph/types';
	import { getSimulationState } from '../stores/simulation.svelte';

	interface Props {
		graph: Graph;
		onError?: (error: Error) => void;
	}

	let { graph, onError }: Props = $props();

	const sim = getSimulationState();

	let canvas: HTMLCanvasElement;
	let gpuContext: GPUContext | null = null;
	let graphBuffers: GraphBuffers | null = null;
	let uniformBuffers: UniformBuffers | null = null;
	let simPipelines: SimulationPipelines | null = null;
	let renderPipelines: RenderPipelines | null = null;
	let animationId: number | null = null;
	let lastTime = 0;
	let frameCount = 0;
	let fpsTime = 0;
	let isLoading = $state(false);

	// Interaction
	let dragging = false;
	let lastX = 0;
	let lastY = 0;

	async function init() {
		try {
			gpuContext = await initWebGPU(canvas);
			uniformBuffers = createUniformBuffers(gpuContext.device);
			await loadGraphAsync(graph);
			lastTime = performance.now();
			fpsTime = lastTime;
			loop();
		} catch (e) {
			onError?.(e instanceof WebGPUError ? e : new Error('WebGPU init failed'));
		}
	}

	// Non-blocking graph loading
	async function loadGraphAsync(g: Graph): Promise<void> {
		if (!gpuContext || !uniformBuffers) return;
		
		isLoading = true;
		
		// Yield to let UI update
		await new Promise(r => setTimeout(r, 0));
		
		// Destroy old buffers
		if (graphBuffers) destroyGraphBuffers(graphBuffers);
		graphBuffers = null;
		simPipelines = null;
		renderPipelines = null;
		
		// Yield again
		await new Promise(r => setTimeout(r, 0));
		
		// Create new buffers
		graphBuffers = createGraphBuffers(gpuContext.device, g);
		
		await new Promise(r => setTimeout(r, 0));
		
		simPipelines = createSimulationPipelines(gpuContext.device, graphBuffers, uniformBuffers);
		
		await new Promise(r => setTimeout(r, 0));
		
		renderPipelines = createRenderPipelines(gpuContext, graphBuffers, uniformBuffers);
		
		sim.setGraphInfo(g.nodes.length, g.edges.length);
		isLoading = false;
	}

	function loop() {
		const now = performance.now();
		
		// FPS
		frameCount++;
		if (now - fpsTime >= 500) {
			sim.setFps(Math.round(frameCount * 1000 / (now - fpsTime)));
			frameCount = 0;
			fpsTime = now;
		}
		lastTime = now;

		// Simulation with speed control
		if (sim.isRunning && gpuContext && graphBuffers && uniformBuffers && simPipelines && !isLoading) {
			const steps = Math.max(1, Math.round(sim.params.speed));
			for (let i = 0; i < steps; i++) {
				simulationStep(gpuContext.device, simPipelines, graphBuffers, uniformBuffers, sim.params);
			}
		}

		// Render
		if (gpuContext && graphBuffers && uniformBuffers && renderPipelines && !isLoading) {
			render(gpuContext, renderPipelines, graphBuffers, uniformBuffers, sim.view, sim.params);
		}

		animationId = requestAnimationFrame(loop);
	}

	function onWheel(e: WheelEvent) {
		e.preventDefault();
		if (!canvas) return;
		const factor = e.deltaY > 0 ? 0.92 : 1.08;
		sim.zoom(factor);
	}

	function onMouseDown(e: MouseEvent) {
		dragging = true;
		lastX = e.clientX;
		lastY = e.clientY;
		if (canvas) canvas.style.cursor = 'grabbing';
	}

	function onMouseMove(e: MouseEvent) {
		if (!dragging || !canvas) return;
		const rect = canvas.getBoundingClientRect();
		const dx = (e.clientX - lastX) / rect.width * 2;
		const dy = -(e.clientY - lastY) / rect.height * 2;
		sim.pan(dx, dy);
		lastX = e.clientX;
		lastY = e.clientY;
	}

	function onMouseUp() {
		dragging = false;
		if (canvas) canvas.style.cursor = 'grab';
	}

	// React to graph changes
	$effect(() => {
		const n = graph.nodes.length;
		if (gpuContext && uniformBuffers && n > 0) {
			loadGraphAsync(graph);
		}
	});

	onMount(init);

	onDestroy(() => {
		if (animationId) cancelAnimationFrame(animationId);
		if (graphBuffers) destroyGraphBuffers(graphBuffers);
		if (uniformBuffers) destroyUniformBuffers(uniformBuffers);
	});
</script>

<canvas
	bind:this={canvas}
	class="h-full w-full cursor-grab touch-none"
	onwheel={onWheel}
	onmousedown={onMouseDown}
	onmousemove={onMouseMove}
	onmouseup={onMouseUp}
	onmouseleave={onMouseUp}
></canvas>

{#if isLoading}
	<div class="fixed inset-0 flex items-center justify-center bg-black/50 pointer-events-none">
		<div class="rounded-lg bg-black/80 px-4 py-2 text-sm text-white">Loading...</div>
	</div>
{/if}
