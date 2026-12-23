// Same radiance at the horizon on the floor and the cyclorama.
export const backdrop = `
  vec3 backdrop(vec2 pos, float halo) {
    vec2 r=(pos-vec2(0.,.75))*vec2(1.36,.74);
    float g=exp(-dot(r,r)*1.28);
    float soft=exp(-9.*abs(pos.y-.95)-3.*pos.x*pos.x);
    float d=.006+.016*g+halo*soft*.052;
    return vec3(d*.89,d,d);
  }
`
