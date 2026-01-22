/**
 * WebGPU context initialization and management
 * Handles device/adapter setup with proper error handling and fallbacks
 */

export interface GPUContext {
	device: GPUDevice;
	context: GPUCanvasContext;
	format: GPUTextureFormat;
	canvas: HTMLCanvasElement;
}

export class WebGPUError extends Error {
	constructor(
		message: string,
		public readonly type: 'not-supported' | 'adapter-failed' | 'device-failed' | 'context-failed'
	) {
		super(message);
		this.name = 'WebGPUError';
	}
}

/**
 * Check if WebGPU is supported in the current browser
 */
export function isWebGPUSupported(): boolean {
	return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

/**
 * Initialize WebGPU context for a canvas element
 * @throws {WebGPUError} If WebGPU is not supported or initialization fails
 */
export async function initWebGPU(canvas: HTMLCanvasElement): Promise<GPUContext> {
	// Check for WebGPU support
	if (!isWebGPUSupported()) {
		throw new WebGPUError(
			'WebGPU is not supported in this browser. Please use Chrome 113+, Edge 113+, or Firefox Nightly.',
			'not-supported'
		);
	}

	// Request adapter
	const adapter = await navigator.gpu.requestAdapter({
		powerPreference: 'high-performance'
	});

	if (!adapter) {
		throw new WebGPUError(
			'Failed to get WebGPU adapter. Your GPU may not support WebGPU.',
			'adapter-failed'
		);
	}

	// Log adapter info for debugging
	if (adapter.info) {
		console.log('WebGPU Adapter:', {
			vendor: adapter.info.vendor,
			architecture: adapter.info.architecture,
			device: adapter.info.device,
			description: adapter.info.description
		});
	}

	// Request device with required features
	const device = await adapter.requestDevice({
		requiredFeatures: [],
		requiredLimits: {
			maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
			maxBufferSize: adapter.limits.maxBufferSize,
			maxComputeWorkgroupsPerDimension: adapter.limits.maxComputeWorkgroupsPerDimension
		}
	});

	if (!device) {
		throw new WebGPUError('Failed to get WebGPU device.', 'device-failed');
	}

	// Handle device loss
	device.lost.then((info) => {
		console.error('WebGPU device lost:', info.message);
		if (info.reason !== 'destroyed') {
			// Could implement auto-reconnection here
			console.error('Device lost unexpectedly. Reload the page to recover.');
		}
	});

	// Configure canvas context
	const context = canvas.getContext('webgpu');
	if (!context) {
		throw new WebGPUError('Failed to get WebGPU canvas context.', 'context-failed');
	}

	const format = navigator.gpu.getPreferredCanvasFormat();

	context.configure({
		device,
		format,
		alphaMode: 'premultiplied'
	});

	return { device, context, format, canvas };
}

/**
 * Create a shader module from WGSL source
 */
export function createShaderModule(device: GPUDevice, code: string, label?: string): GPUShaderModule {
	return device.createShaderModule({
		label,
		code
	});
}

/**
 * Get the current canvas size in pixels (accounting for device pixel ratio)
 */
export function getCanvasSize(canvas: HTMLCanvasElement): { width: number; height: number } {
	const dpr = Math.min(window.devicePixelRatio || 1, 2); // Cap at 2x for performance
	const rect = canvas.getBoundingClientRect();
	return {
		width: Math.floor(rect.width * dpr),
		height: Math.floor(rect.height * dpr)
	};
}

/**
 * Resize canvas to match its display size
 * Returns true if the canvas was resized
 */
export function resizeCanvas(canvas: HTMLCanvasElement): boolean {
	const { width, height } = getCanvasSize(canvas);
	const needsResize = canvas.width !== width || canvas.height !== height;

	if (needsResize) {
		canvas.width = width;
		canvas.height = height;
	}

	return needsResize;
}
