import {AbsoluteFill} from 'remotion';
import {FARBEN, FPS, STIL} from '../config';
import type {Platzhalter as Daten} from '../typen';

/**
 * Steht ueberall dort, wo eine Datei fehlt. Zeigt nur, was im Skript steht und was gesprochen wird –
 * kein Ersatzbild, keine Effekte. Ein Video mit Platzhaltern ist eine Vorschau, kein fertiges Video.
 * `frames` = so lange wird die Datei gebraucht (Szene samt Nachlauf unter der naechsten).
 */
export const PlatzhalterKarte: React.FC<{daten: Daten; frames: number; klein?: boolean}> = ({daten, frames, klein}) => {
  const m = klein ? 0.82 : 1;
  const zeile: React.CSSProperties = {fontSize: 34 * m, lineHeight: 1.3, fontWeight: 500, color: 'rgba(255,255,255,0.9)'};
  const kopf: React.CSSProperties = {fontSize: 22 * m, letterSpacing: 4 * m, fontWeight: 700, color: STIL.himmelblau, marginBottom: 6 * m};
  return (
    <AbsoluteFill
      style={{
        background: `repeating-linear-gradient(135deg, ${FARBEN.tief} 0 34px, #0d1f38 34px 68px)`,
        alignItems: 'center',
        // unten bleibt Platz fuer die Untertitel
        paddingTop: klein ? 120 : 300,
      }}
    >
      <div
        style={{
          width: klein ? '86%' : 860,
          border: `5px dashed ${STIL.himmelblau}`,
          borderRadius: 18,
          background: 'rgba(5,6,12,0.82)',
          padding: `${44 * m}px ${48 * m}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: 26 * m,
        }}
      >
        <div>
          <div style={{...kopf, color: '#FFD166'}}>PLATZHALTER · {daten.art === 'clip' ? 'CLIP FEHLT' : 'ECHTE AUFNAHME FEHLT'}</div>
          <div style={{fontSize: 118 * m, lineHeight: 1, fontWeight: 800, letterSpacing: 2}}>{daten.titel}</div>
        </div>
        <div>
          <div style={kopf}>DATEI</div>
          <div style={{...zeile, fontFamily: 'monospace', fontSize: 30 * m, overflowWrap: 'anywhere'}}>{daten.datei}</div>
        </div>
        {daten.beschreibung || daten.art === 'clip' ? (
          <div>
            <div style={kopf}>SOLL ZEIGEN</div>
            <div style={{...zeile, opacity: daten.beschreibung ? 1 : 0.6}}>
              {daten.beschreibung ?? 'Keine "beschreibung" in script.json.'}
            </div>
          </div>
        ) : null}
        {daten.gesprochen ? (
          <div>
            <div style={kopf}>DAZU GESPROCHEN</div>
            <div style={{...zeile, fontStyle: 'italic'}}>„{daten.gesprochen}“</div>
          </div>
        ) : null}
        <div style={{display: 'flex', gap: 40 * m}}>
          <div>
            <div style={kopf}>LÄNGE</div>
            <div style={zeile}>mind. {(Math.ceil((frames / FPS) * 10) / 10).toFixed(1).replace('.', ',')} s</div>
          </div>
          {daten.effekte.length ? (
            <div>
              <div style={kopf}>EFFEKT LAUT SKRIPT</div>
              <div style={zeile}>{daten.effekte.join(' + ')}</div>
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
