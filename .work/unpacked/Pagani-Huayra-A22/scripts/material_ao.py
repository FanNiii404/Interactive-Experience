"""Bake static vehicle-local occlusion to COLOR_0. Used by model.py inside Blender."""
import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def _clear(name):
    return 'Window_' in name or name.endswith('_glass')


def _smooth(values, faces):
    """Denoise over connected edges, preserving the original split normals."""
    a, b, c = faces.T
    dst = np.concatenate([a, b, c]).astype(np.int32)
    src = np.concatenate([b, c, a]).astype(np.int32)
    count = np.maximum(1, np.bincount(dst, minlength=len(values)))
    for _ in range(2):
        acc = np.bincount(dst, weights=values[src], minlength=len(values))
        values = 0.52 * values + 0.48 * acc / count
    return values


def prepare_ao(groups):
    # Alpha-cut decals and perforated grilles cannot be treated as opaque surfaces.
    surface = np.vstack([chunk[:, :, :3] for name, chunks in groups.items()
                         if not _clear(name) and not any(k in name for k in ('Grille', 'Badge'))
                         for chunk in chunks])
    bvh = BVHTree.FromPolygons(surface.reshape(-1, 3).tolist(),
                              np.arange(surface.size // 3).reshape(-1, 3).tolist(),
                              all_triangles=True)
    # Deterministic equal-area spherical quadrature, weighted by projected area.
    count = 72
    y = np.arange(count) * (2.0 / count) - 1.0 + 1.0 / count
    phi = np.arange(count) * (math.pi * (3.0 - math.sqrt(5.0)))
    radius = np.sqrt(1.0 - y * y)
    rays = np.stack([np.cos(phi) * radius, y, np.sin(phi) * radius], axis=1).astype('<f4')
    directions = [Vector(ray) for ray in rays]

    def bake_ao(material, verts, indices):
        if _clear(material):
            return None
        # UV seams with the same normal should receive identical occlusion.
        unique, inv = np.unique(verts[:, :6], axis=0, return_inverse=True)
        pos = unique[:, :3] + 0.002 * unique[:, 3:]
        weights = np.maximum(unique[:, 3:] @ rays.T, 0)
        weights /= weights.sum(axis=1, keepdims=True)
        dist = 0.62
        result = np.zeros(len(pos), dtype=np.float32)
        for i, point in enumerate(pos):
            origin = Vector(point)
            occlusion = 0.0
            for j, w in enumerate(weights[i].tolist()):
                if w < 0.002:
                    continue
                depth = bvh.ray_cast(origin, directions[j], dist)[3]
                if depth is not None:
                    occlusion += w * (1.0 - (depth / dist)**2)
            result[i] = 1.0 - occlusion
        values = _smooth(result, inv.ravel()[indices].reshape(-1, 3))
        # Mild shelter for exterior clearcoat. Retain bounced light inside the cabin.
        if 'Paint_' in material or material == 'C2':
            values = 0.38 + 0.62 * values
        elif 'Interior' in material or 'int_Color' in material:
            values = 0.23 + 0.77 * values
        else:
            values = 0.08 + 0.92 * values
        values = values[inv.ravel()]
        return np.repeat(values[:, None], 3, axis=1).astype('<f4')
    return bake_ao
