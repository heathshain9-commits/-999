/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VisualTheme {
  backgroundAlpha: number;
  mountainDensity: number;
  snowy: boolean;
  birdActivity: number;
  windSway: number;
  waveStyle: string; // 'ripple' | 'surge' | 'flat' | 'misty'
}

export type VisualMode = "wireframe" | "cymatics" | "scroll";

export interface PoemData {
  title: string;
  author: string;
  verses: string[];
  translation: string;
  visualTheme: VisualTheme;
}


export interface PresetSong {
  id: string;
  title: string;
  description: string;
  bpm: number;
  audioUrl?: string;
  youtubeUrl?: string;
  scale: string[]; // Pentatonic scale note frequencies or relative steps
  melody: number[]; // sequence of scale degree indices
  gongType: "c" | "g" | "d" | "f"; // Different pentatonic flavors
}
