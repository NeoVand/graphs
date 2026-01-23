// Integration step - updates positions based on forces

struct Params {
    node_count: f32,
    edge_count: f32,
    repulsion: f32,
    repulsion_range: f32,  // Must match forces.wgsl layout
    attraction: f32,
    gravity: f32,
    damping: f32,
    max_speed: f32,
}

@group(0) @binding(0) var<storage, read_write> pos: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read_write> vel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> force: array<vec4<f32>>;
@group(0) @binding(3) var<uniform> p: Params;

@compute @workgroup_size(64)
fn integrate(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u32(p.node_count)) { return; }
    
    let f = force[i].xy;
    var v = vel[i].xy;
    let cluster = vel[i].z;  // Preserve cluster ID
    let deg = vel[i].w;
    
    // Apply force, then friction (damping = friction amount, higher = more friction)
    // damping of 0 = no friction (100% retention), damping of 1 = very gentle friction (99% retention)
    let friction = 1.0 - p.damping * 0.01; // Very gentle: maps 0->1 to 1.0->0.99 velocity retention
    v = (v + f) * friction;
    
    // Clamp speed
    let speed = length(v);
    if (speed > p.max_speed) {
        v = normalize(v) * p.max_speed;
    }
    
    // Update position
    let newPos = pos[i].xy + v;
    
    pos[i] = vec4<f32>(newPos, 0.0, pos[i].w);
    vel[i] = vec4<f32>(v, cluster, deg);  // Preserve cluster in z
}
