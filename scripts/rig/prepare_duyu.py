"""针对杜宇未绑定的原书版 GLB 修复面部和裤腿。依赖 numpy、scipy、Pillow。

用法：python scripts/rig/prepare_duyu.py 原始文件.glb 输出文件.glb
面部和接缝坐标以原始模型为准。先修复，再做骨骼绑定。
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree, Delaunay
from scipy.spatial.transform import Rotation as Rot


def rast(xy,t,shape):
    a,b,d=xy[t].transpose(1,0,2)
    bot=np.maximum(np.ceil(np.minimum(np.minimum(a,b),d)).astype(int),0)
    top=np.minimum(np.floor(np.maximum(np.maximum(a,b),d)).astype(int),np.array(shape)-1)
    r=(top-bot+1).clip(min=0)
    m=r.prod(axis=1)
    idx=np.repeat(np.arange(len(t)),m)
    cnt=np.arange(len(idx))-(m.cumsum()-m)[idx]
    i,j=(bot[idx]+np.stack([cnt%r[idx,0],cnt//r[idx,0]],1)).T
    u,vv=(b-a)[idx].T;w,z=(d-a)[idx].T
    den=u*z-w*vv+1e-20
    dx=i-a[idx,0];dy=j-a[idx,1]
    s=(dx*z-dy*w)/den;h=(dy*u-dx*vv)/den
    ok=(s>=0)&(h>=0)&(s+h<=1)
    return i[ok],j[ok],t[idx[ok]],np.stack([1-s-h,s,h],1)[ok]


def repair_face(v, n, uv, f, chunks):
    """在脸部坐标系内重建眼睛，修复贴图污损和下颌偏移，并重算法线。"""
    tex = np.asarray(Image.open(io.BytesIO(chunks[5])))
    if tex.shape != (2048, 2048, 3):
        raise ValueError('需要未缩放的杜宇原始 2048 色彩贴图')
    angle = -27
    R = Rot.from_euler('y', angle, degrees=True).as_matrix()
    center = np.array([-.164, .706, .01])
    q = (v-center) @ R
    x, y, z = q.T


    def smooth(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)

    def band(x,a,b,c,d):
        return smooth((x-a)/(b-a))*smooth((d-x)/(d-c))

    def face_mask(x,y,z):
        return band(y,-.107,-.091,.039,.065)*smooth((.103-abs(x-.004))/.02)*smooth((z-.036)/.04)*smooth((.139-z+np.clip(.005-y,0,.026))/.014)

    # 从刘海后方提取无遮挡的脸部正面。
    W=1240
    K=4300
    px=q[:,:2]*[K,-K]+[W/2,W/2]
    keep=(abs(x)<.114)&(z>.052)&(y<.083)&(y>-.12)&(z<.132+np.clip(.003-y,0,.03))
    ii,jj,tt,rr=rast(px,f[keep[f].all(1)],(W,W))
    dep=(q[tt,2]*rr).sum(1)
    surf=np.zeros((W,W))
    np.maximum.at(surf,(jj,ii),dep)
    good=surf[jj,ii]==dep
    S=np.zeros((W,W,3),np.float32)

    def bilinear(img,xy):
        return np.stack([map_coordinates(ch,xy.T[::-1],order=1,mode='nearest') for ch in img.transpose(2,0,1)],1)
    S[jj[good],ii[good]]=bilinear(tex,(uv[tt[good]]*rr[good,:,None]).sum(1)*2048-.5)
    idx=distance_transform_edt(surf==0,return_distances=False,return_indices=True)
    S=S[tuple(idx)]
    surf=surf[tuple(idx)]

    def sample(img,u,v):
        return bilinear(img,np.stack([W/2+u*K,W/2-v*K],1))

    # 筛选图集中属于头部的区域。
    near=(abs(x)<.13)&(y<.09)&(y>-.13)&(z>.025)
    I,J,T,B=rast(uv*2048-.5,f[near[f].any(1)],(2048,2048))
    P=(q[T]*B[...,None]).sum(1)
    X,Y,Z=P.T
    M=face_mask(X,Y,Z)

    # 重投影清晰的眼睛，保留睫毛及虹膜轮廓。
    A=.004
    weight=band(X,-.099,-.083,-.009,.003)*band(Y,-.026,-.011,.043,.058)*M
    src=sample(S,2*A-X,Y)
    old=tex[J,I].astype(float)
    new=old+(src-old)*weight[:,None]

    # 清除零散的贴图杂色，避开发际线。
    w=band(X,-.087,-.065,-.018,-.009)*band(Y,-.082,-.072,-.016,-.007)*M
    new+=w[:,None]*(sample(S,2*A-X,Y)-new)

    # 适度拉开瞳距，保留眼睛原有的轮廓。
    for side in (-1,1):
        X0=(X-A)*side
        wg=band(X0,.019,.031,.068,.079)*band(Y,-.001,.004,.032,.039)*M
        src=sample(S,A+X0-.0045,Y)
        new+=wg[:,None]*(src-new)
        weight=np.maximum(weight,wg)

    # 清掉笑容左侧多出来的嘴角。
    wg=band(X,-.043,-.032,-.016,-.012)*band(Y,-.069,-.058,-.042,-.033)*M
    new+=wg[:,None]*(sample(S,.049+X*.2,Y+.017)-new)
    weight=np.maximum(weight,wg)

    def repaint(img,new,weight):
        out=img.copy()
        out[J,I]=new.clip(0,255).astype('uint8')
        valid=np.zeros(img.shape[:2],bool)
        valid[J,I]=True
        changed=np.zeros_like(valid)
        changed[J,I]=weight>.001
        dist,indices=distance_transform_edt(~valid,return_indices=True)
        pad=(~valid)&(dist<=3.6)&changed[tuple(indices)]
        out[pad]=out[indices[0,pad],indices[1,pad]]
        return out
    tex=repaint(tex,new,np.maximum(weight,w))

    # 去除法线贴图中烘焙的脸部凹陷。
    norm=np.array(Image.open(io.BytesIO(chunks[4])).resize((2048,2048)))
    normal=repaint(norm,norm[J,I]*(1-M[:,None]) + M[:,None]*[128,128,255],M)

    # 将下颌、嘴角和颧骨对齐到同一中轴。
    mask=face_mask(x,y,z)
    axis=np.interp(y,[-.103,-.075,-.056,-.045,-.03,-.017,.003,.018,.04],[.006,.007,.010,.010,.006,.003,.004,.004,.004])
    dx=(A-axis)*mask
    surf=gaussian_filter(surf,6)
    other=map_coordinates(surf, [W/2-y*K,W/2-(2*axis-x)*K],order=1)
    dz=np.clip(other-z,-.016,.016)*.5*mask

    # 对邻域位移做平滑处理，避免三角面挤压。
    idx=np.where(near)[0]
    dist,neigh=cKDTree(q[idx]).query(q[idx],k=24)
    wt=np.exp(-.5*(dist/.006)**2)
    wt/=wt.sum(1)[:,None]
    for d in (dx,dz):
        d[idx]=(wt*d[idx[neigh]]).sum(1)
    v[:]+=np.stack([dx,0*dx,dz],1)@R.T

    # 跨 UV 接缝更新法线，保留原索引。
    pts=v[f]
    fn=np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])
    _,inv=np.unique(v,axis=0,return_inverse=True)
    inv=inv.ravel()
    vn=np.zeros((inv.max()+1,3))
    for ids in f.T:np.add.at(vn,inv[ids],fn)
    vn=vn[inv]
    vn/=np.linalg.norm(vn,axis=1)[:,None].clip(1e-9)
    sel=(np.abs(dx)+np.abs(dz)>1e-7)&((vn*n).sum(1)>.5)
    n[sel]=vn[sel]


    def compressed(img,q):
        stream=io.BytesIO()
        img.save(stream,'JPEG',quality=q,subsampling=0,optimize=True)
        return stream.getvalue()

    chunks[4]=compressed(Image.fromarray(normal).resize((1024,1024)),95)
    chunks[5]=compressed(Image.fromarray(tex),97)


def split_legs(v, n, uv, f):
    """沿大腿分界线切缝并补内衬，保留胯部连接，两侧沿法线各错开 0.001。"""
    direction=np.array([.74,0,.67])
    direction/=np.linalg.norm(direction)
    cross=np.array([-.67,0,.74])
    dist=(v-[-.216,0,.069])@direction
    q,ids,inv=np.unique(v.round(5),axis=0,return_index=True,return_inverse=True)
    inv=inv.ravel()
    t=inv[f]

    def groups(t,v,h):
        sub=t[(v[t,1]<h).all(1)]
        g=csr_matrix((np.ones(sub.size),(sub.ravel(),sub[:,[1,2,0]].ravel())),shape=(len(v),)*2)
        labels=connected_components(g,directed=False)[1]
        return labels
    fc=v[f].mean(1)
    side=(dist[f].mean(1)>0)&(fc[:,1]<-.045)

    def boundary(a):
        edges=np.vstack([a[:,[0,1]],a[:,[1,2]],a[:,[2,0]]])
        unique,i,count=np.unique(np.sort(edges,1),axis=0,return_index=True,return_counts=True)
        return edges[i[count==1]]
    e=boundary(t[side])
    sel=e[(dist[ids][e].max(1)<.025)&(q[e,1].mean(1)<-.05)]
    succ=dict(sel)
    chain=[np.setdiff1d(sel[:,0],sel[:,1])[0]]
    while chain[-1] in succ:chain.append(succ[chain[-1]])
    chain=np.array(chain)



    # 在骨盆下方裁出整齐的端点。
    chain=chain[4:-5]
    border=v[ids[chain]].astype(float)
    points=np.column_stack([border@cross,border[:,1]])
    fair=gaussian_filter1d(points,1.65,axis=0,mode='nearest')
    fair[0]=points[0]
    fair[-1]=points[-1]
    N=len(fair)

    def inside(pts):
        x,y=pts.T
        count=np.zeros(len(pts),int)
        for (a,b),(d,e) in zip(fair,np.roll(fair,-1,axis=0)):
            count+=((b>y)!=(e>y))&(x<(d-a)*(y-b)/(e-b+1e-16)+a)
        return count%2==1
    grid=np.mgrid[.105:.32:.008,-.42:-.079:.008].reshape(2,-1).T
    grid=grid[inside(grid)&(cKDTree(fair).query(grid)[0]>.006)]
    planar=np.vstack([fair,grid])
    cap=Delaunay(planar).simplices
    cap=cap[inside(planar[cap].mean(1))]
    outer=boundary(cap)
    assert len(outer)==N and all(abs(a-b) in (1,N-1) for a,b in outer)
    assert np.all((outer[:,0]-outer[:,1])%N==1)

    # 只移动修复凹陷所需的边界点，避免封口翻折。

    def tangent_change():
        offset=np.zeros_like(points)
        for _ in range(20):
            tri=np.vstack([points+offset,grid])[cap]
            d=tri[:,1:]-tri[:,:1]
            area=d[:,0,0]*d[:,1,1]-d[:,0,1]*d[:,1,0]
            bad=area<1e-6
            if not bad.any():break
            ring=np.unique(cap[bad])
            ring=ring[ring<N]
            offset[ring]+=.24*(fair-points-offset)[ring]
        return offset
    delta=tangent_change()
    move=delta[:,0,None]*cross/(cross@cross)+delta[:,1,None]*[0.,1.,0.]

    def stitch():
        positions=v.copy()
        shifts=np.zeros_like(q)
        shifts[chain]=move
        positions+=shifts[inv]
        indices=f.astype(int)
        take=np.isin(inv,chain[1:-1])
        copy=np.where(take)[0]
        lookup=np.arange(len(v))
        lookup[copy]=len(v)+np.arange(len(copy))
        indices[side]=lookup[indices[side]]
        positions=np.vstack([positions,positions[copy]])
        positions[copy]-=.001*direction
        positions[len(v):]+=.001*direction
        normals=np.vstack([n,n[copy]])
        uvs=np.vstack([uv,uv[copy]])
        tree=cKDTree(fair)
        distances,local=tree.query(grid,k=8)
        weights=1/(.004+distances)**2
        weights/=weights.sum(1)[:,None]
        heights=(weights*((border-[-.216,0,.069])@direction)[local]).sum(1)
        interior=grid[:,0,None]*cross/(cross@cross)+grid[:,1,None]*[0.,1.,0.]+(heights+np.dot([-.216,0,.069],direction))[:,None]*direction
        shift=.001+.0035*np.minimum(1,distances[:,0]/.028)
        for sign in (-1,1):
            rim=positions[(lookup if sign>0 else np.arange(len(v)))[ids[chain]]]
            capverts=np.vstack([rim,interior+sign*shift[:,None]*direction])
            capfaces=cap if sign>0 else cap[:,::-1]
            indices=np.vstack([indices,capfaces+len(positions)])
            positions=np.vstack([positions,capverts])
            uvs=np.vstack([uvs,[.30408,.76824]+(planar-[.2,-.22])*[.008,.007]])
            normals=np.vstack([normals,np.tile(-sign*direction,(len(planar),1))])
        return positions.astype('f'),normals.astype('f'),uvs.astype('f'),indices.astype('<u2')
    V,NM,UV,F=stitch()

    # 把翻转的三角面投回初始方向所在的半空间，

    # 让 UV 重复点和接缝两边保持一致的位移。

    def orient_caps(V,F):
        def normal(pts):
            return np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])
        old=normal(v[f])
        area=np.linalg.norm(old,axis=1)
        target=np.vstack([old/area[:,None],np.repeat([direction,-direction],len(cap),axis=0)])
        lim=np.r_[area*.12,np.full(len(cap)*2,.9e-6)]
        orig=V.astype(float)
        indices=np.arange(len(V))
        indices[:len(v)]=inv
        indices[len(v):len(v)+np.isin(inv,chain[1:-1]).sum()]=inv[np.isin(inv,chain[1:-1])]
        for off in (len(V)-len(planar),len(V)-2*len(planar)):
            indices[off:off+N]=chain
        offset=np.zeros_like(orig)
        near=np.where((V[F,1].max(1)<-.01)&(V[F,1].min(1)>-.46))[0]
        for it in range(100):
            tri=(orig+offset[indices])[F[near]]
            gap=lim[near]-(normal(tri)*target[near]).sum(1)
            bad=gap>1e-10
            if not bad.any():break
            delta=np.cross(np.roll(tri[bad],-1,axis=1)-np.roll(tri[bad],1,axis=1),target[near[bad],None])
            delta*=.85*gap[bad,None,None]/(delta**2).sum((1,2))[:,None,None]
            np.add.at(offset,indices[F[near[bad]]],delta)
        V[:]=orig+offset[indices]
    orient_caps(V,F)
    Vq,Vinv=np.unique(V.round(5),axis=0,return_inverse=True)
    T=Vinv.ravel()[F]
    edges=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]])
    lab=groups(T,Vq,-.09)


    def normals(a):
        return np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0])
    fn=normals(V[F[len(f):]])
    n1=(fn@direction)*np.repeat([1,-1],len(cap))
    orig=normals(v[f]);new=normals(V[F[:len(f)]])

    assert len(V)<65536 and not len(boundary(T))
    assert len(edges)==len(np.unique(edges,axis=0))
    assert np.all(n1>0) and np.all((orig*new).sum(1)>0)
    assert (np.bincount(lab)>1000).sum()==2
    return V, NM, UV, F


def prepare(source, destination):
    b = source.read_bytes()
    j = 20 + struct.unpack_from('<I', b, 12)[0]
    g = json.loads(b[20:j])
    if [a['count'] for a in g['accessors']] != [48922, 48922, 48922, 204000]:
        raise ValueError('需要杜宇未绑定、未切分的原始模型')
    buf = bytearray(b[j+8:])
    chunks = [memoryview(buf)[s['byteOffset']:s['byteOffset']+s['byteLength']] for s in g['bufferViews']]
    mesh = [np.frombuffer(chunks[i], '<f4' if i!=3 else '<u2').reshape(-1,k)
            for i,k in enumerate([3,3,2,3])]
    repair_face(*mesh, chunks)
    V, NM, UV, F = split_legs(*mesh)
    for i,arr in enumerate((V,NM,UV,F)):
        chunks[i]=arr.tobytes()
        g['accessors'][i]['count']=len(V) if i<3 else F.size
    res=bytearray()
    for entry,chunk in zip(g['bufferViews'],chunks):
        entry['byteOffset']=len(res)
        entry['byteLength']=len(chunk)
        res+=chunk
        res+=b'\x00'*(-len(res)%4)
    g['buffers'][0]['byteLength']=len(res)
    hdr=json.dumps(g,separators=(',',':')).encode()
    hdr+=b' '*(-len(hdr)%4)
    pack=lambda n:struct.pack('<I',n)
    out=b'glTF'+pack(2)+pack(28+len(hdr)+len(res))+pack(len(hdr))+b'JSON'+hdr+pack(len(res))+b'BIN\0'+res
    destination.write_bytes(out)
    print(len(V), len(F), 'vertices / triangles')


if __name__ == '__main__':
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
