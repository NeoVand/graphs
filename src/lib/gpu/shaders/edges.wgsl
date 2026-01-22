// Edge rendering - simple lines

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
    @location(0) opacity: f32,
}

@group(0) @binding(0) var<storage, read> positions: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read> edges: array<vec2<u32>>;
@group(0) @binding(2) var<uniform> v: View;

@vertex
fn vs(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> Out {
    var o: Out;
    
    let edge = edges[iid];
    let idx = select(edge.y, edge.x, vid == 0u);
    let p = positions[idx].xy;
    
    var screen = (p + vec2<f32>(v.offset_x, v.offset_y)) * v.scale;
    screen.x /= v.aspect;
    
    o.pos = vec4<f32>(screen, 0.5, 1.0);
    o.opacity = v.edge_opacity;
    return o;
}

@fragment
fn fs(i: Out) -> @location(0) vec4<f32> {
    return vec4<f32>(0.5, 0.55, 0.65, i.opacity);
}
