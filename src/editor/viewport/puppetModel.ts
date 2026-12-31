import * as THREE from 'three';

// Each solid has a stable name and local UVs. Rigid parts share a draw call
// but retain their own surfaces, including the shoulders and hinges.
export const JOINTS = ['pelvis', 'chest', 'head',
  'leftArm', 'leftForearm', 'leftHand', 'leftThigh', 'leftShin', 'leftFoot',
  'rightArm', 'rightForearm', 'rightHand', 'rightThigh', 'rightShin', 'rightFoot'] as const;
export type Joint = typeof JOINTS[number];
export const UPPER_ARM = .133, FOREARM = .113;
export const THIGH = .124, SHIN = .132, ANKLE = .049;
export const HIP = THIGH + SHIN + ANKLE - .002;

type Profile = [number, number][];
function turned(profile: Profile, depth = 1, sides = 24) {
  const points = profile.map(([y, r]) => new THREE.Vector2(r * .001, y * .001));
  return new THREE.LatheGeometry(points, sides, Math.PI).scale(1, 1, depth);
}

function oval(x: number, y: number, z: number, radius: number, height = radius, depth = radius) {
  return new THREE.SphereGeometry(1, 20, 14).scale(radius, height, depth).translate(x, y, z);
}

export function puppetModel(): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uv: number[] = [], ids: number[] = [], indices: number[] = [];
  const names: string[] = [];
  function part(joint: Joint, name: string, geo: THREE.BufferGeometry, shade = 1, metal = 0) {
    const index = geo.index!, offset = positions.length / 3;
    const bone = JOINTS.indexOf(joint);
    const surface = names.push(name) - 1;
    const a = geo.attributes;
    for (let i = 0; i < a.position.count; i++) {
      positions.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      normals.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      uv.push(a.uv.getX(i), a.uv.getY(i));
      ids.push(bone, surface, shade, metal);
    }
    for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + offset);
    geo.dispose();
  }

  part('pelvis', 'hips', turned([[8, 0], [9, 73], [11, 86], [14, 91], [23, 94], [46, 95],
    [65, 91], [83, 83], [98, 73], [102, 66], [103, 0]], .73));
  part('pelvis', 'waist', turned([[96, 0], [97, 54], [99, 57], [122, 56], [139, 50], [140, 0]], .87), .85);
  part('chest', 'chest', turned([[-4, 0], [-3, 53], [-1, 62], [2, 65], [32, 73], [57, 83], [72, 86],
    [104, 85], [126, 83], [140, 80], [151, 75], [158, 66], [163, 54], [165, 39], [166, 0]], .74, 32));
  part('chest', 'neck', turned([[157, 0], [157, 41], [161, 43], [206, 42], [208, 36], [208, 0]]), .91);
  // Egg-shaped head, a little narrower at the jaw. The ears are shallow
  // wooden discs with no painted face, so the silhouette reads from behind.
  part('head', 'head', turned([[-3, 0], [-1, 21], [4, 35], [13, 52], [24, 65], [38, 75],
    [51, 83], [73, 90], [98, 97], [122, 102], [144, 106], [163, 107],
    [182, 106], [199, 103], [216, 97], [231, 89], [245, 78], [256, 65],
    [266, 49], [273, 31], [276, 15], [277, 0]], .966, 40));

  for (const side of ['left', 'right'] as const) {
    const sign = side === 'left' ? -1 : 1;
    const arm = `${side}Arm` as const, forearm = `${side}Forearm` as const;
    const hand = `${side}Hand` as const, thigh = `${side}Thigh` as const;
    const shin = `${side}Shin` as const, foot = `${side}Foot` as const;
    part('head', side + 'Ear', oval(sign * .093, .113, -.002, .011, .033, .017), .95);
    part(arm, side + 'Shoulder', oval(0, 0, 0, .0385, .038, .039), .94);
    part(arm, arm, turned([[-119, 0], [-118, 23], [-116, 26], [-87, 31],
      [-64, 33], [-42, 32], [-27, 30], [-24, 26], [-24, 0]], .95));
    part(forearm, side + 'Elbow', oval(0, 0, 0, .024, .024, .022), .76);
    part(forearm, forearm, turned([[-113, 0], [-111, 20], [-108, 23], [-78, 28],
      [-54, 31], [-34, 30], [-18, 27], [-15, 23], [-15, 0]], .94));
    part(hand, hand, turned([[-76, 0], [-74, 6], [-67, 11], [-52, 16],
      [-34, 21], [-18, 23], [-3, 21], [2, 18], [3, 0]], 1.13).rotateX(-.12));

    part(thigh, side + 'Hip', oval(0, 0, 0, .042, .037, .041), .83);
    part(thigh, thigh, turned([[-111, 0], [-110, 29], [-108, 33], [-67, 39],
      [-43, 42], [-25, 42], [-19, 40], [-17, 0]], .94));
    part(shin, side + 'Knee', oval(0, 0, 0, .031, .029, .029), .8);
    part(shin, shin, turned([[-132, 0], [-130, 23], [-128, 26], [-91, 31], [-54, 37],
      [-38, 38], [-22, 36], [-15, 33], [-15, 0]], .98));
    part(foot, foot, turned([[-49, 0], [-49, 34], [-47, 40], [-42, 42],
      [-32, 42], [-19, 39], [-8, 33], [-2, 26], [3, 17], [4, 0]], 1.52)
      .translate(0, 0, .018));

    for (const [joint, r] of [[forearm, .024], [shin, .031]] as const) {
      const pin = new THREE.CylinderGeometry(.009, .009, .004, 16)
        .rotateZ(Math.PI / 2).translate(sign * r, 0, 0);
      part(joint, joint + 'Pin', pin, 1, 1);
      for (const dir of [-1, 1]) {
        const groove = new THREE.BoxGeometry(.001, .012, .002)
          .rotateX(dir * Math.PI / 4).translate(sign * (r + .002), 0, 0);
        part(joint, joint + 'Notch' + dir, groove, .12, .7);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('piece', new THREE.Float32BufferAttribute(ids, 4));
  geometry.setIndex(indices);
  geometry.userData.parts = names;
  return geometry;
}
