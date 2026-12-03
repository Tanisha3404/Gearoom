import navMp4 from '../../assets/logo-nav.mp4';
import navWebm from '../../assets/logo-nav.webm';
import navPoster from '../../assets/logo-nav-poster.png';
import heroMp4 from '../../assets/logo-hero.mp4';
import heroWebm from '../../assets/logo-hero.webm';
import heroPoster from '../../assets/logo-hero-poster.png';
import useReducedMotion from '../../hooks/useReducedMotion.js';

// variant="calm"   -> navbar: wheels only, no tagline
// variant="lively" -> hero: G, eyes and wheels move, with tagline
const sources = {
  calm: { mp4: navMp4, webm: navWebm, poster: navPoster },
  lively: { mp4: heroMp4, webm: heroWebm, poster: heroPoster },
};

export default function AnimatedLogo({ variant = 'calm', className = '' }) {
  const reduced = useReducedMotion();
  const s = sources[variant];

  // `brightness` lifts the video's off-white (#FDFDFD) to pure white;
  // `multiply` makes that white vanish on the light-green hero background.
  const style = { filter: 'brightness(1.012)', mixBlendMode: 'multiply' };

  if (reduced) {
    return <img src={s.poster} alt="Gearoom" className={className} style={style} />;
  }

  return (
    <video
      className={className}
      style={style}
      poster={s.poster}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-label="Gearoom"
      role="img"
      disablePictureInPicture
    >
      <source src={s.webm} type="video/webm" />
      <source src={s.mp4} type="video/mp4" />
    </video>
  );
}
