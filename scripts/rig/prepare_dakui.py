"""分离大魁原始 GLB 的右手指尖和衣摆，依赖 numpy、scipy。"""
import json
import struct
import sys
from pathlib import Path
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components


def components(pairs, size):
    graph = csr_matrix((np.ones(len(pairs)), pairs.T), shape=(size, size))
    return connected_components(graph, directed=False)[1]


def cap(points):
    """在切面的 XY 投影内耳切三角化，保留凹边及共线边上的顶点。"""
    def cross(a, b):
        return a[..., 0]*b[..., 1] - a[..., 1]*b[..., 0]

    winding = np.sign(cross(points, np.roll(points, -1, 0)).sum())
    remaining = np.arange(len(points))
    while len(remaining) > 3:
        poly = points[remaining]
        left, right = np.roll(poly, 1, 0), np.roll(poly, -1, 0)
        area = winding * cross(poly-left, right-left)
        for i in np.argsort(-area):
            if area[i] <= 0:
                raise ValueError("Invalid cut loop")
            a, b, c = left[i], poly[i], right[i]
            idx = np.array([i-1, i, (i+1) % len(poly)])
            rest = np.delete(poly, idx, axis=0)
            if not np.any((winding*cross(b-a, rest-a) >= -1e-14) &
                          (winding*cross(c-b, rest-b) >= -1e-14) &
                          (winding*cross(a-c, rest-c) >= -1e-14)):
                yield remaining[idx]
                remaining = np.delete(remaining, i)
                break
    yield remaining


def arm_vertices(points, triangles):
    welded, inv = np.unique(points.round(5), axis=0, return_inverse=True)
    tri = inv.reshape(-1)[triangles]
    edges = np.stack((tri, np.roll(tri, 1, axis=1)), axis=-1).reshape(-1, 2)
    edges = edges[(welded[edges, 1] < .28).all(axis=1)]
    labels = components(edges, len(welded))
    index = np.linalg.norm(welded-[-.31, .1, .13], axis=1).argmin()
    arm = labels == labels[index]
    if not (300 < arm.sum() < 5000 and welded[arm, 1].min() < -.18):
        raise ValueError("Hand still connected to coat or wrist disconnected")
    return arm[inv.reshape(-1)]


def separate(vertices, triangles):
    points, inv = np.unique(vertices[:, :3].round(5), axis=0, return_inverse=True)
    tri = inv.reshape(-1)[triangles]
    # 沿衣摆的斜面求交，只取贯穿指尖粘连处的闭环。
    plane = np.array([-.4, .1, 1])
    distance = (points - [-.26, -.18, .1501]) @ plane
    crossing = np.where((distance[tri].max(1) > 0) & (distance[tri].min(1) < 0))[0]
    faces = tri[crossing]
    edges = np.sort(np.stack([faces, np.roll(faces, -1, axis=1)], axis=2), axis=2)
    cuts = edges[distance[edges].prod(2) < 0]
    unique, indices = np.unique(cuts, axis=0, return_inverse=True)
    pairs = indices.reshape(-1, 2)
    labels = components(pairs, len(unique))
    midpoint = points[unique].mean(1)
    nearest = np.linalg.norm(midpoint - [-.275, -.18, .145], axis=1).argmin()
    seam = crossing[labels[pairs[:, 0]] == labels[nearest]]
    if len(seam) != 58:
        raise ValueError("Unexpected source geometry")
    updated = np.delete(triangles, seam, axis=0).tolist()
    extra = []
    side_normal = plane / np.linalg.norm(plane)
    for side in (-1, 1):
        first = len(extra)
        loop = {}
        clipped = {}
        for fid in seam:
            face = triangles[fid]
            polygon = []
            for a, b in zip(face, np.roll(face, -1)):
                da, db = distance[inv[a]], distance[inv[b]]
                if da*side > 0:
                    polygon.append(a)
                if da*db < 0:
                    edge = tuple(sorted((a, b)))
                    if edge not in clipped:
                        # 沿原有 UV 岛插值，跨岛时另保留一份顶点。
                        w = da/(da-db)
                        vertex = vertices[a]*(1-w) + vertices[b]*w
                        u,v = sorted((inv[a],inv[b]))
                        r = distance[u]/(distance[u]-distance[v])
                        vertex[:3] = points[u]*(1-r) + points[v]*r
                        vertex[3:6] /= np.linalg.norm(vertex[3:6])
                        clipped[edge] = len(vertices)+len(extra)
                        extra.append(vertex)
                    polygon.append(clipped[edge])
            for i in range(1, len(polygon)-1):
                updated.append([polygon[0], polygon[i], polygon[i+1]])
            for a, b in zip(polygon, polygon[1:]+polygon[:1]):
                if min(a,b) >= len(vertices):
                    va, vb = extra[a-len(vertices)], extra[b-len(vertices)]
                    loop[tuple(vb[:3])] = tuple(va[:3])

        # 反向沿切边封口，切面取同侧附近材质，避免跨 UV 岛插值。
        ring = [next(iter(loop))]
        while loop:
            ring.append(loop.pop(ring[-1]))
        if ring.pop() != ring[0]:
            raise ValueError("Open boundary")
        anchor = [-.268,-.218,.148] if side < 0 else [-.28,-.169,.175]
        uv = vertices[np.linalg.norm(vertices[:,:3]-anchor, axis=1).argmin(), 6:]
        start = len(vertices)+len(extra)
        for p in ring:
            extra.append(np.r_[p, -side*side_normal, uv])
        for face in cap(np.asarray(ring)[:, :2]):
            updated.append((face+start).tolist())
        # 同时偏移切面和边界，防止两侧在五位小数焊接后再次合并。
        if side > 0:
            for vertex in extra[first:]:
                vertex[:3] += .00008*side_normal

    if len(vertices)+len(extra) >= 65535:
        raise ValueError("16-bit index range exceeded")
    out = np.vstack([vertices,extra]).astype('<f4')
    faces = np.asarray(updated, dtype='<u2')
    return out, faces


def prepare(source, destination):
    raw = source.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    binary = raw[size+28:]
    views = doc['bufferViews']
    chunks = [binary[v['byteOffset']:v['byteOffset']+v['byteLength']] for v in views]
    attrs = [np.frombuffer(chunks[i], '<f4').reshape(-1,k) for i,k in enumerate((3,3,2))]
    triangles = np.frombuffer(chunks[3], '<u2').reshape(-1,3)
    vertices, triangles = separate(np.hstack(attrs), triangles)
    mask = arm_vertices(vertices[:,:3], triangles)
    # 在原有手臂外侧留少许间隙，在袖口上方平滑衰减。
    t = np.clip((.23-vertices[mask,1])/.31,0,1)
    vertices[mask,:3] += (t*t*(3-2*t))[:,None] * [-.012,0,.004]
    arm_vertices(vertices[:,:3], triangles)
    for i, data in enumerate([vertices[:,:3],vertices[:,3:6],vertices[:,6:],triangles.reshape(-1,1)]):
        chunks[i] = data.tobytes()
        acc = doc['accessors'][i]
        acc['count'] = len(data)
        if 'min' in acc:
            acc.update(min=data.min(0).tolist(), max=data.max(0).tolist())
    payload = bytearray()
    for view, chunk in zip(views,chunks):
        view.update(byteOffset=len(payload),byteLength=len(chunk))
        payload.extend(chunk)
        payload.extend(bytes(-len(payload)%4))
    doc['buffers'][0]['byteLength'] = len(payload)
    meta = json.dumps(doc,separators=(',',':')).encode()
    meta += b' '*(-len(meta)%4)
    header = struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(payload),len(meta),b'JSON')
    destination.write_bytes(header+meta+struct.pack('<I4s',len(payload),b'BIN\0')+payload)
    print(len(vertices), len(triangles), "arm vertices", mask.sum())


if __name__ == '__main__':
    prepare(Path(sys.argv[1]),Path(sys.argv[2]))
