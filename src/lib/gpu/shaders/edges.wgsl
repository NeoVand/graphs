// Edge rendering with tension visualization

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
    node_shape: f32,
    node_color_mode: f32,
    edge_color_mode: f32,  // 0=uniform, 1=tension
}

struct Out {
    @builtin(position) pos: vec4<f32>,
    @location(0) col: vec3<f32>,
    @location(1) opacity: f32,
}

@group(0) @binding(0) var<storage, read> positions: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read> edges: array<vec2<u32>>;
@group(0) @binding(2) var<uniform> v: View;

// Heat map: blue (cold/compressed) -> cyan -> green (ideal) -> yellow -> red (hot/stretched)
fn tension_color(t: f32) -> vec3<f32> {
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

@vertex
fn vs(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> Out {
    var o: Out;
    
    let edge = edges[iid];
    let p0 = positions[edge.x].xy;
    let p1 = positions[edge.y].xy;
    
    // Select which endpoint this vertex represents
    let p = select(p1, p0, vid == 0u);
    
    var screen = (p + vec2<f32>(v.offset_x, v.offset_y)) * v.scale;
    screen.x /= v.aspect;
    
    o.pos = vec4<f32>(screen, 0.5, 1.0);
    o.opacity = v.edge_opacity;
    
    // Color based on edge color mode
    if (v.edge_color_mode > 0.5) {
        // Tension mode: color by edge length (spring stretch)
        let edge_len = length(p1 - p0);
        // Map: short = blue, medium = green, long = red
        let t = clamp((edge_len - 5.0) / 50.0, 0.0, 1.0);
        o.col = tension_color(t);
    } else {
        // Uniform gray
        o.col = vec3<f32>(0.5, 0.55, 0.65);
    }
    
    return o;
}

@fragment
fn fs(i: Out) -> @location(0) vec4<f32> {
    return vec4<f32>(i.col, i.opacity);
}
