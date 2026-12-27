// All page copy, in scroll order. `vh` is the scroll length of the scene. `dark` scenes use light text.
export const SCENES = [
  { id: 'lake', vh: 130, big: true, title: 'A reservoir inside a lake', body: 'The lake stays where it is. Under it goes a store 500 feet deep.' },
  { id: 'cut', vh: 170, title: 'Today it is 10 feet deep', body: 'One square kilometre of water, and in a year the sun alone takes 62% of it.' },
  { id: 'dig', plate: true, vh: 260, title: 'Leave the edge. Dig the middle.', body: 'The outer 150 feet stay as they are. The core goes down 500 feet on one smooth slope.' },
  { id: 'rings', plate: true, vh: 260, title: 'Two rings around the core', body: 'A 50 foot ring of natural sand stays in place. Around it, a trench 100 feet deep is packed with sand, gravel and cobbles so water can sink.' },
  { id: 'rain', vh: 260, title: 'Let the rain in', body: 'Rain, streams and canals fill the core over many monsoons. What reaches the gravel sinks and lifts the wells around it.' },
  { id: 'gravel', plate: true, vh: 200, title: 'Through the gravel, into the ground', body: 'The stones catch the silt and let the water pass: up to 62 million litres a day if it soaks in at half a metre a day. That rate is a design estimate.' },
  { id: 'summer', vh: 200, title: 'A year of sun takes 6 feet. It has 500.', body: 'Evaporation works on the surface, not the depth. The same sun that takes 62% of the lake takes 4% of the reservoir.' },
  { id: 'deep', plate: true, vh: 220, dark: true, title: 'Keep the deep water alive', body: 'Air released on the lake floor stirs the whole depth, so fish can live in it and the water stays clean.' },
  { id: 'whole', vh: 170, title: 'From the bank, still a lake', body: '42 billion litres, 14 times what the lake holds today, on the land it already covers.', end: true },
];
export const NOTE = 'Concept design. Depths are drawn 1.5 times deeper so you can see them. Rock depth, slopes and recharge need a site study.';
