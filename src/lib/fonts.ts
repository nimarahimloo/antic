import localFont from 'next/font/local';

/**
 * Font configuration for Antic Curtain
 * Uses Dastkhat for Persian/Arabic text
 */
export const dastkhat = localFont({
  // Main build: Persian + Latin in one variable font. A single @font-face
  // avoids two faces with the same family/weight colliding (the FaNum build
  // is a separate family and would silently override this one).
  src: '../../public/fonts/dastkhat/Dastkhat-Variable.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-dastkhat',
  display: 'swap',
  preload: true,
  fallback: ['system-ui', 'sans-serif'],
});

/**
 * CSS variable for font family
 * Usage: className={`${dastkhat.variable} font-body`}
 */
export const fontVariables = dastkhat.variable;