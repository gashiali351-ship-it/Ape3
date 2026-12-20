import React from "react";
import type { ProduktId } from "../../inhalt";
import { Enteiser } from "./Enteiser";
import { Oel } from "./Oel";
import { Schneeketten } from "./Schneeketten";
import { Wischer } from "./Wischer";

/** t = Frames, seit die Karte aufgeploppt ist */
export const ILLUSTRATION: Record<ProduktId, React.FC<{ t: number }>> = {
  scheibenwischer: Wischer,
  motoroel: Oel,
  enteiser: Enteiser,
  schneeketten: Schneeketten,
};
