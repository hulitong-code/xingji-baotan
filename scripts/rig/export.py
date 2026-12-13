"""把关节、逆绑定矩阵、蒙皮和三个循环动作写入自包含的 GLB。"""
import sys
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation
from binding import skeleton, bind
from motion import animate

durations = {'duyu':(3.2,1.06,.68),'dakui':(4.0,1.2,.74),'xiaomo':(3.6,1.12,.72)}


def export(who, src, dest):
    buf = Path(src).read_bytes()
    end = 20 + struct.unpack_from('<I',buf,12)[0]
    g = json.loads(buf[20:end])
    # 镜头围绕角色躯干取景，围巾和外套的长度不影响人物居中。
    stage, head, span = {
        'duyu':([-.16,0,.035],[-.163,.719,.014],.535),
        'dakui':([-.078,0,.017],[-.083,.711,.013],.542),
        'xiaomo':([-.015,0,-.012],[.112,.630,.018],.825)
    }[who]
    g.setdefault('extras',{}).update(stageCenter=stage,portrait=dict(point=head,span=span))
    data = bytearray(buf[end+8:])
    primitive = g['meshes'][0]['primitives'][0]
    attrs = primitive['attributes']

    def read(idx):
        a = g['accessors'][idx]
        view = g['bufferViews'][a['bufferView']]
        offset = view.get('byteOffset',0)+a.get('byteOffset',0)
        size = 1 if a['type']=='SCALAR' else 3
        dtype = {5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
        return np.frombuffer(data,dtype,a['count']*size,offset).copy().reshape(-1,3)

    def add(array, kind, byte=False, vertex=False):
        raw = np.asarray(array,dtype='u1' if byte else '<f4')
        assert np.isfinite(raw).all()
        data.extend(bytes(-len(data)%4))
        view = dict(buffer=0,byteOffset=len(data),byteLength=raw.nbytes)
        if vertex:
            view['target']=34962
        data.extend(raw.tobytes())
        a = dict(bufferView=len(g['bufferViews']),componentType=5121 if byte else 5126,
                 count=len(raw),type=kind)
        if kind=='SCALAR':
            a.update(min=[float(raw.min())],max=[float(raw.max())])
        g['bufferViews'].append(view)
        g['accessors'].append(a)
        return len(g['accessors'])-1

    vertices,tri = read(attrs['POSITION']),read(primitive['indices'])
    rest,parents = skeleton(who)
    joints,weights = bind(who,vertices,tri,rest)
    attrs['JOINTS_0'] = add(joints,'VEC4',True,True)
    attrs['WEIGHTS_0'] = add(weights,'VEC4',vertex=True)
    assert len(g['nodes'])==1
    g['nodes'][0]['skin']=0
    ids = {name:i+1 for i,name in enumerate(rest)}
    g['scenes'][g.get('scene',0)]['nodes'].append(1)
    matrices = np.tile(np.eye(4),(len(rest),1,1))
    for name,pivot in rest.items():
        parent = parents[name]
        if parent:
            g['nodes'][ids[parent]].setdefault('children',[]).append(ids[name])
        g['nodes'].append(dict(name=name,translation=(pivot-rest.get(parent,0)).tolist()))
        matrices[ids[name]-1,3,:3] = -pivot
    g['skins']=[dict(name=who,skeleton=1,joints=list(ids.values()),
                     inverseBindMatrices=add(matrices,'MAT4'))]
    soles = {}
    for side in ['.R','.L']:
        foot = 'Foot'+side
        soles[side] = vertices[(joints[:,0]==ids[foot]-1) & (vertices[:,1]<-.84)]-rest[foot]
    ground = float(vertices[:,1].min())
    g['animations']=[]
    for action,seconds in zip(['idle','walk','run'],durations[who]):
        samples = [animate(who,rest,parents,soles,ground,action,i/48) for i in range(48)]
        samples.append(samples[0])
        times = add(np.linspace(0,seconds,len(samples)),'SCALAR')
        clip = dict(name=action,samplers=[],channels=[])
        def track(node,path,value):
            output=add(value,'VEC3' if path=='translation' else 'VEC4')
            clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=node,path=path)))
            clip['samplers'].append(dict(input=times,output=output,interpolation='LINEAR'))
        track(1,'translation',[p for p,r in samples])
        for index in ids.values():
            quat=Rotation.from_matrix(np.array([r[index-1] for p,r in samples])).as_quat()
            for k in range(1,len(quat)):
                if quat[k]@quat[k-1]<0:
                    quat[k] *= -1
            track(index,'rotation',quat)
        g['animations'].append(clip)
    g['buffers'][0]['byteLength']=len(data)
    encoded = json.dumps(g,separators=(',',':')).encode()
    encoded += b' '*(-len(encoded)%4)
    header = struct.pack('<4sIII4s',b'glTF',2,28+len(encoded)+len(data),len(encoded),b'JSON')
    Path(dest).write_bytes(header+encoded+struct.pack('<I4s',len(data),b'BIN\0')+data)
    print(who,len(vertices),len(rest),len(data),dest)


if __name__=='__main__':
    export(*sys.argv[1:])
