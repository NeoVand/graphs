<script lang="ts">
	import { getSimulationState } from '../stores/simulation.svelte';
	import { type GraphPreset } from '../graph/generators';

	interface Props {
		onGraphChange?: (preset: GraphPreset) => void;
		onReset?: () => void;
	}

	let { onGraphChange, onReset }: Props = $props();

	const sim = getSimulationState();

	let expanded = $state(true);
	let preset = $state<GraphPreset>('clusters');

	function setPreset(p: GraphPreset) {
		preset = p;
		onGraphChange?.(p);
	}

	function set(key: string, val: number) {
		sim.setParams({ [key]: val });
	}

	function resetSim() {
		onReset?.();
	}
</script>

<div class="fixed left-3 top-3 z-10 flex flex-col gap-2 rounded-lg border border-white/10 bg-black/80 p-3 text-xs text-white backdrop-blur {expanded ? 'w-60' : 'w-9'}">
	<div class="flex items-center justify-between">
		{#if expanded}<span class="font-medium">Controls</span>{/if}
		<button class="rounded p-0.5 hover:bg-white/10" onclick={() => expanded = !expanded}>
			{expanded ? '◀' : '▶'}
		</button>
	</div>

	{#if expanded}
		<div class="flex gap-2 text-[10px] text-white/50">
			<span>N:<span class="text-cyan-400 ml-0.5">{sim.nodeCount.toLocaleString()}</span></span>
			<span>E:<span class="text-cyan-400 ml-0.5">{sim.edgeCount.toLocaleString()}</span></span>
			<span>FPS:<span class="{sim.fps >= 30 ? 'text-green-400' : 'text-orange-400'} ml-0.5">{sim.fps}</span></span>
		</div>

		<div class="flex gap-1">
			<button
				class="flex-1 rounded py-1 text-[10px] {sim.isRunning ? 'bg-cyan-600' : 'bg-white/10'}"
				onclick={() => sim.toggleRunning()}
			>{sim.isRunning ? '⏸' : '▶'}</button>
			<button class="flex-1 rounded bg-orange-600/80 py-1 text-[10px]" onclick={resetSim}>↻ Reset</button>
			<button class="rounded bg-white/10 px-2 py-1 text-[10px]" onclick={() => sim.resetView()}>⊙</button>
		</div>

		<select
			class="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px]"
			value={preset}
			onchange={(e) => setPreset((e.target as HTMLSelectElement).value as GraphPreset)}
		>
			<option value="small">100 nodes</option>
			<option value="medium">500 nodes</option>
			<option value="large">2000 nodes</option>
			<option value="clusters">5k Clusters (5×1k)</option>
			<option value="clusters20k">20k Clusters (10×2k)</option>
			<option value="scaleFree">Scale-Free</option>
			<option value="grid">Grid 20×20</option>
		</select>

		<div class="flex flex-col gap-1.5 border-t border-white/10 pt-2 text-[10px]">
			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Speed</span>
				<input type="range" min="0" max="5" step="0.1" value={sim.params.speed}
					oninput={(e) => set('speed', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.speed.toFixed(1)}</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Repulsion</span>
				<input type="range" min="0" max="5" step="0.1" value={sim.params.repulsionStrength}
					oninput={(e) => set('repulsionStrength', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.repulsionStrength.toFixed(1)}</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Attraction</span>
				<input type="range" min="0" max="5" step="0.1" value={sim.params.attractionStrength}
					oninput={(e) => set('attractionStrength', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.attractionStrength.toFixed(1)}</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Gravity</span>
				<input type="range" min="0" max="0.01" step="0.0005" value={sim.params.gravity}
					oninput={(e) => set('gravity', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.gravity.toFixed(4)}</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Damping</span>
				<input type="range" min="0.5" max="0.99" step="0.01" value={sim.params.damping}
					oninput={(e) => set('damping', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.damping.toFixed(2)}</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Edge α</span>
				<input type="range" min="0" max="1" step="0.05" value={sim.params.edgeOpacity}
					oninput={(e) => set('edgeOpacity', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.edgeOpacity.toFixed(2)}</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-14 text-white/50">Node Size</span>
				<input type="range" min="0" max="3" step="0.1" value={sim.params.nodeSize}
					oninput={(e) => set('nodeSize', +(e.target as HTMLInputElement).value)}
					class="flex-1 accent-cyan-500" />
				<span class="w-8 text-right font-mono">{sim.params.nodeSize.toFixed(1)}</span>
			</div>
		</div>

		<button
			class="rounded border border-white/10 py-1 text-[10px] text-white/50 hover:bg-white/10"
			onclick={() => sim.resetParams()}
		>Reset Params</button>
	{/if}
</div>
