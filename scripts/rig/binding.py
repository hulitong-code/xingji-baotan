"""三个定稿造型的关节标定和表面扩散蒙皮，坐标用 glTF 的 Y 向上、Z 向前。"""
import numpy as np
from scipy.sparse import csr_matrix, diags
from scipy.sparse.csgraph import connected_components


def skeleton(who):
    # 分别记录脊柱、左右手臂、左右腿的世界空间关节点。左右以人物自身为准。
    landmarks = {
        'duyu': [
            [(-.225,.035,.064),(-.20,.20,.06),(-.18,.39,.05),(-.167,.583,.005)],
            [(-.323,.49,-.038),(-.48,.363,.025),(-.49,.53,.122)],
            [(-.022,.485,.066),(.03,.27,.106),(.064,.035,.157)],
            [(-.298,.04,.002),(-.275,-.416,.018),(-.224,-.819,-.055)],
            [(-.155,.04,.124),(-.155,-.402,.166),(-.18,-.82,.15)]],
        'dakui': [
            [(-.087,.055,.024),(-.094,.19,.02),(-.105,.38,-.012),(-.10,.595,.0)],
            [(-.274,.505,.037),(-.31,.283,.083),(-.324,.006,.124)],
            [(.027,.507,-.059),(.174,.413,.061),(.304,.493,.141)],
            [(-.16,.037,.066),(-.194,-.38,.064),(-.171,-.801,.015)],
            [(-.012,.037,-.012),(.022,-.37,-.005),(-.065,-.800,-.106)]],
        'xiaomo': [
            [(-.05,-.235,-.122),(-.028,-.075,-.11),(-.02,.186,-.08),(.08,.422,-.06)],
            [(-.28,.455,-.14),(-.46,.155,-.0),(-.266,.035,.24)],
            [(.317,.38,-.07),(.468,.09,.045),(.33,.05,.256)],
            [(-.25,-.275,-.14),(-.274,-.58,-.11),(-.31,-.81,-.145)],
            [(.144,-.275,-.10),(.163,-.57,-.09),(.154,-.811,-.112)]]
    }[who]
    pivots, parents = {}, {}

    def chain(parent, names, positions):
        for name, pos in zip(names, positions, strict=True):
            parents[name] = parent
            pivots[name] = np.array(pos)
            parent = name

    chain(None, ['Hips','Spine','Chest','Head'], landmarks[0])
    for i, side in enumerate(['.R','.L']):
        chain('Chest', [s + side for s in ['UpperArm','Forearm','Hand']], landmarks[1+i])
        chain('Hips', [s + side for s in ['Thigh','Shin','Foot']], landmarks[3+i])
    if who == 'duyu':
        chain('Chest', ['Scarf','ScarfEnd'], [(-.12,.505,-.068),(.16,.491,-.179)])
    if who == 'dakui':
        for side in ['.R','.L']:
            chain('Hips', ['Coat'+side], [pivots['Thigh'+side]])
    return pivots, parents


def bind(who, v, triangles, pivots):
    # 先跨 UV 接缝传播权重，再映射回纹理顶点，防止摆动时接缝分裂。
    points, inv = np.unique(v.round(5), axis=0, return_inverse=True)
    inv = inv.ravel()
    x, y, z = points.T
    tri = inv[triangles]
    a, b = tri.ravel(), tri[:, [1,2,0]].ravel()
    graph = csr_matrix((np.ones(len(a)), (a,b)), shape=(len(x),)*2)
    graph = graph + graph.T
    graph.data[:] = 1
    ids = {name:i for i,name in enumerate(pivots)}
    label = np.zeros(len(x), dtype=int)

    def mark(mask, name):
        label[mask] = ids[name]

    def part_below(height, seed):
        mask = y < height
        _, components = connected_components(graph[mask][:,mask], directed=False)
        chosen = np.argmin(np.linalg.norm(points[mask]-seed, axis=1))
        mask[mask] = components == components[chosen]
        return mask

    def arm(side, region, lower, hand):
        mark(region, 'UpperArm'+side)
        mark(region & lower, 'Forearm'+side)
        mark(region & hand, 'Hand'+side)

    def leg(side, region):
        mark(region, 'Thigh'+side)
        mark(region & (y < pivots['Shin'+side][1]), 'Shin'+side)
        mark(region & (y < pivots['Foot'+side][1]), 'Foot'+side)

    mark(y > pivots['Spine'][1]-.045, 'Spine')
    mark(y > pivots['Chest'][1]-.085, 'Chest')
    mark(y > pivots['Head'][1], 'Head')
    if who == 'duyu':
        # 腿部相互贴近，按修补后的两个独立裤管选取，不能按 x 投影截断。
        left = (x+.216)*.74 + (z-.069)*.67 > 0
        leg('.R', (y<.026) & ~left)
        leg('.L', (y<.026) & left)
        for side in ['.R','.L']:
            region = part_below(-.10,pivots['Foot'+side])
            if region.sum() > 7000:
                raise ValueError('请先分开杜宇两侧裤腿')
            leg(side, region)
        raised = ((x<-.377) & (y>.30)) | ((x<-.302) & (y>.33) & (y<.54) & (z<.068))
        arm('.R', raised, (x<-.428) & ((y>.438) | (z>.042)), y>.552)
        free = part_below(.372, pivots['Hand.L']) | ((x>-.045) & (y>=.36) & (y<.57) & (z>-.025))
        arm('.L', free, y<.267, y<.021)
        cloth = (x>-.099) & (y>.38) & ((z<-.052) | (x>.087))
        mark(cloth,'Scarf')
        mark(cloth & (x>.16),'ScarfEnd')
    elif who == 'dakui':
        for side, sign in [('.R',-1),('.L',1)]:
            leg(side,(y<.022) & ((x+.086)*sign>0))
        for side, tip in [('.R',(-.38,-.46,.1)),('.L',(.245,-.46,-.02))]:
            leg(side,part_below(-.075,pivots['Foot'+side]))
            mark(part_below(-.06,tip),'Coat'+side)
        raised = (x>.014) & (y>.35) & (y<.615)
        arm('.L', raised, x>.173, x>.31)
        free = part_below(.29,pivots['Hand.R'])
        if free.sum()>5000:
            raise ValueError('请先分开大魁右手与衣摆')
        free |= (x<-.223) & (y>.265) & (y<.559)
        arm('.R', free, y<.278, y<-.013)
    else:
        for side, sign in [('.R',-1),('.L',1)]:
            leg(side, (y<-.30) & ((x+.053)*sign>0))
            leg(side,part_below(-.50,pivots['Foot'+side]))
            gloves = (y<.20) & (y>-.15) & (z>.228)
            outer = (y<.57) & (y>-.092) & (np.abs(x)>.324)
            arm(side, (gloves | outer) & (x*sign>0), (y<.124) | (z>.17), z>.283)
        mark((y>.431-.255*x) & (x>-.145) & (x<.405),'Head')

    smooth = diags(1 / np.maximum(graph.sum(axis=1).A1,1)) @ graph
    weights = np.eye(len(ids))[label]
    for i in range(32 if who=='xiaomo' else 20):
        weights = .20 * weights + .80 * (smooth @ weights)
    # 只保留最有影响力的四个关节，脚底和头部保持刚性。
    for side in ['.R','.L']:
        mask = (y<-.87) & (label==ids['Foot'+side])
        weights[mask] = np.eye(len(ids))[ids['Foot'+side]]
    joints = np.argsort(-weights,axis=1)[:,:4]
    mix = np.take_along_axis(weights,joints,axis=1)
    mix[mix<.002] = 0
    mix[:,0] += (mix.sum(axis=1)==0)
    mix /= mix.sum(axis=1,keepdims=True)
    joints[mix==0] = 0
    return joints[inv].astype('u1'), mix[inv].astype('<f4')
