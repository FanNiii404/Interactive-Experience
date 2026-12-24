// Sample the same world-space light on the sweep, its floor and the opening shot.
export const backdrop = `
  vec3 backdrop(vec3 ray) {
    vec2 wash=vec2((ray.z-.11)*3.45,(ray.y+.008)*11.8);
    vec2 bounce=vec2((ray.z+.19)*5.1,(ray.y+.05)*13.);
    float horizon=exp(-62.*ray.y*ray.y);
    return vec3(.004,.0046,.0054)+vec3(.010,.011,.013)*horizon
      +vec3(.039,.043,.049)*exp(-dot(wash,wash))
      +vec3(.025,.023,.021)*exp(-dot(bounce,bounce));
  }
`
