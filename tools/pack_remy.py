"""Convert Mixamo's Remy, Walking and Running FBX exports into the offline avatar asset."""

import base64
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy


def import_fbx(path, animation):
    previous = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path.resolve()), use_anim=animation, use_custom_props=False)
    objects = [obj for obj in bpy.data.objects if obj not in previous]
    return next(obj for obj in objects if obj.type == 'ARMATURE'), objects


def add_clip(rig, path, name):
    source, objects = import_fbx(path, True)
    animation = source.animation_data
    action = animation.action
    action.name = name
    action.use_fake_user = True
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.action_slot = animation.action_slot
    for obj in objects:
        bpy.data.objects.remove(obj, do_unlink=True)


def reduce_textures():
    for material in bpy.data.materials:
        if not material.node_tree:
            continue
        nodes = material.node_tree.nodes
        for shader in [node for node in nodes if node.type == 'BSDF_PRINCIPLED']:
            # Keep the linked color, opacity and fabric normals. The FBX gloss/specular
            # maps are for the source shader and don't describe PBR metallic surfaces.
            for name in ('Roughness', 'Metallic', 'Specular IOR Level', 'Coat Weight'):
                for link in list(shader.inputs[name].links):
                    material.node_tree.links.remove(link)
            shader.inputs['Roughness'].default_value = .82
            shader.inputs['Metallic'].default_value = 0
            shader.inputs['Specular IOR Level'].default_value = .29
            shader.inputs['Coat Weight'].default_value = 0
    for texture in bpy.data.images:
        width, height = texture.size
        cap = 512 if 'Normal' in texture.name else 768
        if max(width, height) > cap:
            ratio = cap / max(width, height)
            texture.scale(round(width * ratio), round(height * ratio))
            texture.pack()


def main():
    model, walking, running = (Path(arg) for arg in sys.argv[sys.argv.index('--') + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig, objects = import_fbx(model, False)
    rig.animation_data_create()
    add_clip(rig, walking, 'Walk')
    add_clip(rig, running, 'Run')
    reduce_textures()
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig

    output = Path(__file__).resolve().parents[1] / 'assets' / 'mobility' / 'remy.js'
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp:
        glb = Path(tmp) / 'remy.glb'
        bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', use_selection=True,
                                 export_animation_mode='ACTIONS', export_morph=False,
                                 export_optimize_animation_size=True, export_image_format='JPEG',
                                 export_image_quality=83, export_jpeg_quality=83)
        payload = base64.b64encode(glb.read_bytes()).decode('ascii')
    output.write_text(f'window.CampusRemyGLB = "{payload}";\n', encoding='ascii', newline='\n')
    print(f'{output.name}: {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
