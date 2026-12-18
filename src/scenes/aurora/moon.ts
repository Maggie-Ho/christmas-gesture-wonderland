import * as THREE from 'three';

const vertexShader = `
  varying vec2 lunar;
  void main() {
    lunar = uv * 2. - 1.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const coronaRadius = 4.7;

export function makeMoon() {
  const group = new THREE.Group();
  group.name = 'Full moon';
  const anchor = new THREE.Vector3(13, 13.4, -26);
  const eye = new THREE.Vector3();
  const reveal = { value: 0 };
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.ShaderMaterial({
    uniforms: { reveal }, vertexShader, transparent: true,
    fragmentShader: `
      varying vec2 lunar;
      uniform float reveal;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float crater(vec2 p, vec2 center, float radius) {
        vec2 q = (p-center)/radius;
        float d = length(q);
        float rim = exp(-pow(abs(d-.88)*8.,2.));
        float depression = exp(-d*d*3.5);
        return .17*rim*(.58-.42*clamp(q.x+q.y,-1.,1.))-.24*depression;
      }
      void main() {
        float r = length(lunar);
        float edge = max(fwidth(r), .003);
        float alpha = (1.-smoothstep(1.-edge,1.,r))*reveal;
        if(alpha < .005) discard;
        float z = sqrt(max(0.,1.-r*r));
        vec2 p = lunar + vec2(noise(lunar*9.),noise(lunar*9.+32.))*.044;
        float maria = smoothstep(.40,.74,noise(p*3.+5.)*.72+noise(p*8.)*.28);
        float relief = crater(p,vec2(-.31,.28),.29)+crater(p,vec2(.35,.44),.23)
          +crater(p,vec2(.53,-.05),.21)+crater(p,vec2(-.03,-.43),.16)
          +crater(p,vec2(-.51,-.27),.14)+crater(p,vec2(.24,-.64),.13)
          +crater(p,vec2(.09,.54),.11);
        float surface = .97 - .34*maria + relief + .13*noise(p*22.) + .07*noise(p*75.);
        float light = .76+.30*dot(vec3(lunar,z),vec3(-.25,.32,.91));
        vec3 silver = mix(vec3(.63,.74,.91),vec3(1.49,1.38,1.12),clamp(surface*light,0.,1.));
        gl_FragColor = vec4(silver*mix(.77,1.,smoothstep(0.,.35,z)),alpha);
      }`
  }));
  disc.name = 'Circular cratered lunar disc';
  disc.renderOrder = -2;
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(2 * coronaRadius, 2 * coronaRadius), new THREE.ShaderMaterial({
    uniforms: { reveal }, vertexShader, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
    fragmentShader: `
      varying vec2 lunar;
      uniform float reveal;
      void main() {
        float r = length(lunar);
        float halo = exp(-r*r*9.)*.28+exp(-abs(r-.38)*12.)*.09;
        vec3 tint = mix(vec3(.91,.89,.74),vec3(.30,.47,.89),smoothstep(.30,.86,r));
        gl_FragColor = vec4(tint,halo*(1.-smoothstep(.61,1.,r))*reveal);
      }`
  }));
  corona.name = 'Soft lunar corona';
  corona.renderOrder = -3;
  group.add(disc, corona);

  return {
    group,
    update(camera: THREE.PerspectiveCamera, amount: number) {
      reveal.value = amount;
      group.visible = amount > 0;
      // Keep the world anchor as long as it fits the upper-right sky. At the
      // limits of look-around, slide it along the safe frame at the same depth.
      eye.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
      const depth = Math.max(24, -eye.z);
      const halfWidth = depth / camera.projectionMatrix.elements[0];
      const halfHeight = depth / camera.projectionMatrix.elements[5];
      const scale = Math.min(1, halfWidth * .37 / coronaRadius, halfHeight * .29 / coronaRadius);
      const haloRadius = scale * coronaRadius;
      const right = Math.min(.76, .95 - haloRadius / halfWidth);
      const top = Math.min(.77, .95 - haloRadius / halfHeight);
      eye.set(
        THREE.MathUtils.clamp(eye.x / halfWidth, .26, right) * halfWidth,
        THREE.MathUtils.clamp(eye.y / halfHeight, .40, top) * halfHeight,
        -depth
      );
      group.position.copy(eye).applyMatrix4(camera.matrixWorld);
      group.quaternion.copy(camera.quaternion);
      group.scale.setScalar(scale);
    }
  };
}
