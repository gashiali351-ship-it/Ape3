export const FPS = 30;
export const BREITE = 1080;
export const HOEHE = 1920;

/** Szenenlängen in Frames (30 fps) */
export const DAUER = {
  intro: 90, // 3,0 s
  produkt: 120, // 4,0 s
  outro: 180, // 6,0 s – so lang braucht der Sprecher für Name, Adresse und Slogan
};

/** Ablauf innerhalb eines Produktblocks (Frames ab Blockbeginn) */
export const ZEIT = {
  kameraAb: 10, // Kamera fährt so viele Frames VOR dem Block los …
  kameraAn: 16, // … und steht so viele Frames NACH Blockbeginn am Regal
  problemRein: 3,
  ping: 15, // Markierung am Regal
  pop: 30, // nach 1 s ploppt die Karte aus dem Regal
  name: 37,
  preis: 43,
  raus: 100, // Karte und Text verschwinden, dann zoomt die Kamera raus
};

/**
 * Schutzzonen: oben/unten 250 px sind tabu (Buttons von Instagram/TikTok).
 * Texte bleiben zusätzlich über y ≈ 1540, weil dort bei Reels die Caption liegt.
 */
export const ZONE = {
  oben: 250,
  unten: 250,
  seite: 80,
  textBreite: 920,
};

export const FARBE = {
  neon: "#B6FF3B",
  neonSchein: "rgba(182,255,59,0.55)",
  schwarz: "#08090A",
  anthrazit: "#121416",
  anthrazitHell: "#2A2E34",
  weiss: "#FFFFFF",
  grau: "#A9AFB8",
  grauDunkel: "#565C65",
};

export const SCHRIFT = {
  titel: "Barlow Condensed",
  text: "Barlow",
};

/** Pop-up mit leichtem Bounce (ca. 10 % Überschwingen, steht nach 0,4 s) */
export const BOUNCE = { damping: 13, stiffness: 180, mass: 0.7 };
/** Schnelles Einrasten ohne Überschwingen */
export const ZACKIG = { damping: 200, stiffness: 260, mass: 0.6 };
