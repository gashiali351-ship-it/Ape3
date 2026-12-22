import { getStaticFiles } from "@remotion/studio";
import React from "react";
import { Composition } from "remotion";
import { inhalt } from "../inhalt";
import { BREITE, FPS, HOEHE } from "./theme";
import { Werbevideo, gesamtDauer, type VideoProps } from "./Werbevideo";

/** Liegt die Datei in public/? (Liste kommt vom Bundler, kein Netzwerkzugriff) */
const gibtEs = (pfad: string) =>
  Boolean(pfad) && getStaticFiles().some((datei) => datei.name === pfad);

export const Root: React.FC = () => (
  <Composition
    id="Werbevideo"
    component={Werbevideo}
    width={BREITE}
    height={HOEHE}
    fps={FPS}
    durationInFrames={gesamtDauer(inhalt.produkte.length)}
    defaultProps={{ inhalt, hatTon: false } satisfies VideoProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: gesamtDauer(props.inhalt.produkte.length),
      props: { ...props, hatTon: gibtEs(props.inhalt.ton.datei) },
    })}
  />
);
