import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadNunito } from "@remotion/google-fonts/Nunito";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const fraunces = loadFraunces("normal", { weights: ["400", "600", "700"], subsets: ["latin"] });
const nunito = loadNunito("normal", { weights: ["400", "600", "700", "800"], subsets: ["latin"] });
const mono = loadMono("normal", { weights: ["400", "600"], subsets: ["latin"] });

export const fonts = {
  display: fraunces.fontFamily,
  body: nunito.fontFamily,
  mono: mono.fontFamily,
};

/** Handcrafted, warm palette: paper, meadow, sky, lantern light. */
export const palette = {
  paper: "#F7F0E1",
  paperDeep: "#EADFC6",
  ink: "#2B2A33",
  inkSoft: "#4A4858",
  meadow: "#7FB069",
  meadowDeep: "#4C8A4F",
  forest: "#24493B",
  river: "#5FA8C9",
  sky: "#8EC5E8",
  lantern: "#FFC86B",
  ember: "#F2A65A",
  rose: "#E58F8F",
  plum: "#6B5B95",
  moss: "#A7C584",
  string: "#C9862E",
};

export const algorithmColors: Record<string, string> = {
  bubble: "#5FA8C9",
  insertion: "#7FB069",
  merge: "#E58F8F",
  quick: "#F2A65A",
};
