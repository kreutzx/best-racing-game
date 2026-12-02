// Ember Ridge GP — car roster. One job: the six cars, their stats and their
// silhouettes. Each car plays differently (top speed vs acceleration vs
// grip) and reads apart at a glance: wedge, truck, open-wheeler, van,
// hatch and GT coupe.
export const CARS = [
  {
    id: 'comet',
    name: 'Comet',
    shape: 'wedge',
    body: '#ffcf3f',
    accent: '#20222e',
    topSpeed: 58,
    accel: 30,
    grip: 0.9,
    drift: 0.55,
    blurb: 'Balanced wedge — quick everywhere',
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    shape: 'truck',
    body: '#e4572e',
    accent: '#f5efe0',
    topSpeed: 62,
    accel: 22,
    grip: 0.82,
    drift: 0.35,
    blurb: 'Heavy pickup — fastest on straights',
  },
  {
    id: 'wasp',
    name: 'Wasp',
    shape: 'openwheel',
    body: '#37b6a8',
    accent: '#ffd23f',
    topSpeed: 56,
    accel: 38,
    grip: 0.7,
    drift: 0.85,
    blurb: 'Open-wheeler — launches hard, slides',
  },
  {
    id: 'mule',
    name: 'Mule',
    shape: 'van',
    body: '#7a9a4d',
    accent: '#f5efe0',
    topSpeed: 50,
    accel: 26,
    grip: 1.0,
    drift: 0.3,
    blurb: 'Boxy van — sticks to the road',
  },
  {
    id: 'dart',
    name: 'Dart',
    shape: 'hatch',
    body: '#7c5cff',
    accent: '#ffd23f',
    topSpeed: 53,
    accel: 34,
    grip: 0.95,
    drift: 0.5,
    blurb: 'Nimble hatch — darts through gaps',
  },
  {
    id: 'falcon',
    name: 'Falcon',
    shape: 'gt',
    body: '#e8e8f0',
    accent: '#e4572e',
    topSpeed: 60,
    accel: 28,
    grip: 0.86,
    drift: 0.45,
    blurb: 'Long GT coupe — smooth and fast',
  },
];

// Car footprint in world metres, per silhouette. The renderer draws each
// shape from these half-lengths so silhouettes stay distinct.
export const CAR_SHAPES = {
  wedge: { halfLen: 17, halfWid: 8, nose: 0.55 },
  truck: { halfLen: 20, halfWid: 9, nose: 0.25 },
  openwheel: { halfLen: 18, halfWid: 7, nose: 0.7 },
  van: { halfLen: 19, halfWid: 9.5, nose: 0.15 },
  hatch: { halfLen: 15, halfWid: 8, nose: 0.35 },
  gt: { halfLen: 19, halfWid: 8, nose: 0.45 },
};

export function carById(id) {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}
