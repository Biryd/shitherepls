"""Blender 4.5 / Cycles. Bake the orthographic outdoor map, without running the referenced project."""
import argparse
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector

args = argparse.ArgumentParser()
args.add_argument('source', type=Path)
args.add_argument('output', type=Path)
args.add_argument('--camera', nargs=4, type=float, default=(-92, 127, 116, 76), metavar=('X','SOUTH','WIDTH','HEIGHT'))
args.add_argument('--scale', type=int, default=12)
args.add_argument('--samples', type=int, default=3)
args.add_argument('--tiles',action='store_true',help='Bake gridded maps for the requested compass headings')
args.add_argument('--views',default='n',help='One or more of n, e, s, w. Used with --tiles.')
opts = args.parse_args(sys.argv[sys.argv.index('--')+1:])
out = opts.output.resolve()
out.parent.mkdir(parents=True, exist_ok=True)
cx, cy, w, h = opts.camera
if opts.tiles:
    cx,cy,w,h=0,0,74,74
    opts.scale=15
    if not opts.views or any(i not in 'nesw' for i in opts.views):
        args.error('Invalid compass heading')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = opts.samples
scene.cycles.max_bounces = 1
scene.cycles.diffuse_bounces = 1
scene.cycles.glossy_bounces = 0
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = False
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = round(w*opts.scale)
scene.render.resolution_y = round(h*opts.scale)
scene.render.threads_mode = 'FIXED'
scene.render.threads = 9
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = str(out)
scene.world=bpy.data.worlds.new('Hazy coastal sky')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.62,.81,1,1)
bg.inputs[1].default_value=1.0

# Omit indoor furnishings and distant tree instances before importing the mesh.
def select(doc):
    nodes=[]
    for i,n in enumerate(doc['nodes']):
        if 'mesh' not in n: continue
        layer=n.get('extras',{}).get('layer','')[:2]
        if layer in ('13','14','15','16','29'):continue
        x,_,z=n.get('translation',[0,0,0])
        if not opts.tiles:
            if layer=='08' and (abs(x-cx)>w/2+27 or abs(z-cy/.6)>h/.6/2+42):continue
            if n.get('translation') and i>10 and abs(x-cx)>w/2+100:continue
        n['name']=str(i)+' '+n['name']
        nodes.append(n)
    doc['nodes']=nodes
    doc['scenes']=[{'name':'Campus','nodes':list(range(len(nodes)))}]
    doc['scene']=0

with opts.source.open('rb') as f:
    _,version,_,length,_=struct.unpack('<4s4I',f.read(20))
    doc=json.loads(f.read(length))
    select(doc)
    length,kind=struct.unpack('<II',f.read(8))
    binfile=out.parent/'campus.bin'
    if not binfile.exists() or binfile.stat().st_size!=length: binfile.write_bytes(f.read(length))
    doc['buffers'][0]['uri']=binfile.name
    gltf=out.with_suffix('.gltf')
    gltf.write_text(json.dumps(doc,ensure_ascii=False),encoding='utf8')
bpy.ops.import_scene.gltf(filepath=str(gltf),import_pack_images=True,import_shading='NORMALS')
# Look north. A 3:4:5 triangle gives an exact world-to-screen transform.
bpy.ops.object.camera_add(location=(cx,-cy/.6-600,.75*600))
cam=bpy.context.object
cam.rotation_euler=(math.atan2(4,3),0,0)
cam.data.type='ORTHO'
cam.data.ortho_scale=max(w,h)
cam.data.clip_end=1300
scene.camera=cam
bpy.ops.object.light_add(type='SUN')
sun=bpy.context.object
sun.rotation_euler=Vector((.91,.31,-1)).to_track_quat('-Z','Y').to_euler()
sun.data.color=(1,.82,.575)
sun.data.angle=math.radians(3)
sun.data.energy=3.5

def rgb(value):
    return tuple((int(value[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)

palette={
    'Roof':'cb512d', 'Ridge':'f48452', 'BlueRoof':'417796', 'Porcelain':'ffeed0',
    'Peach':'ffbf9d','PeachDeep':'f7a580','Reveal':'9a6361','Eaves':'ffeac7',
    'Recess':'b46c53','Glass':'407d9b', 'Aluminium':'334469','Grille':'abc8be',
    'Trunk':'754631','Rock':'b19886','Dome':'89aec6','Window':'407d9b',
    'Bronze':'ad6d43','Scroll':'d99f63','Patina':'599b81',
    'Plinth':'8fae78','Path':'d5b99f','Asphalt':'747687','Pave':'dbc1a5','Brick':'cc805d',
    'Court':'c8b5a6','Pave2':'d4ad96','GreyTile':'ceaca0','Limestone':'e7d7c9',
    'Track':'c95242','Play':'398e86','Turf':'68a949','Pond':'49b5af','PoolBlue':'35acce',
}
for m in bpy.data.materials:
    if not m.use_nodes:continue
    bs=m.node_tree.nodes.get('Principled BSDF')
    if not bs:continue
    bs.inputs['Specular IOR Level'].default_value=.19
    bs.inputs['Metallic'].default_value=0
    for slot in ['Normal','Base Color'] if m.name in palette else ['Normal']:
        for link in list(bs.inputs[slot].links): m.node_tree.links.remove(link)
    if m.name in palette:
        bs.inputs['Base Color'].default_value=rgb(palette[m.name])
    if m.name in ('ClearPane','Window','Glass'):
        bs.inputs['Alpha'].default_value=1
        bs.inputs['Base Color'].default_value=(.08,.21,.3,1)
        bs.inputs['Emission Color'].default_value=(.024,.065,.095,1)
        bs.inputs['Emission Strength'].default_value=.7

scene.view_layers[0].use_pass_position=True
scene.use_nodes=True
tree=scene.node_tree
render=tree.nodes.get('Render Layers')
xyz=tree.nodes.new('CompositorNodeSeparateColor')
tree.links.new(render.outputs['Position'],xyz.inputs[0])
scale=tree.nodes.new('CompositorNodeMath')
scale.operation='DIVIDE'
scale.inputs[1].default_value=40
tree.links.new(xyz.outputs[2],scale.inputs[0])
pos=tree.nodes.new('CompositorNodeOutputFile')
pos.base_path=str(out.parent)
pos.file_slots[0].path=out.stem+'-z'
pos.format.file_format='PNG'
pos.format.color_mode='BW'
pos.format.color_depth='8'
pos.file_slots[0].save_as_render=False
tree.links.new(scale.outputs[0],pos.inputs[0])
def bake(heading):
    turn = 'nesw'.index(heading)
    cosine, sine = [(1,0),(0,1),(-1,0),(0,-1)][turn]
    rows, cols = (5,10) if sine else (6,6)
    cam.rotation_euler.z = -turn * math.pi / 2
    jobs = []
    for row in range(rows):
        for col in range(cols):
            if not turn and col >= [3,4,4,5,6,6][row]:
                continue
            u, v = (col+.5-cols/2)*72, (row+.5-rows/2)*120
            x, y = cosine*u - sine*v, sine*u + cosine*v - 40
            # The east fence follows a diagonal. Include the overpass, tall roofs and tree canopies.
            if x - (60 if sine else 36) > 118 + .48*(y+(36 if sine else 60)) + (48 if turn == 3 else 0):
                continue
            tag = '' if not turn else heading
            tile = f'{out.stem}{tag}{row}{col}'
            dest = out.parent/(tile+'.png')
            if dest.exists() and (out.parent/(tile+'-z0001.png')).exists():
                continue
            # Render the entrance first for quick visual alignment checks.
            jobs.append((math.hypot(x+92,y-230),x,y,tile,dest))
    for _,x,y,tile,dest in sorted(jobs):
        cam.location = (x-600*sine,-y-600*cosine,450)
        pos.file_slots[0].path=tile+'-z'
        scene.render.filepath=str(dest)
        bpy.ops.render.render(write_still=True)

if opts.tiles:
    scene.render.use_persistent_data=True
    for heading in opts.views:
        bake(heading)
else:
    bpy.ops.render.render(write_still=True)
