<script lang="ts">
	import GraphCanvas from '$lib/components/GraphCanvas.svelte';
	import ControlPanel from '$lib/components/ControlPanel.svelte';
	import { GRAPH_PRESETS, type GraphPreset } from '$lib/graph/generators';
	import type { Graph } from '$lib/graph/types';

	let currentPreset = $state<GraphPreset>('clusters');
	let graph = $state<Graph>(GRAPH_PRESETS[currentPreset]());
	let error = $state<Error | null>(null);

	function handleGraphChange(preset: GraphPreset) {
		currentPreset = preset;
		graph = GRAPH_PRESETS[preset]();
	}

	function handleReset() {
		// Regenerate current graph to reset positions
		graph = GRAPH_PRESETS[currentPreset]();
	}

	function handleError(err: Error) {
		error = err;
	}
</script>

<svelte:head>
	<title>Graph Embedding</title>
</svelte:head>

<div class="relative h-screen w-screen overflow-hidden bg-[#0a0a0f]">
	{#if error}
		<div class="flex h-full items-center justify-center p-8">
			<div class="max-w-md rounded-xl border border-red-500/20 bg-red-500/10 p-6 text-center">
				<h2 class="mb-2 text-xl font-semibold text-red-400">WebGPU Not Available</h2>
				<p class="text-sm text-red-300/80">{error.message}</p>
			</div>
		</div>
	{:else}
		<GraphCanvas {graph} onError={handleError} />
		<ControlPanel onGraphChange={handleGraphChange} onReset={handleReset} />
		<div class="pointer-events-none fixed bottom-3 right-3 text-[10px] text-white/20">
			scroll zoom · drag pan
		</div>
	{/if}
</div>
