/**
 * Simulation state using Svelte 5 runes
 */

import { DEFAULT_PARAMS, DEFAULT_VIEW, type SimulationParams, type ViewTransform } from '../graph/types';

export function createSimulationState() {
	let params = $state<SimulationParams>({ ...DEFAULT_PARAMS });
	let view = $state<ViewTransform>({ ...DEFAULT_VIEW });
	let isRunning = $state(true);
	let fps = $state(0);
	let nodeCount = $state(0);
	let edgeCount = $state(0);

	return {
		get params() { return params; },
		get view() { return view; },
		get isRunning() { return isRunning; },
		get fps() { return fps; },
		get nodeCount() { return nodeCount; },
		get edgeCount() { return edgeCount; },

		setParams(p: Partial<SimulationParams>) {
			params = { ...params, ...p };
		},

		setView(v: Partial<ViewTransform>) {
			view = { ...view, ...v };
		},

		setRunning(r: boolean) { isRunning = r; },
		toggleRunning() { isRunning = !isRunning; },
		setFps(f: number) { fps = f; },
		setGraphInfo(n: number, e: number) { nodeCount = n; edgeCount = e; },

		resetParams() { params = { ...DEFAULT_PARAMS }; },
		resetView() { view = { ...DEFAULT_VIEW }; },

		zoom(factor: number) {
			const newScale = Math.max(0.0005, Math.min(0.1, view.scale * factor));
			view = { ...view, scale: newScale };
		},

		pan(dx: number, dy: number) {
			view = {
				...view,
				offsetX: view.offsetX + dx / view.scale,
				offsetY: view.offsetY + dy / view.scale
			};
		}
	};
}

let state: ReturnType<typeof createSimulationState> | null = null;

export function getSimulationState() {
	if (!state) state = createSimulationState();
	return state;
}
