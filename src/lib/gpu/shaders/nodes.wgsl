// Node rendering with cluster-based coloring

struct View {
    scale: f32,
    offset_x: f32,
    offset_y: f32,
    aspect: f32,
    width: f32,
    height: f32,
    edge_opacity: f32,
    node_size: f32,
}

struct Out {
    @builtin(position) pos: vec4<f32>,
    @location(0) uv: vec2<f32>,
    @location(1) col: vec3<f32>,
}

@group(0) @binding(0) var<storage, read> positions: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read> velocities: array<vec4<f32>>;
@group(0) @binding(2) var<uniform> v: View;

const QUAD: array<vec2<f32>, 6> = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
);

// 10 distinct colors for clusters (HSL-based, high saturation)
fn cluster_color(cluster_id: f32) -> vec3<f32> {
    if (cluster_id <= 0.0) {
        // No cluster - use degree-based coloring (cyan)
        return vec3<f32>(0.5, 0.8, 0.9);
    }
    
    // Use golden ratio for well-distributed hues
    let hue = fract((cluster_id - 1.0) * 0.618033988749895);
    
    // Convert HSL to RGB (S=0.8, L=0.6)
    let h = hue * 6.0;
    let c = 0.8 * (1.0 - abs(2.0 * 0.6 - 1.0)); // Chroma
    let x = c * (1.0 - abs(h % 2.0 - 1.0));
    let m = 0.6 - c / 2.0;
    
    var rgb: vec3<f32>;
    if (h < 1.0) { rgb = vec3<f32>(c, x, 0.0); }
    else if (h < 2.0) { rgb = vec3<f32>(x, c, 0.0); }
    else if (h < 3.0) { rgb = vec3<f32>(0.0, c, x); }
    else if (h < 4.0) { rgb = vec3<f32>(0.0, x, c); }
    else if (h < 5.0) { rgb = vec3<f32>(x, 0.0, c); }
    else { rgb = vec3<f32>(c, 0.0, x); }
    
    return rgb + vec3<f32>(m);
}

@vertex
fn vs(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> Out {
    var o: Out;
    
    let p = positions[iid].xy;
    let cluster = velocities[iid].z;  // Cluster ID
    let deg = velocities[iid].w;
    
    // Size scales with zoom (v.scale) so nodes shrink when zooming out
    let base_size = (2.0 + sqrt(deg)) * v.node_size;
    let size = base_size * v.scale;
    
    let local = QUAD[vid];
    o.uv = local;
    
    // Transform position
    var screen = (p + vec2<f32>(v.offset_x, v.offset_y)) * v.scale;
    // Add local offset (also scaled)
    screen += local * size;
    screen.x /= v.aspect;
    
    o.pos = vec4<f32>(screen, 0.0, 1.0);
    
    // Color by cluster
    o.col = cluster_color(cluster);
    
    return o;
}

@fragment
fn fs(i: Out) -> @location(0) vec4<f32> {
    let d = length(i.uv);
    if (d > 1.0) { discard; }
    // Soft falloff from center, semi-transparent for density visualization
    let a = (1.0 - d * d) * 0.4;  // Quadratic falloff, max 0.4 opacity
    return vec4<f32>(i.col * a, a);  // Premultiplied alpha for additive blending
}
