/** Branded Google authorization button consumed by the existing AuthModal. */
'use client';

import Image from 'next/image';
import localFont from 'next/font/local';
import { Loader2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import styles from '../google.module.css';

// Google's current button typography is Google Sans Medium. next/font hosts the
// font with the application, following the existing Flawdits font-loading pattern.
// The bundled G asset is downloaded from Google's official branding documentation.
//
// The font is loaded with next/font/local from a committed file
// (app/fonts/GoogleSans-Medium-Latin.woff2: Google Fonts' "latin" subset of
// Google Sans v77, weight 500) rather than next/font/google. next/font/google
// fetches from Google during every build, and Google's occasional
// "/l/font?kit=...&..." URLs make Next.js 16.2.x Turbopack builds fail at random
// on Vercel (vercel/next.js#99114). See the SITE FONTS banner in app/layout.js.
//
// adjustFontFallback is disabled so no size-adjusted fallback face is generated,
// keeping the button's loading appearance as before: plain Arial until the
// font arrives, then Google Sans (display: swap).
const googleSans = localFont({
  src: '../../../fonts/GoogleSans-Medium-Latin.woff2',
  weight: '500', style: 'normal', display: 'swap',
  adjustFontFallback: false, fallback: ['Arial', 'sans-serif'],
});

export default function GoogleAuthButton({ intent = 'login', busy = false, disabled = false, onClick }) {
  const reduceMotion = useReducedMotion();
  const label = intent === 'signup' ? 'Sign up with Google' : 'Sign in with Google';

  // Keep the logo, text, white face, and spacing recognizable. The distinctive
  // visual treatment lives OUTSIDE that compliant face: a moving light border,
  // soft surrounding glow, gentle hover lift, and a spring press response.
  // The animation layers have no pointer events and never cover the label.
  return (
    <motion.div className={styles.shell}
      whileHover={disabled || reduceMotion ? undefined : { y: -2 }}
      whileTap={disabled || reduceMotion ? undefined : { scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}>
      <span className={styles.halo} aria-hidden="true" />
      <span className={styles.orbit} aria-hidden="true" />
      <button type="button" className={`${styles.button} ${googleSans.className}`}
        disabled={disabled || busy} onClick={onClick} aria-busy={busy}>
        <Image src="/auth/google-g.png" width={20} height={20} alt="" className={styles.logo} />
        <span>{label}</span>
        {busy && <Loader2 size={16} className={styles.spinner} aria-hidden="true" />}
      </button>
    </motion.div>
  );
}
