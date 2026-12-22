/* All dialogue. Each line is [speaker, text]. */
window.CAST = {
  meera: { name: "Meera", role: "Chief Engineer", face: "👩‍🔧", color: "#f59e0b" },
  you:   { name: "Kavin", role: "You, the trainee", face: "🧑‍🎓", color: "#38bdf8" },
  raman: { name: "Raman Thatha", role: "Old Lineman", face: "👴", color: "#a78bfa" },
  nila:  { name: "Dr. Nila", role: "Summit Village", face: "👩‍⚕️", color: "#34d399" }
};

window.STORY = [
  { intro: [
      ["nila", "Kurinji village calling. The landslide took the road. Our medicine will run out tonight."],
      ["meera", "We hear you, Doctor. The old gondola line is the only way up."],
      ["you", "But nobody has run it in years. Is it safe?"],
      ["meera", "Not yet. First a steel test marble must cross every narrow bridge. If it falls, the gondola would too."],
      ["meera", "Turn the micrometer until the bridge reads its target. Then flip the switch until the light beam hits the green sensor."],
      ["you", "Dial the bridge, light the beam, roll the marble. Got it!"] ],
    outro: [
      ["you", "It rolled straight across!"],
      ["meera", "Good hands, Kavin. One station done. Four to go."] ] },

  { intro: [
      ["raman", "So you're the new one. Feel that? The wind is waking up."],
      ["you", "The bridges are swaying, Thatha."],
      ["raman", "Only during a gust. Watch the wind bar. Roll when it says SAFE, wait when it says WAIT."],
      ["meera", "Two mirrors here, and each has its own switch. Every flip turns a mirror by 45 degrees."] ],
    outro: [
      ["raman", "You waited for the calm. Many young ones don't."],
      ["you", "I learned from someone patient."] ] },

  { intro: [
      ["meera", "Cloud Gorge. The relay here is old and its wiring is crossed."],
      ["you", "Crossed how?"],
      ["meera", "One switch turns two mirrors together. Plan before you flip."],
      ["nila", "Please hurry. A little girl here has a high fever."],
      ["meera", "You have three minutes of daylight on this station. Stay calm and work." ] ],
    outro: [
      ["nila", "I can see your lights from the clinic window now!"],
      ["you", "Hold on, Doctor. We're coming."] ] },

  { intro: [
      ["raman", "Eagle's Teeth. Forty years ago the storm beat me right here."],
      ["you", "What happened?"],
      ["raman", "The gusts shake the screws loose. A dial you set can slip while you're looking elsewhere."],
      ["raman", "So check each reading again just before you roll."] ],
    outro: [
      ["raman", "You did what I couldn't, child."],
      ["you", "You told me what to watch for. We did it together."] ] },

  { intro: [
      ["meera", "Last station. The full storm is here and the calm spells are short."],
      ["nila", "The whole village is waiting at the platform."],
      ["you", "Four bridges, five mirrors, one marble."],
      ["raman", "Breathe. Set the next bridge only. Then the next."],
      ["meera", "Bring it home, Engineer." ] ],
    outro: [
      ["meera", "Test marble at the summit! Send the gondola!"],
      ["nila", "The medicine is here. Her fever is already being treated. Thank you, all of you."],
      ["raman", "The line is alive again."],
      ["you", "Then let's keep it that way."],
      ["meera", "Welcome to the team, Kavin. THE END."] ] }
];

window.RADIO = {
  lit:    ["meera", "Beam on the sensor. The winch has power!"],
  unlit:  ["meera", "No power yet. Get the light beam to the green sensor first."],
  gust:   ["raman", "Gust! Hold the marble and wait."],
  creep:  ["raman", "A dial slipped! Check the bridges again."],
  high:   ["raman", "The deck sat too high. Turn the dial down."],
  low:    ["raman", "The deck sat too low. Turn the dial up."],
  sway:   ["raman", "The wind tipped it off. Roll only when it says SAFE."],
  crossed:["meera", "Clean crossing. On to the next one."]
};
