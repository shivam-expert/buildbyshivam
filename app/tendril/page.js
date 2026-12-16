import { Caveat, Cormorant_Garamond, DM_Serif_Display, Instrument_Sans } from "next/font/google";
import Tendril from "@/components/Tendril";

const serif = DM_Serif_Display({ variable: "--font-tn-serif", subsets: ["latin"], weight: "400" });
const sans = Instrument_Sans({ variable: "--font-tn-sans", subsets: ["latin"], weight: ["400", "600"] });
const corm = Cormorant_Garamond({ variable: "--font-tn-corm", subsets: ["latin"], weight: "500", style: "italic" });
const hand = Caveat({ variable: "--font-tn-hand", subsets: ["latin"], weight: "500" });

export const metadata = {
  title: "Tendril — hand-tied flowers",
  description:
    "A concept site for a hand-tied flower studio: a bouquet on cobalt comes apart into labelled stems, then gathers in a vase, followed by a bouquet builder, care guide and FAQ.",
};

export default function TendrilPage() {
  return <Tendril className={`${serif.variable} ${sans.variable} ${corm.variable} ${hand.variable}`} />;
}
