// Self-hosted fonts: identical look on iPhone, Android, Mac and Windows, and offline.
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/700.css';
import '@fontsource/bebas-neue/400.css';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/caveat/400.css';
import '@fontsource/pacifico/400.css';
import '@fontsource/space-mono/400.css';

export const FONTS = [
  'Poppins', 'Bebas Neue', 'Playfair Display', 'DM Serif Display', 'Caveat', 'Pacifico', 'Space Mono',
  'system-ui', 'Georgia', 'Arial', 'Courier New',
];

// Canvas text never triggers @font-face downloads, so request every face up front.
const FACES = [
  '40px Poppins', 'bold 40px Poppins', '40px "Bebas Neue"', '40px "Playfair Display"', 'bold 40px "Playfair Display"',
  'italic 40px "Playfair Display"', '40px "DM Serif Display"', '40px Caveat', '40px Pacifico', '40px "Space Mono"',
];
export const fontsReady: Promise<void> =
  typeof document === 'undefined' ? Promise.resolve() : Promise.allSettled(FACES.map(f => document.fonts.load(f))).then(() => {});
