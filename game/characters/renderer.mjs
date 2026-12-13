// 展厅使用单网格 GLB，网格节点为单位变换，光照和阴影都在观察空间计算。
const maxBones = 36;
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec4 joints;
layout(location=4) in vec4 weights;
uniform mat4 bones[${maxBones}];
uniform bool skinned;
uniform mat3 view;
uniform vec3 center, scale;
uniform float inverseHeight;
uniform bool depthPass;
out vec3 N, shadowPosition, viewPosition;
out vec2 st;

void main() {
    vec3 point = position;
    vec3 direction = normal;
    if (skinned) {
        ivec4 j = ivec4(joints);
        mat4 skin = weights.x*bones[j.x] + weights.y*bones[j.y]
                  + weights.z*bones[j.z] + weights.w*bones[j.w];
        point = (skin * vec4(point,1.0)).xyz;
        direction = mat3(skin) * direction;
    }
    vec3 p = view * ((point - center) * inverseHeight);
    viewPosition = p;
    N = view * direction;
    st = uv;
    vec3 light = normalize(vec3(-0.84, 1.13, 1.0));
    vec3 right = normalize(cross(vec3(0,1,0), light));
    vec3 up = cross(light, right);
    vec3 q = vec3(dot(p,right), dot(p,up), -dot(p,light)) * 1.42;
    shadowPosition = q * 0.5 + 0.5;
    gl_Position = vec4(depthPass ? q : p * scale, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 N, shadowPosition, viewPosition;
in vec2 st;
uniform highp sampler2D albedo, materialMap, normalMap;
uniform sampler2DShadow shadowMap;
uniform vec3 color, emission;
uniform float metal, rough, normalScale;
out vec4 pixel;

float visibility(float cosine) {
    // 根据表面斜率偏移采样深度，减少自阴影条纹。
    float slope = sqrt(max(0.0, 1.0 - cosine*cosine)) / max(0.25, cosine);
    float bias = 0.0005 + min(0.004, 0.00175*slope);
    float result = 0.0;
    for (int i=-1; i<=1; ++i) {
        for (int j=-1; j<=1; ++j) {
            vec3 lookup = shadowPosition + vec3(vec2(i,j) * (1.28 / 1024.0), -bias);
            result += texture(shadowMap, lookup);
        }
    }
    return result / 9.0;
}

vec3 mappedNormal(vec3 n) {
    if (normalScale == 0.0) return n;
    // 从位置和纹理坐标的屏幕导数恢复切线基，保留镜像的手性。
    vec3 dx = dFdx(viewPosition), dy = dFdy(viewPosition);
    vec2 a = dFdx(st), b = dFdy(st);
    vec3 detail = texture(normalMap, st).xyz * 2.0 - 1.0;
    float determinantUV = a.x*b.y - a.y*b.x;
    if (abs(determinantUV) < 1e-12) return n;
    vec3 t = (dx*b.y - dy*a.y) * sign(determinantUV);
    t -= n*dot(n,t);
    if (dot(t,t) < 1e-24) return n;
    t = normalize(t);
    vec3 bitangent = cross(n,t);
    if (dot(bitangent,dy*a.x-dx*b.x)*sign(determinantUV) < 0.0) bitangent *= -1.0;
    return normalize(n*max(0.01,detail.z) + normalScale*(t*detail.x + bitangent*detail.y));
}

vec3 highlight(vec3 n, vec3 l, vec3 f0, float r) {
    // GGX 高光加入柔光箱的角宽，抑制细小金属边缘旋转时的闪烁。
    vec3 h = normalize(l + vec3(0,0,1));
    float nl = max(dot(n,l),0.0), nv = max(n.z,0.045);
    float nh = max(dot(n,h),0.0);
    float a2 = min(1.0, r*r*r*r + 0.009);
    float d = nh*nh*(a2-1.0) + 1.0;
    float distribution = a2 / (3.14159*d*d);
    float k = (r+1.0)*(r+1.0)*0.125;
    float masking = 0.25 / (mix(nl,1.0,k)*mix(nv,1.0,k));
    vec3 fresnel = f0 + (1.0-f0)*pow(max(0.0,1.0-h.z),5.0);
    return fresnel * (distribution*masking*nl);
}

vec3 studio(vec3 n, float r) {
    // 反射向量投向顶部柔光箱和两侧竖灯带。粗糙表面反射更宽、更弱。
    vec3 v = reflect(vec3(0,0,-1),n);
    float blur = r*r*0.38;
    float top = smoothstep(0.64-blur,0.82+blur,v.y);
    float strips = 1.0-smoothstep(0.035,0.125+blur,abs(abs(v.x)-0.84));
    strips *= smoothstep(-0.56,-0.22,v.y) * smoothstep(-0.34,0.20,v.z);
    vec3 tint = mix(vec3(1.0,0.83,0.68),vec3(0.54,0.79,1.0),smoothstep(-0.3,0.3,v.x));
    return vec3(0.115,0.13,0.16) + (1.0-r*0.85) *
           (vec3(1.16,1.23,1.36)*top + 2.5*tint*strips);
}

vec3 displayColor(vec3 rgb) {
    // 在线性空间压缩亮部，让白色装甲保留层次。
    vec3 x = max(rgb - 0.54, 0.0);
    vec3 c = min(rgb, 0.54) + 0.46 * x / (x + 0.46);
    return mix(12.92*c, 1.055*pow(c,vec3(1.0/2.4))-0.055,
               greaterThan(c,vec3(0.0031308)));
}

void main() {
    // 正交镜头朝向负 Z，按视线修正反向网格的法线。
    vec3 surface = normalize(N);
    if (surface.z < 0.0) surface = -surface;
    vec3 n = normalize(mix(surface,mappedNormal(surface),0.52));
    vec3 base = color * texture(albedo,st).rgb;
    vec2 factors = texture(materialMap,st).gb;
    float r = clamp(rough*factors.x,0.38,1.0);
    float m = clamp(metal*factors.y,0.0,1.0);
    vec3 key = normalize(vec3(-0.84, 1.13, 1.0));
    vec3 fill = normalize(vec3(1.0, 0.32, 0.67));
    vec3 back = normalize(vec3(0.67, 0.72, -0.42));
    vec3 warm = vec3(1.0,0.875,0.75);
    vec3 cool = vec3(0.62,0.82,1.0);
    float k = max(dot(n,key), 0.0);
    float shade = visibility(max(dot(surface,key),0.0));
    float edge = pow(1.0 - clamp(n.z,0.0,1.0), 2.4);
    float rim = max(dot(n,back), 0.0);
    vec3 bounce = mix(vec3(0.31,0.276,0.285),vec3(0.42,0.47,0.56),0.5+0.5*n.y);
    vec3 soft = bounce + warm * (1.13*k*shade)
              + cool * (0.46*max(dot(n,fill),0.0) + 0.62*rim);
    vec3 f0 = mix(vec3(0.037), base, m);
    vec3 spec = warm * 2.05 * highlight(n,key,f0,r)*shade
              + cool * (0.74*highlight(n,fill,f0,r) + 2.0*highlight(n,back,f0,r));
    vec3 env = studio(n,r) * (f0 + (1.0-f0)*edge*(1.0-r)*0.36);
    // 三段漫反射与少量柔光混合，避免高光盖住手绘的眼睛和衣物纹理。
    float bands = 0.61 + 0.26*smoothstep(0.04,0.16,k*shade)
                 + 0.25*smoothstep(0.52,0.62,k*shade);
    vec3 ink = mix(vec3(bands),soft,0.35);
    vec3 lit = base * ink * (1.0 - 0.55*m) * (0.85+0.15*shade)
             + spec * 0.40 + env * mix(0.09,0.82,m) * (0.55+0.45*shade)
             + edge * (cool*(0.016+0.16*rim) + warm*max(-n.x,0.0)*0.035)
             + emission;
    pixel = vec4(displayColor(lit),1.0);
}`;

function parseGlb(bytes) {
    const header = new DataView(bytes);
    const word = offset => header.getUint32(offset, true);
    if (word(0) !== 0x46546c67 || word(4) !== 2 || word(8) !== bytes.byteLength ||
        word(16) !== 0x4e4f534a) throw new Error("Invalid GLB header");
    const end = 20 + word(12);
    if (word(end + 4) !== 0x004e4942) throw new Error("Missing GLB binary data");
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, word(12))));
    const binary = new Uint8Array(bytes, end + 8, word(end));
    const parts = json.meshes[0].primitives;
    const min = [Infinity, Infinity, Infinity], max = min.map(x => -x);
    for (const part of parts) {
        const bounds = json.accessors[part.attributes.POSITION];
        for (let i = 0; i < 3; ++i) {
            min[i] = Math.min(min[i], bounds.min[i]);
            max[i] = Math.max(max[i], bounds.max[i]);
        }
    }
    const center = json.extras?.stageCenter ?? min.map((v,i) => (v + max[i]) / 2);
    const height = max[1] - min[1];
    if (!(height > 0 && center.every(Number.isFinite))) throw new Error("Invalid GLB bounds");
    const images = (json.images || []).map(image => {
        const {byteOffset = 0, byteLength} = json.bufferViews[image.bufferView];
        return new Blob([binary.subarray(byteOffset, byteOffset + byteLength)], {type: image.mimeType});
    });
    return {json, binary, parts, images, center, height};
}

// 关键帧和动作切换共用插值逻辑。四元数先选短弧，再做球面插值；
// 夹角接近零时归一化线性插值，避免除以接近零的正弦。
function interpolate(out, index, a, i, b, j, t, rotation) {
    if (!rotation) {
        for (let k = 0; k < 3; ++k) out[index+k] = a[i+k]*(1-t) + b[j+k]*t;
        return;
    }
    let dot = 0;
    for (let k = 0; k < 4; ++k) dot += a[i+k]*b[j+k];
    let u = 1-t, v = t;
    if (Math.abs(dot) < 0.9995) {
        const angle = Math.acos(Math.abs(dot)), inv = 1/Math.sin(angle);
        u = Math.sin(u*angle)*inv;
        v = Math.sin(v*angle)*inv;
    }
    if (dot < 0) v = -v;
    let length2 = 0;
    for (let k = 0; k < 4; ++k) {
        const value = a[i+k]*u + b[j+k]*v;
        out[index+k] = value;
        length2 += value*value;
    }
    const invLength = 1/Math.sqrt(length2);
    for (let k = 0; k < 4; ++k) out[index+k] *= invLength;
}

// glTF 矩阵按列存储。节点只含平移和旋转，末行恒为 [0,0,0,1]。
function localTransform(out, pose, i) {
    const x = pose[i+3], y = pose[i+4], z = pose[i+5], w = pose[i+6];
    out[0] = 1-2*(y*y+z*z); out[1] = 2*(x*y+z*w); out[2] = 2*(x*z-y*w);
    out[4] = 2*(x*y-z*w); out[5] = 1-2*(x*x+z*z); out[6] = 2*(y*z+x*w);
    out[8] = 2*(x*z+y*w); out[9] = 2*(y*z-x*w); out[10] = 1-2*(x*x+y*y);
    out[12] = pose[i]; out[13] = pose[i+1]; out[14] = pose[i+2]; out[15] = 1;
}

function multiply(out, a, b) {
    for (let i = 0; i < 16; i += 4) {
        for (let j = 0; j < 3; ++j) {
            out[i+j] = a[j]*b[i] + a[j+4]*b[i+1] + a[j+8]*b[i+2] + a[j+12]*b[i+3];
        }
    }
    out[15] = 1;
}

function createSkin(json, floats) {
    const skin = json.skins?.[0];
    if (!skin) return null;
    if (skin.joints.length > maxBones) throw new Error("Too many skin joints");
    const bind = new Float32Array(json.nodes.length*7);
    const parents = new Int32Array(json.nodes.length).fill(-1);
    json.nodes.forEach((node,id) => {
        bind.set(node.translation ?? [0,0,0], id*7);
        bind.set(node.rotation ?? [0,0,0,1], id*7+3);
        for (const child of node.children || []) parents[child] = id;
    });
    // 骨骼索引顺序无需与层级一致。仅计算关节及其祖先，父节点先行。
    const order = [], worlds = [];
    function visit(id) {
        if (worlds[id]) return;
        const parent = parents[id];
        if (parent >= 0) visit(parent);
        const world = worlds[id] = new Float32Array(16);
        order.push({offset: id*7, world, parent: worlds[parent]});
    }
    const inverse = floats(skin.inverseBindMatrices,16);
    const palette = new Float32Array(skin.joints.length*16);
    const joints = skin.joints.map((id,i) => {
        visit(id);
        return {world: worlds[id], inverse: inverse.subarray(i*16,i*16+16),
                matrix: palette.subarray(i*16,i*16+16)};
    });
    const clips = new Map();
    for (const animation of json.animations || []) {
        let duration = 0;
        const tracks = animation.channels.map(({sampler, target}) => {
            const {input,output,interpolation = "LINEAR"} = animation.samplers[sampler];
            const rotation = target.path === "rotation";
            if (interpolation !== "LINEAR" || (!rotation && target.path !== "translation")) {
                throw new Error("Unsupported animation channel");
            }
            const times = floats(input,1), size = rotation ? 4 : 3;
            duration = Math.max(duration,times[times.length-1]);
            return {times, values: floats(output,size), size, rotation,
                    offset: target.node*7 + (rotation ? 3 : 0)};
        });
        clips.set(animation.name,{duration,tracks});
    }

    function sample(out, name, seconds) {
        out.set(bind);
        const clip = clips.get(name);
        if (!clip) return;
        const {duration, tracks} = clip;
        const t = duration ? ((seconds % duration) + duration) % duration : 0;
        for (const {times,values,size,rotation,offset} of tracks) {
            let lo = 0, hi = times.length-1;
            while (hi-lo > 1) {
                const mid = (hi+lo) >> 1;
                if (times[mid] <= t) lo = mid;
                else hi = mid;
            }
            const f = hi === lo ? 0 : Math.min(1,Math.max(0,(t-times[lo])/(times[hi]-times[lo])));
            interpolate(out,offset,values,lo*size,values,hi*size,f,rotation);
        }
    }

    // 复用每帧的局部姿势、世界变换和蒙皮矩阵，切换时先混合局部关节再逐级求解。
    const pose = bind.slice(), previous = bind.slice(), local = new Float32Array(16);
    return function evaluate(motion, time, blend) {
        const mixing = blend && blend.weight < 1;
        if (!mixing && !clips.has(motion)) return null;
        sample(pose,motion,time);
        if (mixing) {
            sample(previous,blend.motion,blend.time ?? 0);
            const f = Math.max(0,blend.weight);
            for (const {offset:i} of order) {
                interpolate(pose,i,previous,i,pose,i,f,false);
                interpolate(pose,i+3,previous,i+3,pose,i+3,f,true);
            }
        }
        for (const {offset,world,parent} of order) {
            localTransform(parent ? local : world,pose,offset);
            if (parent) multiply(world,parent,local);
        }
        for (const joint of joints) multiply(joint.matrix,joint.world,joint.inverse);
        return palette;
    };
}

function program(gl, source) {
    const result = gl.createProgram();
    try {
        for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
            const shader = gl.createShader(type);
            gl.attachShader(result, shader);
            gl.deleteShader(shader);
            // 避免部分驱动拒绝着色器注释中的中文字符。
            gl.shaderSource(shader, text.replace(/\/\/[^\n]*/g, ""));
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                throw new Error(gl.getShaderInfoLog(shader) || "Shader compilation failed");
            }
        }
        gl.linkProgram(result);
        if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
            throw new Error(gl.getProgramInfoLog(result) || "Shader linking failed");
        }
        return result;
    } catch (error) {
        gl.deleteProgram(result);
        throw error;
    }
}

// 用实际顶点的投影计算取景范围，避免围巾、手杖等配件在窄屏中被裁掉。
function projectedSize(points, view, height) {
    let x = 0, y = 0;
    for (let i = 0; i < points.length; i += 3) {
        const a = points[i], b = points[i+1], c = points[i+2];
        x = Math.max(x, Math.abs(view[0]*a + view[3]*b + view[6]*c));
        y = Math.max(y, Math.abs(view[1]*a + view[4]*b + view[7]*c));
    }
    return [2*x/height, 2*y/height];
}

export function createRenderer(canvas) {
    const gl = canvas.getContext("webgl2", {alpha: true, antialias: true, depth: true});
    if (!gl) throw new Error("WebGL 2 unavailable");
    function check() {
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error("Character render failed");
    }
    const main = program(gl, fragment);
    const depth = program(gl, `#version 300 es
        precision highp float;
        void main() {}`);
    function uniforms(pass, names) {
        return Object.fromEntries(names.split(" ").map(name => [name, gl.getUniformLocation(pass,name)]));
    }
    const shared = "view center inverseHeight depthPass scale skinned bones[0]";
    const lit = uniforms(main, shared + " color emission metal rough normalScale shadowMap albedo materialMap normalMap");
    const shadow = uniforms(depth, shared);
    const target = gl.createFramebuffer();
    const map = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error("Shadow framebuffer unavailable");
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    const white = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, white);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0,0,0,0);
    check();

    function upload({json, binary, parts, center, height}, images) {
        const buffers = [], textures = [], arrays = [];
        function release() {
            arrays.forEach(vao => gl.deleteVertexArray(vao));
            buffers.forEach(buf => gl.deleteBuffer(buf));
            textures.forEach(tex => gl.deleteTexture(tex));
        }
        function buffer(target, data) {
            const handle = gl.createBuffer();
            buffers.push(handle);
            gl.bindBuffer(target, handle);
            gl.bufferData(target, data, gl.STATIC_DRAW);
        }
        function accessor(id) {
            const a = json.accessors[id];
            const b = json.bufferViews[a.bufferView];
            return {count: a.count, type: a.componentType, offset: (b.byteOffset || 0) + (a.byteOffset || 0)};
        }
        try {
            // 只保留逆绑定矩阵和关键帧，避免动画引用整个带贴图的 GLB。
            const evaluate = createSkin(json,(id,size) => {
                const {type,offset,count} = accessor(id);
                if (type !== gl.FLOAT) throw new Error("Unsupported animation format");
                return new Float32Array(binary.buffer,binary.byteOffset+offset,count*size).slice();
            });
            // 颜色贴图由采样器自动转为线性值，法线与材质通道保持原数值。
            const cache = new Map();
            function texture(info, format = gl.RGBA8) {
                if (!info) return white;
                const source = json.textures[info.index].source;
                const key = source + ":" + format;
                if (cache.has(key)) return cache.get(key);
                const tex = gl.createTexture();
                textures.push(tex);
                gl.bindTexture(gl.TEXTURE_2D, tex);
                gl.texImage2D(gl.TEXTURE_2D,0,format,gl.RGBA,gl.UNSIGNED_BYTE,images[source]);
                gl.generateMipmap(gl.TEXTURE_2D);
                cache.set(key,tex);
                return tex;
            }
            const total = parts.reduce((sum,p) => sum + json.accessors[p.attributes.POSITION].count,0);
            const points = new Float32Array(total * 3);
            let cursor = 0;
            const draws = parts.map(part => {
                const vao = gl.createVertexArray();
                arrays.push(vao);
                gl.bindVertexArray(vao);
                const attributes = [[0,"POSITION",3],[1,"NORMAL",3],[2,"TEXCOORD_0",2]];
                if (evaluate) attributes.push([3,"JOINTS_0",4],[4,"WEIGHTS_0",4]);
                for (const [loc, name, size] of attributes) {
                    if (name === "TEXCOORD_0" && !(name in part.attributes)) continue;
                    const {offset,count,type} = accessor(part.attributes[name]);
                    // 关节序号用不归一化的整数流，顶点着色器可无损读取为浮点数。
                    const joints = name === "JOINTS_0";
                    if (joints ? type !== gl.UNSIGNED_SHORT && type !== gl.UNSIGNED_BYTE : type !== gl.FLOAT) {
                        throw new Error("Unsupported vertex format");
                    }
                    const ArrayType = !joints ? Float32Array : type === gl.UNSIGNED_SHORT ? Uint16Array : Uint8Array;
                    const values = new ArrayType(binary.buffer, binary.byteOffset + offset, count*size);
                    if (loc === 0) {
                        for (let i = 0; i < values.length; i++) points[cursor++] = values[i] - center[i%3];
                    }
                    buffer(gl.ARRAY_BUFFER, values);
                    gl.enableVertexAttribArray(loc);
                    gl.vertexAttribPointer(loc,size,type,false,0,0);
                }
                const {offset,count,type} = accessor(part.indices);
                const size = type === gl.UNSIGNED_INT ? 4 : type === gl.UNSIGNED_SHORT ? 2 : 0;
                if (!size) throw new Error("Unsupported index format");
                buffer(gl.ELEMENT_ARRAY_BUFFER, binary.subarray(offset,offset+count*size));
                const material = json.materials[part.material];
                const pbr = material.pbrMetallicRoughness;
                const strength = material.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
                return {
                    vao, count, type,
                    albedo: texture(pbr.baseColorTexture,gl.SRGB8_ALPHA8),
                    materialMap: texture(pbr.metallicRoughnessTexture),
                    normalMap: texture(material.normalTexture),
                    normalScale: material.normalTexture ? (material.normalTexture.scale ?? 1) : 0,
                    color: pbr.baseColorFactor?.slice(0,3) ?? [1,1,1],
                    rough: pbr.roughnessFactor ?? 1,
                    metal: pbr.metallicFactor ?? 1,
                    emission: (material.emissiveFactor ?? [0,0,0]).map(v => v*strength)
                };
            });
            gl.bindVertexArray(null);
            check();
            const portrait = json.extras?.portrait;
            const head = json.skins?.[0]?.joints.findIndex(id => json.nodes[id].name === "Head");
            return {draws, center, height, points, release, evaluate, portrait, head};
        } catch (error) {
            release();
            throw error;
        }
    }

    let pending, model;
    async function load(url) {
        pending?.abort();
        const request = pending = new AbortController();
        const {signal} = request;
        const images = [];
        try {
            const response = await fetch(url, {signal});
            if (!response.ok) throw new Error("GLB request failed: " + response.status);
            const data = parseGlb(await response.arrayBuffer());
            for (const image of data.images) {
                if (signal.aborted) return false;
                images.push(await createImageBitmap(image, {colorSpaceConversion:"none", premultiplyAlpha:"none"}));
            }
            if (signal.aborted) return false;
            const next = upload(data,images);
            model?.release();
            model = next;
            return true;
        } catch (error) {
            if (signal.aborted) return false;
            throw error;
        } finally {
            images.forEach(image => image.close());
            if (pending === request) pending = null;
        }
    }

    // time 和 blend.time 均以秒为单位，blend.weight 是新动作所占权重。
    function draw({yaw = 0, pitch = 0, zoom = 1, motion = "idle", time = 0, blend, close = false} = {}) {
        if (!model) return;
        const ratio = Math.min(2, Math.max(1.5, window.devicePixelRatio),
            2048 / Math.max(canvas.clientWidth,canvas.clientHeight,1));
        const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
        const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        // 相机只随视角变化重新取景。动画播放使用绑定姿势的范围，脚下位置保持稳定。
        if (model.yaw !== yaw || model.pitch !== pitch) {
            const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
            model.yaw = yaw;
            model.pitch = pitch;
            model.view = new Float32Array([c,b*s,-a*s, 0,a,b, s,-b*c,a*c]);
            model.size = projectedSize(model.points,model.view,model.height);
        }
        const view = model.view, [w,h] = model.size;
        const palette = model.evaluate?.(motion,time,blend);
        const aspect = width / height;
        let center = model.center;
        let scale = 2 * zoom * Math.min(0.86 / Math.max(1,h), 0.94 * aspect / w);
        if (close && model.portrait && model.head >= 0) {
            // 将绑定姿势的头部中心跟随同一帧的头骨变换。停在原始姿势时直接使用标定点。
            const {point, span} = model.portrait;
            const idx = model.head*16;
            center = palette ? point.map((_,i) => palette[idx+i]*point[0] + palette[idx+4+i]*point[1]
                + palette[idx+8+i]*point[2] + palette[idx+12+i]) : point;
            scale = 2 * zoom * model.height * Math.min(1,aspect) / span;
        }
        function render(pass, u, depthPass) {
            gl.useProgram(pass);
            gl.uniform1i(u.skinned,!!palette);
            if (palette) gl.uniformMatrix4fv(u["bones[0]"],false,palette);
            gl.uniformMatrix3fv(u.view,false,view);
            gl.uniform3fv(u.center,center);
            gl.uniform1f(u.inverseHeight,1/model.height);
            gl.uniform1i(u.depthPass,depthPass);
            gl.uniform3f(u.scale,scale/aspect,scale,-1);
            if (!depthPass) {
                gl.uniform1i(u.shadowMap,1);
                gl.uniform1i(u.albedo,0);
                gl.uniform1i(u.materialMap,2);
                gl.uniform1i(u.normalMap,3);
            }
            for (const part of model.draws) {
                gl.bindVertexArray(part.vao);
                if (!depthPass) {
                    gl.uniform3fv(u.color,part.color);
                    gl.uniform3fv(u.emission,part.emission);
                    gl.uniform1f(u.metal,part.metal);
                    gl.uniform1f(u.rough,part.rough);
                    gl.uniform1f(u.normalScale,part.normalScale);
                    gl.activeTexture(gl.TEXTURE2);
                    gl.bindTexture(gl.TEXTURE_2D,part.materialMap);
                    gl.activeTexture(gl.TEXTURE3);
                    gl.bindTexture(gl.TEXTURE_2D,part.normalMap);
                    gl.activeTexture(gl.TEXTURE0);
                    gl.bindTexture(gl.TEXTURE_2D,part.albedo);
                }
                gl.drawElements(gl.TRIANGLES,part.count,part.type,0);
            }
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        gl.viewport(0,0,1024,1024);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        render(depth,shadow,true);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.viewport(0,0,width,height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        render(main,lit,false);
        gl.bindVertexArray(null);
        check();
    }
    return {load,draw};
}
