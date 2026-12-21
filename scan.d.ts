export type View = "front" | "side" | "back" | "side2";


export interface Issue {
  level: "block" | "note";
  text: string;
}


export interface Reading {
  view: View;
  ok: boolean;
  issues: Issue[];
  preview?: HTMLCanvasElement;
  stamp?: string;
  p?: unknown;
  lv?: unknown;
}


export interface Measurement {
  k: string;
  label: string;
  how: string;
  min: number;
  max: number;
}


export interface MeasurementValues {
  height: number;
  bust?: number;
  underbust?: number;
  waist?: number;
  hips?: number;
  shoulder?: number;
  backLength?: number;
  inseam?: number;
  [key: string]: number | undefined;
}


export interface PatternExport {
  format: string;
  units: "mm" | "cm";
  measurements: Record<string, number>;
  included: string[];
  limitations: string[];
  vit?: string;
}


export interface MeasureResult {
  values: MeasurementValues;
  notes: string[];
  views: number;
}


export interface QuickResult {
  found: boolean;
  top?: number;
  bottom?: number;
  cx?: number;
  ratio?: number;
  edge?: boolean;
  armsOk?: boolean;
  legsApart?: boolean;
}


export interface Scan {
  figure(view: View, values?: Record<string, number>): Uint8ClampedArray[];
  paintGuide(canvas: HTMLCanvasElement, view: View, options?: object): void;
  read(file: Blob, view: View): Promise<Reading>;
  readFrame(source: CanvasImageSource, width: number, height: number, view: View): Reading;
  readPixels(pixels: Uint8ClampedArray, width: number, height: number, view: View): Reading;
  quick(source: CanvasImageSource, width: number, height: number, view: View): QuickResult;
  measure(readings: Partial<Record<View, Reading>>, heightCm: number): MeasureResult;
  dispose(readings: Partial<Record<View, Reading>>): void;
  unlockAudio(): void;
  chime(kind: "done" | "note"): boolean;
  encode(values: MeasurementValues): string;
  decode(code: string): MeasurementValues | null;
  toPatternExport(values: MeasurementValues, target: "freesewing" | "seamly2d"): PatternExport;
  ell(a: number, b: number): number;
  G_TOP: number;
  G_H: number;
  WORK_H: number;
}


export const Scan: Scan;
export const MEAS: Measurement[];
export const MEAS_BY: Record<string, Measurement>;
export function curveThrough(points: [number, number][]): (x: number) => number;
