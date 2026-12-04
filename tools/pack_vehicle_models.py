"""Build the offline vehicle assets with Blender 5.

Use: blender -b --python tools/pack_vehicle_models.py -- <source directory> [asset name]
The directory contains city-bike.glb, scooter.glb and sport-sedan.glb
by vinish.dev (CC BY 4.0). The original downloads stay outside the site.
"""
import base64
import gzip
import json
import struct
import sys
from math import cos, pi, sin
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import bmesh
from mathutils import Vector


SITE = Path(__file__).resolve().parents[1]
MODELS = {
    "city-bike": ("city-bike", "City Bike", "bicycles", .42),
    "electric-bike": ("scooter", "Scooter", "motorcycles", .53),
    "sport-sedan": ("sport-sedan", "Sport Sedan", "realistic-cars", .34),
}


def credited_glb(path, title, category):
    data = path.read_bytes()
    length, kind = struct.unpack_from("<II", data, 12)
    assert data[:4] == b"glTF" and kind == 0x4E4F534A
    doc = json.loads(data[20:20 + length])
    doc["asset"]["copyright"] = (
        f'{title} by vinish.dev, https://vinish.dev/free-3d-models/{category}, '
        'CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. '
        'Mesh and texture sizes adapted for real-time campus roaming.'
    )
    if category == "motorcycles":
        doc["asset"]["copyright"] += (
            " Adapted to a shared e-scooter with slimmer bodywork, front basket and an electric hub."
        )
    header = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    header += b" " * (-len(header) % 4)
    rest = data[20 + length:]
    return b"glTF" + struct.pack("<IIII", 2, 20 + len(header) + len(rest), len(header), kind) + header + rest


def separate_city_bike_kickstand():
    body = bpy.data.objects["City_Bike"]
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.context.tool_settings.mesh_select_mode = (True, False, False)
    bpy.ops.object.mode_set(mode="EDIT")
    mesh = bmesh.from_edit_mesh(body.data)
    for face in mesh.faces:
        face.select_set(False)
    for vertex in mesh.verts:
        x, y, z = body.matrix_world @ vertex.co
        vertex.select_set(.026 <= x <= .170 and .347 <= y <= .452 and -.005 <= z <= .308)
    mesh.select_flush_mode()
    assert 60 <= sum(vertex.select for vertex in mesh.verts) <= 290
    bmesh.update_edit_mesh(body.data)
    before = set(bpy.context.scene.objects)
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    stand, = set(bpy.context.scene.objects)-before
    stand.name = "Kickstand"


def matte(material, color, roughness=.42, keep_normal=True):
    shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    sockets = ("Base Color", "Metallic", "Roughness")
    for socket in sockets if keep_normal else (*sockets,"Normal"):
        for link in list(shader.inputs[socket].links):
            material.node_tree.links.remove(link)
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = roughness


def reshape(mesh, remove, adjust=None):
    geometry = bmesh.new()
    geometry.from_mesh(mesh.data)
    world = mesh.matrix_world.copy()
    faces = [face for face in geometry.faces if remove(
        mesh.data.materials[face.material_index].name, world @ face.calc_center_median())]
    bmesh.ops.delete(geometry, geom=faces, context="FACES")
    if adjust:
        local = world.inverted()
        for vertex in geometry.verts:
            vertex.co = local @ adjust(world @ vertex.co)
    geometry.to_mesh(mesh.data)
    geometry.free()


def attach(obj, parent):
    world = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_parent_inverse = parent.matrix_world.inverted()
    obj.matrix_world = world


def anchor(name, location, parent):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.parent = parent
    empty.location = parent.matrix_world.inverted() @ Vector(location)


def rounded_box(name, material, location, dimensions, parent, bevel=.008, pitch=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    for vertex in obj.data.vertices:
        vertex.co = Vector(a*b for a, b in zip(vertex.co, dimensions))
    obj.rotation_euler.x = pitch
    edge = obj.modifiers.new("Molded edges", "BEVEL")
    edge.width, edge.segments = bevel, 3
    obj.modifiers.new("Molded panel normals", "WEIGHTED_NORMAL")
    bpy.context.view_layer.update()
    attach(obj, parent)


def basket_outline(width, depth, radius, offset):
    corners = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        corners.append([Vector((sx*(width/2-radius)+radius*cos((i+j/5)*pi/2),
                                offset+sy*(depth/2-radius)+radius*sin((i+j/5)*pi/2))) for j in range(6)])
    outline, holes = [], set()
    for i, corner in enumerate(corners):
        outline.extend(corner)
        end, start = corner[-1], corners[(i+1) % 4][0]
        count = 7 if i % 2 == 0 else 5
        for slot in range(count):
            outline.append(end.lerp(start, (slot+.18)/count))
            holes.add(len(outline)-1)
            outline.append(end.lerp(start, (slot+.82)/count))
    return outline, holes


def front_basket(body, accent, lining):
    vertices, faces, finishes = [], [], []
    for inner in (False, True):
        inset = .018 if inner else 0
        for height, taper in ((.708, 0), (.738, .12), (.827, .86), (.858, 1)):
            outline, holes = basket_outline(.353 + .067*taper-inset, .237 + .083*taper-inset,
                                            .034 + .011*taper-inset/2, -.638)
            vertices.extend((x, y, height) for x, y in outline)
    count = len(outline)

    def face(indices, material):
        faces.append(indices)
        finishes.append(material)

    for i in range(count):
        j = (i+1) % count
        for row in (0, 1, 2, 4, 5, 6):
            a, b = row*count, (row+1)*count
            if row in (1, 5) and i in holes:
                # Give each slot a rim of its own through the double wall.
                if row == 1:
                    for p, q in ((a+i,a+j),(a+j,b+j),(b+j,b+i),(b+i,a+i)):
                        face((p,q,q+4*count,p+4*count),1)
                continue
            face((a+i,a+j,b+j,b+i), int(row >= 2))
        face((3*count+i,3*count+j,7*count+j,7*count+i),1)
    face(list(range(count)),1)
    face(list(range(4*count,5*count)),1)

    mesh = bpy.data.meshes.new("Slotted front basket")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(accent)
    mesh.materials.append(lining)
    for polygon, material in zip(mesh.polygons, finishes):
        polygon.material_index = material
    geometry = bmesh.new()
    geometry.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(geometry, faces=list(geometry.faces))
    geometry.to_mesh(mesh)
    geometry.free()
    basket = bpy.data.objects.new("Front_Basket", mesh)
    bpy.context.collection.objects.link(basket)
    basket.parent = body
    edge = basket.modifiers.new("Molded edges", "BEVEL")
    edge.width, edge.segments = .0014, 2
    basket.modifiers.new("Molded basket normals", "WEIGHTED_NORMAL")
    for x in (-.077,.077):
        rounded_box("Basket mount", lining, (x,-.492,.726), (.048,.165,.061), body)


def rental_badge(body, enamel, dark):
    # The scan mark is decorative. Its square pattern has no encoded data.
    pitch = .26
    center = Vector((0,-.800,.79))
    up = Vector((0,-sin(pitch),cos(pitch)))
    normal = Vector((0,-cos(pitch),-sin(pitch)))
    rounded_box("Rental badge", enamel, center, (.100,.016,.067), body, .005, pitch)
    pattern = ("1110111", "1010101", "1110111", "0001000", "1110101", "1010010", "1111011")
    vertices, faces = [], []
    for row, cells in enumerate(pattern):
        for col, cell in enumerate(cells):
            if cell == "0":
                continue
            origin = center + .0082*normal + (.018-row*.005)*up + Vector((.017+col*.005,0,0))
            first = len(vertices)
            vertices.extend(origin+Vector((a,0,0))+b*up for a,b in
                            ((0,0),(.0042,0),(.0042,.0042),(0,.0042)))
            faces.append(tuple(range(first,first+4)))
    mesh = bpy.data.meshes.new("Rental badge mark")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(dark)
    mark = bpy.data.objects.new("Rental badge mark", mesh)
    bpy.context.collection.objects.link(mark)
    mark.parent = body

    text = bpy.data.curves.new("Fleet number", "FONT")
    text.body, text.size = "CTGU\n023", .016
    text.materials.append(dark)
    label = bpy.data.objects.new("Fleet number", text)
    bpy.context.collection.objects.link(label)
    label.parent = body
    label.location = center + .0082*normal + .014*up + Vector((-.040,0,0))
    label.rotation_euler.x = pi/2+pitch
    bpy.context.view_layer.objects.active = label
    bpy.ops.object.select_all(action="DESELECT")
    label.select_set(True)
    bpy.ops.object.convert(target="MESH")


def adapt_shared_scooter():
    # The source is in metres, with its front on Blender -Y and its wheel pivots already rigged.
    body, fork, swingarm, wheel, stand = (bpy.data.objects[name] for name in
                                        ("Body","Fork","Swingarm","Wheel_Rear","Side_Stand"))
    materials = bpy.data.materials
    accent, porcelain, lining = (materials[name] for name in ("Paint_Mint","Paint_Cream","Plastic"))
    matte(accent, (.047,.51,.35), .37)
    matte(porcelain, (.78,.84,.79), .4)
    matte(lining, (.029,.039,.045), .59, keep_normal=False)
    matte(materials["Seat_Brown"], (.038,.047,.053), .73)
    matte(materials["Chrome"], (.16,.20,.21), .45)
    matte(materials["Plate"], (.095,.24,.197), .57)
    matte(materials["Seam"], (.12,.14,.142), .62)
    saddle = materials["Seat_Brown"]
    grip = saddle.copy()
    saddle.name, grip.name = "Saddle", "Grip_Rubber"
    fork.data.materials[list(fork.data.materials).index(saddle)] = grip

    def body_detail(name, position):
        x,y,z = position
        return (name == "Chrome" and y > .574 and z > .728
                or name in {"Lamp_Amber","Chrome"} and y < -.382 and abs(x) > .128 and z > .679
                or name == "Dark" and y > .19 and abs(x) > .147 and z > .39)

    def body_shape(position):
        x,y,z = position
        # Keep the deck wide enough for both shoes and narrow the leg shield above it.
        height = min(1, max(0, (z-.34)/.20))
        front = min(1, max(0, (-y-.18)/.10))
        rear = min(1, max(0, (y-.12)/.15))
        x *= 1 - height*(.32*front+.14*rear)
        if y > .12:
            weight = min(1, max(0, (z-.35)/.30))
            y += weight*(.059-.39*(y-.12))
        return Vector((x,y,z))

    def handlebar_shape(position):
        x,y,z = position
        # Slim the headlight housing and keep the controls and hand grips in place.
        narrowing = max(0, 1-abs(x)/.14)*min(1, max(0, (z-.80)/.12))
        z += (.971-z)*.38*narrowing
        y += max(0,-.275-y)*.18*narrowing
        return Vector((x,y,z))

    reshape(body, body_detail, body_shape)
    reshape(fork, lambda name, p: name == "Mirror" or p.z > 1.085 and name == "Chrome", handlebar_shape)
    reshape(swingarm, lambda name, _p: name != "Frame_Black")
    stand.name = "Kickstand"
    stand.rotation_mode = "XYZ"
    stand.rotation_euler.x = -.97
    front_basket(body, accent, lining)
    rental_badge(body, porcelain, lining)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.110, depth=.126,
                                        location=wheel.matrix_world.translation, rotation=(0,pi/2,0))
    hub = bpy.context.object
    hub.name = "Rear_Hub_Motor"
    hub.data.materials.append(materials["Alloy_Black"])
    for polygon in hub.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    edge = hub.modifiers.new("Cast hub edge", "BEVEL")
    edge.width, edge.segments = .003, 2
    bpy.context.view_layer.update()
    attach(hub, wheel)
    anchor("Footboard", (0,-.063,.343), body)
    anchor("Grip_L", (.282,-.211,.976), fork)
    anchor("Grip_R", (-.282,-.211,.976), fork)
    body.scale *= .86


def pack(source, slug, filename, title, category, ratio):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source / f"{filename}.glb"))
    if slug == "city-bike":
        separate_city_bike_kickstand()
    if slug == "electric-bike":
        adapt_shared_scooter()
    optimized = {}
    for mesh in [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]:
        # Keep the authored cabin and coachwork normals on the close-up model.
        if slug == "sport-sedan" and mesh.name == "Body":
            continue
        original = mesh.data
        if original in optimized:
            mesh.data = optimized[original]
            continue
        if len(original.polygons) < 950:
            continue
        if original.users > 1:
            mesh.data = original.copy()
        bpy.context.view_layer.objects.active = mesh
        modifier = mesh.modifiers.new("Campus web detail", "DECIMATE")
        modifier.ratio = ratio
        modifier.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        optimized[original] = mesh.data

    for image in bpy.data.images:
        width, height = image.size
        if max(width, height) > 1024:
            scale = 1024 / max(width, height)
            image.scale(max(1, round(width*scale)), max(1, round(height*scale)))
            image.pack()

    with TemporaryDirectory(prefix="ctgu-vehicle-pack-") as temp:
        glb = Path(temp) / f"{slug}.glb"
        bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_animations=False,
                                  export_apply=(slug == "electric-bike"))
        data = credited_glb(glb, title, category)
    target = SITE / "assets" / "mobility" / f"{slug}.js"
    payload = base64.b64encode(gzip.compress(data,mtime=0)).decode("ascii")
    with target.open("w", encoding="ascii", newline="\n") as file:
        file.write(f'// {title} by vinish.dev (CC BY 4.0), optimized for this site.\n')
        file.write(f'(window.CampusVehicleGLB ??= {{}})["{slug}"]="{payload}";\n')
    print(f"Packed {title}: {len(data):,} bytes GLB -> {target.stat().st_size:,} bytes offline", flush=True)


if __name__ == "__main__":
    folder, *assets = sys.argv[sys.argv.index("--") + 1:]
    source = Path(folder).resolve()
    for slug in assets or MODELS:
        pack(source, slug, *MODELS[slug])
