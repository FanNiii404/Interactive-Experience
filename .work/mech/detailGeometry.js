import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three'

// All points are in vehicle-local metres. Share one material and draw per family.
export class DetailGeometry {
  positions = []
  normals = []
  colors = []
  indices = []

  vertex(point, normal, color) {
    this.positions.push(point.x, point.y, point.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.colors.push(color.r, color.g, color.b)
    return this.positions.length / 3 - 1
  }

  quad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d)
  }

  attach(car, name, group, options) {
    if (!this.indices.length) return () => {}
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeBoundingSphere()
    const material = new MeshStandardMaterial({ ...options, name, vertexColors: true })
    material.userData.group = group
    const mesh = new Mesh(geometry, material)
    mesh.userData.detail = true
    mesh.name = name
    car.root.add(mesh)
    car.meshes.push(mesh)
    const materials = car.finish.materials[group]
    materials.push(material)
    let active = true
    return () => {
      if (!active) return
      active = false
      mesh.removeFromParent()
      const i = car.meshes.indexOf(mesh)
      if (i !== -1) car.meshes.splice(i, 1)
      const j = materials.indexOf(material)
      if (j !== -1) materials.splice(j, 1)
      geometry.dispose()
      material.dispose()
    }
  }
}
