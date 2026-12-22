# Blender sprite pipeline (run on a PC with Blender, not in CI):
#   blender --background --python tools/blender/build_sprites.py
# Builds low-poly primitives (building, car, citizen) from code - the
# Chubby/Astra pattern - and renders transparent PNG sprites to assets/.
# The game also has a runtime procedural fallback (SpriteFactory.js),
# so these renders are an upgrade path, not a requirement.
import bpy
import math
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets")
os.makedirs(OUT, exist_ok=True)

def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

def box(name, loc, scale, color):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    mat = bpy.data.materials.new(name + "_mat")
    mat.diffuse_color = (*color, 1.0)
    obj.data.materials.append(mat)
    return obj

def render(name):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.film_transparent = True
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)

def camera():
    bpy.ops.object.camera_add(location=(6, -6, 5), rotation=(math.radians(60), 0, math.radians(45)))
    bpy.context.scene.camera = bpy.context.object
    bpy.ops.object.light_add(type="SUN", location=(4, -2, 8))

clear(); camera()
box("building", (0, 0, 1.5), (1.4, 1.1, 1.5), (0.16, 0.18, 0.3))
render("sprite-building")

clear(); camera()
box("car-body", (0, 0, 0.35), (1.5, 0.7, 0.35), (0.7, 0.15, 0.15))
box("car-cabin", (-0.1, 0, 0.75), (0.8, 0.62, 0.3), (0.55, 0.75, 0.9))
render("sprite-car")

clear(); camera()
box("citizen-body", (0, 0, 0.7), (0.32, 0.24, 0.7), (0.2, 0.55, 0.8))
bpy.ops.mesh.primitive_uv_sphere_add(location=(0, 0, 1.65), scale=(0.3, 0.3, 0.3))
render("sprite-citizen")
print("sprites written to", OUT)
