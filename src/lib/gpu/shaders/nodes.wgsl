// Node rendering with multiple color modes for algorithm visualization

struct View {
    scale: f32,
    offset_x: f32,
    offset_y: f32,
    aspect: f32,
    width: f32,
    height: f32,
    edge_opacity: f32,
    node_opacity: f32,
    node_size: f32,
    node_shape: f32,       // 0=circle, 1=square, 2=triangle
    node_color_mode: f32,  // 0=cluster, 1=velocity, 2=degree
    edge_color_mode: f32,  // 0=uniform, 1=tension
}

struct Out {
    @builtin(position) pos: vec4<f32>,
    @location(0) uv: vec2<f32>,
    @location(1) col: vec3<f32>,
}

@group(0) @binding(0) var<storage, read> positions: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read> velocities: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> forces: array<vec4<f32>>;
@group(0) @binding(3) var<uniform> v: View;

// Quad vertices for circle and square
const QUAD: array<vec2<f32>, 6> = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
);

// Triangle vertices (pointing up, centered)
const TRI: array<vec2<f32>, 3> = array<vec2<f32>, 3>(
    vec2<f32>(0.0, 1.15),
    vec2<f32>(-1.0, -0.58),
    vec2<f32>(1.0, -0.58),
);

// Heat map: blue (cold/low) -> cyan -> green -> yellow -> red (hot/high)
fn heat_color(t: f32) -> vec3<f32> {
    let x = clamp(t, 0.0, 1.0);
    if (x < 0.25) {
        return mix(vec3<f32>(0.0, 0.0, 1.0), vec3<f32>(0.0, 1.0, 1.0), x * 4.0);
    } else if (x < 0.5) {
        return mix(vec3<f32>(0.0, 1.0, 1.0), vec3<f32>(0.0, 1.0, 0.0), (x - 0.25) * 4.0);
    } else if (x < 0.75) {
        return mix(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 1.0, 0.0), (x - 0.5) * 4.0);
    } else {
        return mix(vec3<f32>(1.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), (x - 0.75) * 4.0);
    }
}

// Cluster colors (HSL-based, golden ratio spacing)
fn cluster_color(cluster_id: f32) -> vec3<f32> {
    if (cluster_id <= 0.0) {
        return vec3<f32>(0.5, 0.8, 0.9);
    }
    let hue = fract((cluster_id - 1.0) * 0.618033988749895);
    let h = hue * 6.0;
    let c = 0.8 * (1.0 - abs(2.0 * 0.6 - 1.0));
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
    let vel = velocities[iid].xy;
    let cluster = velocities[iid].z;
    let deg = velocities[iid].w;
    let f = forces[iid].xy;
    
    let base_size = (2.0 + sqrt(deg)) * v.node_size;
    let size = base_size * v.scale;
    
    // Select vertex based on shape
    var local: vec2<f32>;
    if (v.node_shape > 1.5) {
        local = TRI[vid % 3u];
    } else {
        local = QUAD[vid];
    }
    
    o.uv = local;
    
    var screen = (p + vec2<f32>(v.offset_x, v.offset_y)) * v.scale;
    screen += local * size;
    screen.x /= v.aspect;
    
    o.pos = vec4<f32>(screen, 0.0, 1.0);
    
    // Color based on node color mode
    if (v.node_color_mode < 0.5) {
        // Cluster coloring
        o.col = cluster_color(cluster);
    } else if (v.node_color_mode < 1.5) {
        // Velocity magnitude
        let vel_mag = length(vel);
        let t = clamp(sqrt(vel_mag) * 2.0, 0.0, 1.0);
        o.col = heat_color(t);
    } else {
        // Degree
        let t = clamp(log(1.0 + deg) / 5.0, 0.0, 1.0);
        o.col = heat_color(t);
    }
    
    return o;
}

@fragment
fn fs(i: Out) -> @location(0) vec4<f32> {
    if (v.node_shape < 0.5) {
        let d = length(i.uv);
        if (d > 1.0) { discard; }
    }
    return vec4<f32>(i.col, v.node_opacity);
}
