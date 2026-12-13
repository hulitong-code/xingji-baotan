"""生成原地循环。单脚支撑段保持匀速，摆动段抬膝，反解两段腿骨的旋转。"""
from math import atan2, sin, cos, pi, sqrt
import numpy as np
from numpy.linalg import norm
from scipy.spatial.transform import Rotation


def rot(x=0, y=0, z=0):
    return Rotation.from_euler('xyz', [x,y,z], degrees=True).as_matrix()


def unit(v):
    return v/norm(v)


def align(before, after, orientation):
    a, b = unit(orientation @ before), unit(after)
    axis = np.cross(a,b)
    if norm(axis)<1e-9:
        return orientation
    return Rotation.from_rotvec(unit(axis)*atan2(norm(axis), a@b)).as_matrix() @ orientation


def step(phase, run, length):
    # 脚踝的前后位移、离地高度、脚掌俯仰。摆动的前半段先提后脚跟。
    support = .365 if run else .61
    stride = length * (.323 if run else .265)
    push = 39 if run else 17
    heel = -7 if run else -10
    if phase < support:
        f = phase/support
        pitch = heel*max(0,1-f*4)**2 + push*max(0,(f-.57)/.43)**2
        return stride*(1-2*f), 0, pitch
    f = (phase-support)/(1-support)
    up = sin(pi*f)
    reach = -cos(pi*f) - (.42 if run else .24)*sin(2*pi*f)
    lift = (.32 if run else .12) * length * up**1.45 * (1.37-.82*f)
    pitch = heel + (push-heel)*(.5+.5*cos(pi*f)) + (19 if run else 8)*sin(2*pi*f)
    return stride*reach, lift, pitch


def animate(who, rest, parents, soles, ground, action, t):
    run, idle = action=='run', action=='idle'
    panda, boy = who=='xiaomo', who=='duyu'
    yaw = {'duyu':32,'dakui':-21,'xiaomo':6}[who]
    chest_yaw = {'duyu':21,'dakui':-19,'xiaomo':5}[who]
    head_yaw = {'duyu':27,'dakui':-26,'xiaomo':-6}[who]
    lengths = {'duyu':.86,'dakui':.85,'xiaomo':.542}
    length = lengths[who]
    theta = 2*pi*t
    beat = sin(theta)
    lead = cos(theta - (.31 if not run else -.25))
    rot_world, pos = {}, {}

    # 以骨盆为根搭出完整树。只对根节点写入位移，子骨骼保持原来的长度。
    def set_bone(name, orientation):
        parent = parents[name]
        rot_world[name] = orientation
        if parent is not None:
            pos[name] = pos[parent]+rot_world[parent] @ (rest[name]-rest[parent])

    if idle:
        swing = 1.7*beat
        bob = -.014 + .004*sin(theta+.6)
        shift = .014*sin(theta-.4)
        lean, roll = 1.3*beat, 1.05*sin(theta-.7)
        twist = -swing
    else:
        swing = (8 if run else 5)*lead
        # 走路在两脚交错时升高，跑步在腾空时升高。
        bob = length*(-.082-.035*cos(2*theta-1.47) if run else -.058-.028*cos(2*theta-.73))
        shift = (.058 if panda else .026) * sin(theta-.16)
        lean = (10 if run else 3) + 1.8*sin(2*theta-.5)
        roll = (4.5 if panda else 2.6)*sin(theta-.4)
        twist = -(10 if run else 6)*cos(theta-.28)
    pos['Hips'] = rest['Hips'] + [shift,bob,0]
    set_bone('Hips',rot(0, yaw+swing, roll*.55))
    set_bone('Spine',rot(lean*.68, (yaw+chest_yaw)/2+.2*twist, roll*.24))
    set_bone('Chest',rot(lean, chest_yaw+twist, -roll*.49))
    nod = 1.5*sin(2*theta-.8) if not idle else 1.7*sin(theta-.4)
    glance = (3 if boy else 6)*sin(theta-.22) if idle else -1.5*lead
    correction = 12 if panda else 3 if who=='dakui' else 0
    set_bone('Head',rot(nod+(.28*lean), head_yaw+glance, correction+(.9 if idle else .5)*roll))

    for side, sign in [('.R',-1),('.L',1)]:
        phase = (t + (0 if sign<0 else .5)) % 1
        thigh, shin, foot = [name+side for name in ['Thigh','Shin','Foot']]
        hip = pos['Hips']+rot_world['Hips']@(rest[thigh]-rest['Hips'])
        if idle:
            dz, lift, pitch = (.038 if sign>0 else -.051),0,0
        else:
            dz,lift,pitch = step(phase,run,length)
        neutral = {'duyu':(44,13),'dakui':(-4,-38),'xiaomo':(15,-16)}[who][sign>0]
        foot_rot = rot(0,sign*(11 if idle else 5)) @ rot(pitch) @ rot(0,neutral)
        width = (.23 if idle else .202) if panda else (.132 if idle else .089)
        # 使用靴底实际最低点计算触地，避免不同大小的鞋尖穿过地面。
        low = np.min(soles[side] @ foot_rot[1])
        ankle = [rest['Hips'][0]+sign*width,ground-low+lift,rest['Hips'][2]+dz]
        upper,lower = rest[shin]-rest[thigh], rest[foot]-rest[shin]
        a,b = norm(upper),norm(lower)
        axis = unit(ankle-hip)
        d = np.clip(norm(ankle-hip),abs(a-b)+.001,a+b-.0001)
        along = (a*a-b*b+d*d)/(2*d)
        pole = np.array([sign*(.22 if panda else .115),0,1])
        bend = unit(pole-axis*(axis@pole))
        knee = hip+axis*along+bend*sqrt(max(0,a*a-along*along))
        facing = rot(0,yaw+sign*5)
        set_bone(thigh,align(upper,knee-hip,facing))
        set_bone(shin,align(lower,hip+axis*d-knee,facing))
        set_bone(foot,foot_rot)

        arm, fore, hand = [name+side for name in ['UpperArm','Forearm','Hand']]
        if panda:
            # 小貘双手交握，腕部和护甲保持同步，不在接触面反向拉伸。
            raised = (2 if idle else 3.4)*sin((1 if idle else 2)*theta-.3)
            set_bone(arm,rot(-raised) @ rot_world['Chest'])
            set_bone(fore,rot(-raised*.6) @ rot_world['Chest'])
            set_bone(hand,rot(-raised*.35) @ rot_world['Chest'])
        elif idle:
            wave = (boy and sign<0) or (not boy and sign>0)
            spread = -14 if wave and boy else (5 if wave else sign*3)
            reach = -4 if wave and boy else chest_yaw+twist
            set_bone(arm,rot(1.5*beat, reach, spread+sign*1.8*beat))
            set_bone(fore,rot(1.9*beat,reach, -spread*.44 if wave else sign*1))
            gesture = (8 if wave else 2)*sin(2*theta+.44)
            set_bone(hand,rot(3*beat,0,gesture) @ rot_world[fore])
        else:
            # 同侧腿前伸时，肘部后摆。人物的定稿姿势一只手高举，分别对齐上下臂。
            u,v = rest[fore]-rest[arm], rest[hand]-rest[fore]
            wave = -sign*cos(theta-(.04 if run else .36))
            angle = (29+32*wave if run else 10+18*wave)
            flex = (69-9*wave if run else 28-10*wave)
            # 后摆时肘尖外展，前摆时手腕收回，避开腰带和长外套。
            direction = rot(angle) @ [sign*(.4 if boy else .44),-1,0]
            extra = .23 if boy and sign<0 else .30 if not boy and sign>0 else 0
            lower_dir = rot(angle-flex) @ [sign*(.105+.14*wave+extra*(1-.52*wave**2)),-1,0]
            set_bone(arm,align(u,direction,rot(y=chest_yaw)))
            set_bone(fore,align(v,lower_dir,rot_world[arm]))
            fingers = {('duyu',-1):[0,.112,.044],('duyu',1):[-.012,-.148,.013],
                       ('dakui',-1):[.030,-.139,.026],('dakui',1):[.113,.045,.039]}
            set_bone(hand,align(fingers[who,sign],rot(angle-flex-5) @ [0,-1,0],rot_world[fore]))
        if who=='dakui':
            flutter = (2 if idle else 5)*sin(2*theta+sign)
            set_bone('Coat'+side,rot((7 if idle else 24 if run else 16)+flutter,
                                      yaw+swing*.5,sign*(3 if idle else 8)))
    if boy:
        gust = sin(2*theta-.85)
        set_bone('Scarf',rot(2*beat, (22 if idle else 46 if run else 35)+4*beat,4*gust))
        set_bone('ScarfEnd',rot(4*beat, (21 if idle else 57 if run else 42)+6*gust,
                               7*sin(2*theta-1.7)))
    return pos['Hips'], [rot_world[parent].T @ rot_world[name] if parent else rot_world[name]
                         for name,parent in parents.items()]
