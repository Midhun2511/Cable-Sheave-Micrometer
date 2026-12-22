/* Level data. Dial values are whole hundredths of a millimetre (1250 = 12.50 mm).
   Mirror angle index: 0 = 0°, 1 = 45° "/", 2 = 90° "|", 3 = 135° "\".
   Each mirror lists its SOLUTION angle; `presses` turns the switches backwards from it
   to make the starting position, so every level is always solvable. */
window.LEVELS = [
  { name: "Foothill Station", tag: "Easy", skill: "Learn the dial and the switch",
    tol: 20, time: 0, wind: null, creep: 0,
    source: 2, sensor: [4, 0],
    mirrors: [[4, 2, 1]],
    switches: [[0]], presses: [2],
    bridges: [{ target: 850, start: 600 }] },

  { name: "Teak Ridge", tag: "Normal", skill: "Two mirrors and the first breeze",
    tol: 15, time: 0, wind: { calm: 6, gust: 3, amp: 35 }, creep: 0,
    source: 3, sensor: [7, 1],
    mirrors: [[2, 3, 1], [2, 1, 1]],
    switches: [[0], [1]], presses: [1, 3],
    bridges: [{ target: 1125, start: 940 }, { target: 735, start: 900 }] },

  { name: "Cloud Gorge", tag: "Tricky", skill: "One switch turns two mirrors",
    tol: 10, time: 180, wind: { calm: 5, gust: 3.5, amp: 55 }, creep: 0,
    source: 0, sensor: [6, 1],
    mirrors: [[2, 0, 3], [2, 3, 3], [6, 3, 1]],
    switches: [[0], [1, 2], [2]], presses: [3, 2, 1],
    bridges: [{ target: 1480, start: 1310 }, { target: 965, start: 1150 }] },

  { name: "Eagle's Teeth", tag: "Hard", skill: "Linked mirrors and slipping dials",
    tol: 7, time: 200, wind: { calm: 4, gust: 4, amp: 70 }, creep: 25,
    source: 3, sensor: [8, 2],
    mirrors: [[1, 3, 1], [1, 0, 1], [5, 0, 3], [5, 2, 3]],
    switches: [[0, 2], [1], [2, 3]], presses: [3, 2, 1],
    bridges: [{ target: 1235, start: 1050 }, { target: 1810, start: 1975 }, { target: 645, start: 815 }] },

  { name: "Summit of Storms", tag: "Very hard", skill: "Everything at once, in a gale",
    tol: 5, time: 220, wind: { calm: 3.2, gust: 4, amp: 90 }, creep: 40,
    source: 1, sensor: [7, 2],
    mirrors: [[1, 1, 3], [1, 3, 3], [4, 3, 1], [4, 0, 1], [7, 0, 3]],
    switches: [[0, 1], [1, 2], [2, 3], [3, 4]], presses: [3, 1, 2, 3],
    bridges: [{ target: 1365, start: 1180 }, { target: 820, start: 1005 },
              { target: 1745, start: 1590 }, { target: 1090, start: 1275 }] }
];
