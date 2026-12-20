import { fitText } from "@remotion/layout-utils";
import React from "react";
import { FARBE, SCHRIFT, ZONE } from "./theme";

/** Eine Zeile, die sich auf die verfügbare Breite einpasst (Standard: Versalien) */
export const FitZeile: React.FC<{
  text: string;
  breite?: number;
  max: number;
  farbe?: string;
  gewicht?: "700" | "800" | "900";
  versal?: boolean;
  stil?: React.CSSProperties;
}> = ({
  text,
  breite = ZONE.textBreite,
  max,
  farbe = FARBE.weiss,
  gewicht = "900",
  versal = true,
  stil,
}) => {
  const inhalt = versal ? text.toUpperCase() : text;
  const { fontSize } = fitText({
    text: inhalt,
    withinWidth: breite,
    fontFamily: SCHRIFT.titel,
    fontWeight: gewicht,
  });
  return (
    <div
      style={{
        fontFamily: SCHRIFT.titel,
        fontWeight: Number(gewicht),
        fontSize: Math.min(max, Math.floor(fontSize)),
        lineHeight: 0.98,
        color: farbe,
        whiteSpace: "nowrap",
        ...stil,
      }}
    >
      {inhalt}
    </div>
  );
};

/** Bricht einen Satz in kurze, plakative Zeilen. \n im Text erzwingt den Umbruch. */
export const zeilenUmbruch = (text: string, maxZeichen = 12): string[] => {
  if (text.includes("\n")) {
    return text
      .split("\n")
      .map((z) => z.trim())
      .filter(Boolean);
  }
  const zeilen: string[] = [];
  for (const wort of text.split(/\s+/).filter(Boolean)) {
    const letzte = zeilen[zeilen.length - 1];
    if (letzte !== undefined && (letzte + " " + wort).length <= maxZeichen) {
      zeilen[zeilen.length - 1] = letzte + " " + wort;
    } else {
      zeilen.push(wort);
    }
  }
  return zeilen;
};
