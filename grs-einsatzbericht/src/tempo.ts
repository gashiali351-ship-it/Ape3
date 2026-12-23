/** Clip zu kurz fuer die Szene? Erst sanft verlangsamen (hoechstens halbes Tempo), danach bleibt das letzte Bild stehen. */
export const clipTempo = (vorhanden: number, gebraucht: number) => Math.min(1, Math.max(0.5, vorhanden / gebraucht));
