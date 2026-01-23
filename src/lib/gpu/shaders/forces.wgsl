// Optimized force-directed layout
// Key optimizations:
// 1. Distance cutoff for repulsion (skip far nodes)
// 2. Tiled computation with shared memory
// 3. Adjacency list for O(degree) attraction instead of O(edges)

struct Params {
    node_count: f32,
    edge_count: f32,
    repulsion: f32,
    repulsion_range: f32,  // Cutoff distance for repulsion
    attraction: f32,
    gravity: f32,
    damping: f32,
    max_speed: f32,
}

@group(0) @binding(0) var<storage, read> pos: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read> vel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> force: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> adj_offsets: array<u32>;  // Start index for each node
@group(0) @binding(4) var<storage, read> adj_neighbors: array<u32>; // Neighbor IDs
@group(0) @binding(5) var<uniform> p: Params;

// Tile size for shared memory optimization
const TILE_SIZE: u32 = 256u;

// Shared memory for tiled position loading
var<workgroup> tile: array<vec2<f32>, TILE_SIZE>;

@compute @workgroup_size(256)
fn forces(@builtin(global_invocation_id) gid: vec3<u32>, 
          @builtin(local_invocation_id) lid: vec3<u32>) {
    let i = gid.x;
    let n = u32(p.node_count);
    
    // Load this thread's position
    var pi = vec2<f32>(0.0);
    if (i < n) {
        pi = pos[i].xy;
    }
    
    var f = vec2<f32>(0.0);
    
    // Constants
    let k = 10.0;
    let k2 = k * k;
    
    // Distance cutoff squared - skip distant nodes (controlled by repulsion_range param)
    let cutoff2 = p.repulsion_range * p.repulsion_range;
    
    // Repulsion scale
    let rep_scale = p.repulsion / f32(n);
    
    // Number of tiles
    let num_tiles = (n + TILE_SIZE - 1u) / TILE_SIZE;
    
    // === REPULSION: Tiled O(n) with distance cutoff ===
    for (var t = 0u; t < num_tiles; t++) {
        // Load tile into shared memory
        let tile_idx = t * TILE_SIZE + lid.x;
        if (tile_idx < n) {
            tile[lid.x] = pos[tile_idx].xy;
        } else {
            tile[lid.x] = vec2<f32>(1e10, 1e10);
        }
        
        workgroupBarrier();
        
        if (i < n) {
            for (var j = 0u; j < TILE_SIZE; j++) {
                let global_j = t * TILE_SIZE + j;
                if (global_j >= n || global_j == i) { continue; }
                
                let pj = tile[j];
                let delta = pi - pj;
                let dist2 = dot(delta, delta);
                
                // Skip distant nodes
                if (dist2 > cutoff2) { continue; }
                
                let dist = max(sqrt(dist2), 0.1);
                f += (delta / dist) * (k2 / dist) * rep_scale;
            }
        }
        
        workgroupBarrier();
    }
    
    if (i >= n) { return; }
    
    // === ATTRACTION: O(degree) using adjacency list ===
    // Scaled down by 0.003 for fine control (sweet spot around 1.0)
    let attr_scale = p.attraction * 0.003;
    let start = adj_offsets[i];
    let end = adj_offsets[i + 1u];
    
    for (var ei = start; ei < end; ei++) {
        let neighbor = adj_neighbors[ei];
        let pn = pos[neighbor].xy;
        let delta = pn - pi;
        let dist = length(delta);
        if (dist > 0.01) {
            f += (delta / dist) * dist * attr_scale;
        }
    }
    
    // === GRAVITY ===
    // UI sends 0-1, we scale it down for gentle effect
    f -= pi * p.gravity * 0.0001;
    
    force[i] = vec4<f32>(f, 0.0, 0.0);
}

@compute @workgroup_size(256)
fn clear(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u32(p.node_count)) { return; }
    force[i] = vec4<f32>(0.0);
}
